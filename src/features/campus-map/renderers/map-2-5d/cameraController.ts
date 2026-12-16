import * as THREE from 'three';
import type { BoundingBox2D } from '../../core/types/spatial';
import {
  canonicalToWorld,
  worldToCanonical,
} from './extrudeFloorGeometry';
import type { CanonicalToWorldTransform, ViewportState25D } from './types';

/** Architectural axonometric elevation angle strictly inside [35°, 55°]. */
export const DEFAULT_CAMERA_ELEVATION_DEG = 42;
export const MIN_CAMERA_ELEVATION_DEG = 35;
export const MAX_CAMERA_ELEVATION_DEG = 55;

/** Pleasant architectural azimuth where Zone C reads left, Zone A right, A01/B02 top, B12/E01 bottom. */
export const DEFAULT_CAMERA_AZIMUTH_DEG = -25;

export const MIN_ZOOM_25D = 0.55;
export const MAX_ZOOM_25D = 6.0;
export const DEFAULT_CAMERA_ORBIT_RADIUS = 240;

/**
 * Subtle ground-plane target shift (aligned with screen-up at default azimuth -25°)
 * so the 2.5D axonometric slab sits comfortably below the floating Top HUD and above
 * bottom controls across desktop and mobile viewports.
 */
export const DEFAULT_FLOOR_TARGET_X = 1.0;
export const DEFAULT_FLOOR_TARGET_Z = -2.2;

export interface CameraPose {
  targetX: number;
  targetZ: number;
  zoom: number;
  azimuthRad: number;
  elevationRad: number;
}

export function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

export function clampElevationDeg(deg: number): number {
  return Math.max(
    MIN_CAMERA_ELEVATION_DEG,
    Math.min(MAX_CAMERA_ELEVATION_DEG, deg),
  );
}

export function clampElevationRad(rad: number): number {
  return degToRad(clampElevationDeg(radToDeg(rad)));
}

export function clampZoom(zoom: number): number {
  return Math.max(MIN_ZOOM_25D, Math.min(MAX_ZOOM_25D, zoom));
}

export function easeOutCubic(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return 1 - (1 - clamped) ** 3;
}

/**
 * Clamps camera ground target within a generous margin around the floor's world bounds
 * so panning can inspect every corner without losing the building off-screen.
 */
export function clampTargetToFloorBounds(
  targetX: number,
  targetZ: number,
  transform: CanonicalToWorldTransform,
): { targetX: number; targetZ: number } {
  const marginX = Math.max(18, transform.worldBounds.width * 0.28);
  const marginZ = Math.max(18, transform.worldBounds.depth * 0.28);
  return {
    targetX: Math.max(
      transform.worldBounds.minX - marginX,
      Math.min(transform.worldBounds.maxX + marginX, targetX),
    ),
    targetZ: Math.max(
      transform.worldBounds.minZ - marginZ,
      Math.min(transform.worldBounds.maxZ + marginZ, targetZ),
    ),
  };
}

/**
 * Computes the projected screen-plane half-extents of a world XZ rectangle
 * for an orthographic camera at the given `(azimuthRad, elevationRad)`.
 */
function computeProjectedSpan(
  worldWidth: number,
  worldDepth: number,
  azimuthRad: number,
  elevationRad: number,
): { spanRight: number; spanUp: number } {
  const absCosA = Math.abs(Math.cos(azimuthRad));
  const absSinA = Math.abs(Math.sin(azimuthRad));
  const sinE = Math.sin(elevationRad);

  // Camera right vector = (cosA, 0, -sinA)
  const spanRight = worldWidth * absCosA + worldDepth * absSinA;
  // Camera screen-up projected onto ground = (-sinA*sinE, cosE, -cosA*sinE)
  const spanUp = (worldWidth * absSinA + worldDepth * absCosA) * sinE + 3.2;

  return { spanRight, spanUp };
}

/**
 * Computes the base orthographic half-height at `zoom = 1` so the full floor fits cleanly
 * inside `viewportWidth x viewportHeight` with generous HUD-safe breathing room.
 */
export function computeBaseHalfHeight(
  transform: CanonicalToWorldTransform,
  viewportWidth: number,
  viewportHeight: number,
  azimuthRad = degToRad(DEFAULT_CAMERA_AZIMUTH_DEG),
  elevationRad = degToRad(DEFAULT_CAMERA_ELEVATION_DEG),
): number {
  const aspect = Math.max(viewportWidth, 1) / Math.max(viewportHeight, 1);
  const { spanRight, spanUp } = computeProjectedSpan(
    transform.worldBounds.width,
    transform.worldBounds.depth,
    azimuthRad,
    elevationRad,
  );
  const paddingFactor = 1.25;
  const halfHForHeight = (spanUp * 0.5) * paddingFactor;
  const halfHForWidth = ((spanRight * 0.5) / Math.max(aspect, 0.25)) * paddingFactor;
  return Math.max(12, halfHForHeight, halfHForWidth);
}

/**
 * Computes the default fit-to-floor orthographic pose framed safely between Top HUD and bottom controls.
 */
export function computeDefaultFloorPose(): CameraPose {
  return {
    targetX: DEFAULT_FLOOR_TARGET_X,
    targetZ: DEFAULT_FLOOR_TARGET_Z,
    zoom: 1,
    azimuthRad: degToRad(DEFAULT_CAMERA_AZIMUTH_DEG),
    elevationRad: degToRad(DEFAULT_CAMERA_ELEVATION_DEG),
  };
}

/**
 * Computes a pose that smoothly frames a canonical bounding box (e.g. a selected room or route).
 */
