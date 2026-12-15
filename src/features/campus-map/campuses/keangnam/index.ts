import campusRaw from './campus.json';
import corridorsRaw from './floor-04/corridors.json';
import doorsRaw from './floor-04/doors.json';
import eventOverlaysRaw from './floor-04/event-overlays.json';
import floorRaw from './floor-04/floor.json';
import navigationRaw from './floor-04/navigation.json';
import poisRaw from './floor-04/poi.json';
import roomsRaw from './floor-04/rooms.json';
import wallsRaw from './floor-04/walls.json';
import zonesRaw from './floor-04/zones.json';

import {
  createSpatialIndex,
  type EventOverlay,
  type LogicalRoomGroup,
  type PointOfInterest,
  type SpatialBuilding,
  type SpatialCampus,
  type SpatialCorridor,
  type SpatialCorridorsFile,
  type SpatialDoor,
  type SpatialDoorsFile,
  type SpatialEventOverlaysFile,
  type SpatialFloor,
  type SpatialFloorDataset,
  type SpatialIndex,
  type SpatialNavigationGraph,
  type SpatialPoisFile,
  type SpatialRoom,
  type SpatialRoomsFile,
  type SpatialWall,
  type SpatialWallsFile,
  type SpatialZone,
  type SpatialZonesFile,
} from '../../core';

export const KEANGNAM_CAMPUS: SpatialCampus = campusRaw as SpatialCampus;
export const KEANGNAM_LANDMARK72_BUILDING: SpatialBuilding =
  KEANGNAM_CAMPUS.buildings[0];

export const KEANGNAM_FLOOR_04: SpatialFloor = floorRaw as SpatialFloor;

const zonesFile = zonesRaw as SpatialZonesFile;
const roomsFile = roomsRaw as SpatialRoomsFile;
const wallsFile = wallsRaw as SpatialWallsFile;
const doorsFile = doorsRaw as SpatialDoorsFile;
const corridorsFile = corridorsRaw as SpatialCorridorsFile;
const poisFile = poisRaw as SpatialPoisFile;
const eventOverlaysFile = eventOverlaysRaw as SpatialEventOverlaysFile;

export const KEANGNAM_FLOOR_04_ZONES: SpatialZone[] = zonesFile.zones;
export const KEANGNAM_FLOOR_04_LOGICAL_GROUPS: LogicalRoomGroup[] =
  roomsFile.logicalGroups;
export const KEANGNAM_FLOOR_04_ROOMS: SpatialRoom[] = roomsFile.rooms;
export const KEANGNAM_FLOOR_04_WALLS: SpatialWall[] = wallsFile.walls;
export const KEANGNAM_FLOOR_04_DOORS: SpatialDoor[] = doorsFile.doors;
export const KEANGNAM_FLOOR_04_CORRIDORS: SpatialCorridor[] =
  corridorsFile.corridors;
export const KEANGNAM_FLOOR_04_POIS: PointOfInterest[] = poisFile.pois;
export const KEANGNAM_FLOOR_04_NAVIGATION: SpatialNavigationGraph =
  navigationRaw as SpatialNavigationGraph;
export const KEANGNAM_FLOOR_04_EVENT_OVERLAYS: EventOverlay[] =
  eventOverlaysFile.overlays;

export const KEANGNAM_FLOOR_04_DATASET: SpatialFloorDataset = {
  campus: KEANGNAM_CAMPUS,
  building: KEANGNAM_LANDMARK72_BUILDING,
  floor: KEANGNAM_FLOOR_04,
  zones: KEANGNAM_FLOOR_04_ZONES,
  logicalGroups: KEANGNAM_FLOOR_04_LOGICAL_GROUPS,
  rooms: KEANGNAM_FLOOR_04_ROOMS,
  walls: KEANGNAM_FLOOR_04_WALLS,
  doors: KEANGNAM_FLOOR_04_DOORS,
  corridors: KEANGNAM_FLOOR_04_CORRIDORS,
  pois: KEANGNAM_FLOOR_04_POIS,
  navigation: KEANGNAM_FLOOR_04_NAVIGATION,
  eventOverlays: KEANGNAM_FLOOR_04_EVENT_OVERLAYS,
};

let cachedSpatialIndex: SpatialIndex | null = null;

export function getKeangnamFloor04SpatialIndex(): SpatialIndex {
  if (!cachedSpatialIndex) {
    cachedSpatialIndex = createSpatialIndex(KEANGNAM_FLOOR_04_DATASET);
  }
  return cachedSpatialIndex;
}
