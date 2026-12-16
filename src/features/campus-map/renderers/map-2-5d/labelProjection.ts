import * as THREE from 'three';
import type {
  EventOverlay,
  Point2D,
  SpatialFloorDataset,
  SpatialRoom,
} from '../../core/types/spatial';
import {
  ARCHITECTURAL_ELEVATIONS,
  canonicalToWorldVector3,
} from './extrudeFloorGeometry';
import type {
  CanonicalToWorldTransform,
  ProjectedOverlayResult,
  ProjectedPoiMarker,
  ProjectedRoomLabel,
  ProjectedZoneLabel,
} from './types';

interface ScreenBox {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
}

const LANDMARK_CATEGORIES = new Set([
  'library',
  'hall',
  'multimedia_lab',
  'canteen',
  'open_space',
  'entrance',
]);

function boxesOverlap(a: ScreenBox, b: ScreenBox): boolean {
  return (
    a.minX < b.maxX &&
    a.maxX > b.minX &&
    a.minY < b.maxY &&
    a.maxY > b.minY
  );
}

function makeScreenBox(
  cx: number,
  cy: number,
  width: number,
  height: number,
  padding = 4,
): ScreenBox {
  const halfW = width * 0.5 + padding;
  const halfH = height * 0.5 + padding;
  return {
    minX: cx - halfW,
    minY: cy - halfH,
    maxX: cx + halfW,
    maxY: cy + halfH,
  };
}

export function projectCanonicalToScreen(
  point: Point2D,
  elevationY: number,
  transform: CanonicalToWorldTransform,
  camera: THREE.OrthographicCamera,
  viewportWidth: number,
  viewportHeight: number,
): { x: number; y: number; inView: boolean } {
  const worldPos = canonicalToWorldVector3(point, transform, elevationY);
  worldPos.project(camera);

  const x = (worldPos.x * 0.5 + 0.5) * viewportWidth;
  const y = (-worldPos.y * 0.5 + 0.5) * viewportHeight;

  const marginX = 56;
  const marginY = 36;
  const inView =
    worldPos.z >= -1.1 &&
    worldPos.z <= 1.1 &&
    x >= -marginX &&
    x <= viewportWidth + marginX &&
    y >= -marginY &&
    y <= viewportHeight + marginY;

  return { x, y, inView };
}

function getRoomDisplayLabel(room: SpatialRoom): {
  primary: string;
  secondary: string | null;
} {
  if (room.roomCode) {
    let secondary: string | null = null;
    if (room.category === 'library') secondary = 'Thư viện';
    else if (room.category === 'hall') secondary = 'Hội trường';
    else if (
      room.nameVi &&
      !room.nameVi.toUpperCase().includes(room.roomCode.toUpperCase())
    ) {
      secondary = room.nameVi;
    }
    return { primary: room.roomCode, secondary };
  }

  if (room.kind === 'functional_space') {
    switch (room.category) {
      case 'multimedia_lab':
        return { primary: 'Multimedia Lab', secondary: null };
      case 'canteen':
        return { primary: 'Căn tin', secondary: null };
      case 'open_space':
        return { primary: 'Không gian mở', secondary: null };
      case 'elevator':
        return { primary: 'Thang máy', secondary: null };
      case 'entrance':
        return { primary: 'Lối vào 4MF', secondary: null };
      case 'restroom':
        return { primary: 'WC', secondary: null };
      default:
        return { primary: room.nameVi ?? room.nameEn ?? '', secondary: null };
    }
  }

  return { primary: '', secondary: null };
}

function resolveOverlay(
  dataset: SpatialFloorDataset,
  overlayId?: string | null,
): EventOverlay | null {
  if (dataset.eventOverlays.length === 0) return null;
  if (overlayId) {
    return (
      dataset.eventOverlays.find((ov) => ov.id === overlayId) ??
      dataset.eventOverlays[0]
    );
  }
  return dataset.eventOverlays[0];
}

