import type { Building, Floor, Room, Vec2 } from '../types/campus';
import { centroid } from './geometry';

export interface RouteSegment {
  /** Danh sách điểm cục bộ theo tòa nhà */
  points: Vec2[];
  /** Tầng áp dụng đoạn đường này */
  level: number;
}

export interface RoomRoute {
  segments: RouteSegment[];
  steps: string[];
}

const JOINT_ANG_RAD = (136 * Math.PI) / 180;
const DW: Vec2 = [Math.cos(JOINT_ANG_RAD), -Math.sin(JOINT_ANG_RAD)];
const NW: Vec2 = [-DW[1], DW[0]];
const PO: Vec2 = [0, 20];

/** Chiếu điểm cục bộ trên cánh ngắn xuống dải hành lang sát mép trong (r = 17.8). */
function projectShortCorridor(p: Vec2): Vec2 {
  const dx = p[0] - PO[0];
  const dy = p[1] - PO[1];
  const s = Math.max(10, Math.min(58, dx * DW[0] + dy * DW[1]));
  const r = 17.8;
  return [PO[0] + s * DW[0] + r * NW[0], PO[1] + s * DW[1] + r * NW[1]];
}

const DEFAULT_ENTRANCE: Vec2 = [48.75, -13.5];
const LOBBY_ENTRY: Vec2 = [48.75, -2.5];
const MAIN_STAIR_CORRIDOR: Vec2 = [49, 2.2];
const MAIN_STAIR_CENTER: Vec2 = [49, 10];
const JOINT_CORNER: Vec2 = [10, 2.2];
const JOINT_HUB: Vec2 = [4.5, 4.5];

/**
 * Tạo lộ trình đi bộ minh họa từ Lối vào chính Tòa A → phòng đang chọn.
 * Giúp sinh viên dễ hình dung đường đi qua sảnh, cầu thang và hành lang.
 */
export function buildRouteToRoom(building: Building, floor: Floor, room: Room): RoomRoute | null {
  if (building.building_id !== 'A') return null;

  const target = centroid(room.geometry.points);
  const entrance = building.entrances[0]?.point ?? DEFAULT_ENTRANCE;

  const steps: string[] = [];
  const segments: RouteSegment[] = [];

  // Bước 1: Đi từ lối vào chính vào sảnh tầng 1
  if (floor.level === 1 && room.zone === 'office_block') {
    segments.push({ level: 1, points: [entrance, [entrance[0], target[1]], target] });
    steps.push('Đi thẳng qua Lối vào chính vào khu Sảnh tầng 1.');
    steps.push(`Đến ${room.code ? `${room.code} – ` : ''}${room.name}.`);
    return { segments, steps };
  }

  if (floor.level === 1) {
    steps.push('Đi vào Lối vào chính qua Sảnh Tòa A (Tầng 1).');
    const path: Vec2[] = [entrance, LOBBY_ENTRY, MAIN_STAIR_CORRIDOR];
    appendFloorCorridor(path, room, target, steps);
    segments.push({ level: 1, points: path });
    return { segments, steps };
  }

  // Tầng >= 2: đi từ tầng 1 qua cầu thang chính lên tầng đích
  steps.push('Vào Lối vào chính Tòa A → đi qua Sảnh tới Cầu thang chính.');
  segments.push({
    level: 1,
    points: [entrance, LOBBY_ENTRY, MAIN_STAIR_CORRIDOR, MAIN_STAIR_CENTER],
  });

  steps.push(`Lên Cầu thang chính tới ${floor.name}.`);
  const upperPath: Vec2[] = [MAIN_STAIR_CENTER, MAIN_STAIR_CORRIDOR];
  appendFloorCorridor(upperPath, room, target, steps);
  segments.push({ level: floor.level, points: upperPath });

  return { segments, steps };
}

export interface RoomLocation {
  building: Building;
  floor: Floor;
  room: Room;
}

const roomLabel = (room: Room) => (room.code ? `${room.code} – ${room.name}` : room.name);

