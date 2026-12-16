import {
  distance2D,
  isPointInPolygon,
  pointToSegmentDistance,
} from '../geometry/polygon';
import type {
  NavigationNode,
  Point2D,
  PointOfInterest,
  SpatialCorridor,
  SpatialFloorDataset,
  SpatialRoom,
} from '../types/spatial';

export type RelativeTurnDirection = 'start' | 'straight' | 'left' | 'right' | 'arrive';

export interface IndoorRouteStep {
  readonly id: string;
  readonly instruction: string;
  readonly landmark?: string;
  readonly direction: RelativeTurnDirection;
  readonly corridorId?: string;
  readonly position: Point2D;
}

/**
 * Curated compass-free corridor labels for Keangnam Level 04 (where hasGeographicNorth === false).
 */
const COMPASS_FREE_CORRIDOR_LABELS_VI: Readonly<Record<string, string>> = {
  'keangnam-f04-corridor-c-north': 'Hành lang chính Khu C (dọc Thang máy & Căn tin)',
  'keangnam-f04-corridor-c-central-ns': 'Sảnh nối dọc trung tâm Khu C–D',
  'keangnam-f04-corridor-cd-main': 'Hành lang ngang Khu C–D',
  'keangnam-f04-corridor-cd-east': 'Hành lang ngang Khu C–D (hướng sang Khu B)',
  'keangnam-f04-corridor-de-main': 'Hành lang ngang Khu D–E (khu Thư viện E01)',
  'keangnam-f04-corridor-b-spine': 'Hành lang dọc Khu B',
  'keangnam-f04-corridor-a-spine': 'Hành lang dọc Khu A',
  'keangnam-f04-corridor-ab-cross-0': 'Hành lang nối Khu A–B (gần phòng B01–A03)',
  'keangnam-f04-corridor-ab-cross-1': 'Hành lang nối Khu A–B (kết nối lối vào 4MF)',
  'keangnam-f04-corridor-ab-cross-2': 'Hành lang nối Khu A–B (gần phòng B08–A07)',
  'keangnam-f04-corridor-ab-cross-3': 'Hành lang nối Khu A–B (gần phòng A11–B12)',
};

/**
 * Unicode-aware compass bearing regex matching Vietnamese & English cardinal words
 * without false-matching compound proper names like "Keangnam".
 */
const COMPASS_WORD_REGEX =
  /(?<![\p{L}\p{N}])(?:phía\s+|hướng\s+|cánh\s+|giữa-)?(?:đông\s+bắc|đông\s+nam|tây\s+bắc|tây\s+nam|bắc|nam|đông|tây|northeast|northwest|southeast|southwest|north|south|east|west)(?![\p{L}\p{N}])/giu;

/**
 * Removes cardinal compass words whenever a floor plan lacks a verified geographic North arrow.
 */
export function sanitizeInstructionCompassText(
  text: string,
  hasGeographicNorth: boolean,
): string {
  if (hasGeographicNorth) return text;

  return text
    .replace(/\([^)]*(?:đông|tây|bắc|nam|east|west|north|south)[^)]*\)/giu, '')
    .replace(COMPASS_WORD_REGEX, '')
    .replace(/\s*[-–—]\s*(?=[,.)]|$)/g, '')
    .replace(/\(\s*\)/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,.;:])/g, '$1')
    .trim();
}

function getSafeCorridorLabel(
  corridor: SpatialCorridor | undefined,
  hasGeographicNorth: boolean,
): string {
  if (!corridor) return 'hành lang công khai';
  if (!hasGeographicNorth) {
    const mapped = COMPASS_FREE_CORRIDOR_LABELS_VI[corridor.id];
    if (mapped) return mapped;
    const sanitized = sanitizeInstructionCompassText(corridor.nameVi, false);
    return sanitized || 'hành lang công khai';
  }
  return corridor.nameVi;
}

function detectCorridorAtPoint(
  point: Point2D,
  corridors: readonly SpatialCorridor[],
): SpatialCorridor | undefined {
  for (const corridor of corridors) {
    if (corridor.polygon && isPointInPolygon(point, corridor.polygon, true, 12)) {
      return corridor;
    }
  }

  let bestCorridor: SpatialCorridor | undefined;
  let bestDist = 180;
  for (const corridor of corridors) {
    const line = corridor.centerline;
    for (let i = 0; i < line.length - 1; i++) {
      const d = pointToSegmentDistance(point, line[i], line[i + 1]);
      if (d < bestDist) {
        bestDist = d;
        bestCorridor = corridor;
      }
    }
  }
  return bestCorridor;
}

