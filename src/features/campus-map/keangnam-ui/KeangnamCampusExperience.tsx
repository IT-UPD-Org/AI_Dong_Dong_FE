import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useInRouterContext, useSearchParams } from 'react-router-dom';
import { KEANGNAM_FLOOR_04_DATASET } from '../campuses/keangnam';
import {
  CAMPUS_REGISTRY,
  normalizeCampusId as normalizeCapabilityCampusId,
  type CampusId,
} from '../config/campusCapabilities';
import {
  computeBoundingBox,
  buildQuickFilterOptions,
  buildSearchEmptyStateHint,
  buildSearchResultGroups,
  executeSpatialSearch,
  findOptimalRoute,
  listRoutableEndpoints,
  resolveCanonicalSearchEntity,
  resolveNavigationEndpoint,
  toRoomDetailViewModel,
  toRouteViewModel,
  type BoundingBox2D,
  type IndoorRouteComputation,
  type SpatialFloorDataset,
} from '../core';
import {
  buildKeangnamMapSearchParams,
  parseKeangnamMapDeepLink,
  type MapDeepLinkState,
} from '../integrations/uai';
import { detectWebGLSupport } from '../renderers/map-2-5d/webglDetect';
import type { Keangnam25DRendererHandle } from '../renderers/map-2-5d/types';
import {
  Keangnam2DRenderer,
  type Keangnam2DRendererHandle,
  type ViewportState,
} from '../renderers/map-2d';

const LazyKeangnam25DRenderer = lazy(() =>
  import('../renderers/map-2-5d/Keangnam25DRenderer').then((m) => ({
    default: m.Keangnam25DRenderer,
  })),
);
import { KeangnamMapShell } from './KeangnamMapShell';
import type {
  CampusOption,
  EventOverlayMetadata,
  FloorOption,
  QuickFilterOption,
  RendererMode,
  SearchResultItem,
  SearchResultSubItem,
  ThemeMode,
} from './types';
import { useUaiThemeMode } from './useUaiThemeMode';

export interface CanonicalSelectionState {
  readonly selectedEntityId: string | null;
  readonly selectedRoomId: string | null;
  readonly selectedPoiId: string | null;
  readonly highlightedRoomIds: readonly string[];
}

const EMPTY_SELECTION: CanonicalSelectionState = {
  selectedEntityId: null,
  selectedRoomId: null,
  selectedPoiId: null,
  highlightedRoomIds: [],
};

/**
 * Shared multi-campus selector options across Minh Khai (`MapPage`) and Keangnam (`KeangnamCampusExperience`).
 */
export function buildMapCampusOptions(activeCampusId: CampusId): CampusOption[] {
  return [
    {
      id: 'MINH_KHAI',
      name: 'Cơ sở Minh Khai',
      shortName: CAMPUS_REGISTRY.MINH_KHAI.shortName,
      address: CAMPUS_REGISTRY.MINH_KHAI.address,
      status: activeCampusId === 'MINH_KHAI' ? 'active' : 'available',
    },
    {
      id: 'KEANGNAM',
      name: CAMPUS_REGISTRY.KEANGNAM.name,
      shortName: CAMPUS_REGISTRY.KEANGNAM.shortName,
      address: CAMPUS_REGISTRY.KEANGNAM.address,
      status: activeCampusId === 'KEANGNAM' ? 'active' : 'available',
    },
    {
      id: 'TRUNG_KINH',
      name: 'Cơ sở Trung Kính',
      shortName: CAMPUS_REGISTRY.TRUNG_KINH.shortName,
      address: CAMPUS_REGISTRY.TRUNG_KINH.address,
      status: 'coming-soon',
      badgeText: 'Sắp ra mắt',
    },
  ];
}

/**
 * Resolves any room ID, room code, logical group (`A05` / `keangnam-f04-group-a05`),
 * POI (`Restrooms AB`, `E01`/`Library`, `Check-in`), functional space, or unmapped/core polygon
 * into a unified selection state for both 2D and 2.5D renderers (Gate G2 Minor-2).
 */
