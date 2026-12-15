import {
  boundingBoxesOverlap,
  computeBoundingBox,
  DEFAULT_INTERIOR_OVERLAP_EPSILON,
  pointToSegmentDistance,
  segmentEntersPolygonInterior,
  segmentProperIntersectionPoint,
} from '../geometry/polygon';
import type {
  BoundingBox2D,
  NavigationNode,
  Point2D,
  SpatialDoor,
  SpatialFloorDataset,
  SpatialRoom,
  SpatialWall,
} from '../types/spatial';

export type PathSafetyViolationKind =
  | 'enters_unmapped_or_core'
  | 'cuts_through_coded_room'
  | 'crosses_blocking_wall'
  | 'crosses_structural_column'
  | 'pierces_room_boundary';

export interface PathSafetyViolation {
  readonly kind: PathSafetyViolationKind;
  readonly segmentIndex: number;
  readonly fromNodeId: string;
  readonly toNodeId: string;
  readonly obstacleId: string;
  readonly message: string;
}

export interface PathSafetyValidationResult {
  readonly safe: boolean;
  readonly violations: readonly PathSafetyViolation[];
}

interface IndexedPolygonObstacle {
  readonly id: string;
  readonly kind: SpatialRoom['kind'];
  readonly polygon: readonly Point2D[];
  readonly bbox: BoundingBox2D;
}

interface IndexedWallObstacle {
  readonly wall: SpatialWall;
  readonly bbox: BoundingBox2D;
  readonly columnBBox?: BoundingBox2D;
}

interface GeometrySafetyContext {
  readonly traversableDoors: readonly SpatialDoor[];
  readonly hardObstacles: readonly IndexedPolygonObstacle[];
  readonly codedRooms: readonly IndexedPolygonObstacle[];
  readonly allRooms: readonly IndexedPolygonObstacle[];
  readonly blockingWalls: readonly IndexedWallObstacle[];
}

const safetyContextCache = new WeakMap<SpatialFloorDataset, GeometrySafetyContext>();

function buildGeometrySafetyContext(dataset: SpatialFloorDataset): GeometrySafetyContext {
  const traversableDoors = dataset.doors.filter(
    (d) =>
      d.traversable &&
      d.accessStatus !== 'restricted' &&
      d.verificationStatus !== 'unverified',
  );

  const hardObstacles: IndexedPolygonObstacle[] = [];
  const codedRooms: IndexedPolygonObstacle[] = [];
  const allRooms: IndexedPolygonObstacle[] = [];

  for (const room of dataset.rooms) {
    const indexed: IndexedPolygonObstacle = {
      id: room.id,
      kind: room.kind,
      polygon: room.polygon,
      bbox: computeBoundingBox(room.polygon),
    };
    allRooms.push(indexed);

    if (
      room.kind === 'unmapped_area' ||
      room.kind === 'building_core' ||
      room.accessStatus === 'restricted' ||
      room.verificationStatus === 'unverified'
    ) {
      hardObstacles.push(indexed);
    } else if (room.kind === 'coded_room') {
      codedRooms.push(indexed);
    }
  }

  const blockingWalls: IndexedWallObstacle[] = [];
  for (const wall of dataset.walls) {
    if (!wall.blocksNavigation) continue;
    blockingWalls.push({
      wall,
      bbox: computeBoundingBox(wall.points),
      columnBBox: wall.polygon ? computeBoundingBox(wall.polygon) : undefined,
    });
  }

  return {
    traversableDoors,
    hardObstacles,
    codedRooms,
    allRooms,
    blockingWalls,
  };
}

function getSafetyContext(dataset: SpatialFloorDataset): GeometrySafetyContext {
  const cached = safetyContextCache.get(dataset);
  if (cached) return cached;
  const built = buildGeometrySafetyContext(dataset);
  safetyContextCache.set(dataset, built);
  return built;
}

function isNearTraversableDoor(
  point: Point2D,
  traversableDoors: readonly SpatialDoor[],
  extraTolerance = 15,
): boolean {
  for (const door of traversableDoors) {
    const allowance = Math.max(door.width * 0.5 + extraTolerance, 25);
    const segDist = pointToSegmentDistance(point, door.segment.start, door.segment.end);
    const posDist = Math.hypot(point.x - door.position.x, point.y - door.position.y);
    if (segDist <= allowance || posDist <= allowance) {
      return true;
    }
  }
  return false;
}

/**
 * Validates a single directed/undirected segment `(fromNode -> toNode)` against:
 * 1. `unmapped_area`, `building_core`, and restricted/unverified enclosures
 * 2. Intermediate `coded_room` polygons (zero classroom-cutting!)
 * 3. `dataset.walls` with `blocksNavigation === true` (outside traversable doors) and structural columns
 * 4. Room polygon boundaries outside traversable doors
 */
