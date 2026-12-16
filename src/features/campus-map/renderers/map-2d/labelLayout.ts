import {
  boundingBoxesOverlap,
  computeBoundingBox,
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
 * Canonical half-extent around each Layer 8 circular POI marker disc (`r = 54`,
 * `strokeWidth = 10`, plus visual halo clearance) seeded into `placedBoxes` so
 * Layer 7 labels never collide with visible POI markers.
 */
export const POI_MARKER_COLLISION_RADIUS = 68;

/**
 * Computes canonical AABB exclusion boxes for all active Layer 8 POI marker discs
 * (respecting `eventOverlayActive` for temporary event-only POIs).
 */
export function computePoiMarkerCollisionBoxes(
  dataset: SpatialFloorDataset,
  eventOverlayActive = false,
  radius = POI_MARKER_COLLISION_RADIUS,
): BoundingBox2D[] {
  const boxes: BoundingBox2D[] = [];
  for (const poi of dataset.pois) {
    if (!poi.isPermanent && !eventOverlayActive) continue;
    const markers =
      poi.markerPositions.length > 0 ? poi.markerPositions : [poi.position];
    for (const marker of markers) {
      boxes.push({
        minX: marker.x - radius,
        minY: marker.y - radius,
        maxX: marker.x + radius,
        maxY: marker.y + radius,
      });
    }
  }
  return boxes;
}

function resolvePoiCollisionRadius(zoom: number): number {
  const poiScale = clamp(1 / Math.pow(Math.max(0.45, zoom), 0.42), 0.56, 1.28);
  return Math.max(POI_MARKER_COLLISION_RADIUS, Math.round(62 * poiScale));
}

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
  eventOverlayActive = false,
): ComputedLabelItem[] {
  const poiRadius = resolvePoiCollisionRadius(zoom);
  // Seed active Layer 8 POI marker discs FIRST so low-zoom landmarks and zone headers never collide with POI icons
  const placedBoxes: BoundingBox2D[] = computePoiMarkerCollisionBoxes(
    dataset,
    eventOverlayActive,
    poiRadius,
  );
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
      { x: 0, y: 155 },
      { x: 0, y: -155 },
      { x: 220, y: 0 },
      { x: -220, y: 0 },
      { x: 0, y: 215 },
      { x: 0, y: -215 },
      { x: 280, y: 0 },
      { x: -280, y: 0 },
      { x: 185, y: 155 },
      { x: 185, y: -155 },
      { x: -185, y: 155 },
      { x: -185, y: -155 },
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
      { x: -240, y: 240 },
      { x: 240, y: 240 },
      { x: -240, y: -240 },
      { x: 240, y: -240 },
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

  // Keep anchor clamped cleanly inside the interior chord while preserving shifted offsets
  let x = anchor.x;
  let y = anchor.y;
  const halfPrimaryW = estimateTextWidth(primaryText, primaryFontSize) * 0.5 + primaryFontSize * 0.14;
  const halfPrimaryH = primaryFontSize * 0.5 + primaryFontSize * 0.14;

  const minValidX = extent.leftX + wallMargin + halfPrimaryW;
  const maxValidX = extent.rightX - wallMargin - halfPrimaryW;
  if (minValidX <= maxValidX) {
    x = clamp(x, minValidX, maxValidX);
  } else {
    x = extent.centerX;
  }

  const minValidY = extent.topY + wallMargin + halfPrimaryH;
  const maxValidY = extent.bottomY - wallMargin - halfPrimaryH;
  if (minValidY <= maxValidY) {
    y = clamp(y, minValidY, maxValidY);
  } else {
    y = extent.centerY;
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
 * Builds ordered interior candidate anchors for rooms whose default `labelPosition`
 * overlaps an active Layer 8 POI marker disc (e.g. `Căn tin`, `Multimedia Lab`,
 * `Thang máy`, `Không gian mở`, `Lối vào 4MF`, and high-zoom `WC` bays).
 */
function buildRoomAnchorCandidates(
  room: SpatialRoom,
  roomPoiMarkers: readonly Point2D[] | undefined,
  poiRadius: number,
): Point2D[] {
  const base = room.labelPosition;
  const anchors: Point2D[] = [base];
  if (!roomPoiMarkers || roomPoiMarkers.length === 0) {
    return anchors;
  }

  const roomBBox = computeBoundingBox(room.polygon);
  const candidates: Point2D[] = [];

  if (room.category === 'multimedia_lab') {
    // Tall spacious lab with centered icon: prefer clean centered placement directly below/above icon
    candidates.push(
      { x: base.x, y: base.y + 132 },
      { x: base.x, y: base.y + 156 },
      { x: base.x, y: base.y - 132 },
      { x: base.x, y: base.y - 156 },
    );
  }

  // Free sub-region midpoints on each unobstructed side of each linked POI marker disc
  for (const m of roomPoiMarkers) {
    const rightSpace = roomBBox.maxX - (m.x + poiRadius);
    const leftSpace = (m.x - poiRadius) - roomBBox.minX;
    const bottomSpace = roomBBox.maxY - (m.y + poiRadius);
    const topSpace = (m.y - poiRadius) - roomBBox.minY;

    const freeSides: Array<{ pt: Point2D; span: number }> = [];
    if (rightSpace >= 115) {
      freeSides.push({
        pt: { x: (m.x + poiRadius + roomBBox.maxX) * 0.5, y: base.y },
        span: rightSpace,
      });
    }
    if (leftSpace >= 115) {
      freeSides.push({
        pt: { x: (roomBBox.minX + (m.x - poiRadius)) * 0.5, y: base.y },
        span: leftSpace,
      });
    }
    if (bottomSpace >= 75) {
      freeSides.push({
        pt: { x: base.x, y: (m.y + poiRadius + roomBBox.maxY) * 0.5 },
        span: bottomSpace * 1.15,
      });
    }
    if (topSpace >= 75) {
      freeSides.push({
        pt: { x: base.x, y: (roomBBox.minY + (m.y - poiRadius)) * 0.5 },
        span: topSpace * 1.15,
      });
    }

    freeSides.sort((a, b) => b.span - a.span);
    for (const side of freeSides) {
      candidates.push(side.pt);
    }
  }

  // Broadened directional offsets inside spacious functional polygons
  candidates.push(
    { x: base.x + 135, y: base.y },
    { x: base.x - 135, y: base.y },
    { x: base.x + 175, y: base.y },
    { x: base.x - 175, y: base.y },
    { x: base.x, y: base.y + 34 },
    { x: base.x, y: base.y + 52 },
    { x: base.x, y: base.y + 125 },
    { x: base.x, y: base.y - 125 },
    { x: base.x, y: base.y + 155 },
    { x: base.x, y: base.y - 155 },
    { x: base.x + 110, y: base.y + 42 },
    { x: base.x - 110, y: base.y + 42 },
    { x: base.x + 125, y: base.y + 115 },
    { x: base.x + 125, y: base.y - 115 },
    { x: base.x - 125, y: base.y + 115 },
    { x: base.x - 125, y: base.y - 115 },
  );

  for (const pt of candidates) {
    if (isPointInPolygon(pt, room.polygon, true, 8)) {
      anchors.push(pt);
    }
  }

  return anchors;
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
  const eventOverlayActive = Boolean(options.eventOverlayActive);

  if (tier === 'low') {
    return buildLowZoomLayout(dataset, options.zoom, eventOverlayActive);
  }

  const selectedId = options.selectedRoomId ?? null;
  const highlightedSet = new Set(options.highlightedRoomIds ?? []);
  const isHighZoom = tier === 'high';
  const poiRadius = resolvePoiCollisionRadius(options.zoom);

  // Mild inverse zoom compensation so text grows crisper when zooming in without blowing past walls
  const desiredPrimarySize = isHighZoom
    ? clamp(82 / Math.pow(options.zoom / 1.55, 0.35), 54, 82)
    : clamp(74 / Math.pow(options.zoom, 0.25), 58, 78);
  const desiredSecondarySize = isHighZoom
    ? Math.round(desiredPrimarySize * 0.56)
    : undefined;

  // Map POI marker positions by linked room so functional-space labels shift cleanly clear of POI icons
  const poiMarkersByRoom = new Map<string, Point2D[]>();
  for (const poi of dataset.pois) {
    if (!poi.isPermanent && !eventOverlayActive) continue;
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
    // Suppress redundant "WC" text at medium zoom (< 1.55) when the crisp restroom glyph disc already marks compact WC bays
    if (
      room.kind === 'functional_space' &&
      room.category === 'restroom' &&
      !isHighZoom
    ) {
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

  // Seed placedBoxes FIRST with all active Layer 8 POI marker disc exclusion boxes
  const placedBoxes: BoundingBox2D[] = computePoiMarkerCollisionBoxes(
    dataset,
    eventOverlayActive,
    poiRadius,
  );
  const items: ComputedLabelItem[] = [];
  const collisionMargin = 6;

  for (const { room, priority } of candidates) {
    const primaryText =
      room.kind === 'coded_room' && room.roomCode
        ? room.roomCode
        : getShortFunctionalPrimary(room);
    if (!primaryText) continue;

    const subtitle = isHighZoom ? getHighZoomSubtitle(room) : undefined;
    const minFontSize = room.kind === 'coded_room' ? 38 : 34;
    const roomPoiMarkers = poiMarkersByRoom.get(room.id);
    const anchorCandidates = buildRoomAnchorCandidates(
      room,
      roomPoiMarkers,
      poiRadius,
    );

    let chosen: ReturnType<typeof fitRoomLabelInsidePolygon> = null;

    // Pass 1: Try full desired size (with high-zoom subtitle when applicable) across candidate anchors
    for (const anchor of anchorCandidates) {
      const fitted = fitRoomLabelInsidePolygon(
        room,
        primaryText,
        subtitle,
        desiredPrimarySize,
        desiredSecondarySize,
        anchor,
        minFontSize,
      );
      if (fitted && !collidesWithAny(fitted.bbox, placedBoxes, collisionMargin)) {
        chosen = fitted;
        break;
      }
    }

    // Pass 2: Compact single-line fallback so spacious functional spaces (e.g. Thang máy, high-zoom WC)
    // and all 59 coded rooms fit cleanly inside free space without colliding with POI discs or walls
    if (!chosen) {
      const compactScales = room.kind === 'coded_room' ? [0.8] : [0.82, 0.68, 0.56];
      const compactMargin = room.kind === 'coded_room' ? 2 : 4;
      const compactMinFont = room.kind === 'coded_room' ? 32 : 28;
      outerCompact: for (const anchor of anchorCandidates) {
        for (const scale of compactScales) {
          const compact = fitRoomLabelInsidePolygon(
            room,
            primaryText,
            undefined,
            Math.max(compactMinFont, desiredPrimarySize * scale),
            undefined,
            anchor,
            compactMinFont,
          );
          if (compact && !collidesWithAny(compact.bbox, placedBoxes, compactMargin)) {
            chosen = compact;
            break outerCompact;
          }
        }
      }
    }

    if (!chosen) continue;

    placedBoxes.push(chosen.bbox);
    items.push({
      id: `label-${room.id}`,
      kind: room.kind === 'coded_room' ? 'room' : 'functional',
      roomId: room.id,
      zoneId: room.zoneId,
      primaryText,
      secondaryText: chosen.secondaryText,
      x: chosen.x,
      y: chosen.y,
      primaryFontSize: chosen.primaryFontSize,
      secondaryFontSize: chosen.secondaryFontSize,
      bbox: chosen.bbox,
      priority,
      tier,
      isLandmark:
        room.category === 'library' ||
        room.category === 'hall' ||
        room.category === 'multimedia_lab' ||
        room.category === 'canteen',
    });
  }

  return items;
}
