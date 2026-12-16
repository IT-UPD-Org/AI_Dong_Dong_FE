import type {
  RouteEndpointOption,
  RouteViewModel,
} from '../../keangnam-ui/types';
import { distance2D } from '../geometry/polygon';
import {
  formatShortZoneLabel,
  mapPoiCategoryToRoomCategory,
  normalizeCompactCode,
  normalizeSearchText,
} from '../search';
import type {
  NavigationEdge,
  NavigationNode,
  Point2D,
  PointOfInterest,
  RoomCategory,
  RouteResult,
  SpatialDoor,
  SpatialFloorDataset,
  SpatialRoom,
  SpatialZone,
  SpatialZoneId,
  VerificationStatus,
} from '../types/spatial';
import { REFERENCE_ROUTE_WARNING_TEXT } from './constants';
import {
  formatCompassSafeEndpointLabel,
  generateTurnByTurnInstructions,
  sanitizeInstructionCompassText,
  type IndoorRouteStep,
} from './instructions';
import { validatePathSafety } from './pathValidation';

export type RouteUnavailableReasonCode =
  | 'ENDPOINT_NOT_FOUND'
  | 'UNMAPPED_ENDPOINT'
  | 'RESTRICTED_ENDPOINT'
  | 'UNVERIFIED_ENDPOINT'
  | 'EVENT_OVERLAY_INACTIVE'
  | 'NO_PATH'
  | 'PATH_SAFETY_VIOLATION';

export interface ResolvedRouteEndpoint {
  /** Requested/canonical entity ID (room ID, POI ID, logical group ID, or nav node ID). */
  readonly id: string;
  readonly entityType: 'room' | 'poi' | 'group' | 'node';
  readonly canonicalRoomId: string | null;
  readonly linkedPoiId: string | null;
  readonly label: string;
  readonly code: string | null;
  readonly zoneId?: SpatialZoneId;
  readonly zoneLabel?: string;
  readonly category: RoomCategory;
  readonly candidateNodeIds: readonly string[];
  /** All room IDs legitimately owned by this endpoint (e.g. dual compartments for Restrooms AB or member rooms for A05). */
  readonly ownedRoomIds: readonly string[];
  readonly isOpenSpaceOrIngress: boolean;
}

export interface ComputeIndoorRouteOptions {
  /** Defaults to false; set true when AsiaCALL or another event overlay is active to route to event-only POIs. */
  readonly eventOverlayActive?: boolean;
  readonly activeEventOverlayId?: string | null;
}

export interface IndoorRouteSuccess {
  readonly ok: true;
  readonly route: RouteResult;
  readonly steps: readonly IndoorRouteStep[];
  readonly origin: ResolvedRouteEndpoint;
  readonly destination: ResolvedRouteEndpoint;
  /** Dimensionless Euclidean planar cost in canonical units (NEVER meters). */
  readonly totalPlanarCost: number;
  readonly usesImageDerivedSegments: boolean;
  readonly selectedStartNodeId: string;
  readonly selectedDestinationNodeId: string;
}

export interface IndoorRouteUnavailable {
  readonly ok: false;
  readonly reasonCode: RouteUnavailableReasonCode;
  readonly messageVi: string;
  readonly origin?: ResolvedRouteEndpoint | null;
  readonly destination?: ResolvedRouteEndpoint | null;
}

export type IndoorRouteComputation = IndoorRouteSuccess | IndoorRouteUnavailable;

interface AdjacencyEntry {
  readonly toNodeId: string;
  readonly edge: NavigationEdge;
  readonly cost: number;
}

interface FilteredGraph {
  readonly nodeMap: Map<string, NavigationNode>;
  readonly adjacency: Map<string, AdjacencyEntry[]>;
  readonly roomMap: Map<string, SpatialRoom>;
  readonly poiMap: Map<string, PointOfInterest>;
  readonly zoneMap: Map<SpatialZoneId, SpatialZone>;
  readonly doorMap: Map<string, SpatialDoor>;
  readonly heuristicScale: number;
}

interface HeapItem {
  readonly nodeId: string;
  readonly fScore: number;
  readonly gScore: number;
}

class DeterministicMinHeap {
  private readonly items: HeapItem[] = [];

  get size(): number {
    return this.items.length;
  }

  push(item: HeapItem): void {
    this.items.push(item);
    this.bubbleUp(this.items.length - 1);
  }

  pop(): HeapItem | undefined {
    if (this.items.length === 0) return undefined;
    const top = this.items[0];
    const last = this.items.pop()!;
    if (this.items.length > 0) {
      this.items[0] = last;
      this.sinkDown(0);
    }
    return top;
  }

  private compare(a: HeapItem, b: HeapItem): number {
    if (a.fScore !== b.fScore) return a.fScore - b.fScore;
    if (a.gScore !== b.gScore) return a.gScore - b.gScore;
    return a.nodeId.localeCompare(b.nodeId);
  }

  private bubbleUp(index: number): void {
    let idx = index;
    while (idx > 0) {
      const parent = (idx - 1) >> 1;
      if (this.compare(this.items[idx], this.items[parent]) < 0) {
        const tmp = this.items[idx];
        this.items[idx] = this.items[parent];
        this.items[parent] = tmp;
        idx = parent;
      } else {
        break;
      }
    }
  }

