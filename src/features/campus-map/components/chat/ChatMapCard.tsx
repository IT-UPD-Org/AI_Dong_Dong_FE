import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Box,
  ExternalLink,
  Hand,
  Map as MapIcon,
  MapPin,
  Maximize2,
  Minus,
  Navigation,
  Plus,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  CAMPUS_REGISTRY,
  DEFAULT_CAMPUS_ID,
  getCampusMeta,
  isCampusMapAvailable,
  type CampusId,
} from '../../config/campusCapabilities';
import type { ChatMapBlock } from '../../types/chatMap';
import { campus, getBuilding, getRoomRef, roomDisplayCode } from '../../data';
import { MapCanvas, type MapCanvasHandle } from '../MapCanvas';
import { Campus } from '../Campus';
import { BuildingScene, floorBaseZ, sceneCenter } from '../BuildingScene';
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
import { ChatMapFullscreenModal } from './ChatMapFullscreenModal';
import '../../campus-map.css';

const DEFAULT_PHI = 71;

interface ChatMapCardProps {
  data: ChatMapBlock;
  /** Hiển thị nhãn nhỏ "Preview FE" khi block đến từ bộ mock preview tạm ở FE. */
  isPreview?: boolean;
}

function resolveInitialState(data: ChatMapBlock) {
  const roomRef = data.room_id ? getRoomRef(data.room_id) : undefined;
  if (roomRef) {
    return {
      view: 'building' as const,
      buildingId: roomRef.building.building_id,
      level: data.floor_level ?? roomRef.floor.level,
      selectedRoomId: roomRef.room.room_id,
    };
  }

  const candidateBuilding = data.building_id ? getBuilding(data.building_id) : undefined;
  if (data.view_mode === 'building' || candidateBuilding?.detail_available) {
    const targetBuilding = candidateBuilding?.detail_available ? candidateBuilding : getBuilding('A');
    if (targetBuilding?.detail_available) {
      const clampedLevel = Math.min(
        Math.max(data.floor_level ?? 1, 1),
        targetBuilding.floors.length,
      );
      return {
        view: 'building' as const,
        buildingId: targetBuilding.building_id,
        level: clampedLevel,
        selectedRoomId: null,
      };
    }
  }

  return {
    view: 'campus' as const,
    buildingId: data.building_id ?? null,
    level: data.floor_level ?? 1,
    selectedRoomId: null,
  };
}

