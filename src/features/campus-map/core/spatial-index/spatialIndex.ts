import {
  boundingBoxesOverlap,
  computeBoundingBox,
  distance2D,
  isPointInPolygon,
  pointInBoundingBox,
  segmentsIntersect,
} from '../geometry/polygon';
import type {
  BoundingBox2D,
  LogicalRoomGroup,
  NavigationNode,
  NavigationNodeKind,
  PoiCategory,
  Point2D,
  PointOfInterest,
  SpatialFloorDataset,
  SpatialRoom,
  SpatialRoomKind,
  SpatialZone,
} from '../types/spatial';

const KIND_PRIORITY: Readonly<Record<SpatialRoomKind, number>> = {
  coded_room: 0,
  functional_space: 1,
  unmapped_area: 2,
  building_core: 3,
};

function normalizeLookupToken(raw: string): string {
  return raw
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .replace(/[\s._-]+/g, '')
    .toUpperCase();
}

function polygonIntersectsRect(
  polygon: readonly Point2D[],
  rect: BoundingBox2D,
): boolean {
  for (const p of polygon) {
    if (pointInBoundingBox(p, rect)) return true;
  }

  const corners: readonly Point2D[] = [
    { x: rect.minX, y: rect.minY },
    { x: rect.maxX, y: rect.minY },
    { x: rect.maxX, y: rect.maxY },
    { x: rect.minX, y: rect.maxY },
  ];
  for (const c of corners) {
    if (isPointInPolygon(c, polygon, true)) return true;
  }

  for (let i = 0; i < polygon.length; i++) {
    const a1 = polygon[i];
    const a2 = polygon[(i + 1) % polygon.length];
    for (let k = 0; k < 4; k++) {
      const b1 = corners[k];
      const b2 = corners[(k + 1) % 4];
      if (segmentsIntersect(a1, a2, b1, b2)) {
        return true;
      }
    }
  }

  return false;
}

export interface QueryPointOptions {
  includeUnmapped?: boolean;
  includeCores?: boolean;
  includeBoundary?: boolean;
}

export interface QueryRectOptions {
  strictContainment?: boolean;
  kinds?: readonly SpatialRoomKind[];
}

export interface GetPoisOptions {
  /** Defaults to false so temporary event POIs (e.g. Check-in) are hidden in permanent campus mode. */
  includeEventOverlays?: boolean;
  eventOverlayId?: string;
  category?: PoiCategory;
}

export interface GetNearestNavNodeOptions {
  /** Excludes restricted and unverified nodes when true (default: true). */
  excludeRestricted?: boolean;
  maxDistance?: number;
  kinds?: readonly NavigationNodeKind[];
}

interface IndexedRoomEntry {
  room: SpatialRoom;
  bbox: BoundingBox2D;
}

export class SpatialIndex {
  private readonly dataset: SpatialFloorDataset;
  private readonly cellSize: number;
  private readonly cols: number;
  private readonly rows: number;
  private readonly grid: Map<number, IndexedRoomEntry[]>;
  private readonly roomEntries: IndexedRoomEntry[];
  private readonly roomById: Map<string, IndexedRoomEntry>;
  private readonly roomByNormalizedCode: Map<string, SpatialRoom>;
  private readonly groupByKey: Map<string, LogicalRoomGroup>;
  private readonly poiById: Map<string, PointOfInterest>;
  private readonly zoneEntries: { zone: SpatialZone; bbox: BoundingBox2D }[];
  private readonly walkableNodeIds: Set<string>;