  private sinkDown(index: number): void {
    let idx = index;
    const len = this.items.length;
    while (true) {
      const left = idx * 2 + 1;
      const right = idx * 2 + 2;
      let smallest = idx;

      if (left < len && this.compare(this.items[left], this.items[smallest]) < 0) {
        smallest = left;
      }
      if (right < len && this.compare(this.items[right], this.items[smallest]) < 0) {
        smallest = right;
      }
      if (smallest === idx) break;

      const tmp = this.items[idx];
      this.items[idx] = this.items[smallest];
      this.items[smallest] = tmp;
      idx = smallest;
    }
  }
}

function isRoomBlocked(room: SpatialRoom): boolean {
  return (
    room.kind === 'unmapped_area' ||
    room.kind === 'building_core' ||
    room.accessStatus === 'restricted' ||
    room.verificationStatus === 'unverified' ||
    (room.kind !== 'coded_room' && room.accessStatus === 'unknown')
  );
}

function buildFilteredGraph(dataset: SpatialFloorDataset): FilteredGraph {
  const roomMap = new Map<string, SpatialRoom>();
  for (const room of dataset.rooms) {
    roomMap.set(room.id, room);
  }

  const poiMap = new Map<string, PointOfInterest>();
  for (const poi of dataset.pois) {
    poiMap.set(poi.id, poi);
  }

  const zoneMap = new Map<SpatialZoneId, SpatialZone>();
  for (const zone of dataset.zones) {
    zoneMap.set(zone.id, zone);
  }

  const doorMap = new Map(dataset.doors.map((d) => [d.id, d]));

  const nodeMap = new Map<string, NavigationNode>();
  const adjacency = new Map<string, AdjacencyEntry[]>();

  for (const node of dataset.navigation.nodes) {
    if (node.verificationStatus === 'unverified' || node.accessStatus === 'restricted') {
      continue;
    }
    if (node.roomId) {
      const room = roomMap.get(node.roomId);
      if (room && isRoomBlocked(room)) {
        continue;
      }
    }
    if (node.doorId) {
      const door = doorMap.get(node.doorId);
      if (
        door &&
        (!door.traversable ||
          door.accessStatus === 'restricted' ||
          door.verificationStatus === 'unverified')
      ) {
        continue;
      }
    }
    if (node.poiId) {
      const poi = poiMap.get(node.poiId);
      if (poi && (poi.accessStatus === 'restricted' || poi.verificationStatus === 'unverified')) {
        continue;
      }
    }
    nodeMap.set(node.id, node);
    adjacency.set(node.id, []);
  }

  let maxEuclidToCostRatio = 1;

  for (const edge of dataset.navigation.edges) {
    if (!edge.traversableByDefault) continue;
    if (edge.verificationStatus === 'unverified') continue;
    if (!Number.isFinite(edge.planarCost) || edge.planarCost < 0) continue;

    const fromNode = nodeMap.get(edge.fromNodeId);
    const toNode = nodeMap.get(edge.toNodeId);
    if (!fromNode || !toNode) continue;

    if (edge.doorId) {
      const door = doorMap.get(edge.doorId);
      if (
        door &&
        (!door.traversable ||
          door.accessStatus === 'restricted' ||
          door.verificationStatus === 'unverified')
      ) {
        continue;
      }
    }

    const euclid = distance2D(fromNode.position, toNode.position);
    if (edge.planarCost > 0 && euclid > edge.planarCost) {
      const ratio = euclid / edge.planarCost;
      if (ratio > maxEuclidToCostRatio) {
        maxEuclidToCostRatio = ratio;
      }
    }

    adjacency.get(fromNode.id)!.push({
      toNodeId: toNode.id,
      edge,
      cost: edge.planarCost,
    });

    if (edge.bidirectional) {
      adjacency.get(toNode.id)!.push({
        toNodeId: fromNode.id,
        edge,
        cost: edge.planarCost,
      });
    }
  }

  // Deterministic neighbor ordering by (toNodeId, edge.id)
  for (const list of adjacency.values()) {
    list.sort((a, b) => a.toNodeId.localeCompare(b.toNodeId) || a.edge.id.localeCompare(b.edge.id));
  }

  // Scale Euclidean heuristic strictly <= 1 / maxRatio so A* remains 100% admissible under JSON rounding.
  const heuristicScale = maxEuclidToCostRatio > 1 ? 1 / (maxEuclidToCostRatio + 1e-6) : 1;

  return {
    nodeMap,
    adjacency,
    roomMap,
    poiMap,
    zoneMap,
    doorMap,
    heuristicScale,
  };
}

const graphCache = new WeakMap<SpatialFloorDataset, FilteredGraph>();

function getFilteredGraph(dataset: SpatialFloorDataset): FilteredGraph {
  const cached = graphCache.get(dataset);
  if (cached) return cached;
  const built = buildFilteredGraph(dataset);
  graphCache.set(dataset, built);
  return built;
}

function collectWalkableNodesForRoom(graph: FilteredGraph, roomId: string): string[] {
  const anchors: string[] = [];
  const thresholds: string[] = [];

  for (const node of graph.nodeMap.values()) {
    if (node.roomId !== roomId) continue;
    const deg = graph.adjacency.get(node.id)?.length ?? 0;
    if (deg === 0) continue;
    if (node.kind === 'room_anchor' || node.kind === 'poi_anchor') {
      anchors.push(node.id);
    } else if (node.kind === 'door_threshold' || node.kind === 'room_threshold') {
      thresholds.push(node.id);
    }
  }

  anchors.sort();
  thresholds.sort();
  return anchors.length > 0 ? anchors : thresholds;
}

