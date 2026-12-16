import type { BoundingBox2D, LineSegment2D, Point2D } from '../types/spatial';

export const DEFAULT_EPSILON = 1e-4;
export const DEFAULT_INTERIOR_OVERLAP_EPSILON = 0.5;

export interface CollinearOverlapResult {
  start: Point2D;
  end: Point2D;
  length: number;
}

export interface PolygonSelfIntersectionIssue {
  reason:
    | 'too_few_vertices'
    | 'non_finite_vertex'
    | 'zero_area'
    | 'duplicate_adjacent_vertex'
    | 'adjacent_edge_foldback'
    | 'non_adjacent_edge_intersection';
  edgeIndexA?: number;
  edgeIndexB?: number;
  message: string;
}

export function isFinitePoint(p: Point2D): boolean {
  return Number.isFinite(p.x) && Number.isFinite(p.y);
}

export function distance2D(a: Point2D, b: Point2D): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function pointsEqual(a: Point2D, b: Point2D, eps = 1e-6): boolean {
  return distance2D(a, b) <= eps;
}

export function computeBoundingBox(points: readonly Point2D[]): BoundingBox2D {
  if (points.length === 0) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, minY, maxX, maxY };
}

/**
 * Checks whether two axis-aligned bounding boxes overlap.
 * Pass a negative `margin` (e.g. `-eps`) to require strict interior bbox overlap > `eps`.
 */
export function boundingBoxesOverlap(
  a: BoundingBox2D,
  b: BoundingBox2D,
  margin = 0,
): boolean {
  return (
    a.minX <= b.maxX + margin &&
    a.maxX >= b.minX - margin &&
    a.minY <= b.maxY + margin &&
    a.maxY >= b.minY - margin
  );
}

export function pointInBoundingBox(
  p: Point2D,
  bbox: BoundingBox2D,
  margin = 0,
): boolean {
  return (
    p.x >= bbox.minX - margin &&
    p.x <= bbox.maxX + margin &&
    p.y >= bbox.minY - margin &&
    p.y <= bbox.maxY + margin
  );
}

/**
 * Shoelace signed area: 0.5 * sum(x_i * y_{i+1} - x_{i+1} * y_i).
 * In top-left screen/canonical coordinates (+X right, +Y down), positive signed area
 * matches the UAI 2.5D renderer's canonical positive winding (`ensureCCW` in geometry.ts).
 */
export function polygonSignedArea(polygon: readonly Point2D[]): number {
  const n = polygon.length;
  if (n < 3) return 0;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const p1 = polygon[i];
    const p2 = polygon[(i + 1) % n];
    sum += p1.x * p2.y - p2.x * p1.y;
  }
  return sum * 0.5;
}

export function polygonArea(polygon: readonly Point2D[]): number {
  return Math.abs(polygonSignedArea(polygon));
}

export function polygonWinding(
  polygon: readonly Point2D[],
  areaEps = DEFAULT_EPSILON,
): 'positive' | 'negative' | 'degenerate' {
  const area = polygonSignedArea(polygon);
  if (Math.abs(area) <= areaEps) return 'degenerate';
  return area > 0 ? 'positive' : 'negative';
}

export function ensurePositiveWinding(polygon: readonly Point2D[]): Point2D[] {
  return polygonSignedArea(polygon) < 0 ? [...polygon].reverse() : [...polygon];
}

export function polygonCentroid(polygon: readonly Point2D[]): Point2D {
  const n = polygon.length;
  if (n === 0) return { x: 0, y: 0 };
  let areaTwice = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < n; i++) {
    const p1 = polygon[i];
    const p2 = polygon[(i + 1) % n];
    const cross = p1.x * p2.y - p2.x * p1.y;
    areaTwice += cross;
    cx += (p1.x + p2.x) * cross;
    cy += (p1.y + p2.y) * cross;
  }
  const factor = areaTwice * 3;
  if (Math.abs(factor) <= 1e-6) {
    let sx = 0;
    let sy = 0;
    for (const p of polygon) {
      sx += p.x;
      sy += p.y;
    }
    return { x: sx / n, y: sy / n };
  }
  return { x: cx / factor, y: cy / factor };
}

export function closestPointOnSegment(p: Point2D, a: Point2D, b: Point2D): Point2D {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const lenSq = vx * vx + vy * vy;
  if (lenSq <= 1e-12) return { x: a.x, y: a.y };
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / lenSq));
  return { x: a.x + t * vx, y: a.y + t * vy };
}

