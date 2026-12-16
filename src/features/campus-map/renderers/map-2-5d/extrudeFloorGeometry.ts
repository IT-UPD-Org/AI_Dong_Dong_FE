import * as THREE from 'three';
import { distance2D } from '../../core/geometry/polygon';
import type {
  EventOverlay,
  Point2D,
  RouteResult,
  SpatialDoor,
  SpatialFloor,
  SpatialFloorDataset,
  SpatialRoom,
  SpatialRoomKind,
  SpatialWall,
} from '../../core/types/spatial';
import {
  getKeangnamThemeTokens,
  type KeangnamThemeTokens,
} from '../../keangnam-ui/tokens';
import type { ThemeMode } from '../../keangnam-ui/types';
import type {
  CanonicalToWorldTransform,
  DisposalStats,
  EventTemporaryZoneMeshRecord,
  ExtrudedFloorSceneData,
  ExtrudedSceneMetrics,
  RoomMeshRecord,
  SceneVisualState,
  WorldPoint3D,
} from './types';

/**
 * Representational architectural heights (world units; 1 world unit = 50 canonical units).
 * Strictly low-profile so interiors, doorway openings, and room labels stay completely unobstructed.
 */
export const ARCHITECTURAL_ELEVATIONS = {
  floorSlabBaseY: -0.65,
  floorSlabHeight: 0.65,
  corridorBaseY: 0.005,
  corridorHeight: 0.03,
  roomBaseY: 0.04,
  codedRoomHeight: 0.11,
  functionalSpaceHeight: 0.13,
  unmappedAreaHeight: 0.22,
  buildingCoreHeight: 0.96,
  selectedLiftY: 0.11,
  hoveredLiftY: 0.04,
  highlightedLiftY: 0.055,
  decorativeArcOffsetY: 0.03,
  doorThresholdBaseY: 0.155,
  doorThresholdHeight: 0.025,
  wallBaseY: 0.04,
  exteriorWallHeight: 1.38,
  coreWallHeight: 1.18,
  partitionWallHeight: 0.92,
  columnHeight: 1.32,
  dashedPartitionBaseY: 0.16,
  dashedPartitionCurbHeight: 0.13,
  eventCheckinBaseY: 0.165,
  eventCheckinHeight: 0.15,
  routeHaloY: 0.3,
  routeRibbonY: 0.36,
  routeMarkerY: 0.4,
} as const;

interface Architectural25DPalette {
  readonly floorOutline: string;
  readonly corridorFill: string;
  readonly wallTop: string;
  readonly wallSide: string;
  readonly wallExteriorTop: string;
  readonly wallExteriorSide: string;
  readonly coreWallTop: string;
  readonly coreWallSide: string;
  readonly columnTop: string;
  readonly columnSide: string;
  readonly wallEdges: string;
  readonly wallEdgesOpacity: number;
  readonly dropShadow: string;
  readonly dropShadowOpacity: number;
}

function getArchitectural25DPalette(
  themeMode: ThemeMode,
  tokens: KeangnamThemeTokens,
): Architectural25DPalette {
  if (themeMode === 'dark') {
    return {
      floorOutline: '#64748B',
      corridorFill: '#0F172A',
      wallTop: tokens.map.wallExtrusionTop,
      wallSide: tokens.map.wallExtrusionSide,
      wallExteriorTop: '#64748B',
      wallExteriorSide: '#334155',
      coreWallTop: '#3F516B',
      coreWallSide: '#263449',
      columnTop: '#64748B',
      columnSide: '#3B4D66',
      wallEdges: '#94A3B8',
      wallEdgesOpacity: 0.34,
      dropShadow: '#020617',
      dropShadowOpacity: 0.45,
    };
  }

  return {
    floorOutline: '#94A3B8',
    corridorFill: '#EAF0F6',
    wallTop: tokens.map.wallExtrusionTop,
    wallSide: tokens.map.wallExtrusionSide,
    wallExteriorTop: '#F1F5F9',
    wallExteriorSide: '#CBD5E1',
    coreWallTop: '#E2E8F0',
    coreWallSide: '#CBD5E1',
    columnTop: '#E2E8F0',
    columnSide: '#CBD5E1',
    wallEdges: '#94A3B8',
    wallEdgesOpacity: 0.42,
    dropShadow: '#64748B',
    dropShadowOpacity: 0.12,
  };
}

/**
 * Creates the deterministic canonical -> 3D world transform anchored at `floor.bounds` center
 * with linear divisor `floor.coordinateSystem.rendererWorldDivisor` (50.0).
 */
export function createCanonicalToWorldTransform(
  floor: SpatialFloor,
): CanonicalToWorldTransform {
  const divisor =
    floor.coordinateSystem.rendererWorldDivisor > 0
      ? floor.coordinateSystem.rendererWorldDivisor
      : 50;
  const centerX = (floor.bounds.minX + floor.bounds.maxX) * 0.5;
  const centerY = (floor.bounds.minY + floor.bounds.maxY) * 0.5;

  const minX = (floor.bounds.minX - centerX) / divisor;
  const maxX = (floor.bounds.maxX - centerX) / divisor;
  const minZ = (floor.bounds.minY - centerY) / divisor;
  const maxZ = (floor.bounds.maxY - centerY) / divisor;

  return {
    centerX,
    centerY,
    divisor,
    worldBounds: {
      minX,
      maxX,
      minZ,
      maxZ,
      width: maxX - minX,
      depth: maxZ - minZ,
    },
  };
}

/**
 * Projects a canonical 2D point (+X right/east, +Y down/south) into Three.js world coordinates:
 * `worldX = (x - cx) / divisor`, `worldZ = (y - cy) / divisor`, `worldY = elevation`.
 * Zero mirroring relative to 2D.
 */
export function canonicalToWorld(
  point: Point2D,
  transform: CanonicalToWorldTransform,
  elevation = 0,
): WorldPoint3D {
  return {
    x: (point.x - transform.centerX) / transform.divisor,
    y: elevation,
    z: (point.y - transform.centerY) / transform.divisor,
  };
}

export function canonicalToWorldVector3(
  point: Point2D,
  transform: CanonicalToWorldTransform,
  elevation = 0,
): THREE.Vector3 {
  return new THREE.Vector3(
    (point.x - transform.centerX) / transform.divisor,
    elevation,
    (point.y - transform.centerY) / transform.divisor,
  );
}

/**
 * Exact inverse of `canonicalToWorld` from Three.js XZ plane back to canonical (X, Y).
 */
export function worldToCanonical(
  worldX: number,
  worldZ: number,
  transform: CanonicalToWorldTransform,
): Point2D {
  return {
    x: worldX * transform.divisor + transform.centerX,
    y: worldZ * transform.divisor + transform.centerY,
  };
}

/**
 * Removes near-duplicate consecutive points and strictly collinear intermediate vertices
 * (e.g. T-junction split nodes along straight walls) before feeding to Three.js earcut,
 * preventing zero-area sliver triangles while preserving the exact geometric footprint.
 */
function sanitizePolygonRing(polygon: readonly Point2D[], eps = 1e-3): Point2D[] {
  const deduped: Point2D[] = [];
  for (const pt of polygon) {
    if (!Number.isFinite(pt.x) || !Number.isFinite(pt.y)) continue;
    const prev = deduped[deduped.length - 1];
    if (!prev || distance2D(prev, pt) > eps) {
      deduped.push(pt);
    }
  }
  while (
    deduped.length > 1 &&
    distance2D(deduped[0], deduped[deduped.length - 1]) <= eps
  ) {
    deduped.pop();
  }
  if (deduped.length < 3) return deduped;

  // Strip strictly collinear intermediate vertices (perpendicular deviation <= 0.05 canonical units = 0.001 world units)
  const simplified: Point2D[] = [];
  const n = deduped.length;
  for (let i = 0; i < n; i++) {
    const prev = deduped[(i - 1 + n) % n];
    const curr = deduped[i];
    const next = deduped[(i + 1) % n];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const baseLen = Math.hypot(dx, dy);
    if (baseLen <= eps) continue;
    const cross = Math.abs((curr.x - prev.x) * dy - (curr.y - prev.y) * dx);
    const perpDist = cross / baseLen;
    if (perpDist > 0.05) {
      simplified.push(curr);
    }
  }

  return simplified.length >= 3 ? simplified : deduped;
}

