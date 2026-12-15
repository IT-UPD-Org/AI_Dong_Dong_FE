import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Info } from 'lucide-react';
import { CampusSelector } from './CampusSelector';
import { FloorSelector } from './FloorSelector';
import { MapLegend } from './MapLegend';
import { MapStateFeedback } from './MapStateFeedback';
import { MapToolbar } from './MapToolbar';
import { RoomDetailsPanel } from './RoomDetailsPanel';
import { RoomSearchBar } from './RoomSearchBar';
import { RoutePanel } from './RoutePanel';
import type {
  CampusOption,
  EventOverlayMetadata,
  FloorOption,
  LegendItem,
  MapStateError,
  MapUiStatus,
  QuickFilterOption,
  RendererMode,
  RoomDetailViewModel,
  RouteEndpointOption,
  RouteViewModel,
  SearchResultGroup,
  SearchResultItem,
  SearchResultSubItem,
  ThemeMode,
} from './types';
import './keangnam-map.css';

export interface KeangnamMapShellProps {
  /** Interactive 2D or 2.5D spatial map renderer canvas mounted inside the full-bleed viewport. */
  readonly children?: ReactNode;
  readonly embedded?: boolean;
  readonly themeMode?: ThemeMode;
  readonly status: MapUiStatus;
  readonly error?: MapStateError | null;
  readonly onRetry?: () => void;

  /* Campus & Floor selectors */
  readonly campuses: readonly CampusOption[];
  readonly activeCampusId: string;
  readonly onSelectCampus: (campusId: string) => void;
  readonly floors: readonly FloorOption[];
  readonly activeFloorId: string;
  readonly onSelectFloor?: (floorId: string) => void;

  /* Search & Quick-filter POIs */
  readonly searchQuery: string;
  readonly onSearchQueryChange: (query: string) => void;
  readonly searchGroups: readonly SearchResultGroup[];
  readonly onSelectSearchItem: (item: SearchResultItem) => void;
  readonly onSelectSearchSubItem?: (
    parent: SearchResultItem,
    subItem: SearchResultSubItem,
  ) => void;
  readonly quickFilters?: readonly QuickFilterOption[];
  readonly activeQuickFilterId?: string | null;
  readonly onSelectQuickFilter?: (filter: QuickFilterOption) => void;
  readonly searchPlaceholder?: string;
  readonly searchEmptyHint?: string;

  /* Viewport / Renderer Toolbar */
  readonly rendererMode: RendererMode;
  readonly onRendererModeChange: (mode: RendererMode) => void;
  readonly webglAvailable: boolean;
  readonly onZoomIn: () => void;
  readonly onZoomOut: () => void;
  readonly onFitFloor: () => void;
  readonly onResetCamera: () => void;
  readonly onOrbitLeft?: () => void;
  readonly onOrbitRight?: () => void;

  /* Event Overlay (OFF by default) */
  readonly eventOverlay?: EventOverlayMetadata | null;
  readonly eventOverlayActive?: boolean;
  readonly onToggleEventOverlay?: () => void;

  /* Legend */
  readonly legendItems?: readonly LegendItem[];

  /* Selected Room Details */
  readonly selectedRoom: RoomDetailViewModel | null;
  readonly onCloseRoomDetails: () => void;
  readonly onSelectMemberRoom?: (roomId: string) => void;

  /* Manual Wayfinding Route Panel */
  readonly route: RouteViewModel;
  readonly routeEndpoints: readonly RouteEndpointOption[];
  readonly routeOriginId: string;
  readonly routeDestinationId: string;
  readonly onRouteOriginChange: (id: string) => void;
  readonly onRouteDestinationChange: (id: string) => void;
  readonly onSwapRouteEndpoints: () => void;
  readonly onClearRoute: () => void;
  readonly routePanelOpen?: boolean;
  readonly onRoutePanelOpenChange?: (open: boolean) => void;

  /* Footer disclaimer */
  readonly disclaimerText?: string;
}

