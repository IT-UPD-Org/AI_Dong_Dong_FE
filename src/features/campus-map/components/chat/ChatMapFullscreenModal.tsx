import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  Box,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Layers,
  Map as MapIcon,
  Minus,
  Navigation,
  Plus,
  RotateCcw,
  RotateCw,
  Route as RouteIcon,
  X,
} from 'lucide-react';
import type { MapView } from '../../types/campus';
import { KEANGNAM_FLOOR_04_DATASET } from '../../campuses/keangnam';
import { campus, getBuilding, getRoomRef } from '../../data';
import {
  CAMPUS_REGISTRY,
  DEFAULT_CAMPUS_ID,
  normalizeCampusId as normalizeCapabilityCampusId,
  type CampusId,
} from '../../config/campusCapabilities';
import { toRoomDetailViewModel } from '../../core';
import { buildKeangnamMapHref } from '../../integrations/uai';
import {
  KeangnamCampusExperience,
  resolveKeangnamSelectionState,
  type RendererMode,
} from '../../keangnam-ui';
import { MapCanvas, type MapCanvasHandle } from '../MapCanvas';
import { Campus } from '../Campus';
import {
  BuildingScene,
  floorLayout,
  routeLevels,
  type FloorMode,
} from '../BuildingScene';
import { useTween } from '../../hooks/useTween';
import type { ProjectionMode } from '../../maps/projection';
import { resolveChatRoute } from '../../maps/chatRoute';
import {
  DEFAULT_PHI,
  buildRoomMapHref,
  computeSceneCamera,
  formatMapBreadcrumb,
  formatRoomLabel,
  formatRouteTrail,
  getUnavailableBuildingNotice,
  projectRoomFocusPoint,
} from '../../utils/sceneView';
import '../../campus-map.css';

export interface ChatMapModalInitialState {
  campusId: CampusId | string;
  view: MapView;
  buildingId: string | null;
  mode?: FloorMode;
  level: number;
  selectedRoomId: string | null;
  /** Phòng xuất phát của lộ trình phòng → phòng (từ thẻ <Map>). */
  routeFromRoomId?: string | null;
  projection: ProjectionMode;
  showRoute: boolean;
  keangnamOriginId?: string | null;
  keangnamDestinationId?: string | null;
  keangnamRendererMode?: RendererMode;
  keangnamEventOverlayActive?: boolean;
}

interface ChatMapFullscreenModalProps {
  open: boolean;
  initialState: ChatMapModalInitialState;
  onClose: () => void;
}

function resolveModalMode(initialState: ChatMapModalInitialState): FloorMode {
  if (initialState.mode) return initialState.mode;
  if (
    initialState.view === 'building' &&
    initialState.selectedRoomId &&
    initialState.showRoute &&
    initialState.projection !== 'top'
  ) {
    const ref = getRoomRef(initialState.selectedRoomId);
    if (ref && resolveChatRoute(ref, initialState.routeFromRoomId) !== null) {
      return 'exploded';
    }
  }
  return 'floor';
}

function RouteStepList({ steps }: { steps: string[] }) {
  return (
    <ol className="space-y-1.5 text-xs leading-relaxed text-slate-700">
      {steps.map((step, idx) => (
        <li key={idx} className="flex items-start gap-2">
          <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#04714a]/10 text-[10px] font-bold text-[#04714a]">
            {idx + 1}
          </span>
          <span>{step}</span>
        </li>
      ))}
    </ol>
  );
}