export function resolveKeangnamSelectionState(
  dataset: SpatialFloorDataset,
  rawId: string | null | undefined,
  options: {
    readonly eventOverlayActive: boolean;
    readonly activeEventOverlayId: string | null;
  },
): CanonicalSelectionState {
  const trimmed = rawId?.trim();
  if (!trimmed) return EMPTY_SELECTION;

  const hit = resolveCanonicalSearchEntity(dataset, trimmed, {
    eventOverlayActive: options.eventOverlayActive,
    activeEventOverlayId: options.activeEventOverlayId,
  });

  if (hit) {
    if (hit.entityType === 'group') {
      return {
        selectedEntityId: hit.id,
        selectedRoomId: null,
        selectedPoiId: null,
        highlightedRoomIds: [...hit.highlightedRoomIds],
      };
    }

    if (hit.entityType === 'room') {
      return {
        selectedEntityId: hit.id,
        selectedRoomId: hit.canonicalRoomId ?? hit.id,
        selectedPoiId: hit.linkedPoiId,
        highlightedRoomIds: [...hit.highlightedRoomIds],
      };
    }

    return {
      selectedEntityId: hit.id,
      selectedRoomId:
        hit.highlightedRoomIds.length === 1 ? hit.canonicalRoomId : null,
      selectedPoiId: hit.id,
      highlightedRoomIds: [...hit.highlightedRoomIds],
    };
  }

  // Fallback for direct clicks on functional spaces, unmapped areas, or building cores
  const rawRoom = dataset.rooms.find((r) => r.id === trimmed);
  if (rawRoom) {
    if (rawRoom.kind === 'functional_space') {
      const owningPoi = dataset.pois.find(
        (p) =>
          p.isPermanent &&
          (p.linkedRoomId === rawRoom.id ||
            Boolean(p.linkedRoomIds?.includes(rawRoom.id))),
      );
      if (owningPoi) {
        return resolveKeangnamSelectionState(dataset, owningPoi.id, options);
      }
    }

    return {
      selectedEntityId: rawRoom.id,
      selectedRoomId: rawRoom.id,
      selectedPoiId: null,
      highlightedRoomIds: [rawRoom.id],
    };
  }

  return EMPTY_SELECTION;
}

function normalizeRouteEndpointSelectionId(
  dataset: SpatialFloorDataset,
  rawId: string | null | undefined,
  options: {
    readonly eventOverlayActive: boolean;
    readonly activeEventOverlayId: string | null;
  },
): string {
  const trimmed = rawId?.trim();
  if (!trimmed) return '';

  const hit = resolveCanonicalSearchEntity(dataset, trimmed, options);
  if (hit) return hit.id;

  const resolvedNav = resolveNavigationEndpoint(dataset, trimmed, options);
  if (resolvedNav.ok) return resolvedNav.endpoint.id;

  return trimmed;
}

export interface KeangnamCampusExperienceProps {
  readonly dataset?: SpatialFloorDataset;
  readonly embedded?: boolean;
  readonly themeMode?: ThemeMode;
  /** Callback invoked when the user switches to another available campus (e.g. MINH_KHAI). */
  readonly onSwitchCampus?: (campusId: CampusId) => void;
  readonly initialSelectedId?: string | null;
  readonly initialOriginId?: string | null;
  readonly initialDestinationId?: string | null;
  readonly initialRendererMode?: RendererMode;
  readonly initialEventOverlayActive?: boolean;
  readonly initialEventOverlayId?: string | null;
  readonly initialRoutePanelOpen?: boolean;
  /** Synchronizes selection, route, mode, and event state with URL query params. Defaults to `!embedded`. */
  readonly syncUrlParams?: boolean;
  /** Deterministic WebGL support override for headless/fallback testing. */
  readonly webglAvailableOverride?: boolean;
}

interface KeangnamExperienceCoreProps extends KeangnamCampusExperienceProps {
  readonly searchParams?: URLSearchParams;
  readonly onReplaceSearchParams?: (next: URLSearchParams) => void;
}