export function ChatMapCard({ data, isPreview = false }: ChatMapCardProps) {
  const [activeCampusId, setActiveCampusId] = useState<string>(data.campus_id);
  const initial = useMemo(() => resolveInitialState(data), [data]);

  const [view, setView] = useState<'campus' | 'building'>(initial.view);
  const [buildingId, setBuildingId] = useState<string | null>(initial.buildingId);
  const [level, setLevel] = useState<number>(initial.level);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(initial.selectedRoomId);
  const [projection, setProjection] = useState<ProjectionMode>(data.projection ?? 'iso');
  const [showRoute, setShowRoute] = useState<boolean>(data.show_route ?? true);
  const [phiTarget, setPhiTarget] = useState<number>(DEFAULT_PHI);
  const [toast, setToast] = useState<string | null>(null);
  const [mobileInteractive, setMobileInteractive] = useState(false);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);

  const canvasRef = useRef<MapCanvasHandle>(null);

  // Sync if incoming block props change
  useEffect(() => {
    setActiveCampusId(data.campus_id);
    const next = resolveInitialState(data);
    setView(next.view);
    setBuildingId(next.buildingId);
    setLevel(next.level);
    setSelectedRoomId(next.selectedRoomId);
    setProjection(data.projection ?? 'iso');
    setShowRoute(data.show_route ?? true);
  }, [data]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  const phi = useTween(phiTarget, 550);

  const campusAvailable = isCampusMapAvailable(activeCampusId);
  const building = buildingId ? getBuilding(buildingId) ?? null : null;
  const detailBuilding = view === 'building' && building?.detail_available ? building : null;
  const roomRef = selectedRoomId ? getRoomRef(selectedRoomId) ?? null : null;

  const { cam, viewBox } = useMemo(() => {
    if (detailBuilding) {
      const [cx, cy] = sceneCenter(detailBuilding);
      const r = sceneRadius(buildingWorldPoints(detailBuilding), cx, cy) + 3;
      const n = detailBuilding.floors.length;
      const zMax = n * detailBuilding.floor_height + 4;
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
  }, [detailBuilding, phi, projection]);

  const route = useMemo(() => {
    if (!roomRef || !showRoute) return null;
    return buildRouteToRoom(roomRef.building, roomRef.floor, roomRef.room);
  }, [roomRef, showRoute]);

  // Auto-focus target room on mount or when data.room_id changes
  useEffect(() => {
    if (!campusAvailable || !data.room_id || !roomRef || !detailBuilding) return;
    if (roomRef.room.room_id !== data.room_id) return;

    const timer = setTimeout(() => {
      const c = localToWorld(centroid(roomRef.room.geometry.points), detailBuilding.placement);
      const z = floorBaseZ(roomRef.floor.level, detailBuilding.floor_height, 0) + SLAB + ROOM_WALL;
      const [sx, sy] = project(c, projection === 'top' ? 0 : z, cam);
      canvasRef.current?.focus(sx, sy, 2.2);
    }, 80);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campusAvailable, data.room_id, detailBuilding?.building_id]);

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
      setToast(
        b.building_id === 'B'
          ? 'Tòa B: Thông tin chi tiết các phòng sẽ được bổ sung sau.'
          : `${b.name}: Khu vực trên sơ đồ tổng mặt bằng.`,
      );
      return;
    }
    setToast(null);
    setBuildingId(id);
    setView('building');
    setLevel(1);
    setSelectedRoomId(null);
    canvasRef.current?.reset(false);
  }, []);

  const pickLevel = useCallback((l: number) => {
    setLevel(l);
    setSelectedRoomId((id) => {
      const r = id ? getRoomRef(id) : undefined;
      return r && r.floor.level === l ? id : null;
    });
  }, []);

  // Fallback card when campus map is not yet available (e.g. TRUNG_KINH)
  if (!campusAvailable) {
    const meta = getCampusMeta(activeCampusId);
    const campusDisplayName = meta?.name ?? `Cơ sở ${activeCampusId}`;
    const defaultMeta = CAMPUS_REGISTRY[DEFAULT_CAMPUS_ID];

    return (
      <div
        className="mt-2 w-full max-w-full overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs md:max-w-[640px]"
        data-testid="chat-map-fallback"
      >
        <div className="flex items-start gap-3 p-3.5 sm:p-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 ring-1 ring-amber-200/80">
            <MapPin className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                {meta?.shortName ?? activeCampusId}
              </span>
              {isPreview && (
                <span className="inline-flex items-center rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                  Preview FE
                </span>
              )}
            </div>
            <p className="mt-1.5 text-xs font-medium leading-relaxed text-slate-800 sm:text-sm">
              Bản đồ tương tác cho {campusDisplayName} đang được cập nhật.
            </p>
            {meta?.address && (
              <p className="mt-0.5 text-[11px] text-slate-500">Địa chỉ: {meta.address}</p>
            )}
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setActiveCampusId(DEFAULT_CAMPUS_ID);
                  setView('campus');
                  setBuildingId(null);
                  setSelectedRoomId(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#04714a]/30 bg-[#04714a]/5 px-2.5 py-1.5 text-xs font-semibold text-[#04714a] transition hover:bg-[#04714a] hover:text-white cursor-pointer"
              >
                <MapIcon className="h-3.5 w-3.5" />
                <span>Xem sơ đồ {defaultMeta.shortName.replace(/^CS\s+/i, 'Cơ sở ')}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const campusMeta = CAMPUS_REGISTRY[activeCampusId as CampusId] ?? CAMPUS_REGISTRY[DEFAULT_CAMPUS_ID];
  const activeFloor = detailBuilding?.floors.find((f) => f.level === level);

  const breadcrumbParts: string[] = [];
  if (detailBuilding) {
    breadcrumbParts.push(detailBuilding.name);
    if (activeFloor) breadcrumbParts.push(activeFloor.name);
    if (roomRef) breadcrumbParts.push(roomDisplayCode(roomRef.room));
  } else if (data.label) {
    breadcrumbParts.push(data.label);
  } else {
    breadcrumbParts.push('Tổng mặt bằng');
  }

  const fullMapHref = selectedRoomId
    ? `/map?room=${encodeURIComponent(selectedRoomId)}`
    : '/map';

  return (
    <>
      <div
        className="mt-2 flex w-full max-w-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs md:max-w-[640px]"
        data-testid="chat-map-card"
      >
        {/* Mini Header (~40px) */}
        <header className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-2.5 sm:px-3">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="inline-flex shrink-0 items-center rounded-md bg-[#04714a]/10 px-1.5 py-0.5 text-[11px] font-semibold text-[#04714a]">
              {campusMeta.shortName}
            </span>
            <span
              className="truncate text-xs font-medium text-slate-700"
              title={breadcrumbParts.join(' · ')}
            >
              {breadcrumbParts.join(' · ')}
            </span>
            {isPreview && (
              <span
                className="hidden shrink-0 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 sm:inline-flex"
                title="Dữ liệu bản đồ đang được ghép thử ở FE (ENABLE_FE_MOCK_CHAT_MAP)"
              >
                Preview FE
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {/* Toggle 2D / 2.5D */}
            <button
              type="button"
              onClick={() => setProjection((p) => (p === 'iso' ? 'top' : 'iso'))}
              className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 text-[11px] font-semibold text-slate-700 transition hover:border-[#04714a]/40 hover:text-[#04714a] cursor-pointer"
              title={projection === 'iso' ? 'Chuyển sang Sơ đồ 2D' : 'Chuyển sang Phối cảnh 2.5D'}
              aria-label={projection === 'iso' ? 'Chuyển sang Sơ đồ 2D' : 'Chuyển sang Phối cảnh 2.5D'}
            >
              {projection === 'iso' ? (
                <MapIcon className="h-3.5 w-3.5" />
              ) : (
                <Box className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">{projection === 'iso' ? '2D' : '2.5D'}</span>
            </button>

            {/* Fullscreen Modal */}
            <button
              type="button"
              onClick={() => setFullscreenOpen(true)}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-[#04714a]/40 hover:text-[#04714a] cursor-pointer"
              title="Phóng to toàn màn hình"
              aria-label="Phóng to toàn màn hình"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>

            {/* Open /map in new tab */}
            <a
              href={fullMapHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-[#04714a]/40 hover:text-[#04714a]"
              title="Mở trang bản đồ đầy đủ"
              aria-label="Mở trang bản đồ đầy đủ"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </header>

        {/* Map Stage */}
        <div className="campus-map-stage relative h-[240px] w-full overflow-hidden sm:h-[280px] md:h-[300px] lg:h-[350px]">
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
                mode="floor"
                activeLevel={level}
                explode={0}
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

          {/* Mini Floor Bar when viewing building detail */}
          {detailBuilding && (
            <div className="pointer-events-auto absolute top-2 left-2 z-10 flex max-w-[calc(100%-1rem)] items-center gap-1 overflow-x-auto rounded-xl border border-slate-200/90 bg-white/95 p-1 shadow-xs backdrop-blur-xs [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <button
                type="button"
                onClick={goCampus}
                className="inline-flex h-6 shrink-0 items-center gap-1 rounded-lg bg-slate-900 px-2 text-[11px] font-semibold text-white transition hover:bg-[#04714a] cursor-pointer"
                title="Quay lại sơ đồ tổng mặt bằng"
              >
                <ArrowLeft className="h-3 w-3" />
                <span className="whitespace-nowrap">Tổng mặt bằng</span>
              </button>
              <span className="mx-0.5 h-3.5 w-px shrink-0 bg-slate-200" />
              {detailBuilding.floors.map((f) => {
                const active = level === f.level;
                return (
                  <button
                    key={f.level}
                    type="button"
                    onClick={() => pickLevel(f.level)}
                    className={`h-6 min-w-[26px] shrink-0 rounded-lg px-1.5 text-[11px] font-semibold transition cursor-pointer ${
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

          {/* Selected Room Compact Pill */}
          {roomRef && (
            <div className="pointer-events-auto absolute bottom-2 left-2 z-10 flex max-w-[calc(100%-4rem)] items-center gap-1.5 rounded-full border border-slate-200 bg-white/95 py-1 pr-1.5 pl-2.5 text-[11px] shadow-sm backdrop-blur-xs">
              <span
                className="truncate font-semibold text-slate-900"
                title={`${roomRef.room.code ? `${roomRef.room.code} – ` : ''}${roomRef.room.name}`}
              >
                {roomRef.room.code ? `${roomRef.room.code} · ` : ''}
                {roomRef.room.name}
              </span>
              <span className="hidden shrink-0 text-slate-400 sm:inline">·</span>
              <span className="hidden shrink-0 text-slate-600 sm:inline">
                {roomRef.floor.name}
              </span>
              <button
                type="button"
                onClick={() => setShowRoute((v) => !v)}
                className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold transition cursor-pointer ${
                  showRoute
                    ? 'bg-[#04714a] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
                title={showRoute ? 'Ẩn đường đi' : 'Hiện đường đi'}
              >
                <Navigation className="h-2.5 w-2.5" />
                <span>{showRoute ? 'Đường đi' : 'Chỉ đường'}</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedRoomId(null)}
                className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                aria-label="Bỏ chọn phòng"
              >
                <X className="h-2.5 w-2.5" />
              </button>
            </div>
          )}

          {/* Floating minimal controls (bottom-right) */}
          <div className="pointer-events-auto absolute right-2 bottom-2 z-10 flex flex-col gap-0.5 rounded-xl border border-slate-200/90 bg-white/95 p-0.5 shadow-xs backdrop-blur-xs">
            <button
              type="button"
              onClick={() => canvasRef.current?.zoomBy(1.3)}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-700 transition hover:bg-slate-100 cursor-pointer"
              title="Phóng to"
              aria-label="Phóng to"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => canvasRef.current?.zoomBy(1 / 1.3)}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-700 transition hover:bg-slate-100 cursor-pointer"
              title="Thu nhỏ"
              aria-label="Thu nhỏ"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setPhiTarget(DEFAULT_PHI);
                canvasRef.current?.reset();
              }}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-700 transition hover:bg-slate-100 cursor-pointer"
              title="Đặt lại khung nhìn"
              aria-label="Đặt lại khung nhìn"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            {roomRef && (
              <button
                type="button"
                onClick={() => setShowRoute((v) => !v)}
                className={`flex h-7 w-7 items-center justify-center rounded-lg transition cursor-pointer ${
                  showRoute
                    ? 'bg-[#04714a]/10 text-[#04714a]'
                    : 'text-slate-500 hover:bg-slate-100'
                }`}
                title={showRoute ? 'Ẩn đường đi' : 'Hiện đường đi'}
                aria-label={showRoute ? 'Ẩn đường đi' : 'Hiện đường đi'}
                aria-pressed={showRoute}
              >
                <Navigation className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Mobile Touch Guard: prevents scroll trap in chat on < md screens */}
          {!mobileInteractive ? (
            <div
              className="absolute inset-0 z-20 flex items-end justify-center bg-slate-900/5 pb-3 md:hidden"
              style={{ touchAction: 'pan-y' }}
            >
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setMobileInteractive(true)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/95 px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-md backdrop-blur-xs active:scale-95 cursor-pointer"
                >
                  <Hand className="h-3.5 w-3.5 text-[#04714a]" />
                  <span>Chạm để tương tác</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFullscreenOpen(true)}
                  className="inline-flex items-center gap-1 rounded-full bg-[#04714a] px-3 py-1.5 text-xs font-semibold text-white shadow-md active:scale-95 cursor-pointer"
                >
                  <Maximize2 className="h-3 w-3" />
                  <span>Phóng to</span>
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setMobileInteractive(false)}
              className="absolute top-2 right-2 z-20 inline-flex items-center gap-1 rounded-full bg-slate-900/90 px-2.5 py-1 text-[11px] font-semibold text-white shadow-md md:hidden cursor-pointer"
            >
              <span>Xong</span>
            </button>
          )}

          {/* Ephemeral status toast */}
          {toast && (
            <div
              className="pointer-events-none absolute top-11 left-1/2 z-30 max-w-[calc(100%-1.5rem)] -translate-x-1/2 rounded-full bg-slate-900/90 px-3 py-1 text-center text-[11px] font-medium text-white shadow-md"
              role="status"
            >
              {toast}
            </div>
          )}
        </div>

        {/* Mini Footer (1 line) */}
        <footer className="flex shrink-0 items-center gap-1.5 border-t border-amber-200/80 bg-amber-50/80 px-2.5 py-1 text-[10px] leading-tight text-amber-900 sm:px-3">
          <AlertTriangle className="h-3 w-3 shrink-0 text-amber-600" />
          <span className="truncate" title={campus.disclaimer}>
            {campus.disclaimer}
          </span>
        </footer>
      </div>

      {/* Fullscreen Modal */}
      <ChatMapFullscreenModal
        open={fullscreenOpen}
        onClose={() => setFullscreenOpen(false)}
        initialState={{
          campusId: activeCampusId as CampusId,
          view,
          buildingId,
          level,
          selectedRoomId,
          projection,
          showRoute,
        }}
      />
    </>
  );
}