/**
 * Builds an extruded Three.js `BufferGeometry` from a canonical 2D polygon with ZERO Y/Z mirroring.
 *
 * Math proof:
 *   Shape vertex `(sx, sy) = (+worldX, -worldZ)`.
 *   `ExtrudeGeometry` extrudes along `+Z_local ∈ [0, height]`.
 *   `rotateX(-Math.PI / 2)` maps `(sx, sy, z_local) -> (sx, +z_local, -sy) = (+worldX, +z_local, +worldZ)`.
 *   Ensuring CCW contour in `(sx, sy)` guarantees outward-facing side normals and `+Y` top-cap normal.
 */
export function createExtrudedPolygonGeometry(
  polygon: readonly Point2D[],
  baseY: number,
  height: number,
  transform: CanonicalToWorldTransform,
): THREE.BufferGeometry {
  const ring = sanitizePolygonRing(polygon);
  if (ring.length < 3) {
    return new THREE.BufferGeometry();
  }

  const shapePts: THREE.Vector2[] = ring.map((pt) => {
    const w = canonicalToWorld(pt, transform, 0);
    return new THREE.Vector2(w.x, -w.z);
  });

  if (THREE.ShapeUtils.isClockWise(shapePts)) {
    shapePts.reverse();
  }

  const shape = new THREE.Shape(shapePts);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: false,
    curveSegments: 1,
    steps: 1,
  });

  geometry.rotateX(-Math.PI / 2);
  if (baseY !== 0) {
    geometry.translate(0, baseY, 0);
  }
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();

  return geometry;
}

/**
 * Builds an extruded closed-polygon geometry from world-space XZ vertices directly.
 */