type EndpointResolutionResult =
  | { readonly ok: true; readonly endpoint: ResolvedRouteEndpoint }
  | { readonly ok: false; readonly reasonCode: RouteUnavailableReasonCode; readonly messageVi: string };

function findRoomByIdOrCode(dataset: SpatialFloorDataset, idOrCode: string): SpatialRoom | undefined {
  const trimmed = idOrCode.trim();
  const byId = dataset.rooms.find((r) => r.id === trimmed);
  if (byId) return byId;

  const compact = normalizeCompactCode(trimmed);
  if (!compact) return undefined;
  return dataset.rooms.find(
    (r) => r.roomCode !== null && normalizeCompactCode(r.roomCode) === compact,
  );
}

function findPoiByIdOrAlias(dataset: SpatialFloorDataset, idOrCode: string): PointOfInterest | undefined {
  const trimmed = idOrCode.trim();
  const byId = dataset.pois.find((p) => p.id === trimmed);
  if (byId) return byId;

  const norm = normalizeSearchText(trimmed);
  if (!norm) return undefined;
  return dataset.pois.find(
    (p) =>
      normalizeSearchText(p.nameVi) === norm ||
      normalizeSearchText(p.nameEn) === norm ||
      p.aliases.some((a) => normalizeSearchText(a) === norm),
  );
}

/**
 * Resolves a route endpoint ID or code into all valid walkable candidate navigation nodes.
 * Supports multi-compartment POIs (Verifier MINOR-2: e.g. `keangnam-f04-poi-restrooms-ab`
 * evaluates BOTH West and East compartment anchor/threshold nodes!).
 */