export function KeangnamMapShell({
  children,
  embedded = false,
  themeMode,
  status,
  error = null,
  onRetry,
  campuses,
  activeCampusId,
  onSelectCampus,
  floors,
  activeFloorId,
  onSelectFloor,
  searchQuery,
  onSearchQueryChange,
  searchGroups,
  onSelectSearchItem,
  onSelectSearchSubItem,
  quickFilters = [],
  activeQuickFilterId = null,
  onSelectQuickFilter,
  searchPlaceholder,
  searchEmptyHint,
  rendererMode,
  onRendererModeChange,
  webglAvailable,
  onZoomIn,
  onZoomOut,
  onFitFloor,
  onResetCamera,
  onOrbitLeft,
  onOrbitRight,
  eventOverlay = null,
  eventOverlayActive = false,
  onToggleEventOverlay,
  legendItems,
  selectedRoom,
  onCloseRoomDetails,
  onSelectMemberRoom,
  route,
  routeEndpoints,
  routeOriginId,
  routeDestinationId,
  onRouteOriginChange,
  onRouteDestinationChange,
  onSwapRouteEndpoints,
  onClearRoute,
  routePanelOpen: controlledRouteOpen,
  onRoutePanelOpenChange,
  disclaimerText = 'Sơ đồ học thuật Tầng 4 · Không thay thế biển báo thực địa hoặc sơ đồ PCCC',
}: KeangnamMapShellProps) {
  const [legendOpen, setLegendOpen] = useState(false);
  const [uncontrolledRouteOpen, setUncontrolledRouteOpen] = useState(false);
  const [roomSheetExpanded, setRoomSheetExpanded] = useState(false);
  const [routeSheetExpanded, setRouteSheetExpanded] = useState(false);

  const isRouteOpen = controlledRouteOpen ?? uncontrolledRouteOpen;

  useEffect(() => {
    if (!selectedRoom) {
      setRoomSheetExpanded(false);
    }
  }, [selectedRoom]);

  useEffect(() => {
    if (!isRouteOpen) {
      setRouteSheetExpanded(false);
    }
  }, [isRouteOpen]);

  const setRouteOpen = useCallback(
    (next: boolean) => {
      if (!next) {
        setRouteSheetExpanded(false);
      }
      if (controlledRouteOpen === undefined) {
        setUncontrolledRouteOpen(next);
      }
      onRoutePanelOpenChange?.(next);
    },
    [controlledRouteOpen, onRoutePanelOpenChange],
  );

  const handleCloseRoomDetails = useCallback(() => {
    setRoomSheetExpanded(false);
    onCloseRoomDetails();
  }, [onCloseRoomDetails]);

  const handleSetAsDestination = useCallback(
    (roomId: string) => {
      onRouteDestinationChange(roomId);
      setRouteOpen(true);
    },
    [onRouteDestinationChange, setRouteOpen],
  );

  const handleSetAsOrigin = useCallback(
    (roomId: string) => {
      onRouteOriginChange(roomId);
      setRouteOpen(true);
    },
    [onRouteOriginChange, setRouteOpen],
  );

  const mobileSheetExpanded =
    (Boolean(selectedRoom) && roomSheetExpanded) ||
    (isRouteOpen && routeSheetExpanded);
  const hasMobilePeekSheet =
    !mobileSheetExpanded && (Boolean(selectedRoom) || isRouteOpen);

  return (
    <div
      data-theme={themeMode}
      className={`keangnam-map-shell flex flex-col ${
        embedded ? 'is-embedded' : 'is-standalone'
      }`}
    >
      {/* Full-bleed Map Viewport Stage (>85% unobstructed canvas area) */}
      <main
        aria-label="Bản đồ tương tác khuôn viên"
        className="relative min-h-0 flex-1 overflow-hidden bg-[var(--kgn-bg)]"
      >
        <div
          data-testid="keangnam-map-viewport"
          className="absolute inset-0 z-0 h-full w-full"
        >
          {children}
        </div>

        {/* Floating Top HUD: Campus Selector + Search + Floor Badge */}
        <header className="kgn-map-shell-top pointer-events-none absolute inset-x-0 top-0 z-30 flex flex-col gap-2">
          <div className="grid w-full min-w-0 grid-cols-[minmax(0,auto)_minmax(0,1fr)] items-start gap-2 lg:grid-cols-[auto_minmax(0,34rem)_1fr] xl:grid-cols-[auto_minmax(0,38rem)_1fr]">
            <div className="pointer-events-auto min-w-0">
              <CampusSelector
                campuses={campuses}
                activeCampusId={activeCampusId}
                onSelectCampus={onSelectCampus}
              />
            </div>

            <div className="pointer-events-auto flex min-w-0 justify-end lg:order-3">
              <FloorSelector
                floors={floors}
                activeFloorId={activeFloorId}
                onSelectFloor={onSelectFloor}
              />
            </div>

            <div className="pointer-events-auto col-span-2 min-w-0 md:max-w-lg lg:order-2 lg:col-span-1 lg:max-w-none">
              <RoomSearchBar
                query={searchQuery}
                onQueryChange={onSearchQueryChange}
                groups={searchGroups}
                onSelectItem={onSelectSearchItem}
                onSelectSubItem={onSelectSearchSubItem}
                quickFilters={quickFilters}
                activeQuickFilterId={activeQuickFilterId}
                onSelectQuickFilter={onSelectQuickFilter}
                placeholder={searchPlaceholder}
                emptyStateHint={searchEmptyHint}
              />
            </div>
          </div>

          {/* Non-blocking WebGL 2D fallback banner */}
          {!webglAvailable && status === 'ready' && (
            <div className="flex justify-center">
              <MapStateFeedback status={status} webglAvailable={webglAvailable} />
            </div>
          )}
        </header>

        {/* Blocking Loading / Missing Data / Error States */}
        {status !== 'ready' && (
          <MapStateFeedback
            status={status}
            webglAvailable={webglAvailable}
            error={error}
            onRetry={onRetry}
          />
        )}

        {/* Left Desktop Route Panel / Mobile Bottom Sheet when Route is open */}
        {isRouteOpen && (
          <div className="kgn-sheet-bottom pointer-events-none absolute inset-x-2 z-30 md:inset-x-auto md:bottom-auto md:left-3 md:top-[5.25rem]">
            <RoutePanel
              open={isRouteOpen}
              onClose={() => setRouteOpen(false)}
              route={route}
              endpointOptions={routeEndpoints}
              originId={routeOriginId}
              destinationId={routeDestinationId}
              onOriginChange={onRouteOriginChange}
              onDestinationChange={onRouteDestinationChange}
              onSwapEndpoints={onSwapRouteEndpoints}
              onClearRoute={onClearRoute}
              onMobileExpandedChange={setRouteSheetExpanded}
            />
          </div>
        )}

        {/* Right Desktop Room Details Panel / Mobile Peek Sheet (hidden on < lg while RoutePanel occupies sheet) */}
        {selectedRoom && (
          <div
            className={`kgn-sheet-bottom pointer-events-none absolute inset-x-2 z-20 md:inset-x-auto md:bottom-auto md:right-3 md:top-[5.25rem] ${
              isRouteOpen ? 'hidden lg:block' : 'block'
            }`}
          >
            <RoomDetailsPanel
              room={selectedRoom}
              eventOverlayActive={eventOverlayActive}
              onClose={handleCloseRoomDetails}
              onSetAsDestination={handleSetAsDestination}
              onSetAsOrigin={handleSetAsOrigin}
              onSelectMemberRoom={onSelectMemberRoom}
              onMobileExpandedChange={setRoomSheetExpanded}
              enableEscapeKey={!isRouteOpen}
            />
          </div>
        )}

        {/* Collapsible Architectural Legend */}
        {legendOpen && (
          <div className="kgn-sheet-bottom pointer-events-auto absolute left-3 z-20 md:bottom-14">
            <MapLegend
              open={legendOpen}
              onClose={() => setLegendOpen(false)}
              eventOverlayActive={eventOverlayActive}
              eventOverlay={eventOverlay}
              items={legendItems}
            />
          </div>
        )}

        {/* Floating Map Toolbar: compact horizontal bottom dock on mobile (lifts above peek bar), bottom-right on md+ */}
        <div
          data-testid="keangnam-map-toolbar-anchor"
          data-mobile-peek-offset={hasMobilePeekSheet ? 'true' : 'false'}
          className={`pointer-events-none absolute inset-x-2.5 z-20 flex justify-center md:inset-x-auto md:bottom-3 md:right-3 md:top-auto md:justify-end ${
            hasMobilePeekSheet
              ? 'bottom-[5.75rem]'
              : 'bottom-[max(0.75rem,env(safe-area-inset-bottom,0px))]'
          }`}
        >
          <MapToolbar
            rendererMode={rendererMode}
            onRendererModeChange={onRendererModeChange}
            webglAvailable={webglAvailable}
            onZoomIn={onZoomIn}
            onZoomOut={onZoomOut}
            onFitFloor={onFitFloor}
            onResetCamera={onResetCamera}
            onOrbitLeft={onOrbitLeft}
            onOrbitRight={onOrbitRight}
            eventOverlay={eventOverlay}
            eventOverlayActive={eventOverlayActive}
            onToggleEventOverlay={onToggleEventOverlay}
            legendOpen={legendOpen}
            onToggleLegend={() => setLegendOpen((prev) => !prev)}
            routePanelOpen={isRouteOpen}
            onToggleRoutePanel={() => setRouteOpen(!isRouteOpen)}
            hiddenOnMobile={mobileSheetExpanded}
          />
        </div>

        {/* Quiet Academic Wayfinding Disclaimer (wide desktop bottom-left, never colliding with MapToolbar at 1024px) */}
        {disclaimerText && (
          <p
            className="pointer-events-none absolute bottom-3 left-3 z-10 hidden max-w-[min(26rem,calc(100%-43rem))] items-center gap-1.5 truncate rounded-lg border border-[var(--kgn-border)] bg-[var(--kgn-panel)]/90 px-2.5 py-1 text-[11px] text-[var(--kgn-muted)] xl:inline-flex"
            title={disclaimerText}
          >
            <Info className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span className="truncate">{disclaimerText}</span>
          </p>
        )}
      </main>
    </div>
  );
}