function createExtrudedWorldXZPolygon(
  worldRing: readonly { x: number; z: number }[],
  baseY: number,
  height: number,
): THREE.BufferGeometry {
  if (worldRing.length < 3) return new THREE.BufferGeometry();

  const shapePts = worldRing.map((pt) => new THREE.Vector2(pt.x, -pt.z));
  if (THREE.ShapeUtils.isClockWise(shapePts)) {
    shapePts.reverse();
  }

  const shape = new THREE.Shape(shapePts);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: false,
    curveSegments: 1,
    steps: 1,
  });

  geometry.rotateX(-Math.PI / 2);
  if (baseY !== 0) {
    geometry.translate(0, baseY, 0);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Builds a clean non-indexed outline loop at the top perimeter of a canonical polygon.
 */
function createPolygonTopOutlineGeometry(
  polygon: readonly Point2D[],
  elevationY: number,
  transform: CanonicalToWorldTransform,
): THREE.BufferGeometry {
  const ring = sanitizePolygonRing(polygon);
  if (ring.length < 2) return new THREE.BufferGeometry();

  const positions = new Float32Array(ring.length * 2 * 3);
  let offset = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = canonicalToWorld(ring[i], transform, elevationY);
    const b = canonicalToWorld(ring[(i + 1) % ring.length], transform, elevationY);
    positions[offset++] = a.x;
    positions[offset++] = a.y;
    positions[offset++] = a.z;
    positions[offset++] = b.x;
    positions[offset++] = b.y;
    positions[offset++] = b.z;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  return geo;
}

/**
 * Merges multiple non-indexed `BufferGeometry` instances into one contiguous `BufferGeometry`,
 * collapsing material group 0 (caps) and material group 1 (sides) into 2 draw calls total.
 * Disposes all input source geometries automatically.
 */
export function mergeExtrudedGeometries(
  geometries: readonly THREE.BufferGeometry[],
  preserveMaterialGroups = false,
): THREE.BufferGeometry {
  const valid = geometries.filter((g) => {
    const pos = g.getAttribute('position');
    return pos !== undefined && pos.count > 0;
  });

  if (valid.length === 0) {
    for (const g of geometries) g.dispose();
    return new THREE.BufferGeometry();
  }

  if (!preserveMaterialGroups) {
    let totalVertices = 0;
    for (const g of valid) {
      totalVertices += g.getAttribute('position').count;
    }

    const positions = new Float32Array(totalVertices * 3);
    const normals = new Float32Array(totalVertices * 3);
    let vertexCursor = 0;

    for (const g of valid) {
      const nonIndexed = g.index ? g.toNonIndexed() : g;
      const posAttr = nonIndexed.getAttribute('position');
      const normAttr = nonIndexed.getAttribute('normal');
      const count = posAttr.count;

      for (let i = 0; i < count; i++) {
        const dst = (vertexCursor + i) * 3;
        positions[dst] = posAttr.getX(i);
        positions[dst + 1] = posAttr.getY(i);
        positions[dst + 2] = posAttr.getZ(i);
        if (normAttr) {
          normals[dst] = normAttr.getX(i);
          normals[dst + 1] = normAttr.getY(i);
          normals[dst + 2] = normAttr.getZ(i);
        } else {
          normals[dst] = 0;
          normals[dst + 1] = 1;
          normals[dst + 2] = 0;
        }
      }

      vertexCursor += count;
      if (nonIndexed !== g) nonIndexed.dispose();
    }

    for (const g of geometries) g.dispose();

    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    return merged;
  }

  // Bucket vertices into group 0 (top/bottom caps) and group 1 (extruded sides) for 2-draw-call batching.
  const capChunks: { pos: THREE.BufferAttribute; norm: THREE.BufferAttribute | undefined; start: number; count: number }[] = [];
  const sideChunks: { pos: THREE.BufferAttribute; norm: THREE.BufferAttribute | undefined; start: number; count: number }[] = [];
  let capCount = 0;
  let sideCount = 0;

  for (const g of valid) {
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    const norm = g.getAttribute('normal') as THREE.BufferAttribute | undefined;
    if (g.groups.length > 0) {
      for (const grp of g.groups) {
        const safeCount = Math.min(grp.count, pos.count - grp.start);
        if (safeCount <= 0) continue;
        if (grp.materialIndex === 0) {
          capChunks.push({ pos, norm, start: grp.start, count: safeCount });
          capCount += safeCount;
        } else {
          sideChunks.push({ pos, norm, start: grp.start, count: safeCount });
          sideCount += safeCount;
        }
      }
    } else {
      capChunks.push({ pos, norm, start: 0, count: pos.count });
      capCount += pos.count;
    }
  }

  const totalVertices = capCount + sideCount;
  const positions = new Float32Array(totalVertices * 3);
  const normals = new Float32Array(totalVertices * 3);
  let cursor = 0;

  const appendChunks = (
    chunks: readonly { pos: THREE.BufferAttribute; norm: THREE.BufferAttribute | undefined; start: number; count: number }[],
  ): void => {
    for (const chunk of chunks) {
      for (let i = 0; i < chunk.count; i++) {
        const srcIdx = chunk.start + i;
        const dst = (cursor + i) * 3;
        positions[dst] = chunk.pos.getX(srcIdx);
        positions[dst + 1] = chunk.pos.getY(srcIdx);
        positions[dst + 2] = chunk.pos.getZ(srcIdx);
        if (chunk.norm) {
          normals[dst] = chunk.norm.getX(srcIdx);
          normals[dst + 1] = chunk.norm.getY(srcIdx);
          normals[dst + 2] = chunk.norm.getZ(srcIdx);
        } else {
          normals[dst] = 0;
          normals[dst + 1] = 1;
          normals[dst + 2] = 0;
        }
      }
      cursor += chunk.count;
    }
  };

  appendChunks(capChunks);
  appendChunks(sideChunks);

  for (const g of geometries) g.dispose();

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.clearGroups();
  if (capCount > 0) merged.addGroup(0, capCount, 0);
  if (sideCount > 0) merged.addGroup(capCount, sideCount, 1);
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Collects all door jamb endpoints so walls bordering doorways stay flush (never narrowing openings),
 * while wall-to-wall corners extend cleanly by half-thickness to close miter corners.
 */
function buildDoorJambList(doors: readonly SpatialDoor[]): Point2D[] {
  const jambs: Point2D[] = [];
  for (const door of doors) {
    jambs.push(door.segment.start, door.segment.end);
  }
  return jambs;
}

function isNearDoorJamb(pt: Point2D, jambs: readonly Point2D[], eps = 8): boolean {
  for (const jamb of jambs) {
    if (Math.abs(pt.x - jamb.x) <= eps && Math.abs(pt.y - jamb.y) <= eps) {
      if (distance2D(pt, jamb) <= eps) return true;
    }
  }
  return false;
}

/**
 * Extrudes a polyline wall segment (exterior, partition, or core) into crisp 3D wall prisms.
 */
function buildWallSegmentGeometries(
  wall: SpatialWall,
  height: number,
  minThicknessWorld: number,
  doorJambs: readonly Point2D[],
  transform: CanonicalToWorldTransform,
): THREE.BufferGeometry[] {
  const pts = wall.points.length >= 2 ? wall.points : [wall.start, wall.end];
  const thicknessWorld = Math.max(
    minThicknessWorld,
    wall.thickness / transform.divisor,
  );
  const halfW = thicknessWorld * 0.5;
  const result: THREE.BufferGeometry[] = [];

  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const a = canonicalToWorld(p0, transform, 0);
    const b = canonicalToWorld(p1, transform, 0);
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    if (len < 1e-4) continue;

    const tx = dx / len;
    const tz = dz / len;
    const nx = -tz;
    const nz = tx;

    // Keep doorway jambs exact; extend wall-to-wall corners slightly to close L/T joints seamlessly.
    const extStart = isNearDoorJamb(p0, doorJambs) ? 0 : halfW * 0.85;
    const extEnd = isNearDoorJamb(p1, doorJambs) ? 0 : halfW * 0.85;

    const sx = a.x - tx * extStart;
    const sz = a.z - tz * extStart;
    const ex = b.x + tx * extEnd;
    const ez = b.z + tz * extEnd;

    const rect = [
      { x: sx - nx * halfW, z: sz - nz * halfW },
      { x: ex - nx * halfW, z: ez - nz * halfW },
      { x: ex + nx * halfW, z: ez + nz * halfW },
      { x: sx + nx * halfW, z: sz + nz * halfW },
    ];

    result.push(
      createExtrudedWorldXZPolygon(
        rect,
        ARCHITECTURAL_ELEVATIONS.wallBaseY,
        height,
      ),
    );
  }

  return result;
}

/**
 * Builds subtle dashed divider representation for unverified / movable partitions (e.g. A05-1 / A05-2).
 */
function buildDashedPartitionGroup(
  walls: readonly SpatialWall[],
  transform: CanonicalToWorldTransform,
  dashedLineMat: THREE.LineDashedMaterial,
  dashedCurbMat: THREE.MeshStandardMaterial,
): THREE.Group | null {
  if (walls.length === 0) return null;

  const group = new THREE.Group();
  group.name = 'dashed-partitions';
  const curbGeos: THREE.BufferGeometry[] = [];

  for (const wall of walls) {
    const pts = wall.points.length >= 2 ? wall.points : [wall.start, wall.end];
    const linePoints = pts.map((p) =>
      canonicalToWorldVector3(
        p,
        transform,
        ARCHITECTURAL_ELEVATIONS.dashedPartitionBaseY +
          ARCHITECTURAL_ELEVATIONS.dashedPartitionCurbHeight +
          0.02,
      ),
    );
    const lineGeo = new THREE.BufferGeometry().setFromPoints(linePoints);
    const line = new THREE.Line(lineGeo, dashedLineMat);
    line.computeLineDistances();
    line.name = wall.id;
    group.add(line);

    // Subtle segmented low curb blocks along the dashed divider so it reads in 3D without looking solid.
    for (let i = 0; i < pts.length - 1; i++) {
      const a = canonicalToWorld(pts[i], transform, 0);
      const b = canonicalToWorld(pts[i + 1], transform, 0);
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len = Math.hypot(dx, dz);
      if (len < 0.2) continue;

      const tx = dx / len;
      const tz = dz / len;
      const nx = -tz;
      const nz = tx;
      const halfW = Math.max(0.08, (wall.thickness / transform.divisor) * 0.45);
      const dashLen = 0.65;
      const gapLen = 0.45;
      const step = dashLen + gapLen;

      for (let d = 0.15; d < len - 0.15; d += step) {
        const d0 = d;
        const d1 = Math.min(len - 0.15, d + dashLen);
        if (d1 - d0 < 0.12) continue;

        const sx = a.x + tx * d0;
        const sz = a.z + tz * d0;
        const ex = a.x + tx * d1;
        const ez = a.z + tz * d1;

        curbGeos.push(
          createExtrudedWorldXZPolygon(
            [
              { x: sx - nx * halfW, z: sz - nz * halfW },
              { x: ex - nx * halfW, z: ez - nz * halfW },
              { x: ex + nx * halfW, z: ez + nz * halfW },
              { x: sx + nx * halfW, z: sz + nz * halfW },
            ],
            ARCHITECTURAL_ELEVATIONS.dashedPartitionBaseY,
            ARCHITECTURAL_ELEVATIONS.dashedPartitionCurbHeight,
          ),
        );
      }
    }
  }

  if (curbGeos.length > 0) {
    const mergedCurb = mergeExtrudedGeometries(curbGeos, false);
    const curbMesh = new THREE.Mesh(mergedCurb, dashedCurbMat);
    curbMesh.name = 'dashed-partition-curbs';
    curbMesh.receiveShadow = true;
    group.add(curbMesh);
  }

  return group;
}

/** Open-plan spaces where door threshold bars should not be rendered. */
const HIDDEN_DOOR_ROOM_IDS = new Set([
  'keangnam-f04-space-canteen',
  'keangnam-f04-space-open-space',
]);

/**
 * Builds subtle architectural floor threshold strips at doorway openings.
 */
function buildDoorThresholdsMesh(
  doors: readonly SpatialDoor[],
  transform: CanonicalToWorldTransform,
  material: THREE.MeshStandardMaterial,
): THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | null {
  const geos: THREE.BufferGeometry[] = [];

  for (const door of doors) {
    if (door.roomId && HIDDEN_DOOR_ROOM_IDS.has(door.roomId)) continue;
    const a = canonicalToWorld(door.segment.start, transform, 0);
    const b = canonicalToWorld(door.segment.end, transform, 0);
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    if (len < 1e-4) continue;

    const nx = -dz / len;
    const nz = dx / len;
    const halfDepth = door.kind === 'portal' ? 0.2 : 0.11;

    geos.push(
      createExtrudedWorldXZPolygon(
        [
          { x: a.x - nx * halfDepth, z: a.z - nz * halfDepth },
          { x: b.x - nx * halfDepth, z: b.z - nz * halfDepth },
          { x: b.x + nx * halfDepth, z: b.z + nz * halfDepth },
          { x: a.x + nx * halfDepth, z: a.z + nz * halfDepth },
        ],
        ARCHITECTURAL_ELEVATIONS.doorThresholdBaseY,
        ARCHITECTURAL_ELEVATIONS.doorThresholdHeight,
      ),
    );
  }

  if (geos.length === 0) return null;

  const merged = mergeExtrudedGeometries(geos, false);
  const mesh = new THREE.Mesh(merged, material);
  mesh.name = 'door-thresholds';
  mesh.receiveShadow = true;
  return mesh;
}

function getRoomHeight(room: SpatialRoom): number {
  switch (room.kind) {
    case 'coded_room':
      return ARCHITECTURAL_ELEVATIONS.codedRoomHeight;
    case 'functional_space':
      return ARCHITECTURAL_ELEVATIONS.functionalSpaceHeight;
    case 'unmapped_area':
      return ARCHITECTURAL_ELEVATIONS.unmappedAreaHeight;
    case 'building_core':
      return ARCHITECTURAL_ELEVATIONS.buildingCoreHeight;
  }
}

function resolveActiveEventOverlay(
  dataset: SpatialFloorDataset,
  overlayId?: string | null,
): EventOverlay | null {
  if (dataset.eventOverlays.length === 0) return null;
  if (overlayId) {
    return dataset.eventOverlays.find((ov) => ov.id === overlayId) ?? dataset.eventOverlays[0];
  }
  return dataset.eventOverlays[0];
}

/**
 * Builds the entire 2.5D Three.js architectural floor scene graph 100% deterministically
 * from `SpatialFloorDataset` (zero hardcoded coordinates, zero geometric drift from 2D).
 */
export function buildExtrudedFloorSceneData(
  dataset: SpatialFloorDataset,
  themeMode: ThemeMode = 'light',
  options?: {
    activeRoute?: RouteResult | null;
    eventOverlayActive?: boolean;
    activeEventOverlayId?: string | null;
    selectedRoomId?: string | null;
    hoveredRoomId?: string | null;
    highlightedRoomIds?: readonly string[];
  },
): ExtrudedFloorSceneData {
  const tokens = getKeangnamThemeTokens(themeMode);
  const archPalette = getArchitectural25DPalette(themeMode, tokens);
  const transform = createCanonicalToWorldTransform(dataset.floor);
  const rootGroup = new THREE.Group();
  rootGroup.name = `floor-25d-${dataset.floor.id}`;

  // Shared materials (updated in-place when theme switches — zero geometry rebuild).
  const floorSlabMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(tokens.map.floorFill),
    roughness: 0.88,
    metalness: 0.0,
  });
  const floorOutlineMat = new THREE.LineBasicMaterial({
    color: new THREE.Color(archPalette.floorOutline),
    transparent: true,
    opacity: 0.65,
  });
  const wallEdgesMat = new THREE.LineBasicMaterial({
    color: new THREE.Color(archPalette.wallEdges),
    transparent: true,
    opacity: archPalette.wallEdgesOpacity,
  });
  const dropShadowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(archPalette.dropShadow),
    transparent: true,
    opacity: archPalette.dropShadowOpacity,
    depthWrite: false,
  });
  const corridorMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(archPalette.corridorFill),
    roughness: 0.86,
    metalness: 0.0,
  });
  const wallTopMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(archPalette.wallTop),
    roughness: 0.65,
    metalness: 0.0,
  });
  const wallSideMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(archPalette.wallSide),
    roughness: 0.8,
    metalness: 0.0,
  });
  const wallExteriorTopMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(archPalette.wallExteriorTop),
    roughness: 0.62,
    metalness: 0.0,
  });
  const wallExteriorSideMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(archPalette.wallExteriorSide),
    roughness: 0.78,
    metalness: 0.0,
  });
  const coreWallTopMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(archPalette.coreWallTop),
    roughness: 0.74,
    metalness: 0.0,
  });
  const coreWallSideMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(archPalette.coreWallSide),
    roughness: 0.84,
    metalness: 0.0,
  });
  const columnTopMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(archPalette.columnTop),
    roughness: 0.65,
    metalness: 0.02,
  });
  const columnSideMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(archPalette.columnSide),
    roughness: 0.78,
    metalness: 0.02,
  });
  const dashedLineMat = new THREE.LineDashedMaterial({
    color: new THREE.Color(tokens.map.wallExteriorStroke),
    dashSize: 0.6,
    gapSize: 0.4,
  });
  const dashedCurbMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(archPalette.wallSide),
    roughness: 0.8,
    metalness: 0.0,
    transparent: true,
    opacity: 0.75,
  });
  const doorThresholdMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(tokens.map.doorStroke),
    roughness: 0.65,
    metalness: 0.02,
    transparent: true,
    opacity: 0.52,
  });
  const decorativeArcMat = new THREE.LineBasicMaterial({
    color: new THREE.Color(tokens.map.roomStroke),
    transparent: true,
    opacity: 0.78,
  });

  // 0. Subtle Grounding Drop Shadow Plate beneath the architectural plinth
  const dropShadowGeo = createExtrudedPolygonGeometry(
    dataset.floor.polygon,
    ARCHITECTURAL_ELEVATIONS.floorSlabBaseY - 0.04,
    0.02,
    transform,
  );
  const dropShadowMesh = new THREE.Mesh(dropShadowGeo, dropShadowMat);
  dropShadowMesh.name = 'base-floor-drop-shadow';
  dropShadowMesh.position.set(0.85, 0, 1.05);
  rootGroup.add(dropShadowMesh);

  // 1. Base Architectural Floor Slab (MINOR-1: seamless floor fill beneath all corridors & vestibules)
  const floorSlabGeo = createExtrudedPolygonGeometry(
    dataset.floor.polygon,
    ARCHITECTURAL_ELEVATIONS.floorSlabBaseY,
    ARCHITECTURAL_ELEVATIONS.floorSlabHeight,
    transform,
  );
  const floorSlabMesh = new THREE.Mesh(floorSlabGeo, floorSlabMat);
  floorSlabMesh.name = 'base-floor-slab';
  floorSlabMesh.receiveShadow = true;
  rootGroup.add(floorSlabMesh);

  const floorSlabEdgesGeo = new THREE.EdgesGeometry(floorSlabGeo, 28);
  const floorSlabEdges = new THREE.LineSegments(floorSlabEdgesGeo, wallEdgesMat);
  floorSlabEdges.name = 'base-floor-slab-edges';
  rootGroup.add(floorSlabEdges);

  const floorOutlineGeo = createPolygonTopOutlineGeometry(
    dataset.floor.polygon,
    0.008,
    transform,
  );
  const floorOutline = new THREE.LineSegments(floorOutlineGeo, floorOutlineMat);
  floorOutline.name = 'base-floor-outline';
  rootGroup.add(floorOutline);

  // 2. Corridors surface (merged single mesh)
  const corridorGeos: THREE.BufferGeometry[] = [];
  for (const corridor of dataset.corridors) {
    if (corridor.polygon && corridor.polygon.length >= 3) {
      corridorGeos.push(
        createExtrudedPolygonGeometry(
          corridor.polygon,
          ARCHITECTURAL_ELEVATIONS.corridorBaseY,
          ARCHITECTURAL_ELEVATIONS.corridorHeight,
          transform,
        ),
      );
    }
  }
  let corridorsMesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | null = null;
  if (corridorGeos.length > 0) {
    const mergedCorridors = mergeExtrudedGeometries(corridorGeos, false);
    corridorsMesh = new THREE.Mesh(mergedCorridors, corridorMat);
    corridorsMesh.name = 'corridors-surface';
    corridorsMesh.receiveShadow = true;
    rootGroup.add(corridorsMesh);
  }

  // 3. Rooms, Functional Spaces, Unmapped Areas, Building Cores & Decorative Arcs
  const roomsGroup = new THREE.Group();
  roomsGroup.name = 'rooms-group';
  rootGroup.add(roomsGroup);

  const roomMeshes = new Map<string, RoomMeshRecord>();
  const raycastTargets: THREE.Mesh[] = [];
  const roomCountsByKind: Record<SpatialRoomKind, number> = {
    coded_room: 0,
    functional_space: 0,
    unmapped_area: 0,
    building_core: 0,
  };
  let decorativeArcCount = 0;

  for (const room of dataset.rooms) {
    roomCountsByKind[room.kind] += 1;
    const baseY = ARCHITECTURAL_ELEVATIONS.roomBaseY;
    const height = getRoomHeight(room);
    const topY = baseY + height;

    const roomGeo = createExtrudedPolygonGeometry(room.polygon, baseY, height, transform);
    const isCoreOrUnmapped =
      room.kind === 'building_core' || room.kind === 'unmapped_area';
    const initialFill = isCoreOrUnmapped
      ? tokens.map.unknownCoreFill
      : tokens.categories[room.category].fill;

    const roomMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(initialFill),
      roughness: room.kind === 'building_core' ? 0.88 : 0.78,
      metalness: 0.02,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    });

    const mesh = new THREE.Mesh(roomGeo, roomMat);
    mesh.name = `room-${room.id}`;
    mesh.receiveShadow = true;
    mesh.castShadow = room.kind === 'building_core';
    mesh.userData = {
      roomId: room.id,
      roomCode: room.roomCode,
      roomKind: room.kind,
      category: room.category,
    };

    const outlineGeo = createPolygonTopOutlineGeometry(
      room.polygon,
      topY + 0.014,
      transform,
    );
    const outlineMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(
        isCoreOrUnmapped
          ? tokens.map.unknownCoreHatch
          : tokens.categories[room.category].stroke,
      ),
      transparent: true,
      opacity: isCoreOrUnmapped ? 0.7 : 0.45,
    });
    const outline = new THREE.LineSegments(outlineGeo, outlineMat);
    outline.name = `room-outline-${room.id}`;

    let decorativeArcGroup: THREE.Group | null = null;
    if (room.decorativeArcs && room.decorativeArcs.length > 0) {
      decorativeArcGroup = new THREE.Group();
      decorativeArcGroup.name = `room-arcs-${room.id}`;
      const arcY = topY + ARCHITECTURAL_ELEVATIONS.decorativeArcOffsetY;

      for (const arc of room.decorativeArcs) {
        if (arc.points.length < 2) continue;
        decorativeArcCount += 1;
        const arcPts = arc.points.map((p) => canonicalToWorldVector3(p, transform, arcY));
        const arcGeo = new THREE.BufferGeometry().setFromPoints(arcPts);
        const arcLine = new THREE.Line(arcGeo, decorativeArcMat);
        arcLine.name = arc.id;
        decorativeArcGroup.add(arcLine);
      }
      roomsGroup.add(decorativeArcGroup);
    }

    roomsGroup.add(mesh);
    roomsGroup.add(outline);

    roomMeshes.set(room.id, {
      room,
      mesh,
      outline,
      baseY,
      height,
      topY,
      decorativeArcGroup,
    });
    raycastTargets.push(mesh);
  }

  // 4. Walls & Columns (batched by kind into minimal draw calls)
  const wallsGroup = new THREE.Group();
  wallsGroup.name = 'walls-columns-group';
  rootGroup.add(wallsGroup);

  const doorJambs = buildDoorJambList(dataset.doors);
  const exteriorGeos: THREE.BufferGeometry[] = [];
  const partitionGeos: THREE.BufferGeometry[] = [];
  const coreGeos: THREE.BufferGeometry[] = [];
  const columnGeos: THREE.BufferGeometry[] = [];
  const dashedWalls: SpatialWall[] = [];

  const wallCountsByKind = {
    exterior: 0,
    partition: 0,
    core: 0,
    dashed_partition: 0,
    column: 0,
  };

  for (const wall of dataset.walls) {
    wallCountsByKind[wall.kind] += 1;
    switch (wall.kind) {
      case 'exterior': {
        exteriorGeos.push(
          ...buildWallSegmentGeometries(
            wall,
            ARCHITECTURAL_ELEVATIONS.exteriorWallHeight,
            0.32,
            doorJambs,
            transform,
          ),
        );
        break;
      }
      case 'partition': {
        partitionGeos.push(
          ...buildWallSegmentGeometries(
            wall,
            ARCHITECTURAL_ELEVATIONS.partitionWallHeight,
            0.2,
            doorJambs,
            transform,
          ),
        );
        break;
      }
      case 'core': {
        coreGeos.push(
          ...buildWallSegmentGeometries(
            wall,
            ARCHITECTURAL_ELEVATIONS.coreWallHeight,
            0.28,
            doorJambs,
            transform,
          ),
        );
        break;
      }
      case 'column': {
        const poly =
          wall.polygon && wall.polygon.length >= 3 ? wall.polygon : wall.points;
        if (poly.length >= 3) {
          columnGeos.push(
            createExtrudedPolygonGeometry(
              poly,
              ARCHITECTURAL_ELEVATIONS.wallBaseY,
              ARCHITECTURAL_ELEVATIONS.columnHeight,
              transform,
            ),
          );
        }
        break;
      }
      case 'dashed_partition': {
        dashedWalls.push(wall);
        break;
      }
    }
  }

  const buildBatchedWallMesh = (
    name: string,
    geos: THREE.BufferGeometry[],
    topMat: THREE.MeshStandardMaterial,
    sideMat: THREE.MeshStandardMaterial,
    castShadow: boolean,
  ): THREE.Mesh | null => {
    if (geos.length === 0) return null;
    const merged = mergeExtrudedGeometries(geos, true);
    const mesh = new THREE.Mesh(merged, [topMat, sideMat]);
    mesh.name = name;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    wallsGroup.add(mesh);

    const edgesGeo = new THREE.EdgesGeometry(merged, 28);
    const edges = new THREE.LineSegments(edgesGeo, wallEdgesMat);
    edges.name = `${name}-edges`;
    wallsGroup.add(edges);

    return mesh;
  };

  const exteriorMesh = buildBatchedWallMesh(
    'walls-exterior',
    exteriorGeos,
    wallExteriorTopMat,
    wallExteriorSideMat,
    true,
  );
  const partitionMesh = buildBatchedWallMesh(
    'walls-partition',
    partitionGeos,
    wallTopMat,
    wallSideMat,
    true,
  );
  const coreMesh = buildBatchedWallMesh(
    'walls-core',
    coreGeos,
    coreWallTopMat,
    coreWallSideMat,
    true,
  );
  const columnMesh = buildBatchedWallMesh(
    'walls-columns',
    columnGeos,
    columnTopMat,
    columnSideMat,
    true,
  );
  const dashedPartitionGroup = buildDashedPartitionGroup(
    dashedWalls,
    transform,
    dashedLineMat,
    dashedCurbMat,
  );
  if (dashedPartitionGroup) {
    wallsGroup.add(dashedPartitionGroup);
  }

  // 5. Door thresholds (clean openings preserved!)
  const doorThresholdsMesh = buildDoorThresholdsMesh(
    dataset.doors,
    transform,
    doorThresholdMat,
  );
  if (doorThresholdsMesh) {
    rootGroup.add(doorThresholdsMesh);
  }

  // 6. Optional Event Overlay temporary zones (hidden by default when eventOverlayActive !== true)
  const eventOverlayGroup = new THREE.Group();
  eventOverlayGroup.name = 'event-overlay-group';
  const eventOverlayActive = options?.eventOverlayActive ?? false;
  eventOverlayGroup.visible = eventOverlayActive;
  rootGroup.add(eventOverlayGroup);

  const eventTemporaryZones: EventTemporaryZoneMeshRecord[] = [];
  for (const overlay of dataset.eventOverlays) {
    for (const tz of overlay.temporaryZones) {
      const tzGeo = createExtrudedPolygonGeometry(
        tz.polygon,
        ARCHITECTURAL_ELEVATIONS.eventCheckinBaseY,
        ARCHITECTURAL_ELEVATIONS.eventCheckinHeight,
        transform,
      );
      const tzMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(tokens.eventOverlay.checkinFill),
        roughness: 0.72,
        metalness: 0.02,
      });
      const tzMesh = new THREE.Mesh(tzGeo, tzMat);
      tzMesh.name = `event-zone-${tz.id}`;
      tzMesh.receiveShadow = true;
      tzMesh.userData = {
        eventTemporaryZoneId: tz.id,
        poiId: tz.poiId,
        overlayId: overlay.id,
      };

      const tzOutlineGeo = createPolygonTopOutlineGeometry(
        tz.polygon,
        ARCHITECTURAL_ELEVATIONS.eventCheckinBaseY +
          ARCHITECTURAL_ELEVATIONS.eventCheckinHeight +
          0.02,
        transform,
      );
      const tzOutlineMat = new THREE.LineBasicMaterial({
        color: new THREE.Color(tokens.eventOverlay.checkinStroke),
      });
      const tzOutline = new THREE.LineSegments(tzOutlineGeo, tzOutlineMat);
      tzOutline.name = `event-zone-outline-${tz.id}`;

      eventOverlayGroup.add(tzMesh);
      eventOverlayGroup.add(tzOutline);

      eventTemporaryZones.push({
        id: tz.id,
        poiId: tz.poiId,
        overlayId: overlay.id,
        mesh: tzMesh,
        outline: tzOutline,
      });
    }
  }

  // 7. 3D Navigation Route group (populated dynamically via updateRouteOnSceneData)
  const routeGroup = new THREE.Group();
  routeGroup.name = 'navigation-route-group';
  rootGroup.add(routeGroup);

  const metrics: ExtrudedSceneMetrics = {
    hasFloorSlab: true,
    corridorCount: corridorGeos.length,
    totalRoomCount: dataset.rooms.length,
    roomCountsByKind,
    decorativeArcCount,
    wallCountsByKind,
    doorThresholdCount: dataset.doors.length,
    eventTemporaryZoneCount: eventTemporaryZones.length,
    activeRouteSegmentCount: 0,
  };

  const sceneData: ExtrudedFloorSceneData = {
    dataset,
    transform,
    rootGroup,
    floorSlabMesh,
    floorOutline,
    corridorsMesh,
    roomMeshes,
    raycastTargets,
    wallMeshes: {
      exterior: exteriorMesh,
      partition: partitionMesh,
      core: coreMesh,
      column: columnMesh,
      dashedPartition: dashedPartitionGroup,
    },
    doorThresholdsMesh,
    eventOverlayGroup,
    eventTemporaryZones,
    routeGroup,
    materials: {
      floorSlab: floorSlabMat,
      floorOutline: floorOutlineMat,
      corridor: corridorMat,
      wallTop: wallTopMat,
      wallSide: wallSideMat,
      wallExteriorTop: wallExteriorTopMat,
      wallExteriorSide: wallExteriorSideMat,
      coreWallTop: coreWallTopMat,
      coreWallSide: coreWallSideMat,
      columnTop: columnTopMat,
      columnSide: columnSideMat,
      dashedLine: dashedLineMat,
      dashedCurb: dashedCurbMat,
      doorThreshold: doorThresholdMat,
      decorativeArc: decorativeArcMat,
      wallEdges: wallEdgesMat,
      dropShadow: dropShadowMat,
    },
    metrics,
  };

  applyVisualStateToSceneData(sceneData, {
    themeMode,
    selectedRoomId: options?.selectedRoomId ?? null,
    hoveredRoomId: options?.hoveredRoomId ?? null,
    highlightedRoomIds: options?.highlightedRoomIds ?? [],
    eventOverlayActive,
    activeEventOverlayId: options?.activeEventOverlayId ?? null,
  });

  if (options?.activeRoute) {
    updateRouteOnSceneData(sceneData, options.activeRoute, tokens);
  }

  return sceneData;
}