function detectSegmentCorridor(
  pA: Point2D,
  pB: Point2D,
  corridors: readonly SpatialCorridor[],
): SpatialCorridor | undefined {
  const mid: Point2D = {
    x: (pA.x + pB.x) * 0.5,
    y: (pA.y + pB.y) * 0.5,
  };
  return (
    detectCorridorAtPoint(mid, corridors) ??
    detectCorridorAtPoint(pB, corridors) ??
    detectCorridorAtPoint(pA, corridors)
  );
}

interface NearbyLandmark {
  readonly label: string;
  readonly dist: number;
}

function findNearbyLandmark(
  point: Point2D,
  dataset: SpatialFloorDataset,
  excludedRoomIds: ReadonlySet<string>,
  eventOverlayActive: boolean,
  hasGeographicNorth: boolean,
): string | undefined {
  let bestPoi: NearbyLandmark | undefined;
  let bestRoom: NearbyLandmark | undefined;

  for (const poi of dataset.pois) {
    if (!poi.isPermanent && !eventOverlayActive) continue;
    if (poi.accessStatus === 'restricted' || poi.verificationStatus === 'unverified') continue;
    const linkedIds = [
      ...(poi.linkedRoomId ? [poi.linkedRoomId] : []),
      ...(poi.linkedRoomIds ?? []),
    ];
    if (linkedIds.some((rid) => excludedRoomIds.has(rid))) continue;

    const d = distance2D(point, poi.position);
    if (d <= 480 && (!bestPoi || d < bestPoi.dist)) {
      const cleanLabel = sanitizeInstructionCompassText(poi.nameVi, hasGeographicNorth);
      if (cleanLabel) {
        bestPoi = { label: cleanLabel, dist: d };
      }
    }
  }

  for (const room of dataset.rooms) {
    if (room.kind !== 'coded_room' || !room.roomCode) continue;
    if (excludedRoomIds.has(room.id)) continue;
    const d = distance2D(point, room.labelPosition);
    if (d <= 550 && (!bestRoom || d < bestRoom.dist)) {
      bestRoom = {
        label: room.category === 'library' ? `Thư viện (${room.roomCode})` : `phòng ${room.roomCode}`,
        dist: d,
      };
    }
  }

  if (bestPoi && (!bestRoom || bestPoi.dist <= bestRoom.dist + 120)) {
    return bestPoi.label;
  }
  return bestRoom?.label;
}

/**
 * Classifies the relative planar turn from vector v1 -> v2 in top-left screen/canonical
 * coordinates (+X right, +Y down).
 *
 * Verified geometry:
 * - Facing +X (right) and turning +Y (down) => cross = +1 => RIGHT turn.
 * - Facing +X (right) and turning -Y (up)   => cross = -1 => LEFT turn.
 */
export function classifyRelativeTurn(
  prev: Point2D,
  curr: Point2D,
  next: Point2D,
  turnThresholdDeg = 30,
): 'straight' | 'left' | 'right' {
  const dx1 = curr.x - prev.x;
  const dy1 = curr.y - prev.y;
  const dx2 = next.x - curr.x;
  const dy2 = next.y - curr.y;

  const len1 = Math.hypot(dx1, dy1);
  const len2 = Math.hypot(dx2, dy2);
  if (len1 < 1e-3 || len2 < 1e-3) return 'straight';

  const cross = dx1 * dy2 - dy1 * dx2;
  const dot = dx1 * dx2 + dy1 * dy2;
  const angleDeg = (Math.atan2(cross, dot) * 180) / Math.PI;

  if (angleDeg > turnThresholdDeg) return 'right';
  if (angleDeg < -turnThresholdDeg) return 'left';
  return 'straight';
}

interface CorridorRun {
  readonly startPoint: Point2D;
  readonly endPoint: Point2D;
  readonly corridor: SpatialCorridor | undefined;
  readonly length: number;
}

