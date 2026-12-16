import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ArrowLeft,
  Box,
  ExternalLink,
  Hand,
  Layers,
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
  normalizeCampusId as normalizeCapabilityCampusId,
  type CampusId,
} from '../../config/campusCapabilities';
import { KEANGNAM_FLOOR_04_DATASET } from '../../campuses/keangnam';
import {
  computeBoundingBox,
  findOptimalRoute,
  toRoomDetailViewModel,
} from '../../core';
import { buildKeangnamMapHref } from '../../integrations/uai';
import {
  resolveKeangnamSelectionState,
  useUaiThemeMode,
  type CanonicalSelectionState,
  type RendererMode,
} from '../../keangnam-ui';
import { detectWebGLSupport } from '../../renderers/map-2-5d/webglDetect';
import type { Keangnam25DRendererHandle } from '../../renderers/map-2-5d/types';
import {
  Keangnam2DRenderer,
  type Keangnam2DRendererHandle,
  type ViewportState,
} from '../../renderers/map-2d';

const LazyKeangnam25DRenderer = lazy(() =>
  import('../../renderers/map-2-5d/Keangnam25DRenderer').then((m) => ({
    default: m.Keangnam25DRenderer,
  })),
);
import type { MapView } from '../../types/campus';
import type { ChatMapBlock } from '../../types/chatMap';
import { campus, getBuilding, getRoomRef } from '../../data';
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
import { ChatMapFullscreenModal } from './ChatMapFullscreenModal';
import '../../campus-map.css';

interface ChatMapCardProps {
  data: ChatMapBlock;
  /** Hiển thị nhãn nhỏ "Preview FE" khi block đến từ bộ mock preview tạm ở FE. */
  isPreview?: boolean;
}

