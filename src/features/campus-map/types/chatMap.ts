import type { CampusId } from '../config/campusCapabilities';
import type { ProjectionMode } from '../maps/projection';
import type { MapView } from './campus';
import type { TimetableChatBlock } from '../../timetable/types/timetable-chat.types';

export interface ChatMapBlock {
  type: 'campus_map';
  campus_id: CampusId | string;
  view_mode?: MapView;
  building_id?: string | null;
  floor_level?: number;
  /** Phòng đích (room_id chuẩn trong dữ liệu bản đồ). */
  room_id?: string | null;
  /** Phòng xuất phát cho lộ trình phòng → phòng (room_id chuẩn). */
  route_from_room_id?: string | null;
  /** Khóa cơ sở: không cho chuyển sang sơ đồ cơ sở khác khi cơ sở được yêu cầu chưa có bản đồ. */
  lock_campus?: boolean;
  /** Điểm xuất phát chuẩn hóa cho bản đồ Keangnam (Campus 3). */
  origin_id?: string | null;
  show_route?: boolean;
  projection?: ProjectionMode;
  label?: string;
}

/** Extensible union for structured UI blocks attached to AI chat messages. */
export type ChatUIBlock = ChatMapBlock | TimetableChatBlock;