/**
 * Updates theme colors, selection elevation/highlights, hover highlights, group highlights,
 * and optional event overlay states IN-PLACE with ZERO geometry rebuild.
 */
export function applyVisualStateToSceneData(
  sceneData: ExtrudedFloorSceneData,
  state: SceneVisualState,
): void {
  const tokens = getKeangnamThemeTokens(state.themeMode);
  const archPalette = getArchitectural25DPalette(state.themeMode, tokens);
  const mats = sceneData.materials;

  // Update architectural base & wall materials for light/dark theme
  mats.floorSlab.color.set(tokens.map.floorFill);
  mats.floorOutline.color.set(archPalette.floorOutline);
  mats.corridor.color.set(archPalette.corridorFill);
  mats.wallTop.color.set(archPalette.wallTop);
  mats.wallSide.color.set(archPalette.wallSide);
  mats.wallExteriorTop.color.set(archPalette.wallExteriorTop);
  mats.wallExteriorSide.color.set(archPalette.wallExteriorSide);
  mats.coreWallTop.color.set(archPalette.coreWallTop);
  mats.coreWallSide.color.set(archPalette.coreWallSide);
  mats.columnTop.color.set(archPalette.columnTop);
  mats.columnSide.color.set(archPalette.columnSide);
  mats.dashedLine.color.set(tokens.map.wallExteriorStroke);
  mats.dashedCurb.color.set(archPalette.wallSide);
  mats.doorThreshold.color.set(tokens.map.doorStroke);
  mats.decorativeArc.color.set(tokens.map.roomStroke);
  mats.wallEdges.color.set(archPalette.wallEdges);
  mats.wallEdges.opacity = archPalette.wallEdgesOpacity;
  mats.dropShadow.color.set(archPalette.dropShadow);
  mats.dropShadow.opacity = archPalette.dropShadowOpacity;

  const highlightedSet = new Set(state.highlightedRoomIds);
  const activeOverlay = state.eventOverlayActive
    ? resolveActiveEventOverlay(sceneData.dataset, state.activeEventOverlayId)
    : null;
  const plenarySet = new Set(activeOverlay?.plenaryRoomIds ?? []);
  const parallelSet = new Set(activeOverlay?.parallelRoomIds ?? []);

  // Toggle event temporary zones visibility (strictly OFF when eventOverlayActive === false)
  sceneData.eventOverlayGroup.visible = state.eventOverlayActive;
  for (const tz of sceneData.eventTemporaryZones) {
    const showThisZone =
      state.eventOverlayActive &&
      (!activeOverlay || tz.overlayId === activeOverlay.id);
    tz.mesh.visible = showThisZone;
    tz.outline.visible = showThisZone;
    tz.mesh.material.color.set(tokens.eventOverlay.checkinFill);
    tz.outline.material.color.set(tokens.eventOverlay.checkinStroke);
  }

  for (const record of sceneData.roomMeshes.values()) {
    const { room, mesh, outline, decorativeArcGroup } = record;
    const isSelected = state.selectedRoomId === room.id;
    const isHighlighted = highlightedSet.has(room.id);
    const isHovered = state.hoveredRoomId === room.id;
    const isCoreOrUnmapped =
      room.kind === 'building_core' || room.kind === 'unmapped_area';
    const isPlenary = state.eventOverlayActive && plenarySet.has(room.id);
    const isParallel =
      state.eventOverlayActive && !isPlenary && parallelSet.has(room.id);

    const catToken = tokens.categories[room.category];

    let fillColor = isCoreOrUnmapped ? tokens.map.unknownCoreFill : catToken.fill;
    let strokeColor = isCoreOrUnmapped
      ? tokens.map.unknownCoreHatch
      : catToken.stroke;
    let strokeOpacity = isCoreOrUnmapped ? 0.7 : 0.62;
    let liftY = 0;
    let emissiveColor = '#000000';
    let emissiveIntensity = 0;

    if (isPlenary) {
      fillColor = tokens.eventOverlay.plenaryFill;
      strokeColor = tokens.eventOverlay.plenaryStroke;
      strokeOpacity = 0.9;
    } else if (isParallel) {
      fillColor = tokens.eventOverlay.parallelFill;
      strokeColor = tokens.eventOverlay.parallelStroke;
      strokeOpacity = 0.85;
    }

    if (isHighlighted && !isSelected) {
      fillColor =
        state.themeMode === 'dark' ? '#12463A' : '#A7F3D0';
      strokeColor = tokens.map.roomSelectedStroke;
      strokeOpacity = 0.95;
      liftY = ARCHITECTURAL_ELEVATIONS.highlightedLiftY;
      emissiveColor = tokens.map.roomSelectedFill;
      emissiveIntensity = state.themeMode === 'dark' ? 0.22 : 0.12;
    }

    if (isHovered && !isSelected && !isCoreOrUnmapped) {
      fillColor = catToken.hoverFill;
      strokeColor = tokens.brand.primary;
      strokeOpacity = 0.9;
      liftY = Math.max(liftY, ARCHITECTURAL_ELEVATIONS.hoveredLiftY);
      emissiveColor = tokens.brand.primary;
      emissiveIntensity = Math.max(
        emissiveIntensity,
        state.themeMode === 'dark' ? 0.18 : 0.08,
      );
    }

    if (isSelected) {
      fillColor = tokens.map.roomSelectedFill;
      strokeColor = tokens.map.roomSelectedStroke;
      strokeOpacity = 1.0;
      liftY = ARCHITECTURAL_ELEVATIONS.selectedLiftY;
      emissiveColor = tokens.map.roomSelectedFill;
      emissiveIntensity = state.themeMode === 'dark' ? 0.28 : 0.16;
    }

    mesh.material.color.set(fillColor);
    mesh.material.emissive.set(emissiveColor);
    mesh.material.emissiveIntensity = emissiveIntensity;
    mesh.position.y = liftY;

    outline.material.color.set(strokeColor);
    outline.material.opacity = strokeOpacity;
    outline.position.y = liftY;

    if (decorativeArcGroup) {
      decorativeArcGroup.position.y = liftY;
    }
  }
}