/**
 * Collapses consecutive raw graph edges on the corridor backbone into clean directional runs,
 * filtering out tiny corridor-offset jogs (< 65 canonical units) so instructions never spam
 * micro right-then-left turns at slight corridor centerline shifts.
 */
function buildDirectionalRuns(
  pathNodes: readonly NavigationNode[],
  dataset: SpatialFloorDataset,
): CorridorRun[] {
  // Isolate corridor-backbone points (exclude initial room_anchor -> door_threshold exit & final door -> room_anchor entry when corridor nodes exist)
  const corridorNodes = pathNodes.filter(
    (n) => n.kind === 'corridor_junction' || n.kind === 'corridor_waypoint' || n.kind === 'portal_ingress',
  );
  const spine = corridorNodes.length >= 2 ? corridorNodes : pathNodes;

  // Step 1: Build raw segments along the spine
  const rawRuns: CorridorRun[] = [];
  for (let i = 0; i < spine.length - 1; i++) {
    const a = spine[i].position;
    const b = spine[i + 1].position;
    const len = distance2D(a, b);
    if (len < 1e-3) continue;
    const corridor = detectSegmentCorridor(a, b, dataset.corridors);
    rawRuns.push({ startPoint: a, endPoint: b, corridor, length: len });
  }

  if (rawRuns.length === 0) return [];

  // Step 2: Merge consecutive collinear segments
  const merged: CorridorRun[] = [rawRuns[0]];
  for (let i = 1; i < rawRuns.length; i++) {
    const prev = merged[merged.length - 1];
    const curr = rawRuns[i];
    const turn = classifyRelativeTurn(prev.startPoint, prev.endPoint, curr.endPoint, 22);

    if (turn === 'straight') {
      merged[merged.length - 1] = {
        startPoint: prev.startPoint,
        endPoint: curr.endPoint,
        corridor: prev.length >= curr.length ? prev.corridor ?? curr.corridor : curr.corridor ?? prev.corridor,
        length: prev.length + curr.length,
      };
    } else {
      merged.push(curr);
    }
  }

  // Step 3: Absorb tiny lateral corridor centerline jogs (< 65 units) that sit between two parallel runs
  const simplified: CorridorRun[] = [];
  let idx = 0;
  while (idx < merged.length) {
    const curr = merged[idx];
    if (
      curr.length < 65 &&
      simplified.length > 0 &&
      idx + 1 < merged.length
    ) {
      const before = simplified[simplified.length - 1];
      const after = merged[idx + 1];
      // Check if `before` and `after` head in substantially the same direction
      const bx = before.endPoint.x - before.startPoint.x;
      const by = before.endPoint.y - before.startPoint.y;
      const ax = after.endPoint.x - after.startPoint.x;
      const ay = after.endPoint.y - after.startPoint.y;
      const bLen = Math.hypot(bx, by);
      const aLen = Math.hypot(ax, ay);
      if (bLen > 1 && aLen > 1) {
        const cos = (bx * ax + by * ay) / (bLen * aLen);
        if (cos > 0.88) {
          simplified[simplified.length - 1] = {
            startPoint: before.startPoint,
            endPoint: after.endPoint,
            corridor: before.length >= after.length ? before.corridor ?? after.corridor : after.corridor ?? before.corridor,
            length: before.length + curr.length + after.length,
          };
          idx += 2;
          continue;
        }
      }
    }
    simplified.push(curr);
    idx += 1;
  }

  return simplified;
}

export interface GenerateInstructionsParams {
  readonly dataset: SpatialFloorDataset;
  readonly pathNodes: readonly NavigationNode[];
  readonly originLabel: string;
  readonly destinationLabel: string;
  readonly destinationIsOpenSpace?: boolean;
  readonly excludedLandmarkRoomIds: ReadonlySet<string>;
  readonly eventOverlayActive: boolean;
}

/**
 * Generates concise, honest Vietnamese turn-by-turn indoor instructions using ONLY
 * relative planar directions (`Đi thẳng`, `Rẽ trái`, `Rẽ phải`) and corridor/room landmarks.
 * Strictly guarantees ZERO compass bearings (`Bắc`, `Nam`, `Đông`, `Tây`, `North`, `South`, `East`, `West`)
 * whenever `dataset.floor.hasGeographicNorth === false`.
 */
