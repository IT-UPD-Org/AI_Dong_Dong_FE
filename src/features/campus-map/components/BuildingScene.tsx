import type { Building as BuildingData, Vec2 } from '../types/campus';
import { centroid, exposedSegments } from '../maps/geometry';
import { localToWorld, project, toOpenPath, type Camera, type ProjectionMode } from '../maps/projection';
import type { RoomRoute } from '../maps/wayfinding';
import { Building, buildingPartPolygons, buildingWorldPoints } from './Building';
import { Floor, floorLabels, ROOM_WALL, SLAB, type LabelItem } from './Floor';
import { GroundPlate, Shadow } from './Campus';
import { EntranceMarker, entranceLabelPoint } from './OfficeBlock';
import { Labels, Pill, Pin } from './Labels';

export type FloorMode = 'whole' | 'floor' | 'exploded';
export const EXPLODE_GAP = 24;
/** Khoảng tách giữa các tầng trên lộ trình (đảm bảo > 6 đơn vị khe hở sáng, không chồng tầng). */
export const ROUTE_GAP = 38;

/** Cao độ đáy của một tầng theo chế độ hiển thị (explode ∈ [0..1]). */
export function floorBaseZ(level: number, h: number, explode: number): number {
  return (level - 1) * (h + EXPLODE_GAP * explode);
}

/** Các tầng mà lộ trình đi qua (tăng dần, không trùng). */
export function routeLevels(route: RoomRoute | null): number[] {
  if (!route) return [];
  return [...new Set(route.segments.map((s) => s.level))].sort((a, b) => a - b);
}

export interface FloorLayout {
  /** Cao độ đáy sàn của một tầng. */
  z: (level: number) => number;
  /** Chiều cao lớn nhất của cảnh (dùng tính khung nhìn). */
  zMax: number;
  /** Các tầng được dựng đầy đủ. */
  levels: number[];
  /**
   * Chế độ "lộ trình tách tầng": chỉ dựng các tầng lộ trình đi qua, tách rời nhau,
   * giúp nhìn thẳng đường đi mà không bị tầng trung gian che khuất.
   */
  routeStack: boolean;
}

/** Bố cục cao độ các tầng, dùng chung cho cảnh, khung nhìn và phóng tới phòng. */
export function floorLayout(
  building: BuildingData,
  mode: FloorMode,
  explode: number,
  route: RoomRoute | null,
  projection: ProjectionMode = 'iso',
): FloorLayout {
  const h = building.floor_height;
  const all = building.floors.map((f) => f.level).sort((a, b) => a - b);
  const levels = routeLevels(route);

  if (mode === 'exploded' && projection !== 'top' && levels.length > 0) {
    const slot = h + ROUTE_GAP * explode;
    const z = (level: number) => {
      const i = levels.indexOf(level);
      if (i >= 0) return i * slot;
      // Tầng trung gian: nội suy giữa hai tầng lộ trình kề nhau
      for (let k = 0; k < levels.length - 1; k++) {
        const a = levels[k];
        const b = levels[k + 1];
        if (level > a && level < b) return (k + (level - a) / (b - a)) * slot;
      }
      return level < levels[0] ? 0 : (levels.length - 1) * slot;
    };
    return { z, zMax: (levels.length - 1) * slot + h + 4, levels, routeStack: true };
  }

  const n = all.length;
  const e = projection !== 'top' && (mode === 'exploded' || explode > 0.002) ? explode : 0;
  return {
    z: (level) => floorBaseZ(level, h, e),
    zMax: n * h + (n - 1) * EXPLODE_GAP * e + 4,
    levels: all,
    routeStack: false,
  };
}

function buildingPlate(b: BuildingData, margin = 16): Vec2[] {
  const pts = b.footprint.parts.flatMap((p) => p.polygon);
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs) - margin;
  const x1 = Math.max(...xs) + margin;
  const y0 = Math.min(...ys) - margin;
  const y1 = Math.max(...ys) + margin;
  return (
    [
      [x0, y0],
      [x1, y0],
      [x1, y1],
      [x0, y1],
    ] as Vec2[]
  ).map((p) => localToWorld(p, b.placement));
}

interface BuildingSceneProps {
  building: BuildingData;
  cam: Camera;
  mode: FloorMode;
  activeLevel: number;
  /** giá trị nội suy 0..1 của độ tách tầng */
  explode: number;
  selectedRoomId: string | null;
  route: RoomRoute | null;
  onSelectRoom: (id: string) => void;
  onPickLevel: (level: number) => void;
}