/**
 * Builds a smooth elevated 3D flat ribbon along a world XZ polyline with rounded corner joins.
 */
function buildRouteRibbonGeometry(
  worldPoints: readonly WorldPoint3D[],
  halfWidth: number,
  elevationY: number,
  thickness: number,
): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [];

  for (let i = 0; i < worldPoints.length - 1; i++) {
    const a = worldPoints[i];
    const b = worldPoints[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    if (len < 1e-4) continue;

    const nx = -dz / len;
    const nz = dx / len;

    geos.push(
      createExtrudedWorldXZPolygon(
        [
          { x: a.x - nx * halfWidth, z: a.z - nz * halfWidth },
          { x: b.x - nx * halfWidth, z: b.z - nz * halfWidth },
          { x: b.x + nx * halfWidth, z: b.z + nz * halfWidth },
          { x: a.x + nx * halfWidth, z: a.z + nz * halfWidth },
        ],
        elevationY,
        thickness,
      ),
    );
  }

  // Smooth disc joints at polyline bends so corners never leave a wedge gap.
  for (let i = 1; i < worldPoints.length - 1; i++) {
    const pt = worldPoints[i];
    const disc = new THREE.CylinderGeometry(halfWidth, halfWidth, thickness, 12);
    disc.translate(pt.x, elevationY + thickness * 0.5, pt.z);
    geos.push(disc.toNonIndexed());
    disc.dispose();
  }

  return mergeExtrudedGeometries(geos, false);
}