export function generateTurnByTurnInstructions(
  params: GenerateInstructionsParams,
): IndoorRouteStep[] {
  const {
    dataset,
    pathNodes,
    originLabel,
    destinationLabel,
    destinationIsOpenSpace = false,
    excludedLandmarkRoomIds,
    eventOverlayActive,
  } = params;

  const hasNorth = dataset.floor.hasGeographicNorth;
  const safeOrigin = sanitizeInstructionCompassText(originLabel, hasNorth) || 'điểm xuất phát';
  const safeDest = sanitizeInstructionCompassText(destinationLabel, hasNorth) || 'điểm đến';

  if (pathNodes.length === 0) return [];

  if (pathNodes.length === 1) {
    return [
      {
        id: 'step-arrive',
        direction: 'arrive',
        instruction: sanitizeInstructionCompassText(
          `Bạn đang ở ngay tại ${safeDest}.`,
          hasNorth,
        ),
        position: pathNodes[0].position,
      },
    ];
  }

  const runs = buildDirectionalRuns(pathNodes, dataset);
  const steps: IndoorRouteStep[] = [];

  // Identify intermediate public functional spaces (e.g. exiting/entering C26 via Multimedia Lab)
  // and place them accurately along the journey (departure transit vs arrival transit).
  const firstCorridorIdx = pathNodes.findIndex(
    (n) =>
      n.kind === 'corridor_junction' ||
      n.kind === 'corridor_waypoint' ||
      n.kind === 'portal_ingress',
  );
  const departureFunctionalRooms: SpatialRoom[] = [];
  const arrivalFunctionalRooms: SpatialRoom[] = [];
  const seenIntermediateFunctionalIds = new Set<string>();

  for (let i = 1; i < pathNodes.length - 1; i++) {
    const rid = pathNodes[i].roomId;
    if (!rid || excludedLandmarkRoomIds.has(rid) || seenIntermediateFunctionalIds.has(rid)) {
      continue;
    }
    const rm = dataset.rooms.find((r) => r.id === rid);
    if (rm && rm.kind === 'functional_space') {
      seenIntermediateFunctionalIds.add(rm.id);
      if (firstCorridorIdx !== -1 && i < firstCorridorIdx) {
        departureFunctionalRooms.push(rm);
      } else {
        arrivalFunctionalRooms.push(rm);
      }
    }
  }

  // Step 1: Origin departure
  const firstRun = runs[0];
  const firstCorridorName = getSafeCorridorLabel(firstRun?.corridor, hasNorth);
  const startLandmark = firstRun
    ? findNearbyLandmark(
        firstRun.startPoint,
        dataset,
        excludedLandmarkRoomIds,
        eventOverlayActive,
        hasNorth,
      )
    : undefined;

  steps.push({
    id: 'step-1',
    direction: 'start',
    corridorId: firstRun?.corridor?.id,
    landmark: startLandmark,
    position: pathNodes[0].position,
    instruction: sanitizeInstructionCompassText(
      departureFunctionalRooms.length > 0
        ? `Xuất phát từ ${safeOrigin}.`
        : firstRun
          ? `Xuất phát từ ${safeOrigin}, đi ra ${firstCorridorName}.`
          : `Xuất phát từ ${safeOrigin}.`,
      hasNorth,
    ),
  });

  // Departure transit through an intermediate public functional space (e.g. leaving C26 via Multimedia Lab)
  for (const rm of departureFunctionalRooms) {
    const cleanName = sanitizeInstructionCompassText(rm.nameVi ?? rm.nameEn ?? rm.id, hasNorth);
    steps.push({
      id: `step-${steps.length + 1}`,
      direction: 'straight',
      landmark: cleanName,
      position: rm.labelPosition,
      instruction: sanitizeInstructionCompassText(
        firstRun
          ? `Đi qua không gian ${cleanName} để ra ${firstCorridorName}.`
          : `Đi qua không gian ${cleanName} để ra hành lang.`,
        hasNorth,
      ),
    });
  }

  // Intermediate runs (turns & corridor transitions)
  if (runs.length === 1 && runs[0].length > 80) {
    const midPt: Point2D = {
      x: (runs[0].startPoint.x + runs[0].endPoint.x) * 0.5,
      y: (runs[0].startPoint.y + runs[0].endPoint.y) * 0.5,
    };
    const midLandmark = findNearbyLandmark(
      midPt,
      dataset,
      excludedLandmarkRoomIds,
      eventOverlayActive,
      hasNorth,
    );
    steps.push({
      id: `step-${steps.length + 1}`,
      direction: 'straight',
      corridorId: runs[0].corridor?.id,
      landmark: midLandmark,
      position: midPt,
      instruction: sanitizeInstructionCompassText(
        midLandmark
          ? `Đi thẳng dọc ${firstCorridorName}, qua khu vực ${midLandmark}.`
          : `Đi thẳng dọc ${firstCorridorName}.`,
        hasNorth,
      ),
    });
  } else {
    for (let i = 1; i < runs.length; i++) {
      const prevRun = runs[i - 1];
      const currRun = runs[i];
      const turn = classifyRelativeTurn(
        prevRun.startPoint,
        currRun.startPoint,
        currRun.endPoint,
        30,
      );

      const corridorName = getSafeCorridorLabel(currRun.corridor, hasNorth);
      const landmark = findNearbyLandmark(
        currRun.startPoint,
        dataset,
        excludedLandmarkRoomIds,
        eventOverlayActive,
        hasNorth,
      );

      // Skip redundant straight continuation on the same corridor
      if (
        turn === 'straight' &&
        currRun.corridor?.id &&
        currRun.corridor.id === prevRun.corridor?.id
      ) {
        continue;
      }

      const verb =
        turn === 'left'
          ? 'Rẽ trái vào'
          : turn === 'right'
            ? 'Rẽ phải vào'
            : 'Đi thẳng qua';

      const instruction = landmark
        ? `${verb} ${corridorName} (gần ${landmark}).`
        : `${verb} ${corridorName}.`;

      steps.push({
        id: `step-${steps.length + 1}`,
        direction: turn,
        corridorId: currRun.corridor?.id,
        landmark,
        position: currRun.startPoint,
        instruction: sanitizeInstructionCompassText(instruction, hasNorth),
      });
    }
  }

  // Arrival transit through an intermediate public functional space (e.g. entering C26 via Multimedia Lab)
  for (const rm of arrivalFunctionalRooms) {
    const cleanName = sanitizeInstructionCompassText(rm.nameVi ?? rm.nameEn ?? rm.id, hasNorth);
    steps.push({
      id: `step-${steps.length + 1}`,
      direction: 'straight',
      landmark: cleanName,
      position: rm.labelPosition,
      instruction: sanitizeInstructionCompassText(
        destinationIsOpenSpace
          ? `Đi qua không gian ${cleanName} để tới ${safeDest}.`
          : `Đi qua không gian ${cleanName} để tới cửa ${safeDest}.`,
        hasNorth,
      ),
    });
  }

  // Final arrival step
  const lastNode = pathNodes[pathNodes.length - 1];
  const arrivalText = destinationIsOpenSpace
    ? `Tới ${safeDest}.`
    : `Tới cửa ${safeDest}.`;

  steps.push({
    id: `step-${steps.length + 1}`,
    direction: 'arrive',
    position: lastNode.position,
    instruction: sanitizeInstructionCompassText(arrivalText, hasNorth),
  });

  return steps;
}

export function formatCompassSafeEndpointLabel(
  room: SpatialRoom | undefined,
  poi: PointOfInterest | undefined,
  hasGeographicNorth: boolean,
): string {
  if (poi) {
    return sanitizeInstructionCompassText(poi.nameVi, hasGeographicNorth) || poi.nameVi;
  }
  if (room) {
    if (room.roomCode) {
      if (room.category === 'library') {
        return `Thư viện (Phòng ${room.roomCode})`;
      }
      const base = room.nameVi ?? `Phòng ${room.roomCode}`;
      return sanitizeInstructionCompassText(base, hasGeographicNorth) || `Phòng ${room.roomCode}`;
    }
    const base = room.nameVi ?? room.nameEn ?? room.id;
    return sanitizeInstructionCompassText(base, hasGeographicNorth) || room.id;
  }
  return 'vị trí trên bản đồ';
}