export function pointToSegmentDistance(p: Point2D, a: Point2D, b: Point2D): number {
  const closest = closestPointOnSegment(p, a, b);
  return distance2D(p, closest);
}

export function isPointOnSegment(
  p: Point2D,
  a: Point2D,
  b: Point2D,
  eps = DEFAULT_EPSILON,
): boolean {
  return pointToSegmentDistance(p, a, b) <= eps;
}

export function pointToPolygonBoundaryDistance(
  p: Point2D,
  polygon: readonly Point2D[],
): number {
  const n = polygon.length;
  if (n === 0) return Infinity;
  if (n === 1) return distance2D(p, polygon[0]);
  let minDist = Infinity;
  for (let i = 0; i < n; i++) {
    const d = pointToSegmentDistance(p, polygon[i], polygon[(i + 1) % n]);
    if (d < minDist) minDist = d;
  }
  return minDist;
}

export function isPointOnPolygonBoundary(
  p: Point2D,
  polygon: readonly Point2D[],
  eps = 1e-3,
): boolean {
  return pointToPolygonBoundaryDistance(p, polygon) <= eps;
}

/**
 * Classifies a point relative to a simple polygon using boundary distance tolerance first
 * followed by Jordan ray-casting, eliminating boundary ray-casting tie instability.
 */
export function classifyPointInPolygon(
  p: Point2D,
  polygon: readonly Point2D[],
  boundaryEps = 1e-3,
): 'inside' | 'boundary' | 'outside' {
  const n = polygon.length;
  if (n < 3) return 'outside';
  if (isPointOnPolygonBoundary(p, polygon, boundaryEps)) {
    return 'boundary';
  }
  let inside = false;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const pi = polygon[i];
    const pj = polygon[j];
    const intersectsY = pi.y > p.y !== pj.y > p.y;
    if (intersectsY) {
      const xIntersect = ((pj.x - pi.x) * (p.y - pi.y)) / (pj.y - pi.y) + pi.x;
      if (p.x < xIntersect) {
        inside = !inside;
      }
    }
  }
  return inside ? 'inside' : 'outside';
}

export function isPointInPolygon(
  p: Point2D,
  polygon: readonly Point2D[],
  includeBoundary = true,
  boundaryEps = 1e-3,
): boolean {
  const cls = classifyPointInPolygon(p, polygon, boundaryEps);
  return includeBoundary ? cls === 'inside' || cls === 'boundary' : cls === 'inside';
}

export function isPointStrictlyInPolygon(
  p: Point2D,
  polygon: readonly Point2D[],
  minClearanceEps = 0.5,
): boolean {
  return classifyPointInPolygon(p, polygon, minClearanceEps) === 'inside';
}

/**
 * Computes the strict interior crossing point of two non-parallel line segments.
 * Returns null if parallel, collinear, disjoint, or if the intersection occurs within
 * `eps` Euclidean distance of any endpoint (so shared vertices / T-junctions return null).
 */
export function segmentProperIntersectionPoint(
  a1: Point2D,
  a2: Point2D,
  b1: Point2D,
  b2: Point2D,
  eps = DEFAULT_EPSILON,
): Point2D | null {
  const rx = a2.x - a1.x;
  const ry = a2.y - a1.y;
  const sx = b2.x - b1.x;
  const sy = b2.y - b1.y;
  const lenA = Math.hypot(rx, ry);
  const lenB = Math.hypot(sx, sy);
  if (lenA <= eps || lenB <= eps) return null;

  const denom = rx * sy - ry * sx;
  if (Math.abs(denom) <= 1e-9 * lenA * lenB) {
    return null;
  }

  const dx = b1.x - a1.x;
  const dy = b1.y - a1.y;
  const t = (dx * sy - dy * sx) / denom;
  const u = (dx * ry - dy * rx) / denom;

  if (t <= 0 || t >= 1 || u <= 0 || u >= 1) {
    return null;
  }

  if (
    pointToSegmentDistance(a1, b1, b2) <= eps ||
    pointToSegmentDistance(a2, b1, b2) <= eps ||
    pointToSegmentDistance(b1, a1, a2) <= eps ||
    pointToSegmentDistance(b2, a1, a2) <= eps
  ) {
    return null;
  }

  return {
    x: a1.x + t * rx,
    y: a1.y + t * ry,
  };
}

export function segmentsProperlyIntersect(
  a1: Point2D,
  a2: Point2D,
  b1: Point2D,
  b2: Point2D,
  eps = DEFAULT_EPSILON,
): boolean {
  return segmentProperIntersectionPoint(a1, a2, b1, b2, eps) !== null;
}