/**
 * Builds crisp 3D rounded emerald-green dash capsules along a world XZ polyline
 * matching the CS2 dashed wayfinding path rhythm (1.55 dash / 1.05 gap).
 */
function buildDashedRouteGeometry(
  worldPoints: readonly WorldPoint3D[],
  halfWidth: number,
  elevationY: number,
  thickness: number,
  dashLen = 1.55,
  gapLen = 1.05,
): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [];
  const period = dashLen + gapLen;
  let totalDist = 0;

  for (let i = 0; i < worldPoints.length - 1; i++) {
    const a = worldPoints[i];
    const b = worldPoints[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const segLen = Math.hypot(dx, dz);
    if (segLen < 1e-4) continue;

    const tx = dx / segLen;
    const tz = dz / segLen;
    const nx = -tz;
    const nz = tx;

    const segStart = totalDist;
    const segEnd = totalDist + segLen;
    let cycleStart = Math.floor(segStart / period) * period;

    while (cycleStart < segEnd) {
      const d0 = Math.max(segStart, cycleStart);
      const d1 = Math.min(segEnd, cycleStart + dashLen);

      if (d1 - d0 >= 0.14) {
        const local0 = d0 - segStart;
        const local1 = d1 - segStart;
        const sx = a.x + tx * local0;
        const sz = a.z + tz * local0;
        const ex = a.x + tx * local1;
        const ez = a.z + tz * local1;

        geos.push(
          createExtrudedWorldXZPolygon(
            [
              { x: sx - nx * halfWidth, z: sz - nz * halfWidth },
              { x: ex - nx * halfWidth, z: ez - nz * halfWidth },
              { x: ex + nx * halfWidth, z: ez + nz * halfWidth },
              { x: sx + nx * halfWidth, z: sz + nz * halfWidth },
            ],
            elevationY,
            thickness,
          ),
        );

        const capStart = new THREE.CylinderGeometry(halfWidth, halfWidth, thickness, 10);
        capStart.translate(sx, elevationY + thickness * 0.5, sz);
        geos.push(capStart.toNonIndexed());
        capStart.dispose();

        const capEnd = new THREE.CylinderGeometry(halfWidth, halfWidth, thickness, 10);
        capEnd.translate(ex, elevationY + thickness * 0.5, ez);
        geos.push(capEnd.toNonIndexed());
        capEnd.dispose();
      }

      cycleStart += period;
    }

    totalDist = segEnd;
  }

  if (geos.length === 0) {
    return buildRouteRibbonGeometry(worldPoints, halfWidth, elevationY, thickness);
  }

  return mergeExtrudedGeometries(geos, false);
}

