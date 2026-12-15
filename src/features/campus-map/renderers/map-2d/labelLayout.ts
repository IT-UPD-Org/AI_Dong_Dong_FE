import {
  boundingBoxesOverlap,
  distance2D,
  isPointInPolygon,
} from '../../core/geometry/polygon';
import type {
  BoundingBox2D,
  Point2D,
  SpatialFloorDataset,
  SpatialRoom,
} from '../../core/types/spatial';
import {
  clamp,
  computePolygonInnerExtentAt,
  isRectStrictlyInsidePolygon,
} from './geometryUtils';
import type {
  ComputedLabelItem,
  SemanticLabelLayoutOptions,
  SemanticZoomTier,
} from './types';

export const DEFAULT_LOW_ZOOM_MAX = 0.75;
export const DEFAULT_HIGH_ZOOM_MIN = 1.55;

/**
 * Classifies a zoom scale into the 3 semantic label tiers:
 * - low:    zoom < 0.75  (Zone headers + major landmarks)
 * - medium: 0.75 <= zoom < 1.55 (All 59 room codes + key functional spaces)
 * - high:   zoom >= 1.55 (Room codes + Vietnamese/English subtitles where polygon fits)
 */
export function getSemanticZoomTier(
  zoom: number,
  lowZoomMax = DEFAULT_LOW_ZOOM_MAX,
  highZoomMin = DEFAULT_HIGH_ZOOM_MIN,
): SemanticZoomTier {
  if (zoom < lowZoomMax) return 'low';
  if (zoom >= highZoomMin) return 'high';
  return 'medium';
}

/**
 * Conservative deterministic width estimator for sans-serif / tabular UI typography
 * in canonical SVG units so bounding-box collision checks prevent overlaps across browsers.
 */
export function estimateTextWidth(text: string, fontSize: number): number {
  let units = 0;
  for (const ch of text) {
    if (ch === ' ') {
      units += 0.32;
    } else if (ch === '-' || ch === '·' || ch === '.' || ch === '/' || ch === 'I' || ch === 'l' || ch === 'i' || ch === '1') {
      units += 0.42;
    } else if (ch === 'W' || ch === 'M' || ch === 'm' || ch === 'w') {
      units += 0.82;
    } else if (ch >= 'A' && ch <= 'Z') {
      units += 0.68;
    } else if (ch >= '0' && ch <= '9') {
      units += 0.62;
    } else {
      units += 0.58;
    }
  }
  return Math.max(fontSize * 0.8, units * fontSize);
}

function buildLabelBBox(
  x: number,
  y: number,
  primaryText: string,
  primaryFontSize: number,
  secondaryText?: string,
  secondaryFontSize?: number,
  padXFactor = 0.16,
  padYFactor = 0.14,
): BoundingBox2D {
  const primaryW = estimateTextWidth(primaryText, primaryFontSize);
  const secondaryW =
    secondaryText && secondaryFontSize
      ? estimateTextWidth(secondaryText, secondaryFontSize)
      : 0;
  const contentW = Math.max(primaryW, secondaryW);
  const lineGap = secondaryText && secondaryFontSize ? secondaryFontSize * 0.34 : 0;
  const contentH =
    primaryFontSize + (secondaryText && secondaryFontSize ? lineGap + secondaryFontSize : 0);

  const padX = primaryFontSize * padXFactor;
  const padY = primaryFontSize * padYFactor;
  const halfW = contentW * 0.5 + padX;
  const halfH = contentH * 0.5 + padY;

  return {
    minX: x - halfW,
    minY: y - halfH,
    maxX: x + halfW,
    maxY: y + halfH,
  };
}

function collidesWithAny(
  candidate: BoundingBox2D,
  placed: readonly BoundingBox2D[],
  margin: number,
): boolean {
  for (const box of placed) {
    if (boundingBoxesOverlap(candidate, box, margin)) {
      return true;
    }
  }
  return false;
}

function getShortFunctionalPrimary(room: SpatialRoom): string {
  switch (room.category) {
    case 'canteen':
      return 'Căn tin';
    case 'multimedia_lab':
      return 'Multimedia Lab';
    case 'open_space':
      return 'Không gian mở';
    case 'elevator':
      return 'Thang máy';
    case 'entrance':
      return 'Lối vào 4MF';
    case 'restroom':
      return 'WC';
    default:
      return room.nameVi ?? room.nameEn ?? '';
  }
}

