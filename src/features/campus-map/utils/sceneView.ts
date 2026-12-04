import type { Building, Campus, Floor, Room } from '../types/campus';
import { roomDisplayCode, type RoomRef } from '../data';
import { buildingHeight, buildingWorldPoints } from '../components/Building';
import { sceneCenter, type FloorLayout } from '../components/BuildingScene';
import { ROOM_WALL, SLAB } from '../components/Floor';
import { centroid } from '../maps/geometry';
import {
  localToWorld,
  project,
  sceneRadius,
  stableViewBox,
  uvToWorld,
  type Camera,
  type ProjectionMode,
  type Pt,
} from '../maps/projection';
import { buildRouteToRoom } from '../maps/wayfinding';

/** Góc nhìn mặc định: khớp với Sơ đồ tổng mặt bằng (2D) & Phối cảnh tổng thể (2.5D). */
export const DEFAULT_PHI = 71;

export function hasRouteToRoom(roomRef: RoomRef): boolean {
  return buildRouteToRoom(roomRef.building, roomRef.floor, roomRef.room) !== null;
}

/** Tính camera và viewBox ổn định cho cảnh chi tiết tòa nhà hoặc tổng mặt bằng khuôn viên. */
export function computeSceneCamera(
  campusData: Campus,
  detailBuilding: Building | null,
  layout: FloorLayout | null,
  phi: number,
  projection: ProjectionMode,
): { cam: Camera; viewBox: [number, number, number, number] } {
  if (detailBuilding && layout) {
    const [cx, cy] = sceneCenter(detailBuilding);
    const r = sceneRadius(buildingWorldPoints(detailBuilding), cx, cy) + 3;
    return {
      cam: { phi, cx, cy, mode: projection },
      viewBox: stableViewBox(r, layout.zMax, 8, projection),
    };
  }
  // Tâm toàn khu đất (giữa Tòa A, B, D, Nhà để xe)
  const [cx, cy] = uvToWorld(6, 25);
  const zMax = Math.max(...campusData.buildings.map(buildingHeight)) + 12;
  return {
    cam: { phi, cx, cy, mode: projection },
    viewBox: stableViewBox(132, zMax, 8, projection),
  };
}

/** Chiếu tâm phòng đang chọn ra tọa độ viewBox để gọi `canvas.focus(...)`. */
export function projectRoomFocusPoint(
  building: Building,
  roomRef: RoomRef,
  layout: FloorLayout,
  cam: Camera,
  projection: ProjectionMode,
): Pt {
  const center = localToWorld(centroid(roomRef.room.geometry.points), building.placement);
  const z = layout.z(roomRef.floor.level) + SLAB + ROOM_WALL;
  return project(center, projection === 'top' ? 0 : z, cam);
}

/** Thông báo khi bấm vào tòa chưa mở xem chi tiết (đang hoàn thiện hoặc chưa có dữ liệu tầng). */
export function getUnavailableBuildingNotice(building: Building): string | null {
  if (building.status === 'under_construction') {
    return `${building.name} đang hoàn thiện – chưa mở xem chi tiết.`;
  }
  if (!building.detail_available) {
    return building.building_id === 'B'
      ? 'Tòa B: Thông tin chi tiết các phòng sẽ được bổ sung sau.'
      : `${building.name}: Khu vực trên sơ đồ tổng mặt bằng.`;
  }
  return null;
}

export function buildRoomMapHref(roomId: string | null): string {
  return roomId ? `/map?room=${encodeURIComponent(roomId)}` : '/map';
}

export function formatMapBreadcrumb(
  detailBuilding: Building | null,
  activeFloor: Floor | undefined,
  roomRef: RoomRef | null,
  fallbackLabel?: string,
): string {
  const parts: string[] = [];
  if (detailBuilding) {
    parts.push(detailBuilding.name);
    if (activeFloor) parts.push(activeFloor.name);
    if (roomRef) parts.push(roomDisplayCode(roomRef.room));
  } else if (fallbackLabel) {
    parts.push(fallbackLabel);
  } else {
    parts.push('Tổng mặt bằng');
  }
  return parts.join(' · ');
}

export function formatRoomLabel(room: Room, separator = ' – '): string {
  return room.code ? `${room.code}${separator}${room.name}` : room.name;
}

export function formatRouteTrail(levels: number[]): string {
  return levels.map((level) => `T${level}`).join(' → ');
}