/** Mô hình chi tiết một tòa: toàn bộ / một tầng / tách tầng + tuyến đường đi bộ. */
export function BuildingScene({
  building,
  cam,
  mode,
  activeLevel,
  explode,
  selectedRoomId,
  route,
  onSelectRoom,
  onPickLevel,
}: BuildingSceneProps) {
  const h = building.floor_height;
  const floors = [...building.floors].sort((a, b) => a.level - b.level);
  const isTop = cam.mode === 'top';
  // Ở 2D phẳng, trục z bị triệt tiêu nên không dựng chồng nhiều tầng lên nhau
  const showExploded = !isTop && (mode === 'exploded' || explode > 0.002);
  const layout = floorLayout(building, mode, explode, route, cam.mode ?? 'iso');
  const partPolys = buildingPartPolygons(building);
  const lastRouteLevel = layout.levels[layout.levels.length - 1];

  let content: React.ReactNode = null;
  let labels: LabelItem[] = [];
  let pin: Vec2 | null = null;
  const floorTags: { level: number; x: number; y: number; active: boolean; sub?: string }[] = [];

  const pinFor = (level: number, z: number) => {
    const f = floors.find((fl) => fl.level === level);
    const r = f?.rooms.find((rm) => rm.room_id === selectedRoomId);
    if (!r) return;
    const zPin = isTop ? z : z + SLAB + ROOM_WALL;
    const p = project(localToWorld(centroid(r.geometry.points), building.placement), zPin, cam);
    pin = [p[0], p[1]];
  };

  /** Điểm trái nhất của sàn một tầng trên màn hình (để đặt nhãn tầng). */
  const leftEdge = (level: number, z: number) => {
    const f = floors.find((fl) => fl.level === level);
    const pts = exposedSegments(buildingPartPolygons(building, f?.parts ?? [])).map((s) =>
      project(s.a, isTop ? 0 : z, cam),
    );
    return pts.reduce((m, p) => (p[0] < m[0] ? p : m), pts[0]);
  };

  // Lọc đoạn đường cần vẽ theo chế độ hiện tại
  const visibleRouteSegments =
    route && mode !== 'whole'
      ? route.segments.filter((seg) => showExploded || seg.level === activeLevel)
      : [];
  const routeZ = (level: number) => {
    const zFloor = layout.z(level);
    return isTop ? zFloor + 0.08 : zFloor + SLAB + ROOM_WALL + 0.12;
  };
  const toScreen = (pt: Vec2, z: number) => project(localToWorld(pt, building.placement), z, cam);

  // Đoạn leo cầu thang nối các tầng (khi tách tầng ở 2.5D)
  const climbs =
    layout.routeStack && !isTop
      ? visibleRouteSegments.slice(0, -1).map((seg, i) => {
          const next = visibleRouteSegments[i + 1];
          const a = toScreen(seg.points[seg.points.length - 1], routeZ(seg.level));
          const b = toScreen(next.points[0], routeZ(next.level));
          const goingUp = next.level >= seg.level;
          const lowLevel = Math.min(seg.level, next.level);
          const highLevel = Math.max(seg.level, next.level);
          const lowPt = goingUp ? a : b;
          const highPt = goingUp ? b : a;
          return {
            key: `climb-${seg.level}-${next.level}`,
            a,
            b,
            lowPt,
            highPt,
            goingUp,
            fromLevel: seg.level,
            toLevel: next.level,
            lowLevel,
            highLevel,
          };
        })
      : [];
  const startLevel = layout.routeStack && visibleRouteSegments[0] ? visibleRouteSegments[0].level : null;
  const start =
    layout.routeStack && visibleRouteSegments[0]
      ? toScreen(visibleRouteSegments[0].points[0], routeZ(visibleRouteSegments[0].level))
      : null;

  const renderRouteSegment = (seg: (typeof visibleRouteSegments)[number], idx: number) => {
    const d = toOpenPath(seg.points.map((pt) => toScreen(pt, routeZ(seg.level))));
    const isMuted = !layout.routeStack && showExploded && seg.level !== activeLevel;
    return (
      <g key={`${seg.level}-${idx}`} pointerEvents="none">
        <path d={d} className="route-halo" />
        <path d={d} className={`route-line${isMuted ? ' is-muted' : ''}`} />
      </g>
    );
  };

  if (showExploded) {
    const shown = layout.routeStack ? floors.filter((f) => layout.levels.includes(f.level)) : floors;
    content = shown.map((f) => {
      const z = layout.z(f.level);
      const left = leftEdge(f.level, z);
      let sub: string | undefined = f.plan_status === 'no_data' ? 'thiếu dữ liệu' : undefined;
      if (layout.routeStack && layout.levels.length > 1) {
        sub = f.level === layout.levels[0] ? 'xuất phát' : f.level === lastRouteLevel ? 'điểm đến' : sub;
      }
      if (left) {
        floorTags.push({
          level: f.level,
          x: left[0] + 6,
          y: left[1] - 1,
          active: f.level === activeLevel,
          sub,
        });
      }

      if (f.level === activeLevel) {
        // Nhãn phòng đầy đủ cho tầng đang chọn
        labels = labels.concat(
          floorLabels(building, f, cam, z, selectedRoomId, 0.92).map((l) => ({
            ...l,
            key: `${f.level}-${l.key}`,
          })),
        );
      } else if (layout.routeStack) {
        // Trên tầng xuất phát (tầng phụ của lộ trình): chỉ giữ nhãn mốc chính (Sảnh, Cầu thang chính)
        const landmarkIds = new Set(
          f.rooms
            .filter(
              (r) =>
                r.room_type === 'lobby' ||
                (r.room_type === 'staircase' && r.zone === 'wing_long'),
            )
            .map((r) => r.room_id),
        );
        labels = labels.concat(
          floorLabels(building, f, cam, z, selectedRoomId, 0.82)
            .filter((l) => landmarkIds.has(l.key))
            .map((l) => ({
              ...l,
              key: `${f.level}-${l.key}`,
            })),
        );
      }

      pinFor(f.level, z);
      const floorSegments = visibleRouteSegments
        .map((seg, idx) => ({ seg, idx }))
        .filter(({ seg }) => seg.level === f.level);
      const climbsFromBelow = climbs.filter((c) => c.lowLevel === f.level);
      const climbsArrivingHere = climbs.filter((c) => c.highLevel === f.level);

      return (
        <g key={f.floor_id}>
          <Floor
            building={building}
            floor={f}
            cam={cam}
            z={z}
            selectedRoomId={selectedRoomId}
            onSelectRoom={onSelectRoom}
            muted={!layout.routeStack && f.level !== activeLevel}
            context={layout.routeStack && f.level !== activeLevel}
            onPickFloor={onPickLevel}
          />
          {/* Pass 2 (X-ray mờ) cho phần nét đứt xuyên dưới mặt sàn tầng này, không che sàn/nhãn phòng */}
          {climbsArrivingHere.map((c) => {
            const d = toOpenPath([c.a, c.b]);
            return (
              <g key={`${c.key}-xray`} className="route-climb-xray" pointerEvents="none">
                <path d={d} className="route-line route-line-climb-occluded" />
                <circle cx={c.highPt[0]} cy={c.highPt[1]} r={0.65} className="route-climb-node" />
              </g>
            );
          })}
          {/* Lộ trình đi bộ trên mặt sàn tầng này */}
          {floorSegments.map(({ seg, idx }) => renderRouteSegment(seg, idx))}
          {start && startLevel === f.level && (
            <g className="route-start" pointerEvents="none" transform={`translate(${start[0]} ${start[1]})`}>
              <circle r={1.25} className="route-start-ring" />
              <circle r={0.6} className="route-start-dot" />
            </g>
          )}
          {/* Pass 1 (rõ nét) nằm dưới sàn tầng trên: rõ hoàn toàn ở khoảng trống giữa 2 tầng, tự bị sàn trên che khi đâm qua */}
          {climbsFromBelow.map((c) => {
            const d = toOpenPath([c.a, c.b]);
            // Mũi tên chỉ lên nằm ngay phía trên thẻ "Cầu thang chính · lên Tầng X", hướng thẳng lên sàn tầng trên
            const ax = (c.lowPt[0] + c.highPt[0]) / 2;
            const ay = (c.lowPt[1] + c.highPt[1]) / 2 + 0.6;
            const arrowPath = c.goingUp
              ? `M${(ax - 1.2).toFixed(2)},${(ay + 1.1).toFixed(2)}L${ax.toFixed(2)},${(ay - 0.8).toFixed(2)}L${(ax + 1.2).toFixed(2)},${(ay + 1.1).toFixed(2)}`
              : `M${(ax - 1.2).toFixed(2)},${(ay - 1.1).toFixed(2)}L${ax.toFixed(2)},${(ay + 0.8).toFixed(2)}L${(ax + 1.2).toFixed(2)},${(ay - 1.1).toFixed(2)}`;
            return (
              <g key={c.key} className="route-climb" pointerEvents="none">
                <path d={d} className="route-halo" />
                <path d={d} className="route-line route-line-climb" />
                <circle cx={c.lowPt[0]} cy={c.lowPt[1]} r={0.65} className="route-climb-node" />
                <path d={arrowPath} className="route-climb-arrow" />
              </g>
            );
          })}
        </g>
      );
    });
  } else if (mode === 'floor' || (isTop && mode === 'exploded')) {
    const f = floors.find((fl) => fl.level === activeLevel) ?? floors[0];
    const z = layout.z(f.level);
    labels = floorLabels(building, f, cam, z, selectedRoomId);
    pinFor(f.level, z);
    content = (
      <>
        {f.level > 1 && !isTop && <Building building={building} cam={cam} maxLevel={f.level - 1} faded />}
        <Floor building={building} floor={f} cam={cam} z={z} selectedRoomId={selectedRoomId} onSelectRoom={onSelectRoom} />
        {f.level < floors.length && !isTop && <GhostAbove polys={partPolys} zTop={floors.length * h} cam={cam} />}
      </>
    );
  } else {
    content = <Building building={building} cam={cam} onPickLevel={onPickLevel} />;
  }

  const entrance = entranceLabelPoint(building, cam);

  return (
    <g className={`building-scene mode-${showExploded ? 'exploded' : isTop && mode === 'exploded' ? 'floor' : mode}${layout.routeStack ? ' is-route-stack' : ''}`}>
      <GroundPlate polygon={buildingPlate(building)} cam={cam} thickness={1.6} />
      {!isTop && <Shadow polys={partPolys} cam={cam} />}
      <EntranceMarker building={building} cam={cam} z={0} />
      {content}
      {!showExploded && visibleRouteSegments.map((seg, idx) => renderRouteSegment(seg, idx))}
      {!showExploded && start && (
        <g className="route-start" pointerEvents="none" transform={`translate(${start[0]} ${start[1]})`}>
          <circle r={1.25} className="route-start-ring" />
          <circle r={0.6} className="route-start-dot" />
        </g>
      )}
      <Labels items={labels} />
      {floorTags.map((t) => (
        <Pill
          key={t.level}
          x={t.x}
          y={t.y}
          text={`Tầng ${t.level}`}
          sub={t.sub}
          size={1.9}
          tone={t.active ? 'accent' : 'muted'}
        />
      ))}
      {climbs.map((c) => (
        <Pill
          key={`${c.key}-tag`}
          x={(c.a[0] + c.b[0]) / 2}
          y={(c.a[1] + c.b[1]) / 2 + 6.4}
          text="Cầu thang chính"
          sub={`lên Tầng ${c.toLevel}`}
          size={1.7}
          tone="route"
        />
      ))}
      {entrance && (!showExploded || layout.routeStack) && (
        <text x={entrance.x} y={entrance.y + 2.6} className="ground-note" textAnchor="middle" fontSize={1.6}>
          {entrance.name}
        </text>
      )}
      {pin && <Pin x={pin[0]} y={pin[1]} size={1.6} />}
    </g>
  );
}

/** Đường viền mờ thể hiện phần tòa nhà phía trên tầng đang xem. */
function GhostAbove({ polys, zTop, cam }: { polys: Vec2[][]; zTop: number; cam: Camera }) {
  const segs = exposedSegments(polys);
  const d = segs
    .map((s) => {
      const a = project(s.a, zTop, cam);
      const b = project(s.b, zTop, cam);
      return `M${a[0].toFixed(2)},${a[1].toFixed(2)}L${b[0].toFixed(2)},${b[1].toFixed(2)}`;
    })
    .join('');
  return <path d={d} className="ghost-above" pointerEvents="none" />;
}

export function sceneCenter(b: BuildingData): Vec2 {
  const pts = buildingWorldPoints(b);
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
}