function getHighZoomSubtitle(room: SpatialRoom): string | undefined {
  if (room.kind === 'coded_room') {
    if (room.category === 'library') {
      return 'Thư viện · Library';
    }
    if (room.category === 'hall') {
      if (room.roomCode === 'A07') {
        return 'Giảng đường';
      }
      return 'Hội trường';
    }
    if (room.nameEn && room.nameEn !== room.roomCode) {
      return room.nameEn;
    }
    if (room.nameVi && room.nameVi !== room.roomCode) {
      return room.nameVi;
    }
    return undefined;
  }

  if (room.kind === 'functional_space') {
    switch (room.category) {
      case 'canteen':
        return 'Canteen';
      case 'multimedia_lab':
        return 'Lab Đa phương tiện';
      case 'open_space':
        return 'Open Space';
      case 'elevator':
        return 'Elevator';
      case 'entrance':
        return '4MF Car Park';
      case 'restroom':
        return 'Restrooms';
      default:
        return room.nameEn;
    }
  }

  return undefined;
}

interface LandmarkCandidate {
  readonly id: string;
  readonly roomId?: string;
  readonly primaryText: string;
  readonly secondaryText?: string;
  readonly anchor: Point2D;
  readonly priority: number;
}

function collectLowZoomLandmarks(dataset: SpatialFloorDataset): LandmarkCandidate[] {
  const candidates: LandmarkCandidate[] = [];

  // 1. Library (E01)
  const libraryRoom = dataset.rooms.find(
    (r) => r.category === 'library' || r.roomCode === 'E01',
  );
  if (libraryRoom) {
    candidates.push({
      id: `landmark-${libraryRoom.id}`,
      roomId: libraryRoom.id,
      primaryText: libraryRoom.roomCode ? `Thư viện ${libraryRoom.roomCode}` : 'Thư viện',
      anchor: libraryRoom.labelPosition,
      priority: 100,
    });
  }

  // 2. Hall A05 logical group (midway between A05-1 and A05-2)
  const a05Group = dataset.logicalGroups.find((g) => g.groupCode === 'A05');
  if (a05Group && a05Group.memberRoomIds.length > 0) {
    const members = a05Group.memberRoomIds
      .map((mid) => dataset.rooms.find((r) => r.id === mid))
      .filter((r): r is SpatialRoom => r !== undefined);
    if (members.length > 0) {
      const avgX =
        members.reduce((sum, m) => sum + m.labelPosition.x, 0) / members.length;
      const avgY =
        members.reduce((sum, m) => sum + m.labelPosition.y, 0) / members.length;
      candidates.push({
        id: `landmark-${a05Group.id}`,
        roomId: members[0].id,
        primaryText: 'Hội trường A05',
        anchor: { x: avgX, y: avgY },
        priority: 98,
      });
    }
  }

  // 3. Multimedia Lab
  const mmLab = dataset.rooms.find((r) => r.category === 'multimedia_lab');
  if (mmLab) {
    candidates.push({
      id: `landmark-${mmLab.id}`,
      roomId: mmLab.id,
      primaryText: 'Multimedia Lab',
      anchor: mmLab.labelPosition,
      priority: 95,
    });
  }

  // 4. Canteen
  const canteen = dataset.rooms.find((r) => r.category === 'canteen');
  if (canteen) {
    candidates.push({
      id: `landmark-${canteen.id}`,
      roomId: canteen.id,
      primaryText: 'Căn tin',
      anchor: canteen.labelPosition,
      priority: 92,
    });
  }

  return candidates;
}