/**
 * Disposes any previous route meshes and builds the elevated 3D navigation route
 * (halo under-ribbon + emerald dashed capsule track + green origin marker + vivid red 3D teardrop pin).
 */
export function updateRouteOnSceneData(
  sceneData: ExtrudedFloorSceneData,
  activeRoute: RouteResult | null,
  tokens: KeangnamThemeTokens,
): void {
  // Dispose existing route children first (zero leak on route updates)
  disposeChildObjects(sceneData.routeGroup);

  if (!activeRoute || activeRoute.points.length < 2) {
    sceneData.metrics = {
      ...sceneData.metrics,
      activeRouteSegmentCount: 0,
    };
    return;
  }

  const worldPoints = activeRoute.points.map((pt) =>
    canonicalToWorld(pt, sceneData.transform, 0),
  );

  // Clean high-contrast under-halo casing
  const haloGeo = buildRouteRibbonGeometry(
    worldPoints,
    0.72,
    ARCHITECTURAL_ELEVATIONS.routeHaloY,
    0.045,
  );
  const haloMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(tokens.map.navigationRouteHalo),
    transparent: true,
    opacity: 0.94,
  });
  const haloMesh = new THREE.Mesh(haloGeo, haloMat);
  haloMesh.name = 'route-halo-ribbon';
  sceneData.routeGroup.add(haloMesh);

  // Primary emerald-green dashed 3D route capsules (matching CS2 green dashed style)
  const ribbonGeo = buildDashedRouteGeometry(
    worldPoints,
    0.38,
    ARCHITECTURAL_ELEVATIONS.routeRibbonY,
    0.08,
  );
  const ribbonMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(tokens.map.navigationRoute),
    emissive: new THREE.Color(tokens.map.navigationRoute),
    emissiveIntensity: 0.28,
    roughness: 0.35,
    metalness: 0.02,
  });
  const ribbonMesh = new THREE.Mesh(ribbonGeo, ribbonMat);
  ribbonMesh.name = 'route-primary-ribbon';
  sceneData.routeGroup.add(ribbonMesh);

  // Origin start marker (soft emerald halo + white collar + deep emerald center dot)
  const startPt = worldPoints[0];
  const startPulseGeo = new THREE.RingGeometry(0.82, 1.38, 28);
  startPulseGeo.rotateX(-Math.PI / 2);
  const startPulseMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(tokens.map.navigationRoute),
    transparent: true,
    opacity: 0.32,
    side: THREE.DoubleSide,
  });
  const startPulse = new THREE.Mesh(startPulseGeo, startPulseMat);
  startPulse.position.set(
    startPt.x,
    ARCHITECTURAL_ELEVATIONS.routeMarkerY,
    startPt.z,
  );
  startPulse.name = 'route-start-ring';
  sceneData.routeGroup.add(startPulse);

  const startOuterGeo = new THREE.CylinderGeometry(0.95, 0.95, 0.08, 24);
  const startOuterMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(tokens.map.navigationRouteHalo),
  });
  const startOuter = new THREE.Mesh(startOuterGeo, startOuterMat);
  startOuter.position.set(
    startPt.x,
    ARCHITECTURAL_ELEVATIONS.routeMarkerY + 0.02,
    startPt.z,
  );
  startOuter.name = 'route-start-halo';
  sceneData.routeGroup.add(startOuter);

  const startInnerGeo = new THREE.CylinderGeometry(0.62, 0.62, 0.14, 24);
  const startInnerMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(tokens.map.navigationStartMarker),
    emissive: new THREE.Color(tokens.map.navigationStartMarker),
    emissiveIntensity: 0.26,
    roughness: 0.32,
  });
  const startInner = new THREE.Mesh(startInnerGeo, startInnerMat);
  startInner.position.set(
    startPt.x,
    ARCHITECTURAL_ELEVATIONS.routeMarkerY + 0.06,
    startPt.z,
  );
  startInner.name = 'route-start-marker';
  sceneData.routeGroup.add(startInner);

  // Vivid red 3D destination map pin (ground target ring + white collar + sculpted red teardrop pin)
  const endPt = worldPoints[worldPoints.length - 1];
  const endRingGeo = new THREE.RingGeometry(0.9, 1.65, 32);
  endRingGeo.rotateX(-Math.PI / 2);
  const endRingMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(tokens.map.navigationEndMarker),
    transparent: true,
    opacity: 0.4,
    side: THREE.DoubleSide,
  });
  const endRing = new THREE.Mesh(endRingGeo, endRingMat);
  endRing.position.set(
    endPt.x,
    ARCHITECTURAL_ELEVATIONS.routeMarkerY + 0.02,
    endPt.z,
  );
  endRing.name = 'route-end-ring';
  sceneData.routeGroup.add(endRing);

  const endBaseGeo = new THREE.CylinderGeometry(0.9, 0.9, 0.08, 24);
  const endBaseMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(tokens.map.navigationRouteHalo),
  });
  const endBase = new THREE.Mesh(endBaseGeo, endBaseMat);
  endBase.position.set(
    endPt.x,
    ARCHITECTURAL_ELEVATIONS.routeMarkerY + 0.04,
    endPt.z,
  );
  endBase.name = 'route-end-base';
  sceneData.routeGroup.add(endBase);

  const pinMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(tokens.map.navigationEndMarker),
    emissive: new THREE.Color(tokens.map.navigationEndMarker),
    emissiveIntensity: 0.24,
    roughness: 0.26,
    metalness: 0.04,
  });

  const pinStemGeo = new THREE.ConeGeometry(0.68, 1.55, 24);
  pinStemGeo.rotateX(Math.PI);
  const pinStem = new THREE.Mesh(pinStemGeo, pinMat);
  pinStem.position.set(
    endPt.x,
    ARCHITECTURAL_ELEVATIONS.routeMarkerY + 0.98,
    endPt.z,
  );
  pinStem.castShadow = true;
  pinStem.name = 'route-end-stem';
  sceneData.routeGroup.add(pinStem);

  const pinHeadGeo = new THREE.SphereGeometry(0.84, 24, 18);
  const pinHead = new THREE.Mesh(pinHeadGeo, pinMat);
  pinHead.position.set(
    endPt.x,
    ARCHITECTURAL_ELEVATIONS.routeMarkerY + 2.02,
    endPt.z,
  );
  pinHead.castShadow = true;
  pinHead.name = 'route-end-pin';
  sceneData.routeGroup.add(pinHead);

  const pinDotGeo = new THREE.CylinderGeometry(0.32, 0.34, 0.14, 20);
  const pinDotMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#FFFFFF'),
  });
  const pinDot = new THREE.Mesh(pinDotGeo, pinDotMat);
  pinDot.position.set(
    endPt.x,
    ARCHITECTURAL_ELEVATIONS.routeMarkerY + 2.8,
    endPt.z,
  );
  pinDot.name = 'route-end-pin-dot';
  sceneData.routeGroup.add(pinDot);

  sceneData.metrics = {
    ...sceneData.metrics,
    activeRouteSegmentCount: activeRoute.points.length - 1,
  };
}