export function computeFocusBoundsPose(
  bbox: BoundingBox2D,
  transform: CanonicalToWorldTransform,
  baseHalfHeight: number,
  viewportWidth: number,
  viewportHeight: number,
  currentAzimuthRad: number,
  currentElevationRad: number,
  minZoom = 1.08,
  maxZoom = 3.6,
): CameraPose {
  const minW = canonicalToWorld({ x: bbox.minX, y: bbox.minY }, transform, 0);
  const maxW = canonicalToWorld({ x: bbox.maxX, y: bbox.maxY }, transform, 0);
  const targetX = (minW.x + maxW.x) * 0.5;
  const targetZ = (minW.z + maxW.z) * 0.5;
  const boxWidth = Math.max(4, Math.abs(maxW.x - minW.x));
  const boxDepth = Math.max(4, Math.abs(maxW.z - minW.z));

  const aspect = Math.max(viewportWidth, 1) / Math.max(viewportHeight, 1);
  const { spanRight, spanUp } = computeProjectedSpan(
    boxWidth,
    boxDepth,
    currentAzimuthRad,
    currentElevationRad,
  );

  // Frame the focused region comfortably inside ~42% of viewport so floating side panels never cover it.
  const desiredHalfH = Math.max(
    (spanUp * 0.5) * 2.35,
    ((spanRight * 0.5) / Math.max(aspect, 0.25)) * 2.35,
  );
  const idealZoom = baseHalfHeight / Math.max(desiredHalfH, 4);
  const zoom = clampZoom(Math.max(minZoom, Math.min(maxZoom, idealZoom)));
  const clampedTarget = clampTargetToFloorBounds(targetX, targetZ, transform);

  return {
    targetX: clampedTarget.targetX,
    targetZ: clampedTarget.targetZ,
    zoom,
    azimuthRad: currentAzimuthRad,
    elevationRad: clampElevationRad(currentElevationRad),
  };
}

/**
 * Applies a `CameraPose` to a `THREE.OrthographicCamera` and updates matrices.
 */
export function applyPoseToOrthographicCamera(
  camera: THREE.OrthographicCamera,
  pose: CameraPose,
  baseHalfHeight: number,
  viewportWidth: number,
  viewportHeight: number,
): void {
  const aspect = Math.max(viewportWidth, 1) / Math.max(viewportHeight, 1);
  const safeZoom = clampZoom(pose.zoom);
  const safeElev = clampElevationRad(pose.elevationRad);

  const halfH = baseHalfHeight / safeZoom;
  const halfW = halfH * aspect;

  camera.left = -halfW;
  camera.right = halfW;
  camera.top = halfH;
  camera.bottom = -halfH;
  camera.near = -600;
  camera.far = 1200;

  const horizDist = DEFAULT_CAMERA_ORBIT_RADIUS * Math.cos(safeElev);
  const vertDist = DEFAULT_CAMERA_ORBIT_RADIUS * Math.sin(safeElev);

  camera.position.set(
    pose.targetX + horizDist * Math.sin(pose.azimuthRad),
    vertDist,
    pose.targetZ + horizDist * Math.cos(pose.azimuthRad),
  );
  camera.up.set(0, 1, 0);
  camera.lookAt(pose.targetX, 0, pose.targetZ);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
}

/**
 * Converts a 2D pointer drag delta in CSS pixels into exact world XZ ground-plane pan deltas
 * so dragging tracks 1:1 under the pointer at any orbit azimuth and elevation.
 */
export function screenDeltaToGroundPan(
  dxPx: number,
  dyPx: number,
  pose: CameraPose,
  baseHalfHeight: number,
  viewportWidth: number,
  viewportHeight: number,
): { deltaX: number; deltaZ: number } {
  const safeW = Math.max(viewportWidth, 1);
  const safeH = Math.max(viewportHeight, 1);
  const aspect = safeW / safeH;
  const safeZoom = clampZoom(pose.zoom);
  const safeElev = clampElevationRad(pose.elevationRad);

  const halfH = baseHalfHeight / safeZoom;
  const halfW = halfH * aspect;

  const worldPerPxX = (2 * halfW) / safeW;
  // Moving 1 screen unit vertically projects to 1 / sin(elevation) ground-plane units.
  const worldPerPxY = (2 * halfH) / (safeH * Math.max(Math.sin(safeElev), 0.35));

  const moveRight = -dxPx * worldPerPxX;
  const moveForward = dyPx * worldPerPxY;

  const cosA = Math.cos(pose.azimuthRad);
  const sinA = Math.sin(pose.azimuthRad);

  // Ground right vector = (cosA, -sinA), ground forward (up on screen) = (-sinA, -cosA)
  const deltaX = moveRight * cosA + moveForward * -sinA;
  const deltaZ = moveRight * -sinA + moveForward * -cosA;

  return { deltaX, deltaZ };
}

/**
 * Computes the world XZ intersection of a screen pixel ray with the horizontal floor plane `Y = 0`.
 */
export function screenPointToGroundXZ(
  clientX: number,
  clientY: number,
  rect: DOMRect,
  camera: THREE.OrthographicCamera,
): { x: number; z: number } | null {
  if (rect.width <= 0 || rect.height <= 0) return null;
  const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
  const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;

  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  const intersected = raycaster.ray.intersectPlane(groundPlane, hit);
  if (!intersected) return null;
  return { x: hit.x, z: hit.z };
}

export function poseToViewportState(
  pose: CameraPose,
  transform: CanonicalToWorldTransform,
): ViewportState25D {
  return {
    center: worldToCanonical(pose.targetX, pose.targetZ, transform),
    zoom: clampZoom(pose.zoom),
    azimuthDeg: radToDeg(pose.azimuthRad),
    elevationDeg: clampElevationDeg(radToDeg(pose.elevationRad)),
  };
}