export function resolveNavigationEndpoint(
  dataset: SpatialFloorDataset,
  idOrCode: string,
  options: ComputeIndoorRouteOptions = {},
): EndpointResolutionResult {
  const trimmed = idOrCode.trim();
  if (!trimmed) {
    return {
      ok: false,
      reasonCode: 'ENDPOINT_NOT_FOUND',
      messageVi: 'Vui lòng chọn điểm đi và điểm đến hợp lệ trên sơ đồ.',
    };
  }

  const graph = getFilteredGraph(dataset);
  const hasNorth = dataset.floor.hasGeographicNorth;
  const eventOverlayActive = options.eventOverlayActive ?? false;
  const activeOverlayId = options.activeEventOverlayId ?? null;

  // 1. Check POI first (supports multi-room POIs like Restrooms AB & unified Library POI)
  const poi = findPoiByIdOrAlias(dataset, trimmed);
  if (poi) {
    if (!poi.isPermanent) {
      if (!eventOverlayActive) {
        return {
          ok: false,
          reasonCode: 'EVENT_OVERLAY_INACTIVE',
          messageVi: `Địa điểm "${poi.nameVi}" chỉ khả dụng khi bật chế độ lớp sự kiện.`,
        };
      }
      if (activeOverlayId && poi.eventOverlayId && poi.eventOverlayId !== activeOverlayId) {
        return {
          ok: false,
          reasonCode: 'EVENT_OVERLAY_INACTIVE',
          messageVi: `Địa điểm "${poi.nameVi}" không thuộc sự kiện đang bật.`,
        };
      }
    }
    if (poi.accessStatus === 'restricted') {
      return {
        ok: false,
        reasonCode: 'RESTRICTED_ENDPOINT',
        messageVi: `Khu vực "${poi.nameVi}" là khu vực hạn chế tiếp cận, không thể dẫn đường.`,
      };
    }
    if (poi.verificationStatus === 'unverified') {
      return {
        ok: false,
        reasonCode: 'UNVERIFIED_ENDPOINT',
        messageVi: `Địa điểm "${poi.nameVi}" chưa được xác minh lối đi trên sơ đồ.`,
      };
    }

    const linkedRoomIds = Array.from(
      new Set([
        ...(poi.linkedRoomIds ?? []),
        ...(poi.linkedRoomId ? [poi.linkedRoomId] : []),
      ]),
    );

    const primaryRoom = poi.linkedRoomId ? graph.roomMap.get(poi.linkedRoomId) : undefined;
    const candidateSet = new Set<string>();
    const ownedRoomIds: string[] = [];

    // Multi-anchor resolution (Verifier MINOR-2): gather walkable anchor/threshold nodes for ALL public linked rooms!
    for (const rid of linkedRoomIds) {
      const rm = graph.roomMap.get(rid);
      if (!rm || isRoomBlocked(rm)) continue;
      ownedRoomIds.push(rm.id);
      for (const nid of collectWalkableNodesForRoom(graph, rm.id)) {
        candidateSet.add(nid);
      }
    }

    if (poi.navNodeId && graph.nodeMap.has(poi.navNodeId)) {
      const deg = graph.adjacency.get(poi.navNodeId)?.length ?? 0;
      if (deg > 0) {
        candidateSet.add(poi.navNodeId);
      }
    }

    const candidateNodeIds = [...candidateSet].sort();
    if (candidateNodeIds.length === 0) {
      return {
        ok: false,
        reasonCode: 'NO_PATH',
        messageVi: `Chưa có nút hành lang công khai kết nối tới "${poi.nameVi}".`,
      };
    }

    const isCodedRoomLinked = Boolean(primaryRoom && primaryRoom.kind === 'coded_room');
    const zoneLabel = formatShortZoneLabel(graph.zoneMap.get(poi.zoneId), poi.zoneId);

    return {
      ok: true,
      endpoint: {
        id: isCodedRoomLinked && primaryRoom ? primaryRoom.id : poi.id,
        entityType: isCodedRoomLinked ? 'room' : 'poi',
        canonicalRoomId: primaryRoom?.id ?? ownedRoomIds[0] ?? null,
        linkedPoiId: poi.id,
        label: formatCompassSafeEndpointLabel(primaryRoom, poi, hasNorth),
        code: isCodedRoomLinked && primaryRoom ? primaryRoom.roomCode : null,
        zoneId: poi.zoneId,
        zoneLabel,
        category: mapPoiCategoryToRoomCategory(poi.category),
        candidateNodeIds,
        ownedRoomIds,
        isOpenSpaceOrIngress:
          poi.category === 'open_space' ||
          poi.category === 'entrance' ||
          poi.category === 'parking_entrance' ||
          poi.category === 'elevator' ||
          poi.category === 'event_checkin',
      },
    };
  }

  // 2. Check LogicalRoomGroup (e.g. "keangnam-f04-group-a05" or "A05")
  const compact = normalizeCompactCode(trimmed);
  const norm = normalizeSearchText(trimmed);
  const group = dataset.logicalGroups.find(
    (g) =>
      g.id === trimmed ||
      normalizeCompactCode(g.groupCode) === compact ||
      normalizeSearchText(g.nameVi) === norm ||
      normalizeSearchText(g.nameEn) === norm ||
      g.aliases.some((a) => normalizeSearchText(a) === norm),
  );
  if (group) {
    const candidateSet = new Set<string>();
    const ownedRoomIds: string[] = [];
    for (const rid of group.memberRoomIds) {
      const rm = graph.roomMap.get(rid);
      if (!rm || isRoomBlocked(rm)) continue;
      ownedRoomIds.push(rm.id);
      for (const nid of collectWalkableNodesForRoom(graph, rm.id)) {
        candidateSet.add(nid);
      }
    }

    const candidateNodeIds = [...candidateSet].sort();
    if (candidateNodeIds.length === 0) {
      return {
        ok: false,
        reasonCode: 'NO_PATH',
        messageVi: `Không tìm thấy lối đi công khai tới cụm phòng "${group.nameVi}".`,
      };
    }

    const zoneLabel = formatShortZoneLabel(graph.zoneMap.get(group.zoneId), group.zoneId);
    return {
      ok: true,
      endpoint: {
        id: group.id,
        entityType: 'group',
        canonicalRoomId: null,
        linkedPoiId: null,
        label: sanitizeInstructionCompassText(group.nameVi, hasNorth) || group.nameVi,
        code: group.groupCode,
        zoneId: group.zoneId,
        zoneLabel,
        category: 'hall',
        candidateNodeIds,
        ownedRoomIds,
        isOpenSpaceOrIngress: false,
      },
    };
  }

  // 3. Check SpatialRoom (by ID or roomCode)
  const room = findRoomByIdOrCode(dataset, trimmed);
  if (room) {
    if (room.kind === 'unmapped_area') {
      return {
        ok: false,
        reasonCode: 'UNMAPPED_ENDPOINT',
        messageVi:
          'Khu vực này chưa được xác định công năng trên sơ đồ gốc nên không hỗ trợ chỉ đường.',
      };
    }
    if (room.kind === 'building_core' || room.accessStatus === 'restricted') {
      return {
        ok: false,
        reasonCode: 'RESTRICTED_ENDPOINT',
        messageVi:
          'Khu vực lõi cứng / kỹ thuật bị hạn chế tiếp cận, không thể tạo tuyến đường tới đây.',
      };
    }
    if (room.verificationStatus === 'unverified') {
      return {
        ok: false,
        reasonCode: 'UNVERIFIED_ENDPOINT',
        messageVi:
          'Điểm này chưa được xác minh trên sơ đồ nên không hỗ trợ chỉ đường.',
      };
    }
    if (room.kind !== 'coded_room' && room.accessStatus === 'unknown') {
      return {
        ok: false,
        reasonCode: 'RESTRICTED_ENDPOINT',
        messageVi:
          'Khu vực này chưa xác minh quyền tiếp cận công khai, không thể tạo tuyến đường tới đây.',
      };
    }

    const candidateNodeIds = collectWalkableNodesForRoom(graph, room.id);
    if (candidateNodeIds.length === 0) {
      return {
        ok: false,
        reasonCode: 'NO_PATH',
        messageVi: `Chưa có lối đi công khai kết nối tới ${room.nameVi ?? room.roomCode ?? room.id}.`,
      };
    }

    const linkedPoi = room.linkedPoiId ? graph.poiMap.get(room.linkedPoiId) : undefined;
    const zoneLabel = formatShortZoneLabel(graph.zoneMap.get(room.zoneId), room.zoneId);

    return {
      ok: true,
      endpoint: {
        id: room.id,
        entityType: 'room',
        canonicalRoomId: room.id,
        linkedPoiId: linkedPoi?.id ?? null,
        label: formatCompassSafeEndpointLabel(room, undefined, hasNorth),
        code: room.roomCode,
        zoneId: room.zoneId,
        zoneLabel,
        category: room.category,
        candidateNodeIds,
        ownedRoomIds: [room.id],
        isOpenSpaceOrIngress:
          room.category === 'open_space' ||
          room.category === 'entrance' ||
          room.category === 'elevator',
      },
    };
  }

  // 4. Direct NavigationNode ID fallback
  const rawNode = dataset.navigation.nodes.find((n) => n.id === trimmed);
  if (rawNode) {
    if (rawNode.accessStatus === 'restricted') {
      return {
        ok: false,
        reasonCode: 'RESTRICTED_ENDPOINT',
        messageVi: 'Nút điều hướng thuộc khu vực hạn chế, không thể tạo tuyến đường.',
      };
    }
    if (rawNode.verificationStatus === 'unverified' || !graph.nodeMap.has(rawNode.id)) {
      return {
        ok: false,
        reasonCode: 'UNVERIFIED_ENDPOINT',
        messageVi: 'Nút điều hướng chưa được xác minh trên sơ đồ.',
      };
    }

    const owningRoom = rawNode.roomId ? graph.roomMap.get(rawNode.roomId) : undefined;
    const owningPoi = rawNode.poiId ? graph.poiMap.get(rawNode.poiId) : undefined;
    const zoneLabel = owningRoom
      ? formatShortZoneLabel(graph.zoneMap.get(owningRoom.zoneId), owningRoom.zoneId)
      : undefined;

    return {
      ok: true,
      endpoint: {
        id: rawNode.id,
        entityType: 'node',
        canonicalRoomId: owningRoom?.id ?? null,
        linkedPoiId: owningPoi?.id ?? null,
        label:
          sanitizeInstructionCompassText(
            rawNode.labelVi ?? owningPoi?.nameVi ?? owningRoom?.nameVi ?? rawNode.id,
            hasNorth,
          ) || rawNode.id,
        code: owningRoom?.roomCode ?? null,
        zoneId: owningRoom?.zoneId,
        zoneLabel,
        category: owningRoom?.category ?? 'unspecified',
        candidateNodeIds: [rawNode.id],
        ownedRoomIds: owningRoom ? [owningRoom.id] : [],
        isOpenSpaceOrIngress:
          rawNode.kind === 'portal_ingress' ||
          owningRoom?.category === 'open_space' ||
          owningRoom?.category === 'entrance' ||
          owningRoom?.category === 'elevator',
      },
    };
  }

  return {
    ok: false,
    reasonCode: 'ENDPOINT_NOT_FOUND',
    messageVi: `Không tìm thấy địa điểm "${trimmed}" trên sơ đồ ${dataset.floor.labelVi}.`,
  };
}