export function ChatMapFullscreenModal({
  open,
  initialState,
  onClose,
}: ChatMapFullscreenModalProps) {
  const [view, setView] = useState<MapView>(initialState.view);
  const [buildingId, setBuildingId] = useState<string | null>(initialState.buildingId);
  const [mode, setMode] = useState<FloorMode>(() => resolveModalMode(initialState));
  const [level, setLevel] = useState<number>(initialState.level);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(initialState.selectedRoomId);
  const [projection, setProjection] = useState<ProjectionMode>(initialState.projection);
  const [showRoute, setShowRoute] = useState<boolean>(initialState.showRoute);
  const [routeFromRoomId, setRouteFromRoomId] = useState<string | null>(
    initialState.routeFromRoomId ?? null,
  );
  const [phiTarget, setPhiTarget] = useState<number>(DEFAULT_PHI);
  const [toast, setToast] = useState<string | null>(null);
  const [focusTick, setFocusTick] = useState(0);
  const [stepsCollapsed, setStepsCollapsed] = useState(false);
  const [mobileStepsOpen, setMobileStepsOpen] = useState(false);

  const canvasRef = useRef<MapCanvasHandle>(null);

  // Sync state whenever modal opens
  useEffect(() => {
    if (!open) return;
    setView(initialState.view);
    setBuildingId(initialState.buildingId);
    setMode(resolveModalMode(initialState));
    setLevel(initialState.level);
    setSelectedRoomId(initialState.selectedRoomId);
    setProjection(initialState.projection);
    setShowRoute(initialState.showRoute);
    setRouteFromRoomId(initialState.routeFromRoomId ?? null);
    setPhiTarget(DEFAULT_PHI);
    setToast(null);
    setStepsCollapsed(false);
    setMobileStepsOpen(false);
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
  const explode = useTween(
    view === 'building' && mode === 'exploded' && projection !== 'top' ? 1 : 0,
    550,
  );

  const building = buildingId ? getBuilding(buildingId) ?? null : null;
  const detailBuilding = view === 'building' && building?.detail_available ? building : null;
  const roomRef = selectedRoomId ? getRoomRef(selectedRoomId) ?? null : null;

  const route = useMemo(
    () => resolveChatRoute(roomRef, routeFromRoomId),
    [roomRef, routeFromRoomId],
  );

  const activeRoute = showRoute ? route : null;

  const layout = useMemo(
    () =>
      detailBuilding
        ? floorLayout(detailBuilding, mode, explode, activeRoute, projection)
        : null,
    [detailBuilding, mode, explode, activeRoute, projection],
  );

  const { cam, viewBox } = useMemo(
    () => computeSceneCamera(campus, detailBuilding, layout, phi, projection),
    [detailBuilding, layout, phi, projection],
  );

  useEffect(() => {
    if (!open || !focusTick || !roomRef || !detailBuilding || !layout) return;
    const timer = setTimeout(() => {
      if (layout.routeStack) {
        canvasRef.current?.reset(false);
        return;
      }
      const [sx, sy] = projectRoomFocusPoint(detailBuilding, roomRef, layout, cam, projection);
      canvasRef.current?.focus(sx, sy, 2.0);
    }, 80);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, focusTick, layout?.routeStack]);

  const goCampus = useCallback(() => {
    setView('campus');
    setMode('floor');
    setSelectedRoomId(null);
    setBuildingId(null);
    setMobileStepsOpen(false);
    canvasRef.current?.reset(false);
  }, []);

  const openBuilding = useCallback((id: string) => {
    const b = getBuilding(id);
    if (!b) return;
    const notice = getUnavailableBuildingNotice(b);
    if (notice) {
      setBuildingId(id);
      setView('campus');
      setToast(notice);
      return;
    }
    setToast(null);
    setBuildingId(id);
    setView('building');
    setMode('floor');
    setLevel(1);
    setSelectedRoomId(null);
    setMobileStepsOpen(false);
    canvasRef.current?.reset(false);
  }, []);

  // Chọn phòng khác: vẫn giữ phòng xuất phát của thẻ, không tự quay về Lối vào chính.
  const showRoomRoute = useCallback(
    (id: string) => {
      const ref = getRoomRef(id);
      if (!ref) return;
      const hasRoute = resolveChatRoute(ref, routeFromRoomId) !== null;
      setSelectedRoomId(id);
      setLevel(ref.floor.level);
      setShowRoute(true);
      setMode(hasRoute ? 'exploded' : 'floor');
      if (hasRoute) {
        setProjection('iso');
        canvasRef.current?.reset(true);
      }
    },
    [routeFromRoomId],
  );

  const pickLevel = useCallback(
    (l: number) => {
      setLevel(l);
      if (layout?.routeStack && routeLevels(activeRoute).includes(l)) {
        return;
      }
      const keepRoom = roomRef && roomRef.floor.level === l;
      if (!keepRoom) {
        setSelectedRoomId(null);
        setMobileStepsOpen(false);
      }
      setMode((m) => (m === 'exploded' && !layout?.routeStack ? 'exploded' : 'floor'));
    },
    [activeRoute, layout?.routeStack, roomRef],
  );

  const handleToggleRoute = useCallback(() => {
    setShowRoute((prev) => {
      const next = !prev;
      if (!next && layout?.routeStack) {
        setMode('floor');
      } else if (next && route) {
        setMode('exploded');
        setProjection('iso');
        canvasRef.current?.reset(true);
      }
      return next;
    });
  }, [layout?.routeStack, route]);

  const handleToggleExplode = useCallback(() => {
    if (mode === 'exploded' && projection !== 'top') {
      setMode('floor');
    } else {
      setMode('exploded');
      if (projection === 'top') setProjection('iso');
      canvasRef.current?.reset(true);
    }
  }, [mode, projection]);

  if (!open) return null;

  const normalizedCampus =
    normalizeCapabilityCampusId(initialState.campusId) ?? DEFAULT_CAMPUS_ID;

  if (normalizedCampus === 'KEANGNAM') {
    const kgnMeta = CAMPUS_REGISTRY.KEANGNAM;
    const kgnDataset = KEANGNAM_FLOOR_04_DATASET;
    const kgnSelection = resolveKeangnamSelectionState(
      kgnDataset,
      initialState.selectedRoomId,
      {
        eventOverlayActive: initialState.keangnamEventOverlayActive ?? false,
        activeEventOverlayId: null,
      },
    );
    const kgnDetail = kgnSelection.selectedEntityId
      ? toRoomDetailViewModel(kgnDataset, kgnSelection.selectedEntityId, {
          eventOverlayActive: initialState.keangnamEventOverlayActive ?? false,
        })
      : null;
    const kgnBreadcrumb = kgnDetail
      ? `${kgnDataset.building.nameVi} · ${kgnDataset.floor.labelVi} · ${
          kgnDetail.code
            ? `${kgnDetail.code} (${kgnDetail.titleVi})`
            : kgnDetail.titleVi
        }`
      : `${kgnDataset.building.nameVi} · ${kgnDataset.floor.labelVi}`;
    const kgnFullHref = buildKeangnamMapHref({
      campus: 'keangnam',
      floor: kgnDataset.floor.id,
      ...(kgnSelection.selectedEntityId
        ? { room: kgnSelection.selectedEntityId }
        : {}),
      ...(initialState.keangnamOriginId
        ? { from: initialState.keangnamOriginId }
        : {}),
      ...(initialState.keangnamDestinationId
        ? { to: initialState.keangnamDestinationId }
        : {}),
      ...(initialState.keangnamRendererMode === '2.5d'
        ? { mode: '2.5d' }
        : {}),
    });

    return createPortal(
      <div
        className="fixed inset-0 z-50 flex flex-col bg-slate-950/60 p-0 backdrop-blur-xs sm:p-3 md:p-4"
        role="dialog"
        aria-modal="true"
        aria-label={`Bản đồ ${kgnMeta.shortName}`}
        onClick={onClose}
      >
        <div
          className="flex h-full w-full flex-col overflow-hidden bg-white shadow-2xl sm:rounded-2xl sm:border sm:border-slate-200/90 dark:border-slate-800 dark:bg-slate-950"
          onClick={(e) => e.stopPropagation()}
        >
          <header className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-slate-200/75 bg-white/95 px-3 sm:px-4 dark:border-slate-800 dark:bg-slate-900/95">
            <div className="flex min-w-0 items-center gap-2">
              <span className="inline-flex shrink-0 items-center rounded-md bg-[#04714a]/10 px-2 py-0.5 text-xs font-semibold text-[#04714a] dark:bg-emerald-500/15 dark:text-emerald-300">
                {kgnMeta.shortName}
              </span>
              <span className="truncate text-xs font-medium text-slate-700 sm:text-sm dark:text-slate-200">
                {kgnBreadcrumb}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <a
                href={kgnFullHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200/80 bg-white px-2.5 text-xs font-medium text-slate-700 transition hover:border-[#04714a]/40 hover:text-[#04714a] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                title="Mở trang bản đồ đầy đủ"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Mở trang bản đồ</span>
              </a>

              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                aria-label="Đóng bản đồ toàn màn hình"
                title="Đóng (Esc)"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </header>

          <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
            <KeangnamCampusExperience
              embedded={true}
              syncUrlParams={false}
              initialSelectedId={kgnSelection.selectedEntityId}
              initialOriginId={initialState.keangnamOriginId}
              initialDestinationId={initialState.keangnamDestinationId}
              initialRendererMode={initialState.keangnamRendererMode}
              initialEventOverlayActive={initialState.keangnamEventOverlayActive}
            />
          </div>
        </div>
      </div>,
      document.body,
    );
  }

  const campusMeta = CAMPUS_REGISTRY[normalizedCampus] ?? CAMPUS_REGISTRY[DEFAULT_CAMPUS_ID];
  const activeFloor = detailBuilding?.floors.find((f) => f.level === level);
  const activeRouteLevels = routeLevels(activeRoute);
  const routeTrail = routeLevels(route);
  const explodedActive = mode === 'exploded' && projection !== 'top';
  const fullMapHref = buildRoomMapHref(selectedRoomId);
  const breadcrumb = formatMapBreadcrumb(detailBuilding, activeFloor, roomRef);

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex flex-col bg-slate-950/60 p-0 backdrop-blur-xs sm:p-3 md:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Bản đồ ${campusMeta.shortName}`}
      onClick={onClose}
    >
      <div
        className="flex h-full w-full flex-col overflow-hidden bg-white shadow-2xl sm:rounded-2xl sm:border sm:border-slate-200/90"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Slim Header */}
        <header className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-slate-200/75 bg-white/95 px-3 sm:px-4">
          <div className="flex min-w-0 items-center gap-2">
            <span className="inline-flex shrink-0 items-center rounded-md bg-[#04714a]/10 px-2 py-0.5 text-xs font-semibold text-[#04714a]">
              {campusMeta.shortName}
            </span>
            <span className="truncate text-xs font-medium text-slate-700 sm:text-sm">
              {breadcrumb}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setProjection((p) => (p === 'iso' ? 'top' : 'iso'))}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200/80 bg-slate-50/80 px-2.5 text-xs font-semibold text-slate-700 transition hover:border-[#04714a]/40 hover:text-[#04714a] cursor-pointer"
              title={projection === 'iso' ? 'Chuyển sang Sơ đồ 2D' : 'Chuyển sang Phối cảnh 2.5D'}
            >
              {projection === 'iso' ? <MapIcon className="h-3.5 w-3.5" /> : <Box className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{projection === 'iso' ? '2D' : '2.5D'}</span>
            </button>

            <a
              href={fullMapHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200/80 bg-white px-2.5 text-xs font-medium text-slate-700 transition hover:border-[#04714a]/40 hover:text-[#04714a]"
              title="Mở trang bản đồ đầy đủ"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Mở trang bản đồ</span>
            </a>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
              aria-label="Đóng bản đồ toàn màn hình"
              title="Đóng (Esc)"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Full-bleed Stage */}
        <div className="campus-map-stage relative flex min-h-0 flex-1 flex-col overflow-hidden">
          <MapCanvas
            ref={canvasRef}
            viewBox={viewBox}
            onBackgroundClick={() => {
              if (view === 'campus') setBuildingId(null);
              else {
                setSelectedRoomId(null);
                setMobileStepsOpen(false);
                if (layout?.routeStack) setMode('floor');
              }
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
                route={activeRoute}
                onSelectRoom={showRoomRoute}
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

          {/* Floating Floor Bar when viewing building */}
          {detailBuilding && (
            <div className="map-float pointer-events-auto absolute top-3 left-3 z-20 flex max-w-[calc(100%-1.5rem)] items-center gap-0.5 overflow-x-auto rounded-full p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <button
                type="button"
                onClick={goCampus}
                className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full bg-slate-900 px-2.5 text-[11px] font-semibold text-white transition hover:bg-[#04714a] cursor-pointer"
              >
                <ArrowLeft className="h-3 w-3" />
                <span className="whitespace-nowrap">Tổng mặt bằng</span>
              </button>
              <span className="mx-0.5 h-4 w-px shrink-0 bg-slate-200/80" />
              {detailBuilding.floors.map((f) => {
                const active = mode !== 'whole' && level === f.level;
                const onRoute = layout?.routeStack && activeRouteLevels.includes(f.level);
                return (
                  <button
                    key={f.level}
                    type="button"
                    onClick={() => pickLevel(f.level)}
                    className={`relative h-7 min-w-[28px] shrink-0 rounded-full px-2 text-[11px] font-semibold transition cursor-pointer ${
                      active
                        ? 'bg-[#04714a] text-white shadow-xs'
                        : onRoute
                          ? 'bg-[#04714a]/10 text-[#04714a] hover:bg-[#04714a]/15'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    T{f.level}
                    {onRoute && !active && (
                      <span
                        aria-hidden="true"
                        className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-[#04714a]"
                      />
                    )}
                  </button>
                );
              })}
              <span className="mx-0.5 h-4 w-px shrink-0 bg-slate-200/80" />
              <button
                type="button"
                onClick={handleToggleExplode}
                aria-pressed={explodedActive}
                title="Tách tầng 2.5D"
                className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold transition cursor-pointer ${
                  explodedActive
                    ? 'bg-[#04714a] text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                <span className="hidden whitespace-nowrap sm:inline">Tách tầng</span>
              </button>
            </div>
          )}

          {/* Compact Collapsible Route Steps Panel (Desktop) */}
          {detailBuilding && roomRef && route && (
            <aside className="map-float pointer-events-auto absolute top-3 right-3 z-20 hidden w-64 flex-col overflow-hidden rounded-2xl md:flex">
              <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#04714a]">
                    <RouteIcon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Lộ trình nội bộ</span>
                  </div>
                  {routeTrail.length > 1 && (
                    <div className="mt-0.5 text-[11px] font-medium text-slate-500">
                      {routeTrail.map((l) => `Tầng ${l}`).join(' → ')}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setStepsCollapsed((v) => !v)}
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
                  aria-label={stepsCollapsed ? 'Mở chi tiết lộ trình' : 'Thu gọn lộ trình'}
                  aria-expanded={!stepsCollapsed}
                >
                  {stepsCollapsed ? (
                    <ChevronDown className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronUp className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>

              {!stepsCollapsed && (
                <div className="border-t border-slate-200/70 px-3 py-2.5">
                  {showRoute ? (
                    <RouteStepList steps={route.steps} />
                  ) : (
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span>Đang ẩn đường đi</span>
                      <button
                        type="button"
                        onClick={handleToggleRoute}
                        className="rounded-full bg-[#04714a]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#04714a] hover:bg-[#04714a] hover:text-white cursor-pointer"
                      >
                        Hiện đường
                      </button>
                    </div>
                  )}
                </div>
              )}
            </aside>
          )}

          {/* Mobile route steps sheet */}
          {detailBuilding && roomRef && route && showRoute && mobileStepsOpen && (
            <div className="map-float pointer-events-auto absolute right-3 bottom-16 left-3 z-20 max-h-48 overflow-y-auto rounded-2xl p-3 md:hidden">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-[#04714a]">
                  <RouteIcon className="h-3.5 w-3.5" />
                  <span>
                    Lộ trình{' '}
                    {routeTrail.length > 1 ? `(${formatRouteTrail(routeTrail)})` : ''}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setMobileStepsOpen(false)}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                  aria-label="Đóng chi tiết lộ trình"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <RouteStepList steps={route.steps} />
            </div>
          )}

          {/* Selected room compact pill */}
          {roomRef && (
            <div className="map-float pointer-events-auto absolute bottom-3 left-3 z-20 flex max-w-[calc(100%-5.25rem)] items-center gap-1.5 rounded-full py-1.5 pr-2 pl-3 text-xs">
              <span className="truncate font-semibold text-slate-900">
                {formatRoomLabel(roomRef.room, ' · ')}
              </span>
              {activeRouteLevels.length > 1 ? (
                <span className="hidden shrink-0 rounded-full bg-[#04714a]/10 px-2 py-0.5 text-[11px] font-semibold text-[#04714a] sm:inline">
                  {formatRouteTrail(activeRouteLevels)}
                </span>
              ) : (
                <>
                  <span className="hidden shrink-0 text-slate-300 sm:inline">·</span>
                  <span className="hidden shrink-0 text-slate-500 sm:inline">{roomRef.floor.name}</span>
                </>
              )}
              {route && showRoute && (
                <button
                  type="button"
                  onClick={() => setMobileStepsOpen((v) => !v)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-200 md:hidden cursor-pointer"
                >
                  <RouteIcon className="h-3 w-3 text-[#04714a]" />
                  <span>Các bước</span>
                </button>
              )}
              {route && (
                <button
                  type="button"
                  onClick={handleToggleRoute}
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition cursor-pointer ${
                    showRoute
                      ? 'bg-[#04714a] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <Navigation className="h-3 w-3" />
                  <span>{showRoute ? 'Ẩn đường' : 'Hiện đường'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setSelectedRoomId(null);
                  setMobileStepsOpen(false);
                  if (layout?.routeStack) setMode('floor');
                }}
                className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                aria-label="Bỏ chọn phòng"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}

          {/* Subtle disclaimer chip */}
          <span
            title={campus.disclaimer}
            className="pointer-events-auto absolute right-14 bottom-3 z-10 hidden items-center rounded-full bg-white/75 px-2.5 py-1 text-[10px] font-medium text-slate-400 ring-1 ring-slate-200/70 backdrop-blur-xs sm:inline-flex"
          >
            Sơ đồ mô phỏng
          </span>

          {/* Bottom-right floating controls */}
          <div className="map-float pointer-events-auto absolute right-3 bottom-3 z-20 flex flex-col gap-0.5 rounded-full p-1">
            <button
              type="button"
              onClick={() => canvasRef.current?.zoomBy(1.3)}
              className="flex h-8 w-8 items-center justify-center rounded-full text-slate-700 hover:bg-slate-100 cursor-pointer"
              title="Phóng to"
              aria-label="Phóng to"
            >
              <Plus className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => canvasRef.current?.zoomBy(1 / 1.3)}
              className="flex h-8 w-8 items-center justify-center rounded-full text-slate-700 hover:bg-slate-100 cursor-pointer"
              title="Thu nhỏ"
              aria-label="Thu nhỏ"
            >
              <Minus className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setPhiTarget((p) => p - 45)}
              className="flex h-8 w-8 items-center justify-center rounded-full text-slate-700 hover:bg-slate-100 cursor-pointer"
              title="Xoay trái 45°"
              aria-label="Xoay trái"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setPhiTarget((p) => p + 45)}
              className="flex h-8 w-8 items-center justify-center rounded-full text-slate-700 hover:bg-slate-100 cursor-pointer"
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
              className="flex h-8 w-8 items-center justify-center rounded-full border-t border-slate-200/70 text-[10px] font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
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
      </div>
    </div>,
    document.body,
  );
}