  constructor(dataset: SpatialFloorDataset, cellSize = 250) {
    this.dataset = dataset;
    this.cellSize = Math.max(50, cellSize);
    this.cols = Math.max(1, Math.ceil(dataset.floor.coordinateSystem.width / this.cellSize));
    this.rows = Math.max(1, Math.ceil(dataset.floor.coordinateSystem.height / this.cellSize));
    this.grid = new Map();
    this.roomEntries = [];
    this.roomById = new Map();
    this.roomByNormalizedCode = new Map();
    this.groupByKey = new Map();
    this.poiById = new Map();
    this.zoneEntries = dataset.zones.map((zone) => ({
      zone,
      bbox: computeBoundingBox(zone.polygon),
    }));

    this.walkableNodeIds = new Set<string>();
    for (const edge of dataset.navigation.edges) {
      if (edge.traversableByDefault) {
        this.walkableNodeIds.add(edge.fromNodeId);
        this.walkableNodeIds.add(edge.toNodeId);
      }
    }

    for (const room of dataset.rooms) {
      const bbox = computeBoundingBox(room.polygon);
      const entry: IndexedRoomEntry = { room, bbox };
      this.roomEntries.push(entry);
      this.roomById.set(room.id, entry);

      if (room.roomCode) {
        this.roomByNormalizedCode.set(normalizeLookupToken(room.roomCode), room);
        // Preserve exact uppercase lookup as well (e.g. "A05-1" vs "A051")
        this.roomByNormalizedCode.set(room.roomCode.trim().toUpperCase(), room);
      }

      if (room.kind === 'coded_room') {
        for (const alias of room.aliases) {
          const upper = alias.trim().toUpperCase();
          // Do not overwrite direct room codes or shared group aliases like "A05"
          if (!this.roomByNormalizedCode.has(upper) && upper !== 'A05') {
            this.roomByNormalizedCode.set(upper, room);
          }
          const norm = normalizeLookupToken(alias);
          if (!this.roomByNormalizedCode.has(norm) && norm !== 'A05') {
            this.roomByNormalizedCode.set(norm, room);
          }
        }
      }

      const c0 = this.clampCol(Math.floor(bbox.minX / this.cellSize));
      const c1 = this.clampCol(Math.floor(bbox.maxX / this.cellSize));
      const r0 = this.clampRow(Math.floor(bbox.minY / this.cellSize));
      const r1 = this.clampRow(Math.floor(bbox.maxY / this.cellSize));

      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          const cellKey = r * this.cols + c;
          const bucket = this.grid.get(cellKey);
          if (bucket) {
            bucket.push(entry);
          } else {
            this.grid.set(cellKey, [entry]);
          }
        }
      }
    }

    for (const group of dataset.logicalGroups) {
      this.groupByKey.set(group.id, group);
      this.groupByKey.set(group.id.toUpperCase(), group);
      this.groupByKey.set(group.groupCode.toUpperCase(), group);
      this.groupByKey.set(normalizeLookupToken(group.groupCode), group);
      this.groupByKey.set(normalizeLookupToken(group.nameVi), group);
      this.groupByKey.set(normalizeLookupToken(group.nameEn), group);
      for (const alias of group.aliases) {
        this.groupByKey.set(alias.trim().toUpperCase(), group);
        this.groupByKey.set(normalizeLookupToken(alias), group);
      }
    }

    for (const poi of dataset.pois) {
      this.poiById.set(poi.id, poi);
    }
  }

  private clampCol(col: number): number {
    return Math.max(0, Math.min(this.cols - 1, col));
  }

  private clampRow(row: number): number {
    return Math.max(0, Math.min(this.rows - 1, row));
  }

  queryPoint(x: number, y: number, options: QueryPointOptions = {}): SpatialRoom[] {
    const includeUnmapped = options.includeUnmapped ?? true;
    const includeCores = options.includeCores ?? true;
    const includeBoundary = options.includeBoundary ?? true;

    const pt: Point2D = { x, y };
    if (
      x < 0 ||
      y < 0 ||
      x > this.dataset.floor.coordinateSystem.width ||
      y > this.dataset.floor.coordinateSystem.height
    ) {
      return [];
    }

    const col = this.clampCol(Math.floor(x / this.cellSize));
    const row = this.clampRow(Math.floor(y / this.cellSize));
    const bucket = this.grid.get(row * this.cols + col);
    if (!bucket || bucket.length === 0) return [];

    const hits: SpatialRoom[] = [];
    for (const entry of bucket) {
      const { room, bbox } = entry;
      if (!includeUnmapped && room.kind === 'unmapped_area') continue;
      if (!includeCores && room.kind === 'building_core') continue;
      if (!pointInBoundingBox(pt, bbox, 1e-3)) continue;
      if (isPointInPolygon(pt, room.polygon, includeBoundary)) {
        hits.push(room);
      }
    }

    hits.sort((a, b) => KIND_PRIORITY[a.kind] - KIND_PRIORITY[b.kind]);
    return hits;
  }

  queryZoneAtPoint(x: number, y: number): SpatialZone | undefined {
    const pt: Point2D = { x, y };
    for (const { zone, bbox } of this.zoneEntries) {
      if (pointInBoundingBox(pt, bbox, 1e-3) && isPointInPolygon(pt, zone.polygon, true)) {
        return zone;
      }
    }
    return undefined;
  }

  queryRect(bbox: BoundingBox2D, options: QueryRectOptions = {}): SpatialRoom[] {
    const strictContainment = options.strictContainment ?? false;
    const allowedKinds = options.kinds ? new Set(options.kinds) : null;

    const normalizedBox: BoundingBox2D = {
      minX: Math.min(bbox.minX, bbox.maxX),
      minY: Math.min(bbox.minY, bbox.maxY),
      maxX: Math.max(bbox.minX, bbox.maxX),
      maxY: Math.max(bbox.minY, bbox.maxY),
    };

    const c0 = this.clampCol(Math.floor(normalizedBox.minX / this.cellSize));
    const c1 = this.clampCol(Math.floor(normalizedBox.maxX / this.cellSize));
    const r0 = this.clampRow(Math.floor(normalizedBox.minY / this.cellSize));
    const r1 = this.clampRow(Math.floor(normalizedBox.maxY / this.cellSize));

    const visitedIds = new Set<string>();
    const results: SpatialRoom[] = [];

    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const bucket = this.grid.get(r * this.cols + c);
        if (!bucket) continue;
        for (const entry of bucket) {
          const { room } = entry;
          if (visitedIds.has(room.id)) continue;
          visitedIds.add(room.id);

          if (allowedKinds && !allowedKinds.has(room.kind)) continue;
          if (!boundingBoxesOverlap(entry.bbox, normalizedBox)) continue;

          if (strictContainment) {
            const fullyInside =
              entry.bbox.minX >= normalizedBox.minX &&
              entry.bbox.maxX <= normalizedBox.maxX &&
              entry.bbox.minY >= normalizedBox.minY &&
              entry.bbox.maxY <= normalizedBox.maxY;
            if (fullyInside) {
              results.push(room);
            }
          } else if (polygonIntersectsRect(room.polygon, normalizedBox)) {
            results.push(room);
          }
        }
      }
    }

    results.sort((a, b) => KIND_PRIORITY[a.kind] - KIND_PRIORITY[b.kind]);
    return results;
  }

  getRoomById(id: string): SpatialRoom | undefined {
    return this.roomById.get(id)?.room;
  }

  getRoomBounds(id: string): BoundingBox2D | undefined {
    return this.roomById.get(id)?.bbox;
  }

  getRoomByCode(code: string): SpatialRoom | undefined {
    if (!code || !code.trim()) return undefined;
    const trimmedUpper = code.trim().toUpperCase();
    return (
      this.roomByNormalizedCode.get(trimmedUpper) ??
      this.roomByNormalizedCode.get(normalizeLookupToken(code))
    );
  }

  getAllCodedRooms(): SpatialRoom[] {
    return this.roomEntries
      .filter((e) => e.room.kind === 'coded_room')
      .map((e) => e.room);
  }

  getLogicalGroup(idOrCode: string): LogicalRoomGroup | undefined {
    if (!idOrCode || !idOrCode.trim()) return undefined;
    return (
      this.groupByKey.get(idOrCode.trim()) ??
      this.groupByKey.get(idOrCode.trim().toUpperCase()) ??
      this.groupByKey.get(normalizeLookupToken(idOrCode))
    );
  }

  getLogicalGroupRooms(idOrCode: string): SpatialRoom[] {
    const group = this.getLogicalGroup(idOrCode);
    if (!group) return [];
    const rooms: SpatialRoom[] = [];
    for (const rid of group.memberRoomIds) {
      const room = this.getRoomById(rid);
      if (room) rooms.push(room);
    }
    return rooms;
  }

  getPOIs(options: GetPoisOptions = {}): PointOfInterest[] {
    const includeEvents =
      options.includeEventOverlays ?? Boolean(options.eventOverlayId);
    return this.dataset.pois.filter((poi) => {
      if (options.category && poi.category !== options.category) return false;
      if (poi.isPermanent) return true;
      if (!includeEvents) return false;
      if (options.eventOverlayId && poi.eventOverlayId !== options.eventOverlayId) {
        return false;
      }
      return true;
    });
  }

  getPOIById(id: string): PointOfInterest | undefined {
    return this.poiById.get(id);
  }

  getNearestNavNode(
    point: Point2D,
    options: GetNearestNavNodeOptions = {},
  ): NavigationNode | undefined {
    const excludeRestricted = options.excludeRestricted ?? true;
    const maxDist = options.maxDistance ?? Infinity;
    const allowedKinds = options.kinds ? new Set(options.kinds) : null;

    let bestNode: NavigationNode | undefined;
    let bestDist = Infinity;

    for (const node of this.dataset.navigation.nodes) {
      if (allowedKinds && !allowedKinds.has(node.kind)) continue;
      if (excludeRestricted) {
        if (node.accessStatus === 'restricted' || node.verificationStatus === 'unverified') {
          continue;
        }
        if (this.walkableNodeIds.size > 0 && !this.walkableNodeIds.has(node.id)) {
          continue;
        }
      }
      const d = distance2D(point, node.position);
      if (d <= maxDist && d < bestDist) {
        bestDist = d;
        bestNode = node;
      }
    }

    return bestNode;
  }

  getNavNodeForRoom(roomIdOrCode: string): NavigationNode | undefined {
    const room = this.getRoomById(roomIdOrCode) ?? this.getRoomByCode(roomIdOrCode);
    if (!room) return undefined;

    for (const node of this.dataset.navigation.nodes) {
      if (node.roomId === room.id && this.walkableNodeIds.has(node.id)) {
        return node;
      }
    }

    return this.getNearestNavNode(room.labelPosition);
  }
}

export function createSpatialIndex(
  dataset: SpatialFloorDataset,
  cellSize = 250,
): SpatialIndex {
  return new SpatialIndex(dataset, cellSize);
}