function KeangnamCampusExperienceCore({
  dataset = KEANGNAM_FLOOR_04_DATASET,
  embedded = false,
  themeMode: themeModeProp,
  onSwitchCampus,
  initialSelectedId,
  initialOriginId,
  initialDestinationId,
  initialRendererMode,
  initialEventOverlayActive,
  initialEventOverlayId,
  initialRoutePanelOpen,
  webglAvailableOverride,
  searchParams,
  onReplaceSearchParams,
}: KeangnamExperienceCoreProps) {
  const themeMode = useUaiThemeMode(themeModeProp);

  const deepLink: MapDeepLinkState = useMemo(
    () => (searchParams ? parseKeangnamMapDeepLink(searchParams) : {}),
    [searchParams],
  );

  // WebGL detection & runtime context-loss fallback (Gate G2 Minor-3)
  const probedWebgl = useMemo(
    () =>
      webglAvailableOverride !== undefined
        ? { supported: webglAvailableOverride }
        : detectWebGLSupport(),
    [webglAvailableOverride],
  );
  const [runtimeWebglLost, setRuntimeWebglLost] = useState(false);

  useEffect(() => {
    if (webglAvailableOverride === true) {
      setRuntimeWebglLost(false);
    }
  }, [webglAvailableOverride]);

  const webglAvailable = probedWebgl.supported && !runtimeWebglLost;

  // Event Overlay state (Gate G2 Minor-1: strictly OFF by default unless enabled by URL deep link or explicit prop)
  const defaultOverlayId = dataset.eventOverlays[0]?.id ?? null;
  const resolvedInitialOverlayId = useMemo(() => {
    if (initialEventOverlayId) return initialEventOverlayId;
    if (deepLink.event) {
      const matched = dataset.eventOverlays.find(
        (o) =>
          o.id.toLowerCase() === deepLink.event!.toLowerCase() ||
          o.id.toLowerCase().includes(deepLink.event!.toLowerCase()),
      );
      return matched?.id ?? defaultOverlayId;
    }
    return defaultOverlayId;
  }, [dataset.eventOverlays, deepLink.event, defaultOverlayId, initialEventOverlayId]);

  const [eventOverlayActive, setEventOverlayActive] = useState<boolean>(
    () => initialEventOverlayActive ?? Boolean(deepLink.event),
  );
  const [activeEventOverlayId] = useState<string | null>(resolvedInitialOverlayId);

  // Renderer mode & shared viewport state across 2D <-> 2.5D switches (Gate G2 Minor-3)
  const [requestedMode, setRequestedMode] = useState<RendererMode>(
    () => initialRendererMode ?? deepLink.mode ?? '2d',
  );
  const activeRendererMode: RendererMode = webglAvailable ? requestedMode : '2d';

  const renderer2dRef = useRef<Keangnam2DRendererHandle | null>(null);
  const renderer25dRef = useRef<Keangnam25DRendererHandle | null>(null);
  const [renderer25dMountTick, setRenderer25dMountTick] = useState(0);
  const attach25dRef = useCallback((node: Keangnam25DRendererHandle | null) => {
    const wasNull = renderer25dRef.current === null;
    renderer25dRef.current = node;
    if (wasNull && node !== null) {
      setRenderer25dMountTick((tick) => tick + 1);
    }
  }, []);
  const latestViewportRef = useRef<ViewportState | null>(null);
  const [sharedViewport, setSharedViewport] = useState<ViewportState | null>(null);

  // Search & Quick-filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [activeQuickFilterId, setActiveQuickFilterId] = useState<string | null>(
    null,
  );

  // Canonical selection state (Gate G2 Minor-2)
  const initialTargetRaw = initialSelectedId ?? deepLink.room ?? deepLink.poi ?? null;
  const [selection, setSelection] = useState<CanonicalSelectionState>(() =>
    resolveKeangnamSelectionState(dataset, initialTargetRaw, {
      eventOverlayActive: initialEventOverlayActive ?? Boolean(deepLink.event),
      activeEventOverlayId: resolvedInitialOverlayId,
    }),
  );

  // Route state
  const [routeOriginId, setRouteOriginId] = useState<string>(() =>
    normalizeRouteEndpointSelectionId(
      dataset,
      initialOriginId ?? deepLink.from ?? '',
      {
        eventOverlayActive: initialEventOverlayActive ?? Boolean(deepLink.event),
        activeEventOverlayId: resolvedInitialOverlayId,
      },
    ),
  );
  const [routeDestinationId, setRouteDestinationId] = useState<string>(() =>
    normalizeRouteEndpointSelectionId(
      dataset,
      initialDestinationId ?? deepLink.to ?? '',
      {
        eventOverlayActive: initialEventOverlayActive ?? Boolean(deepLink.event),
        activeEventOverlayId: resolvedInitialOverlayId,
      },
    ),
  );
  const [routePanelOpen, setRoutePanelOpen] = useState<boolean>(
    () =>
      initialRoutePanelOpen ??
      Boolean(
        initialOriginId ||
          initialDestinationId ||
          deepLink.from ||
          deepLink.to,
      ),
  );

  const padBoundsForOpenPanels = useCallback(
    (
      bbox: BoundingBox2D,
      opts?: { hasLeftPanel?: boolean; hasRightPanel?: boolean },
    ): BoundingBox2D => {
      const isDesktop =
        typeof window !== 'undefined' && window.innerWidth >= 768;
      if (!isDesktop) return bbox;
      const leftOpen = opts?.hasLeftPanel ?? routePanelOpen;
      const rightOpen =
        opts?.hasRightPanel ?? Boolean(selection.selectedEntityId);
      if (!leftOpen && !rightOpen) return bbox;

      const spanX = Math.max(900, bbox.maxX - bbox.minX);
      const spanY = Math.max(700, bbox.maxY - bbox.minY);
      const leftPadFactor = window.innerWidth < 1280 ? 0.92 : 0.52;
      return {
        minX: leftOpen ? bbox.minX - spanX * leftPadFactor : bbox.minX,
        maxX: rightOpen ? bbox.maxX + spanX * 0.28 : bbox.maxX,
        minY: bbox.minY - spanY * 0.16,
        maxY: bbox.maxY + spanY * 0.14,
      };
    },
    [routePanelOpen, selection.selectedEntityId],
  );

  // Focus active camera helper (works identically across 2D and 2.5D)
  const focusCameraOnSelection = useCallback(
    (targetSelection: CanonicalSelectionState) => {
      if (targetSelection.highlightedRoomIds.length > 1) {
        const polygons = targetSelection.highlightedRoomIds
          .map((rid) => dataset.rooms.find((r) => r.id === rid))
          .filter((r): r is NonNullable<typeof r> => Boolean(r))
          .flatMap((r) => r.polygon);
        if (polygons.length > 0) {
          const bbox = padBoundsForOpenPanels(computeBoundingBox(polygons), {
            hasRightPanel: true,
          });
          if (activeRendererMode === '2d') {
            renderer2dRef.current?.focusBounds(bbox);
          } else {
            renderer25dRef.current?.focusBounds(bbox);
          }
          return;
        }
      }

      if (targetSelection.selectedRoomId) {
        if (activeRendererMode === '2d') {
          renderer2dRef.current?.focusRoom(targetSelection.selectedRoomId);
        } else {
          renderer25dRef.current?.focusRoom(targetSelection.selectedRoomId);
        }
        return;
      }

      if (targetSelection.selectedPoiId) {
        if (activeRendererMode === '2d') {
          renderer2dRef.current?.focusPoi(targetSelection.selectedPoiId);
        } else {
          renderer25dRef.current?.focusPoi(targetSelection.selectedPoiId);
        }
      }
    },
    [activeRendererMode, dataset.rooms, padBoundsForOpenPanels],
  );

  // Sync URL helper when mounted as standalone /map?campus=keangnam
  const syncUrl = useCallback(
    (patch: {
      selectedEntityId?: string | null;
      selectedIsPoiOnly?: boolean;
      originId?: string;
      destId?: string;
      mode?: RendererMode;
      eventActive?: boolean;
    }) => {
      if (!onReplaceSearchParams) return;

      const entityId =
        patch.selectedEntityId !== undefined
          ? patch.selectedEntityId
          : selection.selectedEntityId;
      const isPoiOnly =
        patch.selectedIsPoiOnly !== undefined
          ? patch.selectedIsPoiOnly
          : Boolean(selection.selectedPoiId && !selection.selectedRoomId && selection.highlightedRoomIds.length === 0);
      const nextOrigin =
        patch.originId !== undefined ? patch.originId : routeOriginId;
      const nextDest =
        patch.destId !== undefined ? patch.destId : routeDestinationId;
      const nextMode =
        patch.mode !== undefined ? patch.mode : activeRendererMode;
      const nextEventActive =
        patch.eventActive !== undefined ? patch.eventActive : eventOverlayActive;

      const nextParams = buildKeangnamMapSearchParams({
        campus: 'keangnam',
        floor: dataset.floor.id,
        ...(entityId && !isPoiOnly ? { room: entityId } : {}),
        ...(entityId && isPoiOnly ? { poi: entityId } : {}),
        ...(nextOrigin ? { from: nextOrigin } : {}),
        ...(nextDest ? { to: nextDest } : {}),
        ...(nextMode === '2.5d' ? { mode: '2.5d' } : {}),
        ...(nextEventActive && activeEventOverlayId
          ? { event: activeEventOverlayId }
          : {}),
      });
      onReplaceSearchParams(nextParams);
    },
    [
      activeEventOverlayId,
      activeRendererMode,
      dataset.floor.id,
      eventOverlayActive,
      onReplaceSearchParams,
      routeDestinationId,
      routeOriginId,
      selection,
    ],
  );

  // Focus initial deep-link selection on mount
  const didInitialFocusRef = useRef(false);
  useEffect(() => {
    if (didInitialFocusRef.current) return;
    didInitialFocusRef.current = true;
    if (selection.selectedEntityId) {
      focusCameraOnSelection(selection);
    }
  }, [focusCameraOnSelection, selection]);

  const applySelectionById = useCallback(
    (
      rawId: string | null,
      opts: { focusCamera?: boolean; keepQuickFilter?: boolean } = {},
    ) => {
      const next = resolveKeangnamSelectionState(dataset, rawId, {
        eventOverlayActive,
        activeEventOverlayId,
      });
      setSelection(next);
      if (!opts.keepQuickFilter) {
        setActiveQuickFilterId(null);
      }
      if (opts.focusCamera && next.selectedEntityId) {
        focusCameraOnSelection(next);
      }
      const isPoiOnly = Boolean(
        next.selectedPoiId &&
          !next.selectedRoomId &&
          next.highlightedRoomIds.length === 0,
      );
      syncUrl({
        selectedEntityId: next.selectedEntityId,
        selectedIsPoiOnly: isPoiOnly,
      });
    },
    [
      activeEventOverlayId,
      dataset,
      eventOverlayActive,
      focusCameraOnSelection,
      syncUrl,
    ],
  );

  // Guard against Keangnam25DRenderer firing onSelectPoi(poiId) + onSelectRoom(poi.linkedRoomId) synchronously (Gate G2 Minor-2)
  const lastPoiClickIdRef = useRef<string | null>(null);

  const handleCanvasSelectPoi = useCallback(
    (poiId: string | null) => {
      if (!poiId) {
        lastPoiClickIdRef.current = null;
        applySelectionById(null);
        return;
      }
      lastPoiClickIdRef.current = poiId;
      if (typeof queueMicrotask === 'function') {
        queueMicrotask(() => {
          lastPoiClickIdRef.current = null;
        });
      } else {
        Promise.resolve().then(() => {
          lastPoiClickIdRef.current = null;
        });
      }
      applySelectionById(poiId, { focusCamera: false });
    },
    [applySelectionById],
  );

  const handleCanvasSelectRoom = useCallback(
    (roomId: string | null) => {
      if (!roomId) {
        applySelectionById(null);
        return;
      }
      if (lastPoiClickIdRef.current) {
        return;
      }
      applySelectionById(roomId, { focusCamera: false });
    },
    [applySelectionById],
  );

  // Search & Quick Filters
  const searchResponse = useMemo(
    () =>
      executeSpatialSearch(dataset, searchQuery, {
        eventOverlayActive,
        activeEventOverlayId,
      }),
    [activeEventOverlayId, dataset, eventOverlayActive, searchQuery],
  );

  const searchGroups = useMemo(
    () =>
      buildSearchResultGroups(dataset, searchQuery, {
        eventOverlayActive,
        activeEventOverlayId,
      }),
    [activeEventOverlayId, dataset, eventOverlayActive, searchQuery],
  );

  const searchEmptyHint = useMemo(
    () =>
      buildSearchEmptyStateHint(dataset, searchQuery, {
        eventOverlayActive,
        activeEventOverlayId,
      }),
    [activeEventOverlayId, dataset, eventOverlayActive, searchQuery],
  );

  const quickFilters = useMemo(
    () =>
      buildQuickFilterOptions(dataset, {
        eventOverlayActive,
        activeEventOverlayId,
      }),
    [activeEventOverlayId, dataset, eventOverlayActive],
  );

  const handleSelectSearchItem = useCallback(
    (item: SearchResultItem) => {
      applySelectionById(item.id, { focusCamera: true });
    },
    [applySelectionById],
  );

  const handleSelectSearchSubItem = useCallback(
    (_parent: SearchResultItem, subItem: SearchResultSubItem) => {
      applySelectionById(subItem.id, { focusCamera: true });
    },
    [applySelectionById],
  );

  const handleSelectQuickFilter = useCallback(
    (filter: QuickFilterOption) => {
      if (activeQuickFilterId === filter.id) {
        setActiveQuickFilterId(null);
        return;
      }
      setActiveQuickFilterId(filter.id);
      if (filter.targetId) {
        applySelectionById(filter.targetId, {
          focusCamera: true,
          keepQuickFilter: true,
        });
      } else {
        setSearchQuery(filter.query);
        const topHit = executeSpatialSearch(dataset, filter.query, {
          eventOverlayActive,
          activeEventOverlayId,
        }).hits[0];
        if (topHit) {
          applySelectionById(topHit.id, {
            focusCamera: true,
            keepQuickFilter: true,
          });
        }
      }
    },
    [
      activeEventOverlayId,
      activeQuickFilterId,
      applySelectionById,
      dataset,
      eventOverlayActive,
    ],
  );

  // Selected Room Detail ViewModel
  const selectedRoomDetail = useMemo(() => {
    if (!selection.selectedEntityId) return null;
    return toRoomDetailViewModel(dataset, selection.selectedEntityId, {
      eventOverlayActive,
      activeEventOverlayId,
    });
  }, [
    activeEventOverlayId,
    dataset,
    eventOverlayActive,
    selection.selectedEntityId,
  ]);

  // Safety-constrained Wayfinding & RoutePanel wiring
  const routeEndpoints = useMemo(
    () =>
      listRoutableEndpoints(dataset, {
        eventOverlayActive,
        activeEventOverlayId,
      }),
    [activeEventOverlayId, dataset, eventOverlayActive],
  );

  const routeComputation = useMemo<IndoorRouteComputation | null>(() => {
    if (routeOriginId && routeDestinationId) {
      return findOptimalRoute(dataset, routeOriginId, routeDestinationId, {
        eventOverlayActive,
        activeEventOverlayId,
      });
    }

    // If user selected a blocked/unmapped space as destination or origin before picking the other endpoint,
    // surface the honest unavailable reason immediately instead of hiding it.
    if (routeDestinationId && !routeOriginId) {
      const destCheck = resolveNavigationEndpoint(dataset, routeDestinationId, {
        eventOverlayActive,
        activeEventOverlayId,
      });
      if (!destCheck.ok && destCheck.reasonCode !== 'ENDPOINT_NOT_FOUND') {
        return {
          ok: false,
          reasonCode: destCheck.reasonCode,
          messageVi: destCheck.messageVi,
          origin: null,
          destination: null,
        };
      }
    }

    if (routeOriginId && !routeDestinationId) {
      const originCheck = resolveNavigationEndpoint(dataset, routeOriginId, {
        eventOverlayActive,
        activeEventOverlayId,
      });
      if (!originCheck.ok && originCheck.reasonCode !== 'ENDPOINT_NOT_FOUND') {
        return {
          ok: false,
          reasonCode: originCheck.reasonCode,
          messageVi: originCheck.messageVi,
          origin: null,
          destination: null,
        };
      }
    }

    return null;
  }, [
    activeEventOverlayId,
    dataset,
    eventOverlayActive,
    routeDestinationId,
    routeOriginId,
  ]);

  const activeRouteResult = routeComputation?.ok ? routeComputation.route : null;

  const routeViewModel = useMemo(
    () =>
      toRouteViewModel(routeComputation, dataset, {
        origin:
          routeEndpoints.find((opt) => opt.id === routeOriginId) ?? null,
        destination:
          routeEndpoints.find((opt) => opt.id === routeDestinationId) ?? null,
      }),
    [dataset, routeComputation, routeDestinationId, routeEndpoints, routeOriginId],
  );

  // Frame active route bounds when a valid route is computed (accounting for open side panels & lazy 2.5D mount)
  useEffect(() => {
    if (!activeRouteResult || activeRouteResult.points.length < 2) return;
    const rawBbox = computeBoundingBox(activeRouteResult.points);
    if (activeRendererMode === '2d') {
      // Keangnam2DRenderer measures live floating HUD side panels via measureAutoHudSafeInsetsPx
      renderer2dRef.current?.focusBounds(rawBbox);
    } else {
      const paddedBbox = padBoundsForOpenPanels(rawBbox, {
        hasLeftPanel: routePanelOpen,
      });
      renderer25dRef.current?.focusBounds(paddedBbox);
    }
  }, [
    activeRendererMode,
    activeRouteResult,
    padBoundsForOpenPanels,
    renderer25dMountTick,
    routePanelOpen,
  ]);

  const handleRouteOriginChange = useCallback(
    (nextOriginId: string) => {
      const normalized = normalizeRouteEndpointSelectionId(
        dataset,
        nextOriginId,
        { eventOverlayActive, activeEventOverlayId },
      );
      setRouteOriginId(normalized);
      syncUrl({ originId: normalized });
    },
    [activeEventOverlayId, dataset, eventOverlayActive, syncUrl],
  );

  const handleRouteDestinationChange = useCallback(
    (nextDestId: string) => {
      const normalized = normalizeRouteEndpointSelectionId(
        dataset,
        nextDestId,
        { eventOverlayActive, activeEventOverlayId },
      );
      setRouteDestinationId(normalized);
      syncUrl({ destId: normalized });
    },
    [activeEventOverlayId, dataset, eventOverlayActive, syncUrl],
  );

  const handleSwapRouteEndpoints = useCallback(() => {
    setRouteOriginId(routeDestinationId);
    setRouteDestinationId(routeOriginId);
    syncUrl({ originId: routeDestinationId, destId: routeOriginId });
  }, [routeDestinationId, routeOriginId, syncUrl]);

  const handleClearRoute = useCallback(() => {
    setRouteOriginId('');
    setRouteDestinationId('');
    syncUrl({ originId: '', destId: '' });
  }, [syncUrl]);

  // Toggle AsiaCALL 2026 Event Overlay (Gate G2 Minor-1 & Cycle 1 Major-C3: never invoke syncUrl inside setState updater!)
  const handleToggleEventOverlay = useCallback(() => {
    const next = !eventOverlayActive;
    setEventOverlayActive(next);

    if (!next && selection.selectedEntityId) {
      const poi = dataset.pois.find((p) => p.id === selection.selectedEntityId);
      if (poi && !poi.isPermanent) {
        setSelection(EMPTY_SELECTION);
        syncUrl({
          selectedEntityId: null,
          selectedIsPoiOnly: false,
          eventActive: false,
        });
        return;
      }
    }

    syncUrl({ eventActive: next });
  }, [dataset.pois, eventOverlayActive, selection.selectedEntityId, syncUrl]);

  // 2D <-> 2.5D seamless camera snapshot & state preservation (Gate G2 Minor-3)
  const handleRendererModeChange = useCallback(
    (nextMode: RendererMode) => {
      if (nextMode === activeRendererMode) return;
      if (nextMode === '2.5d' && !webglAvailable) return;

      const currentSnapshot =
        activeRendererMode === '2d'
          ? renderer2dRef.current?.getViewportState()
          : renderer25dRef.current?.getCameraState();

      const snap: ViewportState | null = currentSnapshot
        ? {
            center: {
              x: currentSnapshot.center.x,
              y: currentSnapshot.center.y,
            },
            zoom: currentSnapshot.zoom,
          }
        : latestViewportRef.current;

      if (snap) {
        latestViewportRef.current = snap;
        setSharedViewport(snap);
      }

      setRequestedMode(nextMode);
      syncUrl({ mode: nextMode });
    },
    [activeRendererMode, syncUrl, webglAvailable],
  );

  const handleWebGLUnavailable = useCallback(() => {
    const snap = latestViewportRef.current;
    if (snap) {
      setSharedViewport(snap);
    }
    setRuntimeWebglLost(true);
    setRequestedMode('2d');
    syncUrl({ mode: '2d' });
  }, [syncUrl]);

  // Toolbar viewport actions
  const handleZoomIn = useCallback(() => {
    if (activeRendererMode === '2d') {
      renderer2dRef.current?.zoomIn();
    } else {
      renderer25dRef.current?.zoomIn();
    }
  }, [activeRendererMode]);

  const handleZoomOut = useCallback(() => {
    if (activeRendererMode === '2d') {
      renderer2dRef.current?.zoomOut();
    } else {
      renderer25dRef.current?.zoomOut();
    }
  }, [activeRendererMode]);

  const handleFitFloor = useCallback(() => {
    if (activeRendererMode === '2d') {
      renderer2dRef.current?.fitToFloor();
    } else {
      renderer25dRef.current?.fitToFloor();
    }
  }, [activeRendererMode]);

  const handleResetCamera = useCallback(() => {
    if (activeRendererMode === '2d') {
      renderer2dRef.current?.resetView();
    } else {
      renderer25dRef.current?.resetView();
    }
  }, [activeRendererMode]);

  const handleOrbitLeft = useCallback(() => {
    renderer25dRef.current?.orbitLeft();
  }, []);

  const handleOrbitRight = useCallback(() => {
    renderer25dRef.current?.orbitRight();
  }, []);

  // Campus & Floor metadata
  const campuses = useMemo(() => buildMapCampusOptions('KEANGNAM'), []);

  const handleSelectCampus = useCallback(
    (campusId: string) => {
      const normalized = normalizeCapabilityCampusId(campusId);
      if (!normalized || normalized === 'KEANGNAM') return;
      if (normalized === 'TRUNG_KINH') return;
      onSwitchCampus?.(normalized);
    },
    [onSwitchCampus],
  );

  const floors: readonly FloorOption[] = useMemo(
    () => [
      {
        id: dataset.floor.id,
        level: dataset.floor.level,
        label: dataset.floor.labelVi,
        shortLabel: `Tầng ${dataset.floor.level}`,
        buildingName: dataset.building.nameVi,
        scopeIndicator: 'Phạm vi UPD Tầng 4',
        available: true,
      },
    ],
    [dataset.building.nameVi, dataset.floor.id, dataset.floor.labelVi, dataset.floor.level],
  );

  const eventOverlayMeta: EventOverlayMetadata | null = useMemo(() => {
    const activeOverlay =
      dataset.eventOverlays.find((o) => o.id === activeEventOverlayId) ??
      dataset.eventOverlays[0];
    if (!activeOverlay) return null;
    const shortTitle =
      activeOverlay.id === 'asiacall-2026'
        ? 'AsiaCALL 2026'
        : activeOverlay.nameVi;
    return {
      id: activeOverlay.id,
      label: `Sự kiện: ${shortTitle}`,
      shortLabel: shortTitle,
      description: `${activeOverlay.nameVi} (lớp tạm thời)`,
    };
  }, [activeEventOverlayId, dataset.eventOverlays]);

  // Keep `searchResponse` referenced for honest empty state diagnostics
  const effectiveSearchEmptyHint =
    searchResponse.emptyStateNotice ?? searchEmptyHint;

  return (
    <KeangnamMapShell
      embedded={embedded}
      themeMode={themeMode}
      status="ready"
      campuses={campuses}
      activeCampusId="KEANGNAM"
      onSelectCampus={handleSelectCampus}
      floors={floors}
      activeFloorId={dataset.floor.id}
      searchQuery={searchQuery}
      onSearchQueryChange={setSearchQuery}
      searchGroups={searchGroups}
      onSelectSearchItem={handleSelectSearchItem}
      onSelectSearchSubItem={handleSelectSearchSubItem}
      quickFilters={quickFilters}
      activeQuickFilterId={activeQuickFilterId}
      onSelectQuickFilter={handleSelectQuickFilter}
      searchEmptyHint={effectiveSearchEmptyHint}
      rendererMode={activeRendererMode}
      onRendererModeChange={handleRendererModeChange}
      webglAvailable={webglAvailable}
      onZoomIn={handleZoomIn}
      onZoomOut={handleZoomOut}
      onFitFloor={handleFitFloor}
      onResetCamera={handleResetCamera}
      onOrbitLeft={handleOrbitLeft}
      onOrbitRight={handleOrbitRight}
      eventOverlay={eventOverlayMeta}
      eventOverlayActive={eventOverlayActive}
      onToggleEventOverlay={handleToggleEventOverlay}
      selectedRoom={selectedRoomDetail}
      onCloseRoomDetails={() => applySelectionById(null)}
      onSelectMemberRoom={(memberRoomId) =>
        applySelectionById(memberRoomId, { focusCamera: true })
      }
      route={routeViewModel}
      routeEndpoints={routeEndpoints}
      routeOriginId={routeOriginId}
      routeDestinationId={routeDestinationId}
      onRouteOriginChange={handleRouteOriginChange}
      onRouteDestinationChange={handleRouteDestinationChange}
      onSwapRouteEndpoints={handleSwapRouteEndpoints}
      onClearRoute={handleClearRoute}
      routePanelOpen={routePanelOpen}
      onRoutePanelOpenChange={setRoutePanelOpen}
    >
      {activeRendererMode === '2.5d' && webglAvailable ? (
        <Suspense
          fallback={
            <div
              data-testid="keangnam-25d-loading"
              className="flex h-full w-full items-center justify-center bg-[var(--kgn-bg)] text-xs font-medium text-[var(--kgn-muted)]"
            >
              Đang khởi tạo phối cảnh 2.5D…
            </div>
          }
        >
          <LazyKeangnam25DRenderer
            ref={attach25dRef}
            dataset={dataset}
            themeMode={themeMode}
            selectedRoomId={selection.selectedRoomId}
            selectedPoiId={selection.selectedPoiId}
            highlightedRoomIds={selection.highlightedRoomIds}
            activeRoute={activeRouteResult}
            eventOverlayActive={eventOverlayActive}
            activeEventOverlayId={activeEventOverlayId}
            initialViewport={sharedViewport}
            onViewportChange={(state) => {
              latestViewportRef.current = {
                center: state.center,
                zoom: state.zoom,
              };
            }}
            onSelectRoom={handleCanvasSelectRoom}
            onSelectPoi={handleCanvasSelectPoi}
            onWebGLUnavailable={handleWebGLUnavailable}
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
          activeRoute={activeRouteResult}
          eventOverlayActive={eventOverlayActive}
          eventOverlayId={activeEventOverlayId}
          initialViewport={sharedViewport}
          onViewportChange={(state) => {
            latestViewportRef.current = {
              center: state.center,
              zoom: state.zoom,
            };
          }}
          onSelectRoom={handleCanvasSelectRoom}
          onSelectPoi={(poiId) => handleCanvasSelectPoi(poiId)}
        />
      )}
    </KeangnamMapShell>
  );
}

function KeangnamCampusExperienceWithRouter(
  props: KeangnamCampusExperienceProps,
) {
  const [searchParams, setSearchParams] = useSearchParams();
  const handleReplace = useCallback(
    (next: URLSearchParams) => {
      setSearchParams(next, { replace: true });
    },
    [setSearchParams],
  );

  return (
    <KeangnamCampusExperienceCore
      {...props}
      searchParams={searchParams}
      onReplaceSearchParams={handleReplace}
    />
  );
}

export function KeangnamCampusExperience(props: KeangnamCampusExperienceProps) {
  const inRouter = useInRouterContext();
  const shouldSyncUrl = props.syncUrlParams ?? !props.embedded;

  if (inRouter && shouldSyncUrl) {
    return <KeangnamCampusExperienceWithRouter {...props} />;
  }

  return <KeangnamCampusExperienceCore {...props} />;
}

export default KeangnamCampusExperience;