export interface ComputeProjectedOverlaysParams {
  readonly dataset: SpatialFloorDataset;
  readonly transform: CanonicalToWorldTransform;
  readonly camera: THREE.OrthographicCamera;
  readonly viewportWidth: number;
  readonly viewportHeight: number;
  readonly zoom: number;
  readonly selectedRoomId: string | null;
  readonly selectedPoiId: string | null;
  readonly hoveredRoomId: string | null;
  readonly highlightedRoomIds: readonly string[];
  readonly eventOverlayActive: boolean;
  readonly activeEventOverlayId?: string | null;
}

/**
 * Projects 3D room labels, POI marker pins (including dual `Restrooms AB` pins),
 * and Zone headers to 2D screen coordinates with semantic-zoom filtering and
 * deterministic priority-ordered AABB collision culling so zero labels overlap.
 */
export function computeProjectedOverlays(
  params: ComputeProjectedOverlaysParams,
): ProjectedOverlayResult {
  const {
    dataset,
    transform,
    camera,
    viewportWidth,
    viewportHeight,
    zoom,
    selectedRoomId,
    selectedPoiId,
    hoveredRoomId,
    highlightedRoomIds,
    eventOverlayActive,
    activeEventOverlayId,
  } = params;

  if (viewportWidth <= 0 || viewportHeight <= 0) {
    return { rooms: [], pois: [], zones: [] };
  }

  const highlightedSet = new Set(highlightedRoomIds);
  const activeOverlay = eventOverlayActive
    ? resolveOverlay(dataset, activeEventOverlayId)
    : null;
  const plenarySet = new Set(activeOverlay?.plenaryRoomIds ?? []);
  const parallelSet = new Set(activeOverlay?.parallelRoomIds ?? []);
  const poiAnnotationMap = new Map(
    (activeOverlay?.poiAnnotations ?? []).map((a) => [a.poiId, a.subtitleVi]),
  );

  const occupiedBoxes: ScreenBox[] = [];
  const tryPlace = (box: ScreenBox): boolean => {
    for (const existing of occupiedBoxes) {
      if (boxesOverlap(existing, box)) return false;
    }
    occupiedBoxes.push(box);
    return true;
  };

  // 1. Collect POI candidates (permanent always; event-only strictly when eventOverlayActive === true)
  interface PoiCandidate {
    item: ProjectedPoiMarker;
    priority: number;
    boxW: number;
    boxH: number;
  }
  const poiCandidates: PoiCandidate[] = [];

  for (const poi of dataset.pois) {
    if (!poi.isPermanent) {
      if (!eventOverlayActive) continue;
      if (activeOverlay && poi.eventOverlayId && poi.eventOverlayId !== activeOverlay.id) {
        continue;
      }
    }

    const positions =
      poi.markerPositions.length > 0 ? poi.markerPositions : [poi.position];
    const isSelected =
      selectedPoiId === poi.id ||
      (poi.linkedRoomId !== undefined && selectedRoomId === poi.linkedRoomId);
    const subtitle = eventOverlayActive
      ? (poiAnnotationMap.get(poi.id) ?? null)
      : null;

    for (let idx = 0; idx < positions.length; idx++) {
      const pos = positions[idx];
      const proj = projectCanonicalToScreen(
        pos,
        ARCHITECTURAL_ELEVATIONS.functionalSpaceHeight + 0.55,
        transform,
        camera,
        viewportWidth,
        viewportHeight,
      );
      if (!proj.inView) continue;

      const isEventOnly = !poi.isPermanent;
      const priority = isSelected
        ? 110
        : isEventOnly
          ? 95
          : poi.isDefaultIngress
            ? 88
            : 82;

      poiCandidates.push({
        item: {
          id: `${poi.id}#${idx}`,
          poiId: poi.id,
          markerIndex: idx,
          label: poi.nameVi,
          subtitle,
          category: poi.category,
          linkedRoomId: poi.linkedRoomId ?? null,
          isEventOnly,
          isSelected,
          screenX: proj.x,
          screenY: proj.y,
        },
        priority,
        boxW: isEventOnly ? 74 : 24,
        boxH: 24,
      });
    }
  }

  // Index projected linked POI screen anchors by roomId so coded rooms with a linked POI
  // (specifically E01 / Library) offset their room-code badge cleanly clear of the POI pin.
  const linkedPoiByRoomId = new Map<
    string,
    { screenX: number; screenY: number; boxW: number; boxH: number }
  >();
  for (const poiCand of poiCandidates) {
    if (
      poiCand.item.linkedRoomId &&
      !linkedPoiByRoomId.has(poiCand.item.linkedRoomId)
    ) {
      linkedPoiByRoomId.set(poiCand.item.linkedRoomId, {
        screenX: poiCand.item.screenX,
        screenY: poiCand.item.screenY,
        boxW: poiCand.boxW,
        boxH: poiCand.boxH,
      });
    }
  }

  // 2. Collect room label candidates filtered by semantic zoom tier
  const isLowZoom = zoom < 0.85;
  const isHighZoom = zoom >= 1.65;

  interface RoomCandidate {
    item: ProjectedRoomLabel;
    boxW: number;
    boxH: number;
    alternatePositions?: readonly { x: number; y: number }[];
  }
  const roomCandidates: RoomCandidate[] = [];

  for (const room of dataset.rooms) {
    if (room.kind === 'unmapped_area' || room.kind === 'building_core') {
      continue;
    }

    const { primary, secondary } = getRoomDisplayLabel(room);
    if (!primary) continue;

    const isSelected = selectedRoomId === room.id;
    const isHighlighted = highlightedSet.has(room.id);
    const isHovered = hoveredRoomId === room.id;
    const isLandmark = LANDMARK_CATEGORIES.has(room.category);
    const eventRole: 'plenary' | 'parallel' | null =
      eventOverlayActive && plenarySet.has(room.id)
        ? 'plenary'
        : eventOverlayActive && parallelSet.has(room.id)
          ? 'parallel'
          : null;

    // Avoid duplicating functional spaces that already have a dedicated POI pin at low zoom
    if (
      room.kind === 'functional_space' &&
      room.category === 'restroom' &&
      !isSelected &&
      !isHovered
    ) {
      continue;
    }

    if (isLowZoom && !isSelected && !isHighlighted && !isHovered && !isLandmark && !eventRole) {
      continue;
    }

    const baseTopY =
      room.kind === 'functional_space'
        ? ARCHITECTURAL_ELEVATIONS.roomBaseY + ARCHITECTURAL_ELEVATIONS.functionalSpaceHeight
        : ARCHITECTURAL_ELEVATIONS.roomBaseY + ARCHITECTURAL_ELEVATIONS.codedRoomHeight;
    const elevY =
      baseTopY +
      (isSelected ? ARCHITECTURAL_ELEVATIONS.selectedLiftY : 0) +
      0.22;

    const proj = projectCanonicalToScreen(
      room.labelPosition,
      elevY,
      transform,
      camera,
      viewportWidth,
      viewportHeight,
    );
    if (!proj.inView) continue;

    let subtitle: string | null = null;
    if (isHighZoom || isSelected || (!isLowZoom && room.id === 'keangnam-f04-b10')) {
      if (eventRole === 'plenary') {
        subtitle = 'Toàn thể';
      } else if (eventRole === 'parallel') {
        subtitle = 'Song song';
      } else if (secondary) {
        subtitle = secondary;
      }
    }

    const priority = isSelected
      ? 120
      : isHighlighted
        ? 105
        : isHovered
          ? 100
          : eventRole === 'plenary'
            ? 85
            : isLandmark
              ? 78
              : eventRole === 'parallel'
                ? 72
                : room.kind === 'coded_room'
                  ? 55
                  : 48;

    const charW = 7.2;
    const boxW = Math.max(
      34,
      Math.max(primary.length, subtitle ? Math.min(subtitle.length, 14) : 0) *
        charW +
        14,
    );
    const boxH = subtitle ? 30 : 20;

    // When a coded room shares its footprint with a linked POI pin (e.g. E01 + Library [📖]),
    // offset the room-code badge ~26-34px above/left of the POI pin whenever natural anchors
    // would collide so both the code badge and the POI pin remain simultaneously visible.
    let finalX = proj.x;
    let finalY = proj.y;
    let alternatePositions: Array<{ x: number; y: number }> | undefined;

    const linkedPoi =
      room.kind === 'coded_room' ? linkedPoiByRoomId.get(room.id) : undefined;
    if (linkedPoi) {
      const naturalBox = makeScreenBox(proj.x, proj.y, boxW, boxH, 3);
      const poiBox = makeScreenBox(
        linkedPoi.screenX,
        linkedPoi.screenY,
        linkedPoi.boxW,
        linkedPoi.boxH,
        2,
      );
      if (boxesOverlap(naturalBox, poiBox)) {
        const verticalClear = Math.max(
          28,
          Math.ceil(boxH * 0.5 + linkedPoi.boxH * 0.5 + 7),
        );
        const horizontalClear = Math.ceil(
          boxW * 0.5 + linkedPoi.boxW * 0.5 + 8,
        );
        const offsets: Array<{ x: number; y: number }> = [
          { x: linkedPoi.screenX - 18, y: linkedPoi.screenY - verticalClear },
          { x: linkedPoi.screenX, y: linkedPoi.screenY - verticalClear },
          { x: linkedPoi.screenX + 18, y: linkedPoi.screenY - verticalClear },
          { x: linkedPoi.screenX - horizontalClear, y: linkedPoi.screenY },
          { x: linkedPoi.screenX + horizontalClear, y: linkedPoi.screenY },
        ];
        finalX = offsets[0].x;
        finalY = offsets[0].y;
        alternatePositions = offsets.slice(1);
      }
    }

    roomCandidates.push({
      item: {
        id: room.id,
        roomId: room.id,
        text: primary,
        subtitle,
        screenX: finalX,
        screenY: finalY,
        priority,
        isSelected,
        isHighlighted,
        isHovered,
        isLandmark,
        eventRole,
      },
      boxW,
      boxH,
      alternatePositions,
    });
  }

  // 3. Place highest-priority items first across selected rooms, POIs, and regular rooms
  type UnifiedCandidate =
    | { kind: 'room'; priority: number; data: RoomCandidate }
    | { kind: 'poi'; priority: number; data: PoiCandidate };

  const unified: UnifiedCandidate[] = [
    ...roomCandidates.map((data) => ({
      kind: 'room' as const,
      priority: data.item.priority,
      data,
    })),
    ...poiCandidates.map((data) => ({
      kind: 'poi' as const,
      priority: data.priority,
      data,
    })),
  ];

  unified.sort((a, b) => b.priority - a.priority);

  const acceptedRooms: ProjectedRoomLabel[] = [];
  const acceptedPois: ProjectedPoiMarker[] = [];

  for (const entry of unified) {
    if (entry.kind === 'room') {
      const { item, boxW, boxH, alternatePositions } = entry.data;
      const box = makeScreenBox(item.screenX, item.screenY, boxW, boxH, 3);
      if (tryPlace(box)) {
        acceptedRooms.push(item);
      } else if (alternatePositions && alternatePositions.length > 0) {
        for (const alt of alternatePositions) {
          const altBox = makeScreenBox(alt.x, alt.y, boxW, boxH, 3);
          if (tryPlace(altBox)) {
            acceptedRooms.push({
              ...item,
              screenX: alt.x,
              screenY: alt.y,
            });
            break;
          }
        }
      }
    } else {
      const { item, boxW, boxH } = entry.data;
      const box = makeScreenBox(item.screenX, item.screenY, boxW, boxH, 2);
      if (tryPlace(box)) {
        acceptedPois.push(item);
      }
    }
  }

  // 4. Zone headers (shown strictly at overview zoom < 0.9 so 1.0x default corridors remain clean)
  const acceptedZones: ProjectedZoneLabel[] = [];
  if (zoom < 0.9) {
    for (const zone of dataset.zones) {
      const proj = projectCanonicalToScreen(
        zone.labelPosition,
        2.1,
        transform,
        camera,
        viewportWidth,
        viewportHeight,
      );
      if (!proj.inView) continue;
      const label = `Khu ${zone.code}`;
      const box = makeScreenBox(proj.x, proj.y, 58, 22, 6);
      if (tryPlace(box)) {
        acceptedZones.push({
          id: zone.id,
          label,
          screenX: proj.x,
          screenY: proj.y,
        });
      }
    }
  }

  return {
    rooms: acceptedRooms,
    pois: acceptedPois,
    zones: acceptedZones,
  };
}
