import type { CampusId } from '../config/campusCapabilities';
import type { ProjectionMode } from '../maps/projection';

export interface ChatMapBlock {
  type: 'campus_map';
  campus_id: CampusId | string;
  view_mode?: 'campus' | 'building';
  building_id?: string | null;
  floor_level?: number;
  room_id?: string | null;
  show_route?: boolean;
  projection?: ProjectionMode;
  label?: string;
}

/** Extensible union for structured UI blocks attached to AI chat messages. */
export type ChatUIBlock = ChatMapBlock;