function buildLowZoomLayout(
  dataset: SpatialFloorDataset,
  zoom: number,
): ComputedLabelItem[] {
  const placedBoxes: BoundingBox2D[] = [];
  const items: ComputedLabelItem[] = [];

  // Scale font gently so labels remain legible at zoom < 0.75 while staying well-proportioned
  const scaleComp = clamp(0.75 / Math.max(0.45, zoom), 1.0, 1.38);
  const zoneFontSize = Math.round(138 * scaleComp);
  const landmarkFontSize = Math.round(92 * scaleComp);
  const collisionMargin = 18;

  // Place major landmarks first (highest visual priority)
  const landmarks = collectLowZoomLandmarks(dataset).sort(
    (a, b) => b.priority - a.priority,
  );
  for (const lm of landmarks) {
    const offsets: readonly Point2D[] = [
      { x: 0, y: 0 },
      { x: 0, y: -110 },
      { x: 0, y: 110 },
      { x: -120, y: 0 },
      { x: 120, y: 0 },
    ];
    for (const off of offsets) {
      const x = lm.anchor.x + off.x;
      const y = lm.anchor.y + off.y;
      const bbox = buildLabelBBox(x, y, lm.primaryText, landmarkFontSize, undefined, undefined, 0.22, 0.2);
      if (!collidesWithAny(bbox, placedBoxes, collisionMargin)) {
        placedBoxes.push(bbox);
        items.push({
          id: lm.id,
          kind: 'landmark',
          roomId: lm.roomId,
          primaryText: lm.primaryText,
          x,
          y,
          primaryFontSize: landmarkFontSize,
          bbox,
          priority: lm.priority,
          tier: 'low',
          isLandmark: true,
        });
        break;
      }
    }
  }

  // Place Zone headers ("Khu A" .. "Khu E"), nudging gracefully within zone polygon if needed
  for (const zone of dataset.zones) {
    const primaryText = `Khu ${zone.code}`;
    const candidateOffsets: readonly Point2D[] = [
      { x: 0, y: 0 },
      { x: 0, y: 240 },
      { x: 0, y: -240 },
      { x: -240, y: 0 },
      { x: 240, y: 0 },
      { x: 0, y: 420 },
      { x: 0, y: -420 },
    ];

    for (const off of candidateOffsets) {
      const x = zone.labelPosition.x + off.x;
      const y = zone.labelPosition.y + off.y;
      if (off.x !== 0 || off.y !== 0) {
        if (!isPointInPolygon({ x, y }, zone.polygon, true)) {
          continue;
        }
      }
      const bbox = buildLabelBBox(x, y, primaryText, zoneFontSize, undefined, undefined, 0.24, 0.2);
      if (!collidesWithAny(bbox, placedBoxes, collisionMargin)) {
        placedBoxes.push(bbox);
        items.push({
          id: `zone-header-${zone.id}`,
          kind: 'zone',
          zoneId: zone.id,
          primaryText,
          x,
          y,
          primaryFontSize: zoneFontSize,
          bbox,
          priority: 85,
          tier: 'low',
        });
        break;
      }
    }
  }

  return items;
}

/**
 * Fits a single-line or optional two-line label strictly inside a room polygon
 * around its canonical `labelPosition` with deterministic wall clearance.
 */