interface AStarPathResult {
  readonly nodeIds: readonly string[];
  readonly edgeIds: readonly string[];
  readonly totalCost: number;
}

/**
 * Deterministic multi-source, multi-target A* search with admissible Euclidean planar heuristic.
 * Forbids transiting through intermediate `coded_room` anchors to prevent classroom shortcuts.
 */
function runMultiEndpointAStar(
  graph: FilteredGraph,
  startNodeIds: readonly string[],
  goalNodeIds: readonly string[],
  allowedEndpointRoomIds: ReadonlySet<string>,
  blockedEdgeIds: ReadonlySet<string>,
): AStarPathResult | null {
  const goalSet = new Set(goalNodeIds);
  const goalPositions: Point2D[] = [];
  for (const gid of goalNodeIds) {
    const gNode = graph.nodeMap.get(gid);
    if (gNode) goalPositions.push(gNode.position);
  }
  if (goalPositions.length === 0) return null;

  const heuristic = (pos: Point2D): number => {
    let minD = Infinity;
    for (const gp of goalPositions) {
      const d = distance2D(pos, gp);
      if (d < minD) minD = d;
    }
    return minD * graph.heuristicScale;
  };

  const gScore = new Map<string, number>();
  const cameFromNode = new Map<string, string>();
  const cameFromEdge = new Map<string, string>();
  const closed = new Set<string>();
  const openHeap = new DeterministicMinHeap();

  for (const sid of startNodeIds) {
    const sNode = graph.nodeMap.get(sid);
    if (!sNode) continue;
    gScore.set(sid, 0);
    openHeap.push({
      nodeId: sid,
      gScore: 0,
      fScore: heuristic(sNode.position),
    });
  }

  while (openHeap.size > 0) {
    const current = openHeap.pop()!;
    if (closed.has(current.nodeId)) continue;

    if (goalSet.has(current.nodeId)) {
      const nodeIds: string[] = [];
      const edgeIds: string[] = [];
      let cursor: string | undefined = current.nodeId;
      while (cursor) {
        nodeIds.push(cursor);
        const prevEdge = cameFromEdge.get(cursor);
        if (prevEdge) edgeIds.push(prevEdge);
        cursor = cameFromNode.get(cursor);
      }
      nodeIds.reverse();
      edgeIds.reverse();
      return {
        nodeIds,
        edgeIds,
        totalCost: current.gScore,
      };
    }

    closed.add(current.nodeId);

    const neighbors = graph.adjacency.get(current.nodeId) ?? [];
    for (const adj of neighbors) {
      if (blockedEdgeIds.has(adj.edge.id)) continue;
      if (closed.has(adj.toNodeId)) continue;

      const nextNode = graph.nodeMap.get(adj.toNodeId);
      if (!nextNode) continue;

      // Never allow transiting through an intermediate coded_room or non-public room anchor (ZERO classroom-cutting!)
      if (
        !goalSet.has(nextNode.id) &&
        nextNode.kind === 'room_anchor' &&
        nextNode.roomId &&
        !allowedEndpointRoomIds.has(nextNode.roomId)
      ) {
        const nextRoom = graph.roomMap.get(nextNode.roomId);
        if (nextRoom && (nextRoom.kind === 'coded_room' || nextRoom.accessStatus !== 'public')) {
          continue;
        }
      }

      const tentativeG = current.gScore + adj.cost;
      const prevBestG = gScore.get(adj.toNodeId);
      if (prevBestG === undefined || tentativeG < prevBestG - 1e-9) {
        gScore.set(adj.toNodeId, tentativeG);
        cameFromNode.set(adj.toNodeId, current.nodeId);
        cameFromEdge.set(adj.toNodeId, adj.edge.id);
        openHeap.push({
          nodeId: adj.toNodeId,
          gScore: tentativeG,
          fScore: tentativeG + heuristic(nextNode.position),
        });
      }
    }
  }

  return null;
}

