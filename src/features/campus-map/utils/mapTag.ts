import { CAMPUS_TAG_CODES, isCampusMapAvailable } from '../config/campusCapabilities';
import { resolveRoomToken } from '../data';
import { KEANGNAM_FLOOR_04_DATASET } from '../campuses/keangnam';
import { computeIndoorRoute } from '../core';
import { buildRouteBetweenRooms } from '../maps/wayfinding';
import type { ChatMapBlock } from '../types/chatMap';

export interface MapTagInput {
  cs: string;
  from: string;
  to: string;
}

/**
 * Biến thẻ `<Map cs from to />` thành dữ liệu cho ChatMapCard.
 * Render the route explicitly selected by the assistant, using that campus's dataset.
 * Never infer a campus or endpoints from the user's chat prompt.
 */
export function resolveMapTagBlock(tag: MapTagInput): ChatMapBlock | null {
  const campusId = CAMPUS_TAG_CODES[tag.cs as keyof typeof CAMPUS_TAG_CODES];
  if (!campusId) return null;

  if (!isCampusMapAvailable(campusId)) {
    return { type: 'campus_map', campus_id: campusId, view_mode: 'campus', lock_campus: true };
  }

  if (campusId === 'KEANGNAM') {
    const dataset = KEANGNAM_FLOOR_04_DATASET;
    const route = computeIndoorRoute(dataset, tag.from, tag.to);
    if (!route.ok) return null;
    return {
      type: 'campus_map',
      campus_id: campusId,
      view_mode: 'building',
      building_id: dataset.building.id,
      floor_level: dataset.floor.level,
      room_id: route.destination.id,
      origin_id: route.origin.id,
      show_route: true,
      projection: 'iso',
      lock_campus: true,
    };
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