function fitRoomLabelInsidePolygon(
  room: SpatialRoom,
  primaryText: string,
  secondaryText: string | undefined,
  desiredPrimarySize: number,
  desiredSecondarySize: number | undefined,
  anchor: Point2D,
  minFontSize: number,
): {
  x: number;
  y: number;
  primaryFontSize: number;
  secondaryFontSize?: number;
  secondaryText?: string;
  bbox: BoundingBox2D;
} | null {
  const extent = computePolygonInnerExtentAt(room.polygon, anchor);
  if (extent.availableWidth <= 20 || extent.availableHeight <= 20) {
    return null;
  }

  const wallMargin = Math.min(18, Math.max(8, Math.min(extent.availableWidth, extent.availableHeight) * 0.08));
  const usableW = Math.max(24, extent.availableWidth - wallMargin * 2);
  const usableH = Math.max(20, extent.availableHeight - wallMargin * 2);

  // Measure unit width of primaryText at fontSize = 1
  const unitPrimaryW = estimateTextWidth(primaryText, 1);
  const maxFontByW = usableW / Math.max(0.8, unitPrimaryW * 1.12);
  const maxFontByH = usableH / 1.24;

  let primaryFontSize = clamp(
    Math.min(desiredPrimarySize, maxFontByW, maxFontByH),
    minFontSize,
    desiredPrimarySize,
  );
  primaryFontSize = Math.round(primaryFontSize * 10) / 10;

  // Keep anchor centered if labelPosition sits slightly closer to one slanted edge
  let x = anchor.x;
  let y = anchor.y;
  const halfPrimaryW = estimateTextWidth(primaryText, primaryFontSize) * 0.5 + primaryFontSize * 0.14;
  const halfPrimaryH = primaryFontSize * 0.5 + primaryFontSize * 0.14;

  if (x - halfPrimaryW < extent.leftX + wallMargin || x + halfPrimaryW > extent.rightX - wallMargin) {
    x = clamp(extent.centerX, extent.leftX + wallMargin + halfPrimaryW, extent.rightX - wallMargin - halfPrimaryW);
  }
  if (y - halfPrimaryH < extent.topY + wallMargin || y + halfPrimaryH > extent.bottomY - wallMargin) {
    y = clamp(extent.centerY, extent.topY + wallMargin + halfPrimaryH, extent.bottomY - wallMargin - halfPrimaryH);
  }

  // Try fitting two-line (primary + secondary) at high zoom ONLY when both lines fit cleanly without clipping walls
  if (secondaryText && desiredSecondarySize) {
    const unitSecondaryW = estimateTextWidth(secondaryText, 1);
    const maxSecFontByW = usableW / Math.max(0.8, unitSecondaryW * 1.12);
    const maxCombinedH = usableH;
    // Scale down slightly if needed so both lines sit comfortably
    const candidatePrimary = Math.min(primaryFontSize, maxCombinedH * 0.44);
    const candidateSecondary = Math.min(
      desiredSecondarySize,
      candidatePrimary * 0.68,
      maxSecFontByW,
      maxCombinedH * 0.3,
    );

    if (candidatePrimary >= minFontSize && candidateSecondary >= 26) {
      const secSize = Math.round(candidateSecondary * 10) / 10;
      const priSize = Math.round(candidatePrimary * 10) / 10;
      const twoLineBBox = buildLabelBBox(x, y, primaryText, priSize, secondaryText, secSize, 0.12, 0.1);
      if (isRectStrictlyInsidePolygon(twoLineBBox, room.polygon, 4)) {
        return {
          x,
          y,
          primaryFontSize: priSize,
          secondaryFontSize: secSize,
          secondaryText,
          bbox: twoLineBBox,
        };
      }
    }
  }

  // Fallback to crisp single-line code/title strictly verified inside room polygon
  for (let attempt = 0; attempt < 5; attempt++) {
    const testSize = Math.max(minFontSize * 0.72, primaryFontSize * Math.pow(0.88, attempt));
    const singleBBox = buildLabelBBox(x, y, primaryText, testSize, undefined, undefined, 0.12, 0.1);
    if (isRectStrictlyInsidePolygon(singleBBox, room.polygon, 3)) {
      return {
        x,
        y,
        primaryFontSize: Math.round(testSize * 10) / 10,
        bbox: singleBBox,
      };
    }
  }

  // Guaranteed safe interior fallback anchored at chord center
  const safeSize = Math.max(24, Math.min(primaryFontSize, usableW / Math.max(1, unitPrimaryW * 1.25), usableH * 0.72));
  const safeBBox = buildLabelBBox(extent.centerX, extent.centerY, primaryText, safeSize, undefined, undefined, 0.1, 0.08);
  return {
    x: extent.centerX,
    y: extent.centerY,
    primaryFontSize: Math.round(safeSize * 10) / 10,
    bbox: safeBBox,
  };
}

/**
 * Computes semantic-zoom, wall-fitted, collision-free label placements for Layer 7 (`7-room-labels`).
 *
 * Pure and deterministic: depends only on `dataset` and `options`, making it directly testable
 * across low (`< 0.75`), medium (`0.75 <= zoom < 1.55`), and high (`>= 1.55`) zoom levels.
 */
