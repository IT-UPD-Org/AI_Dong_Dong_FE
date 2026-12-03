import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Box,
  ExternalLink,
  Map as MapIcon,
  Minus,
  Navigation,
  Plus,
  RotateCcw,
  RotateCw,
  X,
} from 'lucide-react';
import { campus, getBuilding, getRoomRef, roomDisplayCode } from '../../data';
import { CAMPUS_REGISTRY, DEFAULT_CAMPUS_ID, type CampusId } from '../../config/campusCapabilities';
import { MapCanvas, type MapCanvasHandle } from '../MapCanvas';
import { Campus } from '../Campus';
import {
  BuildingScene,
  EXPLODE_GAP,
  floorBaseZ,
  sceneCenter,
  type FloorMode,
} from '../BuildingScene';
import { buildingHeight, buildingWorldPoints } from '../Building';
import { ROOM_WALL, SLAB } from '../Floor';
import { useTween } from '../../hooks/useTween';
import { centroid } from '../../maps/geometry';
import {
  localToWorld,
  project,
  sceneRadius,
  stableViewBox,
  uvToWorld,
  type Camera,
  type ProjectionMode,
} from '../../maps/projection';
import { buildRouteToRoom } from '../../maps/wayfinding';
import '../../campus-map.css';

const DEFAULT_PHI = 71;

export interface ChatMapModalInitialState {
  campusId: CampusId;
  view: 'campus' | 'building';
  buildingId: string | null;
  level: number;
  selectedRoomId: string | null;
  projection: ProjectionMode;
  showRoute: boolean;
}

interface ChatMapFullscreenModalProps {
  open: boolean;
  initialState: ChatMapModalInitialState;
  onClose: () => void;
}