/** Bỏ điểm trùng, điểm thẳng hàng thừa và đoạn đi tới rồi quay ngược lại. */
function simplifyPath(points: Vec2[]): Vec2[] {
  const near = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]) <= 1e-6;
  // Stack walk: a vertex is dropped when it is a duplicate, lies on a straight line between its
  // neighbours, or is the tip of a back-and-forth on the same corridor line (walk out, then back).
  const out: Vec2[] = [];
  for (const point of points) {
    if (out.length > 0 && near(out[out.length - 1], point)) continue;
    out.push(point);
    while (out.length >= 3) {
      const p = out[out.length - 3];
      const q = out[out.length - 2];
      const r = out[out.length - 1];
      const ux = q[0] - p[0];
      const uy = q[1] - p[1];
      const vx = r[0] - q[0];
      const vy = r[1] - q[1];
      const cross = ux * vy - uy * vx;
      if (Math.abs(cross) > 1e-6 * Math.hypot(ux, uy) * Math.hypot(vx, vy)) break;
      out.splice(out.length - 2, 1); // q is redundant (straight) or a reversal tip
      if (out.length >= 2 && near(out[out.length - 2], out[out.length - 1])) out.pop();
    }
  }
  return out;
}

/** Số đỉnh đầu giống nhau của hai đường đi (cùng xuất phát từ Cầu thang chính). */
function commonPrefixLength(a: Vec2[], b: Vec2[]): number {
  let i = 0;
  while (i < a.length && i < b.length && Math.hypot(a[i][0] - b[i][0], a[i][1] - b[i][1]) <= 1e-6) i++;
  return i;
}

/** Đường từ Cầu thang chính (hành lang) tới phòng, kèm các bước mô tả. */
function pathFromMainStair(loc: RoomLocation): { points: Vec2[]; steps: string[] } {
  const { floor, room } = loc;
  const target = centroid(room.geometry.points);
  const points: Vec2[] = [MAIN_STAIR_CORRIDOR];
  const steps: string[] = [];
  if (floor.level === 1 && room.zone === 'office_block') {
    points.push(LOBBY_ENTRY, [LOBBY_ENTRY[0], target[1]], target);
    steps.push(`Từ cầu thang đi qua Sảnh tầng 1 → ${room.name}.`);
  } else {
    appendFloorCorridor(points, room, target, steps);
  }
  return { points, steps };
}

function stepsToMainStair(loc: RoomLocation): string[] {
  const { floor, room } = loc;
  switch (room.zone) {
    case 'wing_long':
      return ['Đi dọc hành lang Cánh dài về phía Cầu thang chính.'];
    case 'joint':
      return ['Đi dọc hành lang Cánh dài từ khu nối hai cánh về phía Cầu thang chính.'];
    case 'wing_short':
      return [
        'Đi dọc hành lang Cánh ngắn qua góc nối sang Cánh dài, rồi tới Cầu thang chính.',
      ];
    case 'office_block':
      return [
        floor.level === 1
          ? 'Đi qua Sảnh tầng 1 tới Cầu thang chính.'
          : 'Theo hành lang khối văn phòng tới Cầu thang chính.',
      ];
    default:
      return ['Đi ra hành lang tới Cầu thang chính.'];
  }
}

/**
 * Lộ trình đi bộ minh họa từ phòng `from` tới phòng `to` (cùng Tòa A).
 * Trả về null nếu hai phòng giống nhau hoặc không thuộc khu có dữ liệu đường đi,
 * để không vẽ một tuyến sai.
 */
