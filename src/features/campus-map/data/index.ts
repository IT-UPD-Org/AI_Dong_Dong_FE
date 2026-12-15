import raw from './minh-khai.campus.json';
import type { Building, Campus, Floor, Room, RoomType } from '../types/campus';

/** Dữ liệu được tách riêng khỏi phần render. Thay file JSON (hoặc nạp từ API/MongoDB) là đủ. */
export const campus = raw as unknown as Campus;

export const ROOM_TYPE_META: Record<RoomType, { label: string; color: string }> = {
  unspecified: { label: 'Chưa xác định công năng', color: '#e2e8f1' },
  computer_lab: { label: 'Phòng máy', color: '#cde2fa' },
  staircase: { label: 'Cầu thang', color: '#d6dae2' },
  restroom: { label: 'Nhà vệ sinh', color: '#cfeee7' },
  hall: { label: 'Hội trường', color: '#e2d9f6' },
  studio: { label: 'Studio', color: '#f9d8e4' },
  library: { label: 'Thư viện', color: '#d4efcf' },
  storage: { label: 'Kho', color: '#efe3cb' },
  office: { label: 'Văn phòng', color: '#fde6c2' },
  faculty_lounge: { label: 'Văn phòng nghỉ giảng viên', color: '#fbe0cf' },
  lobby: { label: 'Sảnh', color: '#d8ecf8' },
  it_center: { label: 'Phòng CNTT (Trung tâm)', color: '#d3d9fb' },
};

export interface RoomRef {
  room: Room;
  floor: Floor;
  building: Building;
}

export function getBuilding(id: string): Building | undefined {
  return campus.buildings.find((b) => b.building_id === id);
}

const roomIndex = new Map<string, RoomRef>();
const roomCodeIndex = new Map<string, RoomRef>();
for (const building of campus.buildings) {
  for (const floor of building.floors) {
    for (const room of floor.rooms) {
      const ref: RoomRef = { room, floor, building };
      roomIndex.set(room.room_id, ref);
      if (room.code) roomCodeIndex.set(room.code.toUpperCase(), ref);
    }
  }
}

export function getRoomRef(roomIdOrCode: string): RoomRef | undefined {
  return roomIndex.get(roomIdOrCode) ?? roomCodeIndex.get(roomIdOrCode.toUpperCase());
}

/** Bí danh (vd. "HT1", "201") → phòng. `null` nếu nhiều phòng dùng chung (mơ hồ, như "X01"). */
const roomAliasIndex = new Map<string, RoomRef | null>();
for (const ref of roomIndex.values()) {
  for (const alias of ref.room.aliases) {
    const key = alias.trim().toUpperCase();
    if (!key) continue;
    const existing = roomAliasIndex.get(key);
    if (existing === undefined) roomAliasIndex.set(key, ref);
    else if (existing !== null && existing.room.room_id !== ref.room.room_id) {
      roomAliasIndex.set(key, null);
    }
  }
}

/**
 * Tìm phòng theo `room_id` chính xác, rồi mã phòng (A101), rồi bí danh duy nhất (HT1).
 * Không đoán: bí danh mơ hồ hoặc không có trong dữ liệu → undefined.
 */
export function resolveRoomToken(token: string): RoomRef | undefined {
  const value = token.trim();
  if (!value) return undefined;
  const byId = roomIndex.get(value);
  if (byId) return byId;
  const upper = value.toUpperCase();
  const byCode = roomCodeIndex.get(upper);
  if (byCode) return byCode;
  return roomAliasIndex.get(upper) ?? undefined;
}

export function allRooms(): RoomRef[] {
  return [...roomIndex.values()];
}

export function roomDisplayCode(room: Room): string {
  return room.code ?? room.name;
}