/**
 * Computes a deterministic, geometry-verified indoor pedestrian route over `dataset.navigation`.
 *
 * Anti-fabrication & Safety Guarantees:
 * - Traverses ONLY `traversableByDefault === true` and non-`unverified` edges, and non-`restricted`/non-`unverified` nodes.
 * - Post-validates EVERY path segment against blocking walls, structural columns, unmapped gray blocks,
 *   building cores, and intermediate coded rooms using `core/geometry/polygon.ts`.
 * - Multi-anchor POIs (e.g. `keangnam-f04-poi-restrooms-ab`) evaluate all public compartment anchors
 *   and select the globally lowest-cost valid route.
 * - `RouteResult.distanceMeters` is ALWAYS omitted (`undefined`) when `dataset.floor.hasMetricScale === false`.
 * - Instructions NEVER contain compass bearings (`Bắc`, `Nam`, `Đông`, `Tây`) when `dataset.floor.hasGeographicNorth === false`.
 * - Includes `REFERENCE_ROUTE_WARNING_TEXT` whenever any traversed node/edge is `'image-derived'`.
 * - NEVER invents a straight-line fallback when no verified/safe path exists.
 */
export function computeIndoorRoute(
  dataset: SpatialFloorDataset,
  startId: string,
  destinationId: string,
  options: ComputeIndoorRouteOptions = {},
): IndoorRouteComputation {
  const startRes = resolveNavigationEndpoint(dataset, startId, options);
  if (!startRes.ok) {
    return {
      ok: false,
      reasonCode: startRes.reasonCode,
      messageVi: startRes.messageVi,
      origin: null,
      destination: null,
    };
  }

  const destRes = resolveNavigationEndpoint(dataset, destinationId, options);
  if (!destRes.ok) {
    return {
      ok: false,
      reasonCode: destRes.reasonCode,
      messageVi: destRes.messageVi,
      origin: startRes.endpoint,
      destination: null,
    };
  }

  const origin = startRes.endpoint;
  const destination = destRes.endpoint;
  const graph = getFilteredGraph(dataset);

  const allowedEndpointRoomIds = new Set<string>([
    ...origin.ownedRoomIds,
    ...destination.ownedRoomIds,
  ]);

  // Check if start and destination share an identical candidate node (same room / same POI)
  const sharedNodeId = origin.candidateNodeIds.find((id) =>
    destination.candidateNodeIds.includes(id),
  );
  if (sharedNodeId) {
    const node = graph.nodeMap.get(sharedNodeId)!;
    const doorIsImageDerived = Boolean(
      node.doorId && graph.doorMap.get(node.doorId)?.verificationStatus === 'image-derived',
    );
    const isImageDerived = node.verificationStatus === 'image-derived' || doorIsImageDerived;
    const warnings = isImageDerived ? [REFERENCE_ROUTE_WARNING_TEXT] : [];
    const steps = generateTurnByTurnInstructions({
      dataset,
      pathNodes: [node],
      originLabel: origin.label,
      destinationLabel: destination.label,
      destinationIsOpenSpace: destination.isOpenSpaceOrIngress,
      excludedLandmarkRoomIds: allowedEndpointRoomIds,
      eventOverlayActive: options.eventOverlayActive ?? false,
    });

    const route: RouteResult = {
      floorId: dataset.floor.id,
      points: [node.position],
      verificationStatus: node.verificationStatus,
      instructions: steps.map((s) => s.instruction),
      warnings,
      nodeIds: [node.id],
      edgeIds: [],
    };

    return {
      ok: true,
      route,
      steps,
      origin,
      destination,
      totalPlanarCost: 0,
      usesImageDerivedSegments: isImageDerived,
      selectedStartNodeId: node.id,
      selectedDestinationNodeId: node.id,
    };
  }

  // Run A* with post-validation safety loop (if a poisoned edge causes a safety violation, blacklist and retry)
  const blockedEdgeIds = new Set<string>();
  const edgeMap = new Map<string, NavigationEdge>(
    dataset.navigation.edges.map((e) => [e.id, e]),
  );

  let foundPath: AStarPathResult | null = null;
  let foundPathNodes: NavigationNode[] = [];
  let hadSafetyRejection = false;
  const MAX_SAFETY_RETRIES = 16;

  for (let attempt = 0; attempt < MAX_SAFETY_RETRIES; attempt++) {
    const candidate = runMultiEndpointAStar(
      graph,
      origin.candidateNodeIds,
      destination.candidateNodeIds,
      allowedEndpointRoomIds,
      blockedEdgeIds,
    );

    if (!candidate) {
      foundPath = null;
      break;
    }

    const nodes = candidate.nodeIds
      .map((nid) => graph.nodeMap.get(nid))
      .filter((n): n is NavigationNode => Boolean(n));

    if (nodes.length !== candidate.nodeIds.length) {
      foundPath = null;
      break;
    }

    const safety = validatePathSafety(dataset, nodes, allowedEndpointRoomIds);
    if (safety.safe) {
      foundPath = candidate;
      foundPathNodes = nodes;
      break;
    }

    hadSafetyRejection = true;
    let newlyBlocked = 0;
    for (const v of safety.violations) {
      const offendingEdgeId = candidate.edgeIds[v.segmentIndex];
      if (offendingEdgeId && !blockedEdgeIds.has(offendingEdgeId)) {
        blockedEdgeIds.add(offendingEdgeId);
        newlyBlocked += 1;
      }
    }
    if (newlyBlocked === 0) {
      foundPath = null;
      break;
    }
  }

  if (!foundPath) {
    return {
      ok: false,
      reasonCode: hadSafetyRejection ? 'PATH_SAFETY_VIOLATION' : 'NO_PATH',
      messageVi: hadSafetyRejection
        ? 'Không tìm thấy tuyến đường an toàn qua hành lang công khai (tránh tường ngăn, lớp học khác và lõi kỹ thuật).'
        : `Không tìm thấy tuyến hành lang công khai kết nối từ ${origin.label} tới ${destination.label}.`,
      origin,
      destination,
    };
  }

  const traversedEdges = foundPath.edgeIds
    .map((eid) => edgeMap.get(eid))
    .filter((e): e is NavigationEdge => Boolean(e));

  const usesImageDerivedSegments =
    foundPathNodes.some(
      (n) =>
        n.verificationStatus === 'image-derived' ||
        Boolean(n.doorId && graph.doorMap.get(n.doorId)?.verificationStatus === 'image-derived'),
    ) ||
    traversedEdges.some(
      (e) =>
        e.verificationStatus === 'image-derived' ||
        Boolean(e.doorId && graph.doorMap.get(e.doorId)?.verificationStatus === 'image-derived'),
    );

  const verificationStatus: VerificationStatus = usesImageDerivedSegments
    ? 'image-derived'
    : 'confirmed';

  const warnings: string[] = [];
  if (usesImageDerivedSegments) {
    warnings.push(REFERENCE_ROUTE_WARNING_TEXT);
  }

  const steps = generateTurnByTurnInstructions({
    dataset,
    pathNodes: foundPathNodes,
    originLabel: origin.label,
    destinationLabel: destination.label,
    destinationIsOpenSpace: destination.isOpenSpaceOrIngress,
    excludedLandmarkRoomIds: allowedEndpointRoomIds,
    eventOverlayActive: options.eventOverlayActive ?? false,
  });

  // Strictly omit distanceMeters whenever floor.hasMetricScale === false!
  const verifiedDistanceMeters =
    dataset.floor.hasMetricScale &&
    typeof dataset.floor.coordinateSystem.metersPerUnit === 'number' &&
    Number.isFinite(dataset.floor.coordinateSystem.metersPerUnit) &&
    dataset.floor.coordinateSystem.metersPerUnit > 0
      ? foundPath.totalCost * dataset.floor.coordinateSystem.metersPerUnit
      : undefined;

  const route: RouteResult = {
    floorId: dataset.floor.id,
    points: foundPathNodes.map((n) => ({ x: n.position.x, y: n.position.y })),
    verificationStatus,
    instructions: steps.map((s) => s.instruction),
    ...(verifiedDistanceMeters !== undefined ? { distanceMeters: verifiedDistanceMeters } : {}),
    warnings,
    nodeIds: [...foundPath.nodeIds],
    edgeIds: [...foundPath.edgeIds],
  };

  return {
    ok: true,
    route,
    steps,
    origin,
    destination,
    totalPlanarCost: foundPath.totalCost,
    usesImageDerivedSegments,
    selectedStartNodeId: foundPath.nodeIds[0],
    selectedDestinationNodeId: foundPath.nodeIds[foundPath.nodeIds.length - 1],
  };
}