export function computeSemanticLabelLayout(
  dataset: SpatialFloorDataset,
  options: SemanticLabelLayoutOptions,
): ComputedLabelItem[] {
  const lowZoomMax = options.lowZoomMax ?? DEFAULT_LOW_ZOOM_MAX;
  const highZoomMin = options.highZoomMin ?? DEFAULT_HIGH_ZOOM_MIN;
  const tier = getSemanticZoomTier(options.zoom, lowZoomMax, highZoomMin);

  if (tier === 'low') {
    return buildLowZoomLayout(dataset, options.zoom);
  }

  const selectedId = options.selectedRoomId ?? null;
  const highlightedSet = new Set(options.highlightedRoomIds ?? []);
  const isHighZoom = tier === 'high';

  // Mild inverse zoom compensation so text grows crisper when zooming in without blowing past walls
  const desiredPrimarySize = isHighZoom
    ? clamp(82 / Math.pow(options.zoom / 1.55, 0.35), 54, 82)
    : clamp(74 / Math.pow(options.zoom, 0.25), 58, 78);
  const desiredSecondarySize = isHighZoom
    ? Math.round(desiredPrimarySize * 0.56)
    : undefined;

  // Map POI marker positions by linked room so functional-space labels avoid sitting directly on top of a POI icon
  const poiMarkersByRoom = new Map<string, Point2D[]>();
  for (const poi of dataset.pois) {
    if (!poi.isPermanent && !options.eventOverlayActive) continue;
    const markers = poi.markerPositions.length > 0 ? poi.markerPositions : [poi.position];
    const linkedIds = [
      ...(poi.linkedRoomId ? [poi.linkedRoomId] : []),
      ...(poi.linkedRoomIds ?? []),
    ];
    for (const rid of linkedIds) {
      const existing = poiMarkersByRoom.get(rid) ?? [];
      existing.push(...markers);
      poiMarkersByRoom.set(rid, existing);
    }
  }

  // Sort rooms deterministically: selected > highlighted > coded_room (all 59) > functional_space
  const candidates: Array<{ room: SpatialRoom; priority: number }> = [];
  for (const room of dataset.rooms) {
    if (room.kind !== 'coded_room' && room.kind !== 'functional_space') {
      continue;
    }
    let priority = room.kind === 'coded_room' ? 80 : 50;
    if (room.category === 'library' || room.category === 'hall') {
      priority += 8;
    }
    if (room.category === 'multimedia_lab' || room.category === 'canteen') {
      priority += 10;
    }
    if (highlightedSet.has(room.id)) {
      priority += 25;
    }
    if (room.id === selectedId) {
      priority += 50;
    }
    candidates.push({ room, priority });
  }

  candidates.sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    return a.room.id.localeCompare(b.room.id);
  });

  const placedBoxes: BoundingBox2D[] = [];
  const items: ComputedLabelItem[] = [];
  const collisionMargin = 6;

  for (const { room, priority } of candidates) {
    const primaryText =
      room.kind === 'coded_room' && room.roomCode
        ? room.roomCode
        : getShortFunctionalPrimary(room);
    if (!primaryText) continue;

    // Determine anchor, shifting cleanly away from coincident POI markers in spacious functional spaces
    let anchor: Point2D = room.labelPosition;
    const roomPoiMarkers = poiMarkersByRoom.get(room.id);
    if (room.kind === 'functional_space' && roomPoiMarkers && roomPoiMarkers.length > 0) {
      const collidesWithMarker = roomPoiMarkers.some(
        (m) => distance2D(m, anchor) < 88,
      );
      if (collidesWithMarker) {
        const shiftedCandidates: readonly Point2D[] = [
          { x: anchor.x, y: anchor.y + 108 },
          { x: anchor.x, y: anchor.y - 108 },
          { x: anchor.x + 125, y: anchor.y },
          { x: anchor.x - 125, y: anchor.y },
        ];
        for (const shifted of shiftedCandidates) {
          if (
            isPointInPolygon(shifted, room.polygon, true, 12) &&
            roomPoiMarkers.every((m) => distance2D(m, shifted) >= 85)
          ) {
            anchor = shifted;
            break;
          }
        }
      }
    }

    const subtitle = isHighZoom ? getHighZoomSubtitle(room) : undefined;
    const fitted = fitRoomLabelInsidePolygon(
      room,
      primaryText,
      subtitle,
      desiredPrimarySize,
      desiredSecondarySize,
      anchor,
      room.kind === 'coded_room' ? 38 : 34,
    );

    if (!fitted) continue;

    if (!collidesWithAny(fitted.bbox, placedBoxes, collisionMargin)) {
      placedBoxes.push(fitted.bbox);
      items.push({
        id: `label-${room.id}`,
        kind: room.kind === 'coded_room' ? 'room' : 'functional',
        roomId: room.id,
        zoneId: room.zoneId,
        primaryText,
        secondaryText: fitted.secondaryText,
        x: fitted.x,
        y: fitted.y,
        primaryFontSize: fitted.primaryFontSize,
        secondaryFontSize: fitted.secondaryFontSize,
        bbox: fitted.bbox,
        priority,
        tier,
        isLandmark:
          room.category === 'library' ||
          room.category === 'hall' ||
          room.category === 'multimedia_lab' ||
          room.category === 'canteen',
      });
    } else if (room.kind === 'coded_room') {
      // For coded rooms, try a compact single-line fallback so all 59 room codes stay visible without collision
      const compact = fitRoomLabelInsidePolygon(
        room,
        primaryText,
        undefined,
        Math.min(54, fitted.primaryFontSize * 0.8),
        undefined,
        room.labelPosition,
        32,
      );
      if (compact && !collidesWithAny(compact.bbox, placedBoxes, 2)) {
        placedBoxes.push(compact.bbox);
        items.push({
          id: `label-${room.id}`,
          kind: 'room',
          roomId: room.id,
          zoneId: room.zoneId,
          primaryText,
          x: compact.x,
          y: compact.y,
          primaryFontSize: compact.primaryFontSize,
          bbox: compact.bbox,
          priority,
          tier,
        });
      }
    }
  }

  return items;
}