/**
 * Checks whether two segments are collinear within `eps` and share a 1D interval of length > `eps`.
 */
export function getCollinearOverlap(
  a1: Point2D,
  a2: Point2D,
  b1: Point2D,
  b2: Point2D,
  eps = 1e-3,
): CollinearOverlapResult | null {
  let p1 = a1;
  let p2 = a2;
  let q1 = b1;
  let q2 = b2;
  let lenP = distance2D(p1, p2);
  let lenQ = distance2D(q1, q2);

  if (lenQ > lenP) {
    p1 = b1;
    p2 = b2;
    q1 = a1;
    q2 = a2;
    const tmp = lenP;
    lenP = lenQ;
    lenQ = tmp;
  }

  if (lenP <= eps || lenQ <= eps) return null;

  const ux = (p2.x - p1.x) / lenP;
  const uy = (p2.y - p1.y) / lenP;

  const perp1 = Math.abs(ux * (q1.y - p1.y) - uy * (q1.x - p1.x));
  const perp2 = Math.abs(ux * (q2.y - p1.y) - uy * (q2.x - p1.x));
  if (perp1 > eps || perp2 > eps) return null;

  const s1 = (q1.x - p1.x) * ux + (q1.y - p1.y) * uy;
  const s2 = (q2.x - p1.x) * ux + (q2.y - p1.y) * uy;
  const lo = Math.max(0, Math.min(s1, s2));
  const hi = Math.min(lenP, Math.max(s1, s2));
  const overlapLen = hi - lo;
  if (overlapLen <= eps) return null;

  return {
    start: { x: p1.x + ux * lo, y: p1.y + uy * lo },
    end: { x: p1.x + ux * hi, y: p1.y + uy * hi },
    length: overlapLen,
  };
}

export function segmentsCollinearOverlap(
  a1: Point2D,
  a2: Point2D,
  b1: Point2D,
  b2: Point2D,
  eps = 1e-3,
): boolean {
  return getCollinearOverlap(a1, a2, b1, b2, eps) !== null;
}

/**
 * Closed segment intersection (including proper crossing, endpoint touching, and collinear overlap).
 */
export function segmentsIntersect(
  a1: Point2D,
  a2: Point2D,
  b1: Point2D,
  b2: Point2D,
  eps = DEFAULT_EPSILON,
): boolean {
  if (
    pointToSegmentDistance(a1, b1, b2) <= eps ||
    pointToSegmentDistance(a2, b1, b2) <= eps ||
    pointToSegmentDistance(b1, a1, a2) <= eps ||
    pointToSegmentDistance(b2, a1, a2) <= eps
  ) {
    return true;
  }

  const rx = a2.x - a1.x;
  const ry = a2.y - a1.y;
  const sx = b2.x - b1.x;
  const sy = b2.y - b1.y;
  const lenA = Math.hypot(rx, ry);
  const lenB = Math.hypot(sx, sy);
  if (lenA <= eps || lenB <= eps) return false;

  const denom = rx * sy - ry * sx;
  if (Math.abs(denom) <= 1e-9 * lenA * lenB) {
    return false;
  }

  const dx = b1.x - a1.x;
  const dy = b1.y - a1.y;
  const t = (dx * sy - dy * sx) / denom;
  const u = (dx * ry - dy * rx) / denom;
  return t > 0 && t < 1 && u > 0 && u < 1;
}

/**
 * Returns detailed diagnostic info if a polygon has self-intersections, degenerate area,
 * duplicate consecutive vertices, or 180-degree edge foldbacks, or null if valid & simple.
 *
 * Note: 0-degree collinear vertices along straight walls (inserted for T-junction sharing
 * between adjacent rooms) are valid and supported.
 */
