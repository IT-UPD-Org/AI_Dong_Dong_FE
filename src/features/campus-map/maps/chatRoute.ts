import { getRoomRef, type RoomRef } from '../data';
import { buildRouteBetweenRooms, buildRouteToRoom, type RoomRoute } from './wayfinding';

/**
 * Lộ trình hiển thị trong chat.
 * - Thẻ có phòng xuất phát (`fromRoomId`, từ thẻ <Map>): luôn đi phòng → phòng, kể cả khi người xem
 *   chọn phòng đích khác. Phòng xuất phát không hợp lệ / không có đường → không vẽ gì,
 *   tuyệt đối không tự quay về Lối vào chính.
 * - Không có `fromRoomId` (thẻ cũ, trang /map): giữ hành vi cũ Lối vào chính → phòng.
 */
export function resolveChatRoute(target: RoomRef | null, fromRoomId?: string | null): RoomRoute | null {
  if (!target) return null;
  if (fromRoomId) {
    const from = getRoomRef(fromRoomId);
    return from ? buildRouteBetweenRooms(from, target) : null;
  }
  return buildRouteToRoom(target.building, target.floor, target.room);
}