function KeangnamChatMapCard({
  data,
  isPreview = false,
}: ChatMapCardProps) {
  const dataset = KEANGNAM_FLOOR_04_DATASET;
  const themeMode = useUaiThemeMode();
  const campusMeta = CAMPUS_REGISTRY.KEANGNAM;

  const probedWebgl = useMemo(() => detectWebGLSupport(), []);
  const [runtimeWebglLost, setRuntimeWebglLost] = useState(false);
  const webglAvailable = probedWebgl.supported && !runtimeWebglLost;

  const initialRequestedMode: RendererMode =
    data.projection === 'top' ? '2d' : '2.5d';
  const [requestedMode, setRequestedMode] =
    useState<RendererMode>(initialRequestedMode);
  const activeMode: RendererMode = webglAvailable ? requestedMode : '2d';

  const eventOverlayActive = useMemo(() => {
    if (!data.room_id) return false;
    const maybePoi = dataset.pois.find((p) => p.id === data.room_id);
    return Boolean(maybePoi && !maybePoi.isPermanent);
  }, [data.room_id, dataset.pois]);

  const [selection, setSelection] = useState<CanonicalSelectionState>(() =>
    resolveKeangnamSelectionState(dataset, data.room_id ?? null, {
      eventOverlayActive,
      activeEventOverlayId: null,
    }),
  );
  const [showRoute, setShowRoute] = useState<boolean>(data.show_route ?? false);
  const [mobileInteractive, setMobileInteractive] = useState(false);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [sharedViewport, setSharedViewport] = useState<ViewportState | null>(
    null,
  );
  const latestViewportRef = useRef<ViewportState | null>(null);
  const renderer2dRef = useRef<Keangnam2DRendererHandle | null>(null);
  const renderer25dRef = useRef<Keangnam25DRendererHandle | null>(null);
  const lastPoiClickRef = useRef<string | null>(null);

  useEffect(() => {
    setRequestedMode(data.projection === 'top' ? '2d' : '2.5d');
    setShowRoute(data.show_route ?? false);
    setSelection(
      resolveKeangnamSelectionState(dataset, data.room_id ?? null, {
        eventOverlayActive,
        activeEventOverlayId: null,
      }),
    );
  }, [data, dataset, eventOverlayActive]);

  const selectedDetail = useMemo(() => {
    if (!selection.selectedEntityId) return null;
    return toRoomDetailViewModel(dataset, selection.selectedEntityId, {
      eventOverlayActive,
    });
  }, [dataset, eventOverlayActive, selection.selectedEntityId]);

  const defaultIngressId =
    dataset.floor.defaultIngressPoiIds[0] ?? 'keangnam-f04-poi-elevator-c';

  const resolvedRouteOriginId = useMemo(() => {
    const rawOrigin = data.origin_id?.trim();
    if (!rawOrigin) return defaultIngressId;
    const resolvedOrigin = resolveKeangnamSelectionState(dataset, rawOrigin, {
      eventOverlayActive,
      activeEventOverlayId: null,
    });
    return resolvedOrigin.selectedEntityId ?? rawOrigin;
  }, [data.origin_id, dataset, defaultIngressId, eventOverlayActive]);

  const routeComputation = useMemo(() => {
    if (!selection.selectedEntityId) return null;
    if (selection.selectedEntityId === resolvedRouteOriginId) return null;
    return findOptimalRoute(
      dataset,
      resolvedRouteOriginId,
      selection.selectedEntityId,
      { eventOverlayActive },
    );
  }, [
    dataset,
    eventOverlayActive,
    resolvedRouteOriginId,
    selection.selectedEntityId,
  ]);

  const availableRoute = routeComputation?.ok ? routeComputation.route : null;
  const activeRoute = showRoute ? availableRoute : null;

  // Auto-frame selected room/group or active route inside inline stage
  useEffect(() => {
    if (activeRoute && activeRoute.points.length >= 2) {
      const bbox = computeBoundingBox(activeRoute.points);
      if (activeMode === '2d') renderer2dRef.current?.focusBounds(bbox);
      else renderer25dRef.current?.focusBounds(bbox);
      return;
    }

    if (selection.highlightedRoomIds.length > 1) {
      const pts = selection.highlightedRoomIds
        .map((rid) => dataset.rooms.find((r) => r.id === rid))
        .filter((r): r is NonNullable<typeof r> => Boolean(r))
        .flatMap((r) => r.polygon);
      if (pts.length > 0) {
        const bbox = computeBoundingBox(pts);
        if (activeMode === '2d') renderer2dRef.current?.focusBounds(bbox);
        else renderer25dRef.current?.focusBounds(bbox);
        return;
      }
    }

    if (selection.selectedRoomId) {
      if (activeMode === '2d') {
        renderer2dRef.current?.focusRoom(selection.selectedRoomId);
      } else {
        renderer25dRef.current?.focusRoom(selection.selectedRoomId);
      }
      return;
    }

    if (selection.selectedPoiId) {
      if (activeMode === '2d') {
        renderer2dRef.current?.focusPoi(selection.selectedPoiId);
      } else {
        renderer25dRef.current?.focusPoi(selection.selectedPoiId);
      }
    }
  }, [
    activeMode,
    activeRoute,
    dataset.rooms,
    selection.highlightedRoomIds,
    selection.selectedPoiId,
    selection.selectedRoomId,
  ]);

  const handleToggleMode = useCallback(() => {
    if (!webglAvailable) return;
    const nextMode: RendererMode = activeMode === '2.5d' ? '2d' : '2.5d';
    const currentSnap =
      activeMode === '2d'
        ? renderer2dRef.current?.getViewportState()
        : renderer25dRef.current?.getCameraState();
    if (currentSnap) {
      const snap: ViewportState = {
        center: { x: currentSnap.center.x, y: currentSnap.center.y },
        zoom: currentSnap.zoom,
      };
      latestViewportRef.current = snap;
      setSharedViewport(snap);
    }
    setRequestedMode(nextMode);
  }, [activeMode, webglAvailable]);

  const handleSelectPoi = useCallback(
    (poiId: string | null) => {
      if (!poiId) {
        setSelection(
          resolveKeangnamSelectionState(dataset, null, {
            eventOverlayActive,
            activeEventOverlayId: null,
          }),
        );
        return;
      }
      lastPoiClickRef.current = poiId;
      Promise.resolve().then(() => {
        lastPoiClickRef.current = null;
      });
      setSelection(
        resolveKeangnamSelectionState(dataset, poiId, {
          eventOverlayActive,
          activeEventOverlayId: null,
        }),
      );
    },
    [dataset, eventOverlayActive],
  );

  const handleSelectRoom = useCallback(
    (roomId: string | null) => {
      if (!roomId) {
        setSelection(
          resolveKeangnamSelectionState(dataset, null, {
            eventOverlayActive,
            activeEventOverlayId: null,
          }),
        );
        return;
      }
      if (lastPoiClickRef.current) return;
      setSelection(
        resolveKeangnamSelectionState(dataset, roomId, {
          eventOverlayActive,
          activeEventOverlayId: null,
        }),
      );
    },
    [dataset, eventOverlayActive],
  );

  const breadcrumb = selectedDetail
    ? `${dataset.building.nameVi} · ${dataset.floor.labelVi} · ${
        selectedDetail.code
          ? `${selectedDetail.code} (${selectedDetail.titleVi})`
          : selectedDetail.titleVi
      }`
    : data.label ?? `${dataset.building.nameVi} · ${dataset.floor.labelVi}`;

  const fullMapHref = buildKeangnamMapHref({
    campus: 'keangnam',
    floor: dataset.floor.id,
    ...(selection.selectedEntityId ? { room: selection.selectedEntityId } : {}),
    ...(activeRoute && selection.selectedEntityId
      ? { from: resolvedRouteOriginId, to: selection.selectedEntityId }
      : {}),
    ...(activeMode === '2.5d' ? { mode: '2.5d' } : {}),
    ...(eventOverlayActive && dataset.eventOverlays[0]
      ? { event: dataset.eventOverlays[0].id }
      : {}),
  });

  const selectedPillTitle = selectedDetail
    ? selectedDetail.code
      ? `${selectedDetail.code} · ${selectedDetail.titleVi}`
      : selectedDetail.titleVi
    : null;

  const isDarkTheme = themeMode === 'dark';
  const kgnFloatSurfaceClass = isDarkTheme
    ? 'border border-slate-700/85 bg-slate-900/92 text-slate-100 shadow-md backdrop-blur-xs'
    : 'border border-slate-200/85 bg-white/92 text-slate-800 shadow-sm backdrop-blur-xs';

  return (
    <>
      <div
        className="mt-2 flex w-full max-w-full flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs md:max-w-[780px] dark:border-slate-800 dark:bg-slate-900"
        data-testid="chat-map-card"
      >
        <header className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-slate-200/75 bg-white/95 px-2.5 sm:px-3 dark:border-slate-800 dark:bg-slate-900/95">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="inline-flex shrink-0 items-center rounded-md bg-[#04714a]/10 px-1.5 py-0.5 text-[11px] font-semibold text-[#04714a] dark:bg-emerald-500/15 dark:text-emerald-300">
              {campusMeta.shortName}
            </span>
            <span
              className="truncate text-xs font-medium text-slate-700 dark:text-slate-200"
              title={breadcrumb}
            >
              {breadcrumb}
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
            <button
              type="button"
              onClick={handleToggleMode}
              disabled={!webglAvailable}
              aria-disabled={!webglAvailable ? 'true' : undefined}
              className={`inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200/80 bg-slate-50/80 px-2 text-[11px] font-semibold text-slate-700 transition dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 ${
                webglAvailable
                  ? 'hover:border-[#04714a]/40 hover:text-[#04714a] cursor-pointer'
                  : 'cursor-not-allowed opacity-55'
              }`}
              title={
                !webglAvailable
                  ? 'WebGL không khả dụng — đang hiển thị chế độ 2D'
                  : activeMode === '2.5d'
                    ? 'Chuyển sang Sơ đồ 2D'
                    : 'Chuyển sang Phối cảnh 2.5D'
              }
              aria-label={
                activeMode === '2.5d'
                  ? 'Chuyển sang Sơ đồ 2D'
                  : 'Chuyển sang Phối cảnh 2.5D'
              }
            >
              {activeMode === '2.5d' ? (
                <MapIcon className="h-3.5 w-3.5" />
              ) : (
                <Box className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">
                {activeMode === '2.5d' ? '2D' : '2.5D'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setFullscreenOpen(true)}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-600 transition hover:border-[#04714a]/40 hover:text-[#04714a] cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              title="Phóng to toàn màn hình"
              aria-label="Phóng to toàn màn hình"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>

            <a
              href={fullMapHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-600 transition hover:border-[#04714a]/40 hover:text-[#04714a] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              title="Mở trang bản đồ đầy đủ"
              aria-label="Mở trang bản đồ đầy đủ"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </header>

        <div className="campus-map-stage relative h-[280px] w-full overflow-hidden sm:h-[330px] md:h-[390px] lg:h-[430px]">
          {activeMode === '2.5d' && webglAvailable ? (
            <Suspense
              fallback={
                <div className="flex h-full w-full items-center justify-center bg-slate-50 text-xs font-medium text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                  Đang khởi tạo phối cảnh 2.5D…
                </div>
              }
            >
              <LazyKeangnam25DRenderer
                ref={renderer25dRef}
                dataset={dataset}
                themeMode={themeMode}
                selectedRoomId={selection.selectedRoomId}
                selectedPoiId={selection.selectedPoiId}
                highlightedRoomIds={selection.highlightedRoomIds}
                activeRoute={activeRoute}
                eventOverlayActive={eventOverlayActive}
                initialViewport={sharedViewport}
                onViewportChange={(st) => {
                  latestViewportRef.current = {
                    center: st.center,
                    zoom: st.zoom,
                  };
                }}
                onSelectRoom={handleSelectRoom}
                onSelectPoi={handleSelectPoi}
                onWebGLUnavailable={() => {
                  setRuntimeWebglLost(true);
                  setRequestedMode('2d');
                }}
              />
            </Suspense>
          ) : (
            <Keangnam2DRenderer
              ref={renderer2dRef}
              dataset={dataset}
              themeMode={themeMode}
              selectedRoomId={selection.selectedRoomId}
              selectedPoiId={selection.selectedPoiId}
              highlightedRoomIds={selection.highlightedRoomIds}
              activeRoute={activeRoute}
              eventOverlayActive={eventOverlayActive}
              initialViewport={sharedViewport}
              onViewportChange={(st) => {
                latestViewportRef.current = {
                  center: st.center,
                  zoom: st.zoom,
                };
              }}
              onSelectRoom={handleSelectRoom}
              onSelectPoi={(poiId) => handleSelectPoi(poiId)}
            />
          )}

          {/* Floor scope badge (top-left, Light/Dark adaptive) */}
          <div
            data-testid="chat-map-keangnam-floor-pill"
            data-theme={themeMode}
            className={`${kgnFloatSurfaceClass} pointer-events-none absolute top-2 left-2 z-10 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold`}
          >
            <span>Tầng 4 (Level 04)</span>
            <span className={isDarkTheme ? 'text-slate-600' : 'text-slate-300'}>
              ·
            </span>
            <span
              className={`font-normal ${
                isDarkTheme ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              Landmark 72
            </span>
          </div>

          {/* Selected Room / Group / POI Compact Pill */}
          {selectedDetail && selectedPillTitle && (
            <div
              data-testid="chat-map-keangnam-selection-pill"
              data-theme={themeMode}
              className={`${kgnFloatSurfaceClass} pointer-events-auto absolute bottom-2 left-2 z-10 flex max-w-[calc(100%-3.5rem)] items-center gap-1.5 rounded-full py-1 pr-1.5 pl-2.5 text-[11px]`}
            >
              <span
                className={`truncate font-semibold ${
                  isDarkTheme ? 'text-slate-100' : 'text-slate-900'
                }`}
                title={selectedPillTitle}
              >
                {selectedPillTitle}
              </span>
              <span
                className={`hidden shrink-0 sm:inline ${
                  isDarkTheme ? 'text-slate-600' : 'text-slate-300'
                }`}
              >
                ·
              </span>
              <span
                className={`hidden shrink-0 sm:inline ${
                  isDarkTheme ? 'text-slate-400' : 'text-slate-500'
                }`}
              >
                {selectedDetail.zoneLabel}
              </span>
              {availableRoute && (
                <button
                  type="button"
                  onClick={() => setShowRoute((prev) => !prev)}
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold transition cursor-pointer ${
                    showRoute
                      ? 'bg-[#04714a] text-white'
                      : isDarkTheme
                        ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                  title={showRoute ? 'Ẩn đường đi' : 'Hiện đường đi'}
                >
                  <Navigation className="h-2.5 w-2.5" />
                  <span>{showRoute ? 'Đường đi' : 'Chỉ đường'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => handleSelectRoom(null)}
                className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full cursor-pointer ${
                  isDarkTheme
                    ? 'text-slate-400 hover:bg-slate-800 hover:text-slate-100'
                    : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
                }`}
                aria-label="Bỏ chọn phòng"
              >
                <X className="h-2.5 w-2.5" />
              </button>
            </div>
          )}

          {/* Floating minimal controls (bottom-right, Light/Dark adaptive) */}
          <div
            data-testid="chat-map-keangnam-controls-pill"
            data-theme={themeMode}
            className={`${kgnFloatSurfaceClass} pointer-events-auto absolute right-2 bottom-2 z-10 flex flex-col gap-0.5 rounded-full p-0.5`}
          >
            <button
              type="button"
              onClick={() => {
                if (activeMode === '2d') renderer2dRef.current?.zoomIn();
                else renderer25dRef.current?.zoomIn();
              }}
              className={`flex h-7 w-7 items-center justify-center rounded-full transition cursor-pointer ${
                isDarkTheme
                  ? 'text-slate-200 hover:bg-slate-800'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
              title="Phóng to"
              aria-label="Phóng to"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (activeMode === '2d') renderer2dRef.current?.zoomOut();
                else renderer25dRef.current?.zoomOut();
              }}
              className={`flex h-7 w-7 items-center justify-center rounded-full transition cursor-pointer ${
                isDarkTheme
                  ? 'text-slate-200 hover:bg-slate-800'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
              title="Thu nhỏ"
              aria-label="Thu nhỏ"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (activeMode === '2d') renderer2dRef.current?.resetView();
                else renderer25dRef.current?.resetView();
              }}
              className={`flex h-7 w-7 items-center justify-center rounded-full transition cursor-pointer ${
                isDarkTheme
                  ? 'text-slate-200 hover:bg-slate-800'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
              title="Đặt lại khung nhìn"
              aria-label="Đặt lại khung nhìn"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Mobile Touch Guard */}
          {!mobileInteractive ? (
            <div
              className="absolute inset-0 z-20 flex items-end justify-center bg-slate-900/5 pb-3 md:hidden"
              style={{ touchAction: 'pan-y' }}
            >
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setMobileInteractive(true)}
                  className={`${kgnFloatSurfaceClass} inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold active:scale-95 cursor-pointer`}
                >
                  <Hand className="h-3.5 w-3.5 text-[#04714a] dark:text-emerald-400" />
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
        </div>
      </div>

      <ChatMapFullscreenModal
        open={fullscreenOpen}
        onClose={() => setFullscreenOpen(false)}
        initialState={{
          campusId: 'KEANGNAM',
          view: 'building',
          buildingId: dataset.building.id,
          level: dataset.floor.level,
          selectedRoomId: selection.selectedEntityId,
          projection: activeMode === '2d' ? 'top' : 'iso',
          showRoute,
          keangnamOriginId: activeRoute ? resolvedRouteOriginId : null,
          keangnamDestinationId: activeRoute
            ? selection.selectedEntityId
            : null,
          keangnamRendererMode: activeMode,
          keangnamEventOverlayActive: eventOverlayActive,
        }}
      />
    </>
  );
}

function resolveInitialState(data: ChatMapBlock) {
  const projection: ProjectionMode = data.projection ?? 'iso';
  const showRoute = data.show_route ?? true;

  const roomRef = data.room_id ? getRoomRef(data.room_id) : undefined;
  if (roomRef) {
    const hasRoute = resolveChatRoute(roomRef, data.route_from_room_id) !== null;
    return {
      view: 'building' as MapView,
      buildingId: roomRef.building.building_id,
      level: data.floor_level ?? roomRef.floor.level,
      selectedRoomId: roomRef.room.room_id,
      mode: (hasRoute && showRoute && projection !== 'top'
        ? 'exploded'
        : 'floor') as FloorMode,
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
        view: 'building' as MapView,
        buildingId: targetBuilding.building_id,
        level: clampedLevel,
        selectedRoomId: null,
        mode: 'floor' as FloorMode,
      };
    }
  }

  return {
    view: 'campus' as MapView,
    buildingId: data.building_id ?? null,
    level: data.floor_level ?? 1,
    selectedRoomId: null,
    mode: 'floor' as FloorMode,
  };
}

export function ChatMapCard({ data, isPreview = false }: ChatMapCardProps) {
  const incomingNormalizedCampus = normalizeCapabilityCampusId(data.campus_id);
  const [activeCampusId, setActiveCampusId] = useState<string>(
    incomingNormalizedCampus ?? data.campus_id,
  );
  const initial = useMemo(() => resolveInitialState(data), [data]);

  const [view, setView] = useState<MapView>(initial.view);
  const [buildingId, setBuildingId] = useState<string | null>(initial.buildingId);
  const [mode, setMode] = useState<FloorMode>(initial.mode);
  const [level, setLevel] = useState<number>(initial.level);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(initial.selectedRoomId);
  const [projection, setProjection] = useState<ProjectionMode>(data.projection ?? 'iso');
  const [showRoute, setShowRoute] = useState<boolean>(data.show_route ?? true);
  const [phiTarget, setPhiTarget] = useState<number>(DEFAULT_PHI);
  const [toast, setToast] = useState<string | null>(null);
  const [mobileInteractive, setMobileInteractive] = useState(false);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  // Phòng xuất phát của thẻ (từ thẻ <Map>); mất đi khi người xem tự chọn phòng khác.
  const [routeFromRoomId, setRouteFromRoomId] = useState<string | null>(
    data.route_from_room_id ?? null,
  );

  const canvasRef = useRef<MapCanvasHandle>(null);

  // Sync if incoming block props change
  useEffect(() => {
    setActiveCampusId(normalizeCapabilityCampusId(data.campus_id) ?? data.campus_id);
    const next = resolveInitialState(data);
    setView(next.view);
    setBuildingId(next.buildingId);
    setMode(next.mode);
    setLevel(next.level);
    setSelectedRoomId(next.selectedRoomId);
    setProjection(data.projection ?? 'iso');
    setShowRoute(data.show_route ?? true);
    setRouteFromRoomId(data.route_from_room_id ?? null);
  }, [data]);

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

  const campusAvailable = isCampusMapAvailable(activeCampusId);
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

  // Auto-focus target room on mount or when data.room_id changes
  useEffect(() => {
    if (!campusAvailable || !data.room_id || !roomRef || !detailBuilding || !layout) return;
    if (roomRef.room.room_id !== data.room_id) return;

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
  }, [campusAvailable, data.room_id, detailBuilding?.building_id, layout?.routeStack]);

  const goCampus = useCallback(() => {
    setView('campus');
    setMode('floor');
    setSelectedRoomId(null);
    setBuildingId(null);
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
    canvasRef.current?.reset(false);
  }, []);

  // Chọn phòng khác trên thẻ: vẫn giữ phòng xuất phát của thẻ, không tự quay về Lối vào chính.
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
      if (!keepRoom) setSelectedRoomId(null);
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

  const normalizedActiveCampus = normalizeCapabilityCampusId(activeCampusId);
  if (normalizedActiveCampus === 'KEANGNAM') {
    return <KeangnamChatMapCard data={data} isPreview={isPreview} />;
  }

  // Fallback card when campus map is not yet available (e.g. TRUNG_KINH)
  if (!campusAvailable) {
    const meta = getCampusMeta(activeCampusId);
    const campusDisplayName = meta?.name ?? `Cơ sở ${activeCampusId}`;
    const defaultMeta = CAMPUS_REGISTRY[DEFAULT_CAMPUS_ID];

    return (
      <div
        className="mt-2 w-full max-w-full overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs md:max-w-[780px]"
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
            {!data.lock_campus && (
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setActiveCampusId(DEFAULT_CAMPUS_ID);
                  setView('campus');
                  setMode('floor');
                  setBuildingId(null);
                  setSelectedRoomId(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#04714a]/30 bg-[#04714a]/5 px-2.5 py-1.5 text-xs font-semibold text-[#04714a] transition hover:bg-[#04714a] hover:text-white cursor-pointer"
              >
                <MapIcon className="h-3.5 w-3.5" />
                <span>Xem sơ đồ {defaultMeta.shortName.replace(/^CS\s+/i, 'Cơ sở ')}</span>
              </button>
            </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  const campusMeta = CAMPUS_REGISTRY[activeCampusId as CampusId] ?? CAMPUS_REGISTRY[DEFAULT_CAMPUS_ID];
  const activeFloor = detailBuilding?.floors.find((f) => f.level === level);
  const activeRouteLevels = routeLevels(activeRoute);
  const explodedActive = mode === 'exploded' && projection !== 'top';
  const breadcrumb = formatMapBreadcrumb(detailBuilding, activeFloor, roomRef, data.label);
  const fullMapHref = buildRoomMapHref(selectedRoomId);

  return (
    <>
      <div
        className="mt-2 flex w-full max-w-full flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs md:max-w-[780px]"
        data-testid="chat-map-card"
      >
        {/* Compact Minimal Header */}
        <header className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-slate-200/75 bg-white/95 px-2.5 sm:px-3">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="inline-flex shrink-0 items-center rounded-md bg-[#04714a]/10 px-1.5 py-0.5 text-[11px] font-semibold text-[#04714a]">
              {campusMeta.shortName}
            </span>
            <span
              className="truncate text-xs font-medium text-slate-700"
              title={breadcrumb}
            >
              {breadcrumb}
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
              className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200/80 bg-slate-50/80 px-2 text-[11px] font-semibold text-slate-700 transition hover:border-[#04714a]/40 hover:text-[#04714a] cursor-pointer"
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
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-600 transition hover:border-[#04714a]/40 hover:text-[#04714a] cursor-pointer"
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
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-600 transition hover:border-[#04714a]/40 hover:text-[#04714a]"
              title="Mở trang bản đồ đầy đủ"
              aria-label="Mở trang bản đồ đầy đủ"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </header>

        {/* Wide, Unobstructed Map Stage */}
        <div className="campus-map-stage relative h-[280px] w-full overflow-hidden sm:h-[330px] md:h-[390px] lg:h-[430px]">
          <MapCanvas
            ref={canvasRef}
            viewBox={viewBox}
            onBackgroundClick={() => {
              if (view === 'campus') setBuildingId(null);
              else {
                setSelectedRoomId(null);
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

          {/* Floating Mini Floor Bar when viewing building detail */}
          {detailBuilding && (
            <div className="map-float pointer-events-auto absolute top-2 left-2 z-10 flex max-w-[calc(100%-1rem)] items-center gap-0.5 overflow-x-auto rounded-full p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <button
                type="button"
                onClick={goCampus}
                className="inline-flex h-6 shrink-0 items-center gap-1 rounded-full bg-slate-900 px-2.5 text-[11px] font-semibold text-white transition hover:bg-[#04714a] cursor-pointer"
                title="Quay lại sơ đồ tổng mặt bằng"
              >
                <ArrowLeft className="h-3 w-3" />
                <span className="whitespace-nowrap">Tổng mặt bằng</span>
              </button>
              <span className="mx-0.5 h-3.5 w-px shrink-0 bg-slate-200/80" />
              {detailBuilding.floors.map((f) => {
                const active = level === f.level;
                const onRoute = layout?.routeStack && activeRouteLevels.includes(f.level);
                return (
                  <button
                    key={f.level}
                    type="button"
                    onClick={() => pickLevel(f.level)}
                    className={`relative h-6 min-w-[26px] shrink-0 rounded-full px-1.5 text-[11px] font-semibold transition cursor-pointer ${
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
                        className="absolute top-0.5 right-0.5 h-1.5 w-1.5 rounded-full bg-[#04714a]"
                      />
                    )}
                  </button>
                );
              })}
              <span className="mx-0.5 h-3.5 w-px shrink-0 bg-slate-200/80" />
              <button
                type="button"
                onClick={handleToggleExplode}
                aria-pressed={explodedActive}
                title="Tách tầng 2.5D"
                className={`inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2 text-[11px] font-semibold transition cursor-pointer ${
                  explodedActive
                    ? 'bg-[#04714a] text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Layers className="h-3 w-3" />
                <span className="hidden whitespace-nowrap sm:inline">Tách tầng</span>
              </button>
            </div>
          )}

          {/* Subtle disclaimer chip (desktop) */}
          <span
            title={campus.disclaimer}
            className="pointer-events-auto absolute top-2 right-2 z-10 hidden items-center rounded-full bg-white/75 px-2 py-0.5 text-[10px] font-medium text-slate-400 ring-1 ring-slate-200/70 backdrop-blur-xs md:inline-flex"
          >
            Sơ đồ mô phỏng
          </span>

          {/* Selected Room Compact Pill */}
          {roomRef && (
            <div className="map-float pointer-events-auto absolute bottom-2 left-2 z-10 flex max-w-[calc(100%-3.5rem)] items-center gap-1.5 rounded-full py-1 pr-1.5 pl-2.5 text-[11px]">
              <span
                className="truncate font-semibold text-slate-900"
                title={formatRoomLabel(roomRef.room, ' – ')}
              >
                {formatRoomLabel(roomRef.room, ' · ')}
              </span>
              {activeRouteLevels.length > 1 ? (
                <span className="hidden shrink-0 rounded-full bg-[#04714a]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#04714a] sm:inline">
                  {formatRouteTrail(activeRouteLevels)}
                </span>
              ) : (
                <>
                  <span className="hidden shrink-0 text-slate-300 sm:inline">·</span>
                  <span className="hidden shrink-0 text-slate-500 sm:inline">
                    {roomRef.floor.name}
                  </span>
                </>
              )}
              {route && (
                <button
                  type="button"
                  onClick={handleToggleRoute}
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
              )}
              <button
                type="button"
                onClick={() => {
                  setSelectedRoomId(null);
                  if (layout?.routeStack) setMode('floor');
                }}
                className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                aria-label="Bỏ chọn phòng"
              >
                <X className="h-2.5 w-2.5" />
              </button>
            </div>
          )}

          {/* Floating minimal controls (bottom-right) */}
          <div className="map-float pointer-events-auto absolute right-2 bottom-2 z-10 flex flex-col gap-0.5 rounded-full p-0.5">
            <button
              type="button"
              onClick={() => canvasRef.current?.zoomBy(1.3)}
              className="flex h-7 w-7 items-center justify-center rounded-full text-slate-700 transition hover:bg-slate-100 cursor-pointer"
              title="Phóng to"
              aria-label="Phóng to"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => canvasRef.current?.zoomBy(1 / 1.3)}
              className="flex h-7 w-7 items-center justify-center rounded-full text-slate-700 transition hover:bg-slate-100 cursor-pointer"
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
              className="flex h-7 w-7 items-center justify-center rounded-full text-slate-700 transition hover:bg-slate-100 cursor-pointer"
              title="Đặt lại khung nhìn"
              aria-label="Đặt lại khung nhìn"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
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
                  className="map-float inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-slate-800 active:scale-95 cursor-pointer"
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
      </div>

      {/* Fullscreen Modal */}
      <ChatMapFullscreenModal
        open={fullscreenOpen}
        onClose={() => setFullscreenOpen(false)}
        initialState={{
          campusId: activeCampusId as CampusId,
          view,
          buildingId,
          mode,
          level,
          selectedRoomId,
          routeFromRoomId,
          projection,
          showRoute,
        }}
      />
    </>
  );
}