function disposeMaterialTextures(
  material: THREE.Material,
  disposedTextures: Set<THREE.Texture>,
): void {
  const textured = material as THREE.MeshStandardMaterial;
  const candidateKeys: readonly (keyof THREE.MeshStandardMaterial)[] = [
    'map',
    'alphaMap',
    'aoMap',
    'bumpMap',
    'displacementMap',
    'emissiveMap',
    'envMap',
    'lightMap',
    'metalnessMap',
    'normalMap',
    'roughnessMap',
  ];

  for (const key of candidateKeys) {
    const val = textured[key];
    if (val instanceof THREE.Texture && !disposedTextures.has(val)) {
      val.dispose();
      disposedTextures.add(val);
    }
  }
}

function disposeChildObjects(parent: THREE.Object3D): {
  geometriesDisposed: number;
  materialsDisposed: number;
  texturesDisposed: number;
} {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  for (const child of [...parent.children]) {
    child.traverse((obj) => {
      if (
        obj instanceof THREE.Mesh ||
        obj instanceof THREE.Line ||
        obj instanceof THREE.LineSegments ||
        obj instanceof THREE.Points
      ) {
        if (obj.geometry) {
          geometries.add(obj.geometry);
        }
        const mat = obj.material;
        if (Array.isArray(mat)) {
          for (const m of mat) materials.add(m);
        } else if (mat) {
          materials.add(mat);
        }
      }
    });
    parent.remove(child);
  }

  for (const m of materials) {
    disposeMaterialTextures(m, textures);
    m.dispose();
  }
  for (const g of geometries) {
    g.dispose();
  }

  return {
    geometriesDisposed: geometries.size,
    materialsDisposed: materials.size,
    texturesDisposed: textures.size,
  };
}

/**
 * Exhaustively disposes every unique `BufferGeometry`, `Material`, `Texture`,
 * and optionally `WebGLRenderer` in a Three.js object hierarchy — zero GPU leaks.
 */
export function disposeSceneResources(
  root: THREE.Object3D,
  renderer?: THREE.WebGLRenderer | null,
  listenersRemoved = 0,
): DisposalStats {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  root.traverse((obj) => {
    if (
      obj instanceof THREE.Mesh ||
      obj instanceof THREE.Line ||
      obj instanceof THREE.LineSegments ||
      obj instanceof THREE.Points
    ) {
      if (obj.geometry) {
        geometries.add(obj.geometry);
      }
      const mat = obj.material;
      if (Array.isArray(mat)) {
        for (const m of mat) materials.add(m);
      } else if (mat) {
        materials.add(mat);
      }
    }
  });

  for (const material of materials) {
    disposeMaterialTextures(material, textures);
    material.dispose();
  }
  for (const geometry of geometries) {
    geometry.dispose();
  }

  let rendererDisposed = false;
  if (renderer) {
    renderer.renderLists?.dispose?.();
    renderer.dispose();
    rendererDisposed = true;
  }

  return {
    geometriesDisposed: geometries.size,
    materialsDisposed: materials.size,
    texturesDisposed: textures.size,
    rendererDisposed,
    listenersRemoved,
  };
}