export interface ListRoutableEndpointsOptions {
  readonly eventOverlayActive?: boolean;
  readonly activeEventOverlayId?: string | null;
}

/**
 * Lists deduplicated, routable manual start/destination options for `RoutePanel`.
 * Default ingress POIs (Elevator C, 4MF Car Park) are marked `isSuggestedStart: true`.
 * Unmapped areas, building cores, and inactive event-only POIs are excluded.
 */
export function listRoutableEndpoints(
  dataset: SpatialFloorDataset,
  options: ListRoutableEndpointsOptions = {},
): RouteEndpointOption[] {
  const graph = getFilteredGraph(dataset);
  const eventOverlayActive = options.eventOverlayActive ?? false;
  const activeOverlayId = options.activeEventOverlayId ?? null;
  const defaultIngressIds = new Set(dataset.floor.defaultIngressPoiIds);

  const suggestedStarts: RouteEndpointOption[] = [];
  const otherPois: RouteEndpointOption[] = [];
  const codedRoomOptions: RouteEndpointOption[] = [];

  const coveredRoomIds = new Set<string>();

  // 1. POIs (excluding coded-room linked POIs like Library which unify onto E01 below)
  for (const poi of dataset.pois) {
    if (!poi.isPermanent) {
      if (!eventOverlayActive) continue;
      if (activeOverlayId && poi.eventOverlayId && poi.eventOverlayId !== activeOverlayId) {
        continue;
      }
    }
    if (poi.accessStatus === 'restricted' || poi.verificationStatus === 'unverified') {
      continue;
    }

    const linkedPrimaryRoom = poi.linkedRoomId ? graph.roomMap.get(poi.linkedRoomId) : undefined;
    if (linkedPrimaryRoom && linkedPrimaryRoom.kind === 'coded_room') {
      continue;
    }

    const resolved = resolveNavigationEndpoint(dataset, poi.id, options);
    if (!resolved.ok) continue;

    for (const rid of resolved.endpoint.ownedRoomIds) {
      coveredRoomIds.add(rid);
    }

    const opt: RouteEndpointOption = {
      id: poi.id,
      label: poi.nameVi,
      code: null,
      zoneLabel: formatShortZoneLabel(graph.zoneMap.get(poi.zoneId), poi.zoneId),
      category: mapPoiCategoryToRoomCategory(poi.category),
      isSuggestedStart: Boolean(poi.isDefaultIngress || defaultIngressIds.has(poi.id)),
    };

    if (opt.isSuggestedStart) {
      suggestedStarts.push(opt);
    } else {
      otherPois.push(opt);
    }
  }

  // 2. Logical Room Groups (e.g. Hội trường A05 -> A05-1 & A05-2)
  const logicalGroupOptions: RouteEndpointOption[] = [];
  for (const group of dataset.logicalGroups) {
    if (group.verificationStatus === 'unverified') continue;
    const resolved = resolveNavigationEndpoint(dataset, group.id, options);
    if (!resolved.ok) continue;

    logicalGroupOptions.push({
      id: group.id,
      label: group.nameVi,
      code: group.groupCode,
      zoneLabel: formatShortZoneLabel(graph.zoneMap.get(group.zoneId), group.zoneId),
      category: resolved.endpoint.category,
      isSuggestedStart: false,
    });
  }

  // 3. Coded rooms (including E01 Library) & standalone walkable functional spaces
  for (const room of dataset.rooms) {
    if (isRoomBlocked(room)) continue;
    if (coveredRoomIds.has(room.id)) continue;

    const nodes = collectWalkableNodesForRoom(graph, room.id);
    if (nodes.length === 0) continue;

    codedRoomOptions.push({
      id: room.id,
      label: room.nameVi ?? (room.roomCode ? `Phòng ${room.roomCode}` : room.id),
      code: room.roomCode,
      zoneLabel: formatShortZoneLabel(graph.zoneMap.get(room.zoneId), room.zoneId),
      category: room.category,
      isSuggestedStart: false,
    });
  }

  otherPois.sort((a, b) => a.label.localeCompare(b.label, 'vi'));
  logicalGroupOptions.sort((a, b) => (a.code ?? a.label).localeCompare(b.code ?? b.label, 'vi'));
  codedRoomOptions.sort((a, b) => {
    const keyA = a.code ?? a.label;
    const keyB = b.code ?? b.label;
    return keyA.localeCompare(keyB, 'vi');
  });

  return [...suggestedStarts, ...otherPois, ...logicalGroupOptions, ...codedRoomOptions];
}