export function validateRouteSegmentSafety(
  dataset: SpatialFloorDataset,
  fromNode: NavigationNode,
  toNode: NavigationNode,
  allowedEndpointRoomIds: ReadonlySet<string>,
  segmentIndex = 0,
): PathSafetyViolation[] {
  const ctx = getSafetyContext(dataset);
  const pA = fromNode.position;
  const pB = toNode.position;
  const segBBox = computeBoundingBox([pA, pB]);
  const violations: PathSafetyViolation[] = [];

  // 1. Forbidden hard obstacles: unmapped gray blocks, building cores, restricted/unverified areas
  for (const obs of ctx.hardObstacles) {
    if (!boundingBoxesOverlap(segBBox, obs.bbox, -DEFAULT_INTERIOR_OVERLAP_EPSILON)) {
      continue;
    }
    if (segmentEntersPolygonInterior(pA, pB, obs.polygon, DEFAULT_INTERIOR_OVERLAP_EPSILON)) {
      violations.push({
        kind: 'enters_unmapped_or_core',
        segmentIndex,
        fromNodeId: fromNode.id,
        toNodeId: toNode.id,
        obstacleId: obs.id,
        message: `Segment (${fromNode.id} -> ${toNode.id}) enters forbidden ${obs.kind} "${obs.id}".`,
      });
    }
  }

  // 2. Intermediate coded_room check: never shortcut through unrelated classrooms
  for (const cRoom of ctx.codedRooms) {
    if (allowedEndpointRoomIds.has(cRoom.id)) continue;
    if (!boundingBoxesOverlap(segBBox, cRoom.bbox, -DEFAULT_INTERIOR_OVERLAP_EPSILON)) {
      continue;
    }
    if (segmentEntersPolygonInterior(pA, pB, cRoom.polygon, DEFAULT_INTERIOR_OVERLAP_EPSILON)) {
      violations.push({
        kind: 'cuts_through_coded_room',
        segmentIndex,
        fromNodeId: fromNode.id,
        toNodeId: toNode.id,
        obstacleId: cRoom.id,
        message: `Segment (${fromNode.id} -> ${toNode.id}) cuts through coded room "${cRoom.id}".`,
      });
    }
  }

  // 3. Blocking walls & structural columns
  for (const item of ctx.blockingWalls) {
    if (boundingBoxesOverlap(segBBox, item.bbox, 1)) {
      const pts = item.wall.points;
      for (let i = 0; i < pts.length - 1; i++) {
        const hit = segmentProperIntersectionPoint(pA, pB, pts[i], pts[i + 1], 0.25);
        if (hit && !isNearTraversableDoor(hit, ctx.traversableDoors)) {
          violations.push({
            kind: 'crosses_blocking_wall',
            segmentIndex,
            fromNodeId: fromNode.id,
            toNodeId: toNode.id,
            obstacleId: item.wall.id,
            message: `Segment (${fromNode.id} -> ${toNode.id}) crosses blocking wall "${item.wall.id}".`,
          });
          break;
        }
      }
    }

    if (
      item.wall.polygon &&
      item.columnBBox &&
      boundingBoxesOverlap(segBBox, item.columnBBox, -DEFAULT_INTERIOR_OVERLAP_EPSILON) &&
      segmentEntersPolygonInterior(
        pA,
        pB,
        item.wall.polygon,
        DEFAULT_INTERIOR_OVERLAP_EPSILON,
      )
    ) {
      violations.push({
        kind: 'crosses_structural_column',
        segmentIndex,
        fromNodeId: fromNode.id,
        toNodeId: toNode.id,
        obstacleId: item.wall.id,
        message: `Segment (${fromNode.id} -> ${toNode.id}) intersects structural column "${item.wall.id}".`,
      });
    }
  }

  // 4. Room polygon boundaries outside traversable door openings
  for (const room of ctx.allRooms) {
    if (!boundingBoxesOverlap(segBBox, room.bbox, 1)) continue;
    const poly = room.polygon;
    for (let i = 0; i < poly.length; i++) {
      const hit = segmentProperIntersectionPoint(
        pA,
        pB,
        poly[i],
        poly[(i + 1) % poly.length],
        0.25,
      );
      if (hit && !isNearTraversableDoor(hit, ctx.traversableDoors)) {
        violations.push({
          kind: 'pierces_room_boundary',
          segmentIndex,
          fromNodeId: fromNode.id,
          toNodeId: toNode.id,
          obstacleId: room.id,
          message: `Segment (${fromNode.id} -> ${toNode.id}) pierces boundary of "${room.id}" outside any traversable door.`,
        });
        break;
      }
    }
  }

  return violations;
}

/**
 * Post-validates an entire ordered sequence of path nodes to guarantee zero wall-crossing,
 * zero classroom-cutting, and zero unmapped/core transit.
 */
export function validatePathSafety(
  dataset: SpatialFloorDataset,
  pathNodes: readonly NavigationNode[],
  allowedEndpointRoomIds: ReadonlySet<string>,
): PathSafetyValidationResult {
  const violations: PathSafetyViolation[] = [];
  for (let i = 0; i < pathNodes.length - 1; i++) {
    const segViolations = validateRouteSegmentSafety(
      dataset,
      pathNodes[i],
      pathNodes[i + 1],
      allowedEndpointRoomIds,
      i,
    );
    if (segViolations.length > 0) {
      violations.push(...segViolations);
    }
  }
  return {
    safe: violations.length === 0,
    violations,
  };
}