export function findPolygonSelfIntersection(
  polygon: readonly Point2D[],
  eps = DEFAULT_EPSILON,
): PolygonSelfIntersectionIssue | null {
  const n = polygon.length;
  if (n < 3) {
    return {
      reason: 'too_few_vertices',
      message: `Polygon has ${n} vertices (minimum 3 required).`,
    };
  }

  for (let i = 0; i < n; i++) {
    if (!isFinitePoint(polygon[i])) {
      return {
        reason: 'non_finite_vertex',
        edgeIndexA: i,
        message: `Polygon contains non-finite vertex at index ${i}.`,
      };
    }
  }

  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n;
    if (distance2D(polygon[i], polygon[next]) <= eps) {
      return {
        reason: 'duplicate_adjacent_vertex',
        edgeIndexA: i,
        edgeIndexB: next,
        message: `Duplicate consecutive vertices at indices ${i} and ${next}.`,
      };
    }
  }

  if (polygonArea(polygon) <= eps) {
    return {
      reason: 'zero_area',
      message: 'Polygon is degenerate with near-zero area.',
    };
  }

  for (let i = 0; i < n; i++) {
    const a1 = polygon[i];
    const a2 = polygon[(i + 1) % n];
    const nextIdx = (i + 1) % n;
    const b1 = polygon[nextIdx];
    const b2 = polygon[(nextIdx + 1) % n];

    // Adjacent edges share a2 === b1; ensure they do not fold back 180 degrees onto each other.
    if (segmentsCollinearOverlap(a1, a2, b1, b2, eps)) {
      return {
        reason: 'adjacent_edge_foldback',
        edgeIndexA: i,
        edgeIndexB: nextIdx,
        message: `Adjacent edges ${i} and ${nextIdx} fold back onto each other.`,
      };
    }

    for (let j = i + 2; j < n; j++) {
      // Skip first and last edge pair because they are adjacent at vertex 0.
      if (i === 0 && j === n - 1) continue;
      const c1 = polygon[j];
      const c2 = polygon[(j + 1) % n];
      if (segmentsIntersect(a1, a2, c1, c2, eps)) {
        return {
          reason: 'non_adjacent_edge_intersection',
          edgeIndexA: i,
          edgeIndexB: j,
          message: `Non-adjacent edges ${i} and ${j} intersect.`,
        };
      }
    }
  }

  return null;
}

export function polygonHasSelfIntersection(
  polygon: readonly Point2D[],
  eps = DEFAULT_EPSILON,
): boolean {
  return findPolygonSelfIntersection(polygon, eps) !== null;
}

/**
 * Splits segment [a, b] at every parameter t where [a, b] intersects or touches any edge or vertex of `polygon`.
 */
function splitSegmentByPolygonBoundary(
  a: Point2D,
  b: Point2D,
  polygon: readonly Point2D[],
  eps: number,
): LineSegment2D[] {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenAB = Math.hypot(dx, dy);
  if (lenAB <= eps) {
    return [{ start: a, end: b }];
  }

  const ux = dx / lenAB;
  const uy = dy / lenAB;
  const rawParams: number[] = [0, 1];
  const n = polygon.length;

  for (let i = 0; i < n; i++) {
    const p = polygon[i];
    const q = polygon[(i + 1) % n];
    const rx = q.x - p.x;
    const ry = q.y - p.y;
    const lenPQ = Math.hypot(rx, ry);

    // Project endpoints p and q if they lie close to line a->b
    for (const v of [p, q]) {
      const perp = Math.abs(ux * (v.y - a.y) - uy * (v.x - a.x));
      if (perp <= eps) {
        const proj = ((v.x - a.x) * ux + (v.y - a.y) * uy) / lenAB;
        if (proj > 0 && proj < 1) {
          rawParams.push(proj);
        }
      }
    }

    if (lenPQ <= eps) continue;

    const denom = dx * ry - dy * rx;
    if (Math.abs(denom) > 1e-9 * lenAB * lenPQ) {
      const px = p.x - a.x;
      const py = p.y - a.y;
      const t = (px * ry - py * rx) / denom;
      const u = (px * dy - py * dx) / denom;
      const uMargin = eps / lenPQ;
      if (t > 0 && t < 1 && u >= -uMargin && u <= 1 + uMargin) {
        rawParams.push(t);
      }
    }
  }

  rawParams.sort((x, y) => x - y);
  const tEps = Math.min(0.25, eps / lenAB);
  const merged: number[] = [rawParams[0]];
  for (let i = 1; i < rawParams.length; i++) {
    if (rawParams[i] - merged[merged.length - 1] > tEps) {
      merged.push(rawParams[i]);
    }
  }
  if (merged[merged.length - 1] < 1 - tEps) {
    merged.push(1);
  } else {
    merged[merged.length - 1] = 1;
  }

  const subSegments: LineSegment2D[] = [];
  for (let i = 0; i < merged.length - 1; i++) {
    const t0 = merged[i];
    const t1 = merged[i + 1];
    subSegments.push({
      start: { x: a.x + dx * t0, y: a.y + dy * t0 },
      end: { x: a.x + dx * t1, y: a.y + dy * t1 },
    });
  }
  return subSegments;
}

/**
 * Checks whether segment [a, b] enters the strict interior of `polygon` (with clearance `eps`).
 * Segments that merely run along or touch the exterior boundary of `polygon` return false.
 */
