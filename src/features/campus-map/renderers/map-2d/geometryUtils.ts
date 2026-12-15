import {
  computeBoundingBox,
  distance2D,
  isPointInPolygon,
} from '../../core/geometry/polygon';
import type {
  BoundingBox2D,
  Point2D,
  SpatialDoor,
} from '../../core/types/spatial';

export const MIN_ZOOM_SCALE = 0.45;
export const MAX_ZOOM_SCALE = 6.0;
export const DEFAULT_ZOOM_SCALE = 1.0;

export interface ViewBoxRect {
  readonly minX: number;
  readonly minY: number;
  readonly width: number;
  readonly height: number;
  readonly centerX: number;
  readonly centerY: number;
}

export interface FloorViewBoxPadding {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

export interface ViewportSafeInsets {
  readonly top?: number;
  readonly right?: number;
  readonly bottom?: number;
  readonly left?: number;
}

/**
 * Default asymmetric HUD-safe padding fractions around `dataset.floor.bounds` so
 * default `zoom = 1.0` framing clears the top HUD (`Tầng 4` badge + quick-filter strip)
 * and bottom floating toolbar / mobile dock across desktop, tablet, and mobile viewports.
 */
export const DEFAULT_FLOOR_VIEWBOX_PADDING: FloorViewBoxPadding = {
  top: 0.16,
  right: 0.065,
  bottom: 0.125,
  left: 0.065,
};

export interface PolygonInnerExtent {
  readonly leftX: number;
  readonly rightX: number;
  readonly topY: number;
  readonly bottomY: number;
  readonly availableWidth: number;
  readonly availableHeight: number;
  readonly centerX: number;
  readonly centerY: number;
  readonly bbox: BoundingBox2D;
}

export interface RouteChevron {
  readonly x: number;
  readonly y: number;
  readonly angleDeg: number;
}

export interface DoorRenderGeometry {
  readonly start: Point2D;
  readonly end: Point2D;
  readonly mid: Point2D;
  readonly dirX: number;
  readonly dirY: number;
  readonly normX: number;
  readonly normY: number;
  readonly length: number;
  readonly is4MFPortal: boolean;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function roundCoord(value: number): number {
  return Math.round(value * 10) / 10;
}

/** Converts a list of canonical 2D points into an SVG polygon/polyline `points` attribute string. */
export function pointsToSvgPoints(points: readonly Point2D[]): string {
  return points.map((p) => `${roundCoord(p.x)},${roundCoord(p.y)}`).join(' ');
}

/** Converts a list of canonical 2D points into an SVG `<path d="...">` string. */
export function pointsToSvgPath(
  points: readonly Point2D[],
  closed = false,
): string {
  if (points.length === 0) return '';
  let d = `M ${roundCoord(points[0].x)} ${roundCoord(points[0].y)}`;
  for (let i = 1; i < points.length; i++) {
    d += ` L ${roundCoord(points[i].x)} ${roundCoord(points[i].y)}`;
  }
  if (closed) {
    d += ' Z';
  }
  return d;
}

/**
 * Computes a clean canonical SVG viewBox framing the floor building bounds
 * with asymmetric HUD-safe margins by default so zoom=1.0 displays the entire
 * floor cleanly between the floating top HUD and bottom toolbar/dock.
 *
 * Accepts either a single uniform `paddingFraction` number (backward-compatible)
 * or a partial `FloorViewBoxPadding` override merged onto `DEFAULT_FLOOR_VIEWBOX_PADDING`.
 */
export function computeFloorViewBox(
  bounds: BoundingBox2D,
  padding: number | Partial<FloorViewBoxPadding> = DEFAULT_FLOOR_VIEWBOX_PADDING,
): ViewBoxRect {
  const rawW = Math.max(100, bounds.maxX - bounds.minX);
  const rawH = Math.max(100, bounds.maxY - bounds.minY);

  const resolved: FloorViewBoxPadding =
    typeof padding === 'number'
      ? { top: padding, right: padding, bottom: padding, left: padding }
      : {
          top: padding.top ?? DEFAULT_FLOOR_VIEWBOX_PADDING.top,
          right: padding.right ?? DEFAULT_FLOOR_VIEWBOX_PADDING.right,
          bottom: padding.bottom ?? DEFAULT_FLOOR_VIEWBOX_PADDING.bottom,
          left: padding.left ?? DEFAULT_FLOOR_VIEWBOX_PADDING.left,
        };

  const padLeft = Math.round(rawW * Math.max(0, resolved.left));
  const padRight = Math.round(rawW * Math.max(0, resolved.right));
  const padTop = Math.round(rawH * Math.max(0, resolved.top));
  const padBottom = Math.round(rawH * Math.max(0, resolved.bottom));

  const minX = bounds.minX - padLeft;
  const minY = bounds.minY - padTop;
  const width = rawW + padLeft + padRight;
  const height = rawH + padTop + padBottom;
  return {
    minX,
    minY,
    width,
    height,
    centerX: minX + width / 2,
    centerY: minY + height / 2,
  };
}

/**
 * Carves fractional safe insets (`0..0.45` per side) out of `viewBox` so focused
 * camera bounds avoid open side panels (`RoutePanel`, `RoomDetailsPanel`) and HUD chrome.
 */
export function computeSafeViewBox(
  viewBox: ViewBoxRect,
  safeInsets?: ViewportSafeInsets,
): ViewBoxRect {
  if (!safeInsets) return viewBox;
  let left = clamp(safeInsets.left ?? 0, 0, 0.45);
  let right = clamp(safeInsets.right ?? 0, 0, 0.45);
  let top = clamp(safeInsets.top ?? 0, 0, 0.45);
  let bottom = clamp(safeInsets.bottom ?? 0, 0, 0.45);

  const horizSum = left + right;
  if (horizSum > 0.65) {
    const scale = 0.65 / horizSum;
    left *= scale;
    right *= scale;
  }
  const vertSum = top + bottom;
  if (vertSum > 0.65) {
    const scale = 0.65 / vertSum;
    top *= scale;
    bottom *= scale;
  }

  if (left === 0 && right === 0 && top === 0 && bottom === 0) {
    return viewBox;
  }

  const minX = viewBox.minX + viewBox.width * left;
  const minY = viewBox.minY + viewBox.height * top;
  const width = Math.max(100, viewBox.width * (1 - left - right));
  const height = Math.max(100, viewBox.height * (1 - top - bottom));
  return {
    minX,
    minY,
    width,
    height,
    centerX: minX + width * 0.5,
    centerY: minY + height * 0.5,
  };
}

/**
 * Converts CSS pixel safe insets measured against a rendered SVG container
 * (`preserveAspectRatio="xMidYMid meet"`) into the exact unobstructed rectangle
 * in SVG viewBox coordinates.
 */
export function computePixelSafeViewBox(
  viewBox: ViewBoxRect,
  viewportWidthPx: number,
  viewportHeightPx: number,
  safeInsetsPx?: ViewportSafeInsets,
): ViewBoxRect {
  if (!safeInsetsPx || viewportWidthPx <= 0 || viewportHeightPx <= 0) {
    return viewBox;
  }

  let leftPx = Math.max(0, safeInsetsPx.left ?? 0);
  let rightPx = Math.max(0, safeInsetsPx.right ?? 0);
  let topPx = Math.max(0, safeInsetsPx.top ?? 0);
  let bottomPx = Math.max(0, safeInsetsPx.bottom ?? 0);

  const maxHorizPx = viewportWidthPx * 0.62;
  if (leftPx + rightPx > maxHorizPx && leftPx + rightPx > 0) {
    const scale = maxHorizPx / (leftPx + rightPx);
    leftPx *= scale;
    rightPx *= scale;
  }
  const maxVertPx = viewportHeightPx * 0.48;
  if (topPx + bottomPx > maxVertPx && topPx + bottomPx > 0) {
    const scale = maxVertPx / (topPx + bottomPx);
    topPx *= scale;
    bottomPx *= scale;
  }

  if (leftPx === 0 && rightPx === 0 && topPx === 0 && bottomPx === 0) {
    return viewBox;
  }

  const svgScale = Math.min(
    viewportWidthPx / viewBox.width,
    viewportHeightPx / viewBox.height,
  );
  if (svgScale <= 1e-6) return viewBox;

  const visibleW = viewportWidthPx / svgScale;
  const visibleH = viewportHeightPx / svgScale;
  const visMinX = viewBox.centerX - visibleW * 0.5;
  const visMinY = viewBox.centerY - visibleH * 0.5;

  const minX = visMinX + leftPx / svgScale;
  const maxX = visMinX + (viewportWidthPx - rightPx) / svgScale;
  const minY = visMinY + topPx / svgScale;
  const maxY = visMinY + (viewportHeightPx - bottomPx) / svgScale;

  const width = Math.max(100, maxX - minX);
  const height = Math.max(100, maxY - minY);
  return {
    minX,
    minY,
    width,
    height,
    centerX: minX + width * 0.5,
    centerY: minY + height * 0.5,
  };
}

/**
 * Computes the horizontal and vertical chord of `polygon` passing through `anchor`
 * so text labels can be strictly sized and centered inside angled or irregular rooms
 * without bleeding across walls.
 */
export function computePolygonInnerExtentAt(
  polygon: readonly Point2D[],
  anchor: Point2D,
): PolygonInnerExtent {
  const bbox = computeBoundingBox(polygon);
  const xs: number[] = [];
  const ys: number[] = [];
  const n = polygon.length;

  for (let i = 0; i < n; i++) {
    const p1 = polygon[i];
    const p2 = polygon[(i + 1) % n];

    // Horizontal ray intersections at y = anchor.y
    if ((p1.y <= anchor.y && p2.y > anchor.y) || (p2.y <= anchor.y && p1.y > anchor.y)) {
      const t = (anchor.y - p1.y) / (p2.y - p1.y);
      xs.push(p1.x + t * (p2.x - p1.x));
    }

    // Vertical ray intersections at x = anchor.x
    if ((p1.x <= anchor.x && p2.x > anchor.x) || (p2.x <= anchor.x && p1.x > anchor.x)) {
      const t = (anchor.x - p1.x) / (p2.x - p1.x);
      ys.push(p1.y + t * (p2.y - p1.y));
    }
  }

  xs.sort((a, b) => a - b);
  ys.sort((a, b) => a - b);

  let leftX = bbox.minX;
  let rightX = bbox.maxX;
  for (let i = 0; i + 1 < xs.length; i += 2) {
    if (xs[i] <= anchor.x + 1e-3 && xs[i + 1] >= anchor.x - 1e-3) {
      leftX = xs[i];
      rightX = xs[i + 1];
      break;
    }
  }

  let topY = bbox.minY;
  let bottomY = bbox.maxY;
  for (let i = 0; i + 1 < ys.length; i += 2) {
    if (ys[i] <= anchor.y + 1e-3 && ys[i + 1] >= anchor.y - 1e-3) {
      topY = ys[i];
      bottomY = ys[i + 1];
      break;
    }
  }

  return {
    leftX,
    rightX,
    topY,
    bottomY,
    availableWidth: Math.max(0, rightX - leftX),
    availableHeight: Math.max(0, bottomY - topY),
    centerX: (leftX + rightX) * 0.5,
    centerY: (topY + bottomY) * 0.5,
    bbox,
  };
}

/**
 * Checks whether all 4 corners and mid-edge samples of `rect` lie inside `polygon`
 * with at least `wallClearance` margin from the room boundary.
 */
export function isRectStrictlyInsidePolygon(
  rect: BoundingBox2D,
  polygon: readonly Point2D[],
  wallClearance = 4,
): boolean {
  const expanded: readonly Point2D[] = [
    { x: rect.minX - wallClearance, y: rect.minY - wallClearance },
    { x: rect.maxX + wallClearance, y: rect.minY - wallClearance },
    { x: rect.maxX + wallClearance, y: rect.maxY + wallClearance },
    { x: rect.minX - wallClearance, y: rect.maxY + wallClearance },
    { x: (rect.minX + rect.maxX) * 0.5, y: rect.minY - wallClearance },
    { x: (rect.minX + rect.maxX) * 0.5, y: rect.maxY + wallClearance },
    { x: rect.minX - wallClearance, y: (rect.minY + rect.maxY) * 0.5 },
    { x: rect.maxX + wallClearance, y: (rect.minY + rect.maxY) * 0.5 },
  ];

  for (const pt of expanded) {
    if (!isPointInPolygon(pt, polygon, true, 0.5)) {
      return false;
    }
  }
  return true;
}

/**
 * Computes evenly spaced directional flow chevrons along a route polyline,
 * omitting start/end zones so chevrons never collide with origin/destination pins.
 */
export function sampleRouteChevrons(
  points: readonly Point2D[],
  spacing = 240,
  endClearance = 130,
): RouteChevron[] {
  if (points.length < 2) return [];

  let totalLength = 0;
  const segLengths: number[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const len = distance2D(points[i], points[i + 1]);
    segLengths.push(len);
    totalLength += len;
  }

  if (totalLength < endClearance * 2 + 40) {
    // Short route: place a single midpoint chevron if long enough
    if (totalLength >= 120) {
      const midTarget = totalLength * 0.5;
      let acc = 0;
      for (let i = 0; i < segLengths.length; i++) {
        const len = segLengths[i];
        if (len > 1e-3 && acc + len >= midTarget) {
          const t = (midTarget - acc) / len;
          const a = points[i];
          const b = points[i + 1];
          return [
            {
              x: a.x + (b.x - a.x) * t,
              y: a.y + (b.y - a.y) * t,
              angleDeg: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI,
            },
          ];
        }
        acc += len;
      }
    }
    return [];
  }

  const chevrons: RouteChevron[] = [];
  let nextSampleDist = endClearance;
  let traversed = 0;

  for (let i = 0; i < segLengths.length; i++) {
    const len = segLengths[i];
    const a = points[i];
    const b = points[i + 1];
    if (len <= 1e-3) continue;
    const angleDeg = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;

    while (nextSampleDist <= traversed + len && nextSampleDist <= totalLength - endClearance) {
      const t = (nextSampleDist - traversed) / len;
      chevrons.push({
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        angleDeg,
      });
      nextSampleDist += spacing;
    }

    traversed += len;
  }

  return chevrons;
}

/** Computes direction, normal, and portal metadata for rendering an architectural door threshold. */
export function computeDoorRenderGeometry(door: SpatialDoor): DoorRenderGeometry {
  const { start, end } = door.segment;
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length = Math.hypot(dx, dy);
  const dirX = length > 1e-3 ? dx / length : 1;
  const dirY = length > 1e-3 ? dy / length : 0;
  const normX = -dirY;
  const normY = dirX;
  const mid: Point2D = {
    x: (start.x + end.x) * 0.5,
    y: (start.y + end.y) * 0.5,
  };
  const is4MFPortal =
    door.roomId === 'keangnam-f04-entrance-4mf' || door.id.includes('4mf');

  return {
    start,
    end,
    mid,
    dirX,
    dirY,
    normX,
    normY,
    length: length > 1e-3 ? length : door.width,
    is4MFPortal,
  };
}

/**
 * Computes canonical zoom transform parameters (k, tx, ty) to frame a target bounding box
 * cleanly inside the given SVG viewBox, honoring optional fractional `safeInsets` when
 * floating panels (e.g. `RoutePanel` or `RoomDetailsPanel`) occupy viewport edges.
 */
export function computeFitBoundsTransform(
  bbox: BoundingBox2D,
  viewBox: ViewBoxRect,
  paddingRatio = 0.16,
  minZoom = MIN_ZOOM_SCALE,
  maxZoom = MAX_ZOOM_SCALE,
  safeInsets?: ViewportSafeInsets,
): { k: number; tx: number; ty: number; center: Point2D } {
  const targetRect = safeInsets
    ? computeSafeViewBox(viewBox, safeInsets)
    : viewBox;
  const boxW = Math.max(160, bbox.maxX - bbox.minX);
  const boxH = Math.max(160, bbox.maxY - bbox.minY);
  const safePad = clamp(paddingRatio, 0.02, 0.4);
  const availW = targetRect.width * (1 - safePad * 2);
  const availH = targetRect.height * (1 - safePad * 2);
  const k = clamp(Math.min(availW / boxW, availH / boxH), minZoom, maxZoom);
  const cx = (bbox.minX + bbox.maxX) * 0.5;
  const cy = (bbox.minY + bbox.maxY) * 0.5;
  const tx = targetRect.centerX - cx * k;
  const ty = targetRect.centerY - cy * k;
  return { k, tx, ty, center: { x: cx, y: cy } };
}