export function buildRouteBetweenRooms(from: RoomLocation, to: RoomLocation): RoomRoute | null {
  if (from.building.building_id !== 'A' || to.building.building_id !== 'A') return null;
  if (from.room.room_id === to.room.room_id) return null;

  const fromPath = pathFromMainStair(from);
  const toPath = pathFromMainStair(to);
  const fromToStair: Vec2[] = [...fromPath.points].reverse(); // used for the cross-floor leg
  const steps: string[] = [`Xuất phát từ ${roomLabel(from.room)} (${from.floor.name}).`];
  const segments: RouteSegment[] = [];

  if (from.floor.level === to.floor.level) {
    // Both rooms hang off the same corridor graph rooted at the main stair: cancel the shared
    // prefix up to the junction instead of walking to the stair and back.
    const k = Math.max(1, commonPrefixLength(fromPath.points, toPath.points));
    let points: Vec2[] = [...fromPath.points.slice(k - 1).reverse(), ...toPath.points.slice(k)];
    if (from.room.zone === 'wing_short' && to.room.zone === 'wing_short') {
      // Same short wing: walk straight along its corridor, no trip back to the joint hub.
      const fc = centroid(from.room.geometry.points);
      const tc = centroid(to.room.geometry.points);
      points = [fc, projectShortCorridor(fc), projectShortCorridor(tc), tc];
    }
    segments.push({ level: to.floor.level, points: simplifyPath(points) });
    if (from.room.zone === 'wing_long' && to.room.zone === 'wing_long') {
      const fromX = centroid(from.room.geometry.points)[0];
      const toX = centroid(to.room.geometry.points)[0];
      steps.push(
        `Đi dọc hành lang Cánh dài về phía bên ${toX > fromX ? 'phải' : 'trái'} tới ${to.room.code ?? to.room.name}.`,
      );
    } else if (from.room.zone === 'wing_short' && to.room.zone === 'wing_short') {
      steps.push(`Đi dọc hành lang Cánh ngắn tới ${to.room.code ?? to.room.name}.`);
    } else if (k > 1) {
      steps.push(`Theo hành lang tới ${to.room.code ?? to.room.name}.`);
    } else {
      steps.push(...stepsToMainStair(from), ...toPath.steps);
    }
  } else {
    segments.push({
      level: from.floor.level,
      points: simplifyPath([...fromToStair, MAIN_STAIR_CENTER]),
    });
    segments.push({
      level: to.floor.level,
      points: simplifyPath([MAIN_STAIR_CENTER, ...toPath.points]),
    });
    steps.push(
      ...stepsToMainStair(from),
      `${to.floor.level > from.floor.level ? 'Lên' : 'Xuống'} Cầu thang chính tới ${to.floor.name}.`,
      ...toPath.steps,
    );
  }

  if (!steps[steps.length - 1].startsWith('Đến')) steps.push(`Đến ${roomLabel(to.room)}.`);
  return { segments, steps };
}

function appendFloorCorridor(path: Vec2[], room: Room, target: Vec2, steps: string[]) {
  if (room.zone === 'office_block') {
    const officeHall: Vec2 = [MAIN_STAIR_CORRIDOR[0], -2.2];
    path.push(officeHall, [target[0], -2.2], target);
    steps.push(`Từ cầu thang rẽ vào hành lang khối văn phòng → ${room.name}.`);
    return;
  }

  if (room.zone === 'wing_long') {
    if (room.room_type !== 'staircase') {
      const dir =
        target[0] > MAIN_STAIR_CORRIDOR[0]
          ? 'rẽ phải'
          : target[0] < MAIN_STAIR_CORRIDOR[0]
            ? 'rẽ trái'
            : 'đi thẳng';
      path.push([target[0], 2.2], target);
      steps.push(`Từ sảnh cầu thang ${dir} dọc hành lang Cánh dài → ${room.code ?? room.name}.`);
    } else {
      path.push(target);
      steps.push(`Đến ${room.name}.`);
    }
    return;
  }

  if (room.zone === 'joint') {
    path.push(JOINT_CORNER, target);
    steps.push(`Đi hết hành lang Cánh dài tới khu nối hai cánh → ${room.name}.`);
    return;
  }

  if (room.zone === 'wing_short') {
    const shortPt = projectShortCorridor(target);
    path.push(JOINT_CORNER, JOINT_HUB, shortPt, target);
    steps.push(`Đi dọc hành lang Cánh dài qua góc nối sang Cánh ngắn → ${room.code ?? room.name}.`);
    return;
  }

  path.push(target);
}