function toEndpointOption(endpoint: ResolvedRouteEndpoint | null | undefined): RouteEndpointOption | null {
  if (!endpoint) return null;
  return {
    id: endpoint.id,
    label: endpoint.label,
    code: endpoint.code,
    zoneLabel: endpoint.zoneLabel,
    category: endpoint.category,
  };
}

/**
 * Maps an `IndoorRouteComputation | null` cleanly to `keangnam-ui`'s `RouteViewModel`.
 */
export function toRouteViewModel(
  result: IndoorRouteComputation | null,
  dataset: SpatialFloorDataset,
  fallbackEndpoints?: {
    readonly origin?: RouteEndpointOption | null;
    readonly destination?: RouteEndpointOption | null;
  },
): RouteViewModel {
  if (!result) {
    return {
      status: 'idle',
      origin: fallbackEndpoints?.origin ?? null,
      destination: fallbackEndpoints?.destination ?? null,
      steps: [],
      hasVerifiedMetricScale: dataset.floor.hasMetricScale,
      verifiedDistanceMeters: null,
    };
  }

  if (!result.ok) {
    return {
      status: 'unavailable',
      origin: toEndpointOption(result.origin) ?? fallbackEndpoints?.origin ?? null,
      destination: toEndpointOption(result.destination) ?? fallbackEndpoints?.destination ?? null,
      steps: [],
      unavailableReason: result.messageVi,
      hasVerifiedMetricScale: dataset.floor.hasMetricScale,
      verifiedDistanceMeters: null,
    };
  }

  const verifiedDistanceMeters =
    dataset.floor.hasMetricScale &&
    typeof result.route.distanceMeters === 'number' &&
    Number.isFinite(result.route.distanceMeters)
      ? result.route.distanceMeters
      : null;

  return {
    status: 'available',
    origin: toEndpointOption(result.origin),
    destination: toEndpointOption(result.destination),
    verificationStatus: result.route.verificationStatus,
    usesImageDerivedSegments: result.usesImageDerivedSegments,
    steps: result.steps.map((step) => ({
      id: step.id,
      instruction: step.instruction,
      landmark: step.landmark,
      direction: step.direction,
    })),
    warnings: result.route.warnings,
    hasVerifiedMetricScale: dataset.floor.hasMetricScale,
    verifiedDistanceMeters,
  };
}

export { computeIndoorRoute as findOptimalRoute };