export function ChatMapFullscreenModal({
  open,
  initialState,
  onClose,
}: ChatMapFullscreenModalProps) {
  const [view, setView] = useState<'campus' | 'building'>(initialState.view);
  const [buildingId, setBuildingId] = useState<string | null>(initialState.buildingId);
  const [mode, setMode] = useState<FloorMode>('floor');
  const [level, setLevel] = useState<number>(initialState.level);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(initialState.selectedRoomId);
  const [projection, setProjection] = useState<ProjectionMode>(initialState.projection);
  const [showRoute, setShowRoute] = useState<boolean>(initialState.showRoute);
  const [phiTarget, setPhiTarget] = useState<number>(DEFAULT_PHI);
  const [toast, setToast] = useState<string | null>(null);
  const [focusTick, setFocusTick] = useState(0);

  const canvasRef = useRef<MapCanvasHandle>(null);

  // Sync state whenever modal opens
  useEffect(() => {
    if (!open) return;
    setView(initialState.view);
    setBuildingId(initialState.buildingId);
    setMode('floor');
    setLevel(initialState.level);
    setSelectedRoomId(initialState.selectedRoomId);
    setProjection(initialState.projection);
    setShowRoute(initialState.showRoute);
    setPhiTarget(DEFAULT_PHI);
    setToast(null);
    if (initialState.selectedRoomId) {
      setFocusTick((n) => n + 1);
    }
  }, [open, initialState]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  // Lock body scroll while open
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  const phi = useTween(phiTarget, 550);
  const explode = useTween(view === 'building' && mode === 'exploded' ? 1 : 0, 550);

  const building = buildingId ? getBuilding(buildingId) ?? null : null;
  const detailBuilding = view === 'building' && building?.detail_available ? building : null;
  const roomRef = selectedRoomId ? getRoomRef(selectedRoomId) ?? null : null;

  const { cam, viewBox } = useMemo(() => {
    if (detailBuilding) {
      const [cx, cy] = sceneCenter(detailBuilding);
      const r = sceneRadius(buildingWorldPoints(detailBuilding), cx, cy) + 3;
      const n = detailBuilding.floors.length;
      const zMax = n * detailBuilding.floor_height + (n - 1) * EXPLODE_GAP * explode + 4;
      return {
        cam: { phi, cx, cy, mode: projection } as Camera,
        viewBox: stableViewBox(r, zMax, 4, projection),
      };
    }
    const [cx, cy] = uvToWorld(6, 25);
    const zMax = Math.max(...campus.buildings.map(buildingHeight)) + 12;
    return {
      cam: { phi, cx, cy, mode: projection } as Camera,
      viewBox: stableViewBox(132, zMax, 8, projection),
    };
  }, [detailBuilding, phi, explode, projection]);

  const route = useMemo(() => {
    if (!roomRef || !showRoute) return null;
    return buildRouteToRoom(roomRef.building, roomRef.floor, roomRef.room);
  }, [roomRef, showRoute]);

  useEffect(() => {
    if (!open || !focusTick || !roomRef || !detailBuilding) return;
    const timer = setTimeout(() => {
      const c = localToWorld(centroid(roomRef.room.geometry.points), detailBuilding.placement);
      const z =
        floorBaseZ(roomRef.floor.level, detailBuilding.floor_height, mode === 'exploded' ? 1 : 0) +
        SLAB +
        ROOM_WALL;
      const [sx, sy] = project(c, projection === 'top' ? 0 : z, cam);
      canvasRef.current?.focus(sx, sy, 2.2);
    }, 80);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, focusTick]);

  const goCampus = useCallback(() => {
    setView('campus');
    setSelectedRoomId(null);
    setBuildingId(null);
    canvasRef.current?.reset(false);
  }, []);

  const openBuilding = useCallback((id: string) => {
    const b = getBuilding(id);
    if (!b) return;
    if (b.status === 'under_construction') {
      setBuildingId(id);
      setView('campus');
      setToast(`${b.name} đang hoàn thiện – chưa mở xem chi tiết.`);
      return;
    }
    if (!b.detail_available) {
      setBuildingId(id);
      setView('campus');
      setToast(`${b.name}: Thông tin chi tiết các phòng sẽ được bổ sung sau.`);
      return;
    }
    setToast(null);
    setBuildingId(id);
    setView('building');
    setMode('floor');
    setLevel(1);
    setSelectedRoomId(null);
    canvasRef.current?.reset(false);
  }, []);

  const pickLevel = useCallback((l: number) => {
    setLevel(l);
    setMode((m) => (m === 'exploded' ? 'exploded' : 'floor'));
    setSelectedRoomId((id) => {
      const r = id ? getRoomRef(id) : undefined;
      return r && r.floor.level === l ? id : null;
    });
  }, []);

  if (!open) return null;

  const campusMeta = CAMPUS_REGISTRY[initialState.campusId] ?? CAMPUS_REGISTRY[DEFAULT_CAMPUS_ID];
  const activeFloor = detailBuilding?.floors.find((f) => f.level === level);
  const fullMapHref = selectedRoomId
    ? `/map?room=${encodeURIComponent(selectedRoomId)}`
    : '/map';

  const breadcrumbParts: string[] = [];
  if (detailBuilding) {
    breadcrumbParts.push(detailBuilding.name);
    if (activeFloor) breadcrumbParts.push(activeFloor.name);
    if (roomRef) breadcrumbParts.push(roomDisplayCode(roomRef.room));
  } else {
    breadcrumbParts.push('Tổng mặt bằng');
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex flex-col bg-slate-950/60 p-0 backdrop-blur-xs sm:p-4 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Bản đồ ${campusMeta.shortName}`}
      onClick={onClose}
    >
      <div
        className="flex h-full w-full flex-col overflow-hidden bg-white shadow-2xl sm:rounded-2xl sm:border sm:border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 sm:px-4">
          <div className="flex min-w-0 items-center gap-2">
            <span className="inline-flex shrink-0 items-center rounded-md bg-[#04714a]/10 px-2 py-0.5 text-xs font-semibold text-[#04714a]">
              {campusMeta.shortName}
            </span>
            <span className="truncate text-xs font-medium text-slate-700 sm:text-sm">
              {breadcrumbParts.join(' · ')}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setProjection((p) => (p === 'iso' ? 'top' : 'iso'))}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 transition hover:border-[#04714a]/40 hover:text-[#04714a] cursor-pointer"
              title={projection === 'iso' ? 'Chuyển sang Sơ đồ 2D' : 'Chuyển sang Phối cảnh 2.5D'}
            >
              {projection === 'iso' ? <MapIcon className="h-3.5 w-3.5" /> : <Box className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{projection === 'iso' ? '2D' : '2.5D'}</span>
            </button>

            <a
              href={fullMapHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition hover:border-[#04714a]/40 hover:text-[#04714a]"
              title="Mở trang bản đồ đầy đủ"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Mở trang bản đồ</span>
            </a>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
              aria-label="Đóng bản đồ toàn màn hình"
              title="Đóng (Esc)"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Stage */}
        <div className="campus-map-stage relative flex min-h-0 flex-1 flex-col overflow-hidden">
          <MapCanvas
            ref={canvasRef}
            viewBox={viewBox}
            onBackgroundClick={() => {
              if (view === 'campus') setBuildingId(null);
              else setSelectedRoomId(null);
            }}
          >
            {detailBuilding ? (
              <BuildingScene
                building={detailBuilding}
                cam={cam}
                mode={mode}
                activeLevel={level}
                explode={explode}
                selectedRoomId={selectedRoomId}
                route={route}
                onSelectRoom={(id) => {
                  setSelectedRoomId(id);
                  setShowRoute(true);
                }}
                onPickLevel={pickLevel}
              />
            ) : (
              <Campus
                campus={campus}
                cam={cam}
                selectedBuildingId={buildingId}
                showReference={false}
                onBuildingClick={openBuilding}
              />
            )}
          </MapCanvas>

          {/* Floor bar when viewing building */}
          {detailBuilding && (
            <div className="pointer-events-auto absolute top-3 left-3 z-20 flex max-w-[calc(100%-1.5rem)] flex-wrap items-center gap-1 rounded-xl border border-slate-200/90 bg-white/95 p-1 shadow-sm backdrop-blur-xs">
              <button
                type="button"
                onClick={goCampus}
                className="inline-flex h-7 items-center gap-1 rounded-lg bg-slate-900 px-2 text-[11px] font-semibold text-white transition hover:bg-[#04714a] cursor-pointer"
              >
                <ArrowLeft className="h-3 w-3" />
                <span>Tổng mặt bằng</span>
              </button>
              <span className="mx-0.5 h-4 w-px bg-slate-200" />
              {detailBuilding.floors.map((f) => {
                const active = mode !== 'whole' && level === f.level;
                return (
                  <button
                    key={f.level}
                    type="button"
                    onClick={() => pickLevel(f.level)}
                    className={`h-7 min-w-[28px] rounded-lg px-2 text-[11px] font-semibold transition cursor-pointer ${
                      active
                        ? 'bg-[#04714a] text-white shadow-xs'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    T{f.level}
                  </button>
                );
              })}
            </div>
          )}

          {/* Selected room compact pill */}
          {roomRef && (
            <div className="pointer-events-auto absolute bottom-3 left-3 z-20 flex max-w-[calc(100%-5.5rem)] items-center gap-2 rounded-full border border-slate-200 bg-white/95 py-1.5 pr-2 pl-3 text-xs shadow-md backdrop-blur-xs">
              <span className="truncate font-semibold text-slate-900">
                {roomRef.room.code ? `${roomRef.room.code} · ` : ''}
                {roomRef.room.name}
              </span>
              <span className="hidden shrink-0 text-slate-400 sm:inline">·</span>
              <span className="hidden shrink-0 text-slate-600 sm:inline">{roomRef.floor.name}</span>
              <button
                type="button"
                onClick={() => setShowRoute((v) => !v)}
                className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition cursor-pointer ${
                  showRoute
                    ? 'bg-[#04714a] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Navigation className="h-3 w-3" />
                <span>{showRoute ? 'Ẩn đường' : 'Chỉ đường'}</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedRoomId(null)}
                className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                aria-label="Bỏ chọn phòng"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}

          {/* Bottom-right floating controls */}
          <div className="pointer-events-auto absolute right-3 bottom-3 z-20 flex flex-col gap-1 rounded-xl border border-slate-200/90 bg-white/95 p-1 shadow-sm backdrop-blur-xs">
            <button
              type="button"
              onClick={() => canvasRef.current?.zoomBy(1.3)}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 cursor-pointer"
              title="Phóng to"
              aria-label="Phóng to"
            >
              <Plus className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => canvasRef.current?.zoomBy(1 / 1.3)}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 cursor-pointer"
              title="Thu nhỏ"
              aria-label="Thu nhỏ"
            >
              <Minus className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setPhiTarget((p) => p - 45)}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 cursor-pointer"
              title="Xoay trái 45°"
              aria-label="Xoay trái"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setPhiTarget((p) => p + 45)}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 cursor-pointer"
              title="Xoay phải 45°"
              aria-label="Xoay phải"
            >
              <RotateCw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setPhiTarget(DEFAULT_PHI);
                setProjection('iso');
                canvasRef.current?.reset();
              }}
              className="flex h-8 w-8 items-center justify-center rounded-lg border-t border-slate-100 text-[10px] font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
              title="Đặt lại góc nhìn"
              aria-label="Đặt lại góc nhìn"
            >
              1:1
            </button>
          </div>

          {toast && (
            <div
              className="pointer-events-none absolute top-14 left-1/2 z-30 max-w-[calc(100%-2rem)] -translate-x-1/2 rounded-full bg-slate-900/90 px-3.5 py-1.5 text-center text-xs font-medium text-white shadow-lg"
              role="status"
            >
              {toast}
            </div>
          )}
        </div>

        {/* Footer */}
        <footer className="flex shrink-0 items-center gap-1.5 border-t border-amber-200/80 bg-amber-50/90 px-3 py-1.5 text-[11px] text-amber-900">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
          <span className="truncate" title={campus.disclaimer}>
            {campus.disclaimer}
          </span>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
