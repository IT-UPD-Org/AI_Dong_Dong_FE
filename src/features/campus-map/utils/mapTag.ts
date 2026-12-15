import { CAMPUS_TAG_CODES, isCampusMapAvailable } from '../config/campusCapabilities';
import { resolveRoomToken } from '../data';
import { buildRouteBetweenRooms } from '../maps/wayfinding';
import type { ChatMapBlock } from '../types/chatMap';

export interface MapTagInput {
  cs: string;
  from: string;
  to: string;
}

/**
 * Biến thẻ `<Map cs from to />` thành dữ liệu cho ChatMapCard.
 * - Cơ sở chưa có bản đồ (cs 1, 3): thẻ thông báo của đúng cơ sở đó, không chuyển sang Minh Khai.
 * - Cơ sở có bản đồ (cs 2): bắt buộc cả `from` và `to` khớp đúng phòng trong dữ liệu
 *   (room_id, mã phòng hoặc bí danh duy nhất) và có đường đi; nếu không thì trả null (không vẽ gì).
 */
export function resolveMapTagBlock(tag: MapTagInput): ChatMapBlock | null {
  const campusId = CAMPUS_TAG_CODES[tag.cs as keyof typeof CAMPUS_TAG_CODES];
  if (!campusId) return null;

  if (!isCampusMapAvailable(campusId)) {
    return { type: 'campus_map', campus_id: campusId, view_mode: 'campus', lock_campus: true };
  }

  const from = resolveRoomToken(tag.from);
  const to = resolveRoomToken(tag.to);
  if (!from || !to) return null;
  if (!buildRouteBetweenRooms(from, to)) return null;

  return {
    type: 'campus_map',
    campus_id: campusId,
    view_mode: 'building',
    building_id: to.building.building_id,
    floor_level: to.floor.level,
    room_id: to.room.room_id,
    route_from_room_id: from.room.room_id,
    show_route: true,
    projection: 'iso',
    lock_campus: true,
  };
}