export function segmentEntersPolygonInterior(
  a: Point2D,
  b: Point2D,
  polygon: readonly Point2D[],
  eps = DEFAULT_INTERIOR_OVERLAP_EPSILON,
): boolean {
  if (polygon.length < 3) return false;
  const segBBox = computeBoundingBox([a, b]);
  const polyBBox = computeBoundingBox(polygon);
  if (!boundingBoxesOverlap(segBBox, polyBBox, -eps)) {
    return false;
  }

  const subSegments = splitSegmentByPolygonBoundary(a, b, polygon, eps);
  for (const sub of subSegments) {
    if (distance2D(sub.start, sub.end) <= eps) continue;
    const mid: Point2D = {
      x: (sub.start.x + sub.end.x) * 0.5,
      y: (sub.start.y + sub.end.y) * 0.5,
    };
    if (isPointStrictlyInPolygon(mid, polygon, eps)) {
      return true;
    }
  }

  return (
    isPointStrictlyInPolygon(a, polygon, eps) ||
    isPointStrictlyInPolygon(b, polygon, eps)
  );
}

/**
 * Checks whether two simple polygons (convex or concave) share any interior area beyond `eps` tolerance.
 *
 * Valid shared partition walls, shared corner vertices, and T-junction split walls return `false`,
 * while partial overlaps, cross-cutting bands, proper containment, and duplicate polygons return `true`.
 */
export function polygonsHaveInteriorOverlap(
  polyA: readonly Point2D[],
  polyB: readonly Point2D[],
  eps = DEFAULT_INTERIOR_OVERLAP_EPSILON,
): boolean {
  if (polyA.length < 3 || polyB.length < 3) return false;

  const bboxA = computeBoundingBox(polyA);
  const bboxB = computeBoundingBox(polyB);
  if (!boundingBoxesOverlap(bboxA, bboxB, -eps)) {
    return false;
  }

  // 1. Proper edge crossing check
  for (let i = 0; i < polyA.length; i++) {
    const a1 = polyA[i];
    const a2 = polyA[(i + 1) % polyA.length];
    for (let j = 0; j < polyB.length; j++) {
      const b1 = polyB[j];
      const b2 = polyB[(j + 1) % polyB.length];
      if (segmentsProperlyIntersect(a1, a2, b1, b2, eps)) {
        return true;
      }
    }
  }

  // 2. Boundary sub-arc interior penetration (covers vertex-in-polygon, cross-cutting bands, and containment)
  for (let i = 0; i < polyA.length; i++) {
    if (segmentEntersPolygonInterior(polyA[i], polyA[(i + 1) % polyA.length], polyB, eps)) {
      return true;
    }
  }
  for (let j = 0; j < polyB.length; j++) {
    if (segmentEntersPolygonInterior(polyB[j], polyB[(j + 1) % polyB.length], polyA, eps)) {
      return true;
    }
  }

  // 3. Same-side shared boundary check (catches identical/duplicate polygons sharing all boundary edges)
  const probeOffset = Math.max(eps * 2, 1.0);
  const probeClearance = eps * 0.5;
  for (let i = 0; i < polyA.length; i++) {
    const a1 = polyA[i];
    const a2 = polyA[(i + 1) % polyA.length];
    for (let j = 0; j < polyB.length; j++) {
      const b1 = polyB[j];
      const b2 = polyB[(j + 1) % polyB.length];
      const overlap = getCollinearOverlap(a1, a2, b1, b2, eps);
      if (overlap && overlap.length > eps * 2) {
        const dx = overlap.end.x - overlap.start.x;
        const dy = overlap.end.y - overlap.start.y;
        const len = Math.hypot(dx, dy);
        if (len <= eps) continue;
        const nx = -dy / len;
        const ny = dx / len;
        const mid: Point2D = {
          x: (overlap.start.x + overlap.end.x) * 0.5,
          y: (overlap.start.y + overlap.end.y) * 0.5,
        };
        const probePlus: Point2D = {
          x: mid.x + nx * probeOffset,
          y: mid.y + ny * probeOffset,
        };
        const probeMinus: Point2D = {
          x: mid.x - nx * probeOffset,
          y: mid.y - ny * probeOffset,
        };
        if (
          (isPointStrictlyInPolygon(probePlus, polyA, probeClearance) &&
            isPointStrictlyInPolygon(probePlus, polyB, probeClearance)) ||
          (isPointStrictlyInPolygon(probeMinus, polyA, probeClearance) &&
            isPointStrictlyInPolygon(probeMinus, polyB, probeClearance))
        ) {
          return true;
        }
      }
    }
  }

  return false;
}
