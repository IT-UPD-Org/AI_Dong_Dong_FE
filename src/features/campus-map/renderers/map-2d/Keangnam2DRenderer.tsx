import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import { select } from 'd3-selection';
import {
  zoom as d3zoom,
  zoomIdentity,
  type D3ZoomEvent,
  type ZoomBehavior,
  type ZoomTransform,
} from 'd3-zoom';
import 'd3-transition';
import { computeBoundingBox } from '../../core/geometry/polygon';
import type {
  BoundingBox2D,
  EventOverlay,
  Point2D,
  PointOfInterest,
  SpatialRoom,
  SpatialWall,
  SpatialZone,
  SpatialZoneId,
} from '../../core/types/spatial';
import { getKeangnamThemeTokens } from '../../keangnam-ui/tokens';
import {
  clamp,
  computeDoorRenderGeometry,
  computeFitBoundsTransform,
  computeFloorViewBox,
  computePixelSafeViewBox,
  computeSafeViewBox,
  DEFAULT_ZOOM_SCALE,
  MAX_ZOOM_SCALE,
  MIN_ZOOM_SCALE,
  pointsToSvgPath,
  pointsToSvgPoints,
  sampleRouteChevrons,
  type ViewBoxRect,
  type ViewportSafeInsets,
} from './geometryUtils';
import { computeSemanticLabelLayout, estimateTextWidth } from './labelLayout';
import { PoiVectorGlyph } from './poiGlyphs';
import type {
  FocusCameraOptions,
  Keangnam2DRendererHandle,
  Keangnam2DRendererProps,
  ViewportState,
} from './types';
import './map-2d.css';

const ZONE_TINT_PALETTE_LIGHT: Readonly<Record<SpatialZoneId, string>> = {
  'zone-a': '#0EA5E9',
  'zone-b': '#6366F1',
  'zone-c': '#087F5B',
  'zone-d': '#D97706',
  'zone-e': '#10B981',
};

const ZONE_TINT_PALETTE_DARK: Readonly<Record<SpatialZoneId, string>> = {
  'zone-a': '#38BDF8',
  'zone-b': '#818CF8',
  'zone-c': '#34D399',
  'zone-d': '#FBBF24',
  'zone-e': '#10B981',
};

const KEYBOARD_PAN_FRACTION = 0.12;
const KEYBOARD_ZOOM_IN_FACTOR = 1.25;
const KEYBOARD_ZOOM_OUT_FACTOR = 0.8;

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Measures visible floating HUD overlays (left RoutePanel, right RoomDetailsPanel,
 * top HUD bar, bottom toolbar) relative to the rendered SVG viewport on desktop/tablet
 * screens (`>= 768px`) so `focusBounds` / `focusRoom` never tuck focused origins or
 * rooms behind open side panels. Returns `null` in JSDOM (`0x0` rect) or compact cards.
 */
function measureAutoHudSafeInsetsPx(
  svgEl: SVGSVGElement | null,
): ViewportSafeInsets | null {
  if (!svgEl || typeof svgEl.getBoundingClientRect !== 'function') return null;
  const rect = svgEl.getBoundingClientRect();
  if (rect.width < 768 || rect.height < 400) return null;

  const shellRoot = svgEl.closest('.keangnam-map-shell') ?? svgEl.closest('main');
  if (!shellRoot) return null;

  let left = 0;
  let right = 0;
  let top = 0;
  let bottom = 0;

  const asides = shellRoot.querySelectorAll('aside');
  asides.forEach((aside) => {
    const ar = aside.getBoundingClientRect();
    if (ar.width <= 0 || ar.height <= 0) return;
    // Skip full-width mobile bottom sheets
    if (ar.width >= rect.width * 0.6) return;

    if (ar.left <= rect.left + rect.width * 0.25 && ar.right < rect.left + rect.width * 0.65) {
      left = Math.max(left, ar.right - rect.left + 20);
    } else if (
      ar.right >= rect.right - rect.width * 0.25 &&
      ar.left > rect.left + rect.width * 0.35
    ) {
      right = Math.max(right, rect.right - ar.left + 20);
    }
  });

  const topHud = shellRoot.querySelector('header.kgn-map-shell-top');
  if (topHud) {
    const hr = topHud.getBoundingClientRect();
    if (hr.width > 0 && hr.height > 0 && hr.bottom > rect.top) {
      top = Math.max(top, Math.min(136, hr.bottom - rect.top + 12));
    }
  }

  const toolbar = shellRoot.querySelector('[role="toolbar"]');
  if (toolbar) {
    const tr = toolbar.getBoundingClientRect();
    if (tr.width > 0 && tr.height > 0 && tr.bottom >= rect.bottom - 90) {
      bottom = Math.max(bottom, Math.min(110, rect.bottom - tr.top + 14));
    }
  }

  if (left > 0) right = Math.max(right, 20);
  if (right > 0) left = Math.max(left, 20);

  if (left === 0 && right === 0 && top === 0 && bottom === 0) {
    return null;
  }

  return { top, right, bottom, left };
}

function buildRoomAriaLabel(
  room: SpatialRoom,
  zoneById: ReadonlyMap<SpatialZoneId, SpatialZone>,
): string {
  const zone = zoneById.get(room.zoneId);
  const zoneSuffix = zone ? `, Khu ${zone.code}` : '';
  if (room.kind === 'coded_room' && room.roomCode) {
    const label = room.nameVi ?? `Phòng ${room.roomCode}`;
    const hasCode = label.toUpperCase().includes(room.roomCode.toUpperCase());
    return hasCode ? `${label}${zoneSuffix}` : `Phòng ${room.roomCode} — ${label}${zoneSuffix}`;
  }
  const fallback =
    room.nameVi ??
    room.nameEn ??
    (room.kind === 'unmapped_area'
      ? 'Khu vực chưa xác định'
      : room.kind === 'building_core'
        ? 'Lõi kỹ thuật tòa nhà'
        : 'Không gian chức năng');
  return `${fallback}${zoneSuffix}`;
}

function findSpatialNeighborRoom(
  current: SpatialRoom,
  rooms: readonly SpatialRoom[],
  direction: 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight',
): SpatialRoom | null {
  const dirVec: Point2D =
    direction === 'ArrowRight'
      ? { x: 1, y: 0 }
      : direction === 'ArrowLeft'
        ? { x: -1, y: 0 }
        : direction === 'ArrowDown'
          ? { x: 0, y: 1 }
          : { x: 0, y: -1 };

  let bestRoom: SpatialRoom | null = null;
  let bestScore = Infinity;

  for (const candidate of rooms) {
    if (candidate.id === current.id) continue;
    const dx = candidate.labelPosition.x - current.labelPosition.x;
    const dy = candidate.labelPosition.y - current.labelPosition.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= 1) continue;

    const along = dx * dirVec.x + dy * dirVec.y;
    if (along <= 15) continue;

    const perp = Math.abs(dx * -dirVec.y + dy * dirVec.x);
    // Favor rooms directly aligned along the arrow direction over far diagonal ones
    const score = along + perp * 2.4;
    if (score < bestScore) {
      bestScore = score;
      bestRoom = candidate;
    }
  }

  return bestRoom;
}

function getPoiAccentColor(
  poi: PointOfInterest,
  tokens: ReturnType<typeof getKeangnamThemeTokens>,
): string {
  switch (poi.category) {
    case 'library':
      return tokens.categories.library.dot;
    case 'canteen':
      return tokens.categories.canteen.dot;
    case 'multimedia_lab':
      return tokens.categories.multimedia_lab.dot;
    case 'restroom':
      return tokens.categories.restroom.dot;
    case 'elevator':
      return tokens.categories.elevator.dot;
    case 'open_space':
      return tokens.categories.open_space.dot;
    case 'entrance':
    case 'parking_entrance':
      return tokens.categories.entrance.dot;
    case 'event_checkin':
      return tokens.eventOverlay.checkinStroke;
    default:
      return tokens.brand.primary;
  }
}

export const Keangnam2DRenderer = forwardRef<
  Keangnam2DRendererHandle,
  Keangnam2DRendererProps
>(function Keangnam2DRenderer(
  {
    dataset,
    themeMode = 'light',
    selectedRoomId = null,
    selectedPoiId = null,
    hoveredRoomId: controlledHoveredRoomId,
    highlightedRoomIds = [],
    activeRoute = null,
    eventOverlayActive = false,
    eventOverlayId = null,
    focusTargetPoint = null,
    initialViewport = null,
    initialZoom,
    safeInsets,
    safeInsetsPx,
    onViewportChange,
    onSelectRoom,
    onSelectPoi,
    onHoverRoom,
    className,
    ariaLabel,
  },
  ref,
) {
  const rawInstanceId = useId();
  const safeId = rawInstanceId.replace(/[^a-zA-Z0-9_-]/g, '');
  const floorShadowFilterId = `kgn-2d-floor-shadow-${safeId}`;
  const unmappedHatchId = `kgn-2d-unmapped-hatch-${safeId}`;
  const coreHatchId = `kgn-2d-core-hatch-${safeId}`;

  const tokens = useMemo(() => getKeangnamThemeTokens(themeMode), [themeMode]);
  const viewBox = useMemo(
    () => computeFloorViewBox(dataset.floor.bounds),
    [dataset.floor.bounds],
  );

  const startingZoom = clamp(
    initialViewport?.zoom ?? initialZoom ?? DEFAULT_ZOOM_SCALE,
    MIN_ZOOM_SCALE,
    MAX_ZOOM_SCALE,
  );
  const [currentZoom, setCurrentZoom] = useState<number>(startingZoom);
  const [internalHoveredRoomId, setInternalHoveredRoomId] = useState<string | null>(null);
  const [keyboardFocusedRoomId, setKeyboardFocusedRoomId] = useState<string | null>(null);
  const [activeRovingRoomId, setActiveRovingRoomId] = useState<string | null>(null);
  const [activeRovingPoiKey, setActiveRovingPoiKey] = useState<string | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState<string>('');

  const svgRef = useRef<SVGSVGElement | null>(null);
  const viewportGroupRef = useRef<SVGGElement | null>(null);
  const zoomBehaviorRef = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const transformRef = useRef<ZoomTransform>(zoomIdentity);
  const viewBoxRef = useRef(viewBox);
  viewBoxRef.current = viewBox;

  const onViewportChangeRef = useRef(onViewportChange);
  onViewportChangeRef.current = onViewportChange;

  const roomElementsRef = useRef<Map<string, SVGPolygonElement>>(new Map());
  const poiElementsRef = useRef<Map<string, SVGGElement>>(new Map());
  const spaceKeyTargetRef = useRef<string | null>(null);
  const lastFocusTargetRef = useRef<Point2D | null>(null);

  const effectiveHoveredRoomId =
    controlledHoveredRoomId !== undefined ? controlledHoveredRoomId : internalHoveredRoomId;

  const zoneById = useMemo(() => {
    const map = new Map<SpatialZoneId, SpatialZone>();
    for (const z of dataset.zones) {
      map.set(z.id, z);
    }
    return map;
  }, [dataset.zones]);

  const roomById = useMemo(() => {
    const map = new Map<string, SpatialRoom>();
    for (const r of dataset.rooms) {
      map.set(r.id, r);
    }
    return map;
  }, [dataset.rooms]);

  const poiById = useMemo(() => {
    const map = new Map<string, PointOfInterest>();
    for (const p of dataset.pois) {
      map.set(p.id, p);
    }
    return map;
  }, [dataset.pois]);

  // Interactive navigable rooms in stable code order for keyboard roving focus
  const navigableRooms = useMemo(() => {
    return dataset.rooms
      .filter((r) => r.kind === 'coded_room' || r.kind === 'functional_space')
      .slice()
      .sort((a, b) => {
        if (a.kind !== b.kind) return a.kind === 'coded_room' ? -1 : 1;
        return (a.roomCode ?? a.id).localeCompare(b.roomCode ?? b.id);
      });
  }, [dataset.rooms]);

  const defaultRovingRoomId =
    (selectedRoomId && roomById.has(selectedRoomId) ? selectedRoomId : null) ??
    activeRovingRoomId ??
    navigableRooms[0]?.id ??
    null;

  // Ordered wall buckets so exterior & structural columns sit cleanly over interior partitions
  const orderedWalls = useMemo(() => {
    const partitions: SpatialWall[] = [];
    const dashedPartitions: SpatialWall[] = [];
    const cores: SpatialWall[] = [];
    const exteriors: SpatialWall[] = [];
    const columns: SpatialWall[] = [];

    for (const w of dataset.walls) {
      switch (w.kind) {
        case 'partition':
          partitions.push(w);
          break;
        case 'dashed_partition':
          dashedPartitions.push(w);
          break;
        case 'core':
          cores.push(w);
          break;
        case 'exterior':
          exteriors.push(w);
          break;
        case 'column':
          columns.push(w);
          break;
      }
    }

    return { partitions, dashedPartitions, cores, exteriors, columns };
  }, [dataset.walls]);

  const doorGeometries = useMemo(
    () =>
      dataset.doors.map((door) => ({
        door,
        geo: computeDoorRenderGeometry(door),
      })),
    [dataset.doors],
  );

  // Visible POIs obey eventOverlayActive strictly (temporary POIs hidden by default)
  const visiblePoiMarkers = useMemo(() => {
    const list: Array<{
      key: string;
      poi: PointOfInterest;
      position: Point2D;
      markerIndex: number;
      markerCount: number;
    }> = [];

    for (const poi of dataset.pois) {
      if (!poi.isPermanent && !eventOverlayActive) continue;
      const positions =
        poi.markerPositions.length > 0 ? poi.markerPositions : [poi.position];
      positions.forEach((position, markerIndex) => {
        list.push({
          key: `${poi.id}::${markerIndex}`,
          poi,
          position,
          markerIndex,
          markerCount: positions.length,
        });
      });
    }

    return list;
  }, [dataset.pois, eventOverlayActive]);

  const defaultRovingPoiKey =
    (selectedPoiId
      ? visiblePoiMarkers.find((m) => m.poi.id === selectedPoiId)?.key
      : null) ??
    (activeRovingPoiKey && visiblePoiMarkers.some((m) => m.key === activeRovingPoiKey)
      ? activeRovingPoiKey
      : null) ??
    visiblePoiMarkers[0]?.key ??
    null;

  // Semantic zoom label engine (Layer 7)
  const computedLabels = useMemo(
    () =>
      computeSemanticLabelLayout(dataset, {
        zoom: currentZoom,
        selectedRoomId,
        highlightedRoomIds,
        eventOverlayActive,
      }),
    [dataset, currentZoom, selectedRoomId, highlightedRoomIds, eventOverlayActive],
  );

  // Active event overlay resolved ONLY when eventOverlayActive === true (Layer 11)
  const activeEventOverlay: EventOverlay | null = useMemo(() => {
    if (!eventOverlayActive) return null;
    if (eventOverlayId) {
      return dataset.eventOverlays.find((ov) => ov.id === eventOverlayId) ?? null;
    }
    return dataset.eventOverlays[0] ?? null;
  }, [dataset.eventOverlays, eventOverlayActive, eventOverlayId]);

  const routeChevrons = useMemo(() => {
    if (!activeRoute || activeRoute.points.length < 2) return [];
    return sampleRouteChevrons(activeRoute.points);
  }, [activeRoute]);

  const highlightedRoomSet = useMemo(
    () => new Set(highlightedRoomIds),
    [highlightedRoomIds],
  );

  const transformToViewportState = useCallback((t: ZoomTransform): ViewportState => {
    const vb = viewBoxRef.current;
    const safeK = Math.max(MIN_ZOOM_SCALE, t.k);
    return {
      center: {
        x: (vb.centerX - t.x) / safeK,
        y: (vb.centerY - t.y) / safeK,
      },
      zoom: safeK,
    };
  }, []);

  const syncTransformState = useCallback(
    (t: ZoomTransform, emitCallback = true) => {
      transformRef.current = t;
      viewportGroupRef.current?.setAttribute('transform', t.toString());
      const roundedZoom = Math.round(t.k * 1000) / 1000;
      setCurrentZoom((prev) =>
        Math.abs(prev - roundedZoom) > 0.001 ? roundedZoom : prev,
      );
      if (emitCallback) {
        onViewportChangeRef.current?.(transformToViewportState(t));
      }
    },
    [transformToViewportState],
  );

  const applyTransform = useCallback(
    (target: ZoomTransform, animate = true) => {
      const svgEl = svgRef.current;
      const z = zoomBehaviorRef.current;
      const canAnimate =
        animate &&
        !prefersReducedMotion() &&
        svgEl !== null &&
        typeof svgEl.getScreenCTM === 'function';

      if (!svgEl || !z) {
        syncTransformState(target, true);
        return;
      }

      const svgSel = select(svgEl);
      if (canAnimate) {
        svgSel.transition().duration(360).call(z.transform, target);
      } else {
        svgSel.call(z.transform, target);
      }
    },
    [syncTransformState],
  );

  const makeCenterTransform = useCallback(
    (center: Point2D, targetZoom: number): ZoomTransform => {
      const vb = viewBoxRef.current;
      const k = clamp(targetZoom, MIN_ZOOM_SCALE, MAX_ZOOM_SCALE);
      return zoomIdentity
        .translate(vb.centerX, vb.centerY)
        .scale(k)
        .translate(-center.x, -center.y);
    },
    [],
  );

  // Bind d3-zoom once per viewBox geometry
  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;

    const svgSel = select(svgEl);
    const padSpanX = viewBox.width * 0.65;
    const padSpanY = viewBox.height * 0.65;

    const z = d3zoom<SVGSVGElement, unknown>()
      .scaleExtent([MIN_ZOOM_SCALE, MAX_ZOOM_SCALE])
      .clickDistance(4)
      .extent([
        [viewBox.minX, viewBox.minY],
        [viewBox.minX + viewBox.width, viewBox.minY + viewBox.height],
      ])
      .translateExtent([
        [viewBox.minX - padSpanX, viewBox.minY - padSpanY],
        [viewBox.minX + viewBox.width + padSpanX, viewBox.minY + viewBox.height + padSpanY],
      ])
      .on('zoom', (ev: D3ZoomEvent<SVGSVGElement, unknown>) => {
        syncTransformState(ev.transform, true);
      });

    svgSel.call(z);
    zoomBehaviorRef.current = z;

    // Apply initial synced viewport or initialZoom immediately without animation
    if (initialViewport) {
      const initT = zoomIdentity
        .translate(viewBox.centerX, viewBox.centerY)
        .scale(clamp(initialViewport.zoom, MIN_ZOOM_SCALE, MAX_ZOOM_SCALE))
        .translate(-initialViewport.center.x, -initialViewport.center.y);
      svgSel.call(z.transform, initT);
    } else if (initialZoom !== undefined && Math.abs(initialZoom - 1) > 0.001) {
      const k = clamp(initialZoom, MIN_ZOOM_SCALE, MAX_ZOOM_SCALE);
      const initT = zoomIdentity
        .translate(viewBox.centerX, viewBox.centerY)
        .scale(k)
        .translate(-viewBox.centerX, -viewBox.centerY);
      svgSel.call(z.transform, initT);
    } else {
      svgSel.call(z.transform, zoomIdentity);
    }

    return () => {
      svgSel.on('.zoom', null);
      zoomBehaviorRef.current = null;
    };
    // Intentionally initialize once per viewBox change; initialViewport/initialZoom are mount-sync seeds
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewBox]);

  // React to external focusTargetPoint updates (e.g. 2.5D sync or deep-link focus)
  useEffect(() => {
    if (!focusTargetPoint) {
      lastFocusTargetRef.current = null;
      return;
    }
    const prev = lastFocusTargetRef.current;
    if (
      prev &&
      Math.abs(prev.x - focusTargetPoint.x) < 1e-2 &&
      Math.abs(prev.y - focusTargetPoint.y) < 1e-2
    ) {
      return;
    }
    lastFocusTargetRef.current = focusTargetPoint;
    const targetZoom = Math.max(transformRef.current.k, 1.7);
    applyTransform(makeCenterTransform(focusTargetPoint, targetZoom), true);
  }, [focusTargetPoint, applyTransform, makeCenterTransform]);

  // Camera action helpers shared by imperative handle and keyboard controls
  const fitToFloor = useCallback(
    (animate = true) => {
      applyTransform(zoomIdentity, animate);
    },
    [applyTransform],
  );

  const zoomBy = useCallback(
    (factor: number, animate = true) => {
      const currentState = transformToViewportState(transformRef.current);
      const nextZoom = clamp(currentState.zoom * factor, MIN_ZOOM_SCALE, MAX_ZOOM_SCALE);
      applyTransform(makeCenterTransform(currentState.center, nextZoom), animate);
    },
    [applyTransform, makeCenterTransform, transformToViewportState],
  );

  const panByFraction = useCallback(
    (dxFraction: number, dyFraction: number, animate = false) => {
      const currentState = transformToViewportState(transformRef.current);
      const vb = viewBoxRef.current;
      const visibleW = vb.width / currentState.zoom;
      const visibleH = vb.height / currentState.zoom;
      const nextCenter: Point2D = {
        x: clamp(
          currentState.center.x + dxFraction * visibleW,
          vb.minX - vb.width * 0.2,
          vb.minX + vb.width * 1.2,
        ),
        y: clamp(
          currentState.center.y + dyFraction * visibleH,
          vb.minY - vb.height * 0.2,
          vb.minY + vb.height * 1.2,
        ),
      };
      applyTransform(makeCenterTransform(nextCenter, currentState.zoom), animate);
    },
    [applyTransform, makeCenterTransform, transformToViewportState],
  );

  const resolveEffectiveFocusViewBox = useCallback(
    (options?: FocusCameraOptions): ViewBoxRect => {
      const vb = viewBoxRef.current;
      const svgEl = svgRef.current;
      const svgRect =
        svgEl && typeof svgEl.getBoundingClientRect === 'function'
          ? svgEl.getBoundingClientRect()
          : null;
      const hasDomSize = Boolean(svgRect && svgRect.width > 0 && svgRect.height > 0);

      const explicitPx = options?.safeInsetsPx ?? safeInsetsPx;
      if (explicitPx && hasDomSize && svgRect) {
        return computePixelSafeViewBox(vb, svgRect.width, svgRect.height, explicitPx);
      }

      const explicitFrac = options?.safeInsets ?? safeInsets;
      if (explicitFrac) {
        return computeSafeViewBox(vb, explicitFrac);
      }

      if (hasDomSize && svgRect) {
        const autoPx = measureAutoHudSafeInsetsPx(svgEl);
        if (autoPx) {
          return computePixelSafeViewBox(vb, svgRect.width, svgRect.height, autoPx);
        }
      }

      return vb;
    },
    [safeInsets, safeInsetsPx],
  );

  const focusBounds = useCallback(
    (
      bbox: BoundingBox2D,
      paddingRatio = 0.22,
      animate = true,
      options?: FocusCameraOptions,
    ) => {
      const targetViewBox = resolveEffectiveFocusViewBox(options);
      const fit = computeFitBoundsTransform(
        bbox,
        targetViewBox,
        paddingRatio,
        MIN_ZOOM_SCALE,
        options?.maxZoom ?? MAX_ZOOM_SCALE,
      );
      const target = zoomIdentity.translate(fit.tx, fit.ty).scale(fit.k);
      applyTransform(target, animate);
    },
    [applyTransform, resolveEffectiveFocusViewBox],
  );

  const focusRoom = useCallback(
    (roomId: string, animate = true, options?: FocusCameraOptions) => {
      const room = roomById.get(roomId);
      if (!room) return;
      const bbox = computeBoundingBox(room.polygon);
      const targetViewBox = resolveEffectiveFocusViewBox(options);
      const fit = computeFitBoundsTransform(
        bbox,
        targetViewBox,
        0.28,
        MIN_ZOOM_SCALE,
        options?.maxZoom ?? 3.2,
      );
      const target = zoomIdentity.translate(fit.tx, fit.ty).scale(fit.k);
      applyTransform(target, animate);
    },
    [applyTransform, resolveEffectiveFocusViewBox, roomById],
  );

  const focusPoi = useCallback(
    (poiId: string, animate = true, options?: FocusCameraOptions) => {
      const poi = poiById.get(poiId);
      if (!poi) return;
      if (poi.linkedRoomId && roomById.has(poi.linkedRoomId)) {
        focusRoom(poi.linkedRoomId, animate, options);
        return;
      }
      const targetZoom = clamp(
        Math.max(transformRef.current.k, 2.0),
        MIN_ZOOM_SCALE,
        options?.maxZoom ?? MAX_ZOOM_SCALE,
      );
      const targetViewBox = resolveEffectiveFocusViewBox(options);
      const target = zoomIdentity
        .translate(targetViewBox.centerX, targetViewBox.centerY)
        .scale(targetZoom)
        .translate(-poi.position.x, -poi.position.y);
      applyTransform(target, animate);
    },
    [applyTransform, focusRoom, poiById, resolveEffectiveFocusViewBox, roomById],
  );

  const focusPoint = useCallback(
    (point: Point2D, targetZoom?: number, animate = true) => {
      const nextZoom =
        targetZoom !== undefined ? targetZoom : Math.max(transformRef.current.k, 1.8);
      applyTransform(makeCenterTransform(point, nextZoom), animate);
    },
    [applyTransform, makeCenterTransform],
  );

  useImperativeHandle(
    ref,
    () => ({
      zoomIn: (factor = KEYBOARD_ZOOM_IN_FACTOR, animate = true) =>
        zoomBy(factor, animate),
      zoomOut: (factor = KEYBOARD_ZOOM_OUT_FACTOR, animate = true) =>
        zoomBy(factor, animate),
      zoomBy,
      fitToFloor,
      resetView: fitToFloor,
      focusRoom,
      focusPoi,
      focusBounds,
      focusPoint,
      getViewportState: () => transformToViewportState(transformRef.current),
    }),
    [
      zoomBy,
      fitToFloor,
      focusRoom,
      focusPoi,
      focusBounds,
      focusPoint,
      transformToViewportState,
    ],
  );

  const handleClearSelection = useCallback(() => {
    setKeyboardFocusedRoomId(null);
    onSelectRoom?.(null);
    onSelectPoi?.(null, null);
    setLiveAnnouncement('Đã bỏ chọn phòng và tiện ích');
  }, [onSelectPoi, onSelectRoom]);

  const handleBackgroundClick = useCallback(
    (event: ReactMouseEvent<SVGSVGElement>) => {
      if (event.target === svgRef.current || (event.target as Element).getAttribute('data-bg-surface') === 'true') {
        handleClearSelection();
      }
    },
    [handleClearSelection],
  );

  const handleSelectRoomEntity = useCallback(
    (room: SpatialRoom) => {
      setActiveRovingRoomId(room.id);
      onSelectRoom?.(room.id);
      setLiveAnnouncement(`Đã chọn ${buildRoomAriaLabel(room, zoneById)}`);
    },
    [onSelectRoom, zoneById],
  );

  const handleSelectPoiEntity = useCallback(
    (poi: PointOfInterest) => {
      if (onSelectPoi) {
        onSelectPoi(poi.id, poi.linkedRoomId ?? null);
      } else if (poi.linkedRoomId && onSelectRoom) {
        onSelectRoom(poi.linkedRoomId);
      }
      setLiveAnnouncement(`Đã chọn ${poi.nameVi}`);
    },
    [onSelectPoi, onSelectRoom],
  );

  // Viewport-level keyboard navigation (+, =, -, 0, Home, Arrow pan, Enter/Space on focused room, Escape)
  const handleSvgKeyDown = useCallback(
    (event: ReactKeyboardEvent<SVGSVGElement>) => {
      const target = event.target as Element;
      const isViewportTarget = target === svgRef.current;

      if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        zoomBy(KEYBOARD_ZOOM_IN_FACTOR, false);
        return;
      }
      if (event.key === '-' || event.key === '_') {
        event.preventDefault();
        zoomBy(KEYBOARD_ZOOM_OUT_FACTOR, false);
        return;
      }
      if (event.key === '0' || event.key === 'Home') {
        event.preventDefault();
        fitToFloor(false);
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        handleClearSelection();
        svgRef.current?.focus();
        return;
      }

      if (!isViewportTarget) return;

      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        panByFraction(-KEYBOARD_PAN_FRACTION, 0, false);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        panByFraction(KEYBOARD_PAN_FRACTION, 0, false);
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        panByFraction(0, -KEYBOARD_PAN_FRACTION, false);
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        panByFraction(0, KEYBOARD_PAN_FRACTION, false);
      } else if (event.key === 'Enter') {
        if (keyboardFocusedRoomId) {
          const room = roomById.get(keyboardFocusedRoomId);
          if (room) {
            event.preventDefault();
            handleSelectRoomEntity(room);
          }
        }
      } else if (event.key === ' ') {
        if (keyboardFocusedRoomId) {
          event.preventDefault();
          spaceKeyTargetRef.current = `room:${keyboardFocusedRoomId}`;
        }
      }
    },
    [
      fitToFloor,
      handleClearSelection,
      handleSelectRoomEntity,
      keyboardFocusedRoomId,
      panByFraction,
      roomById,
      zoomBy,
    ],
  );

  const handleSvgKeyUp = useCallback(
    (event: ReactKeyboardEvent<SVGSVGElement>) => {
      if (event.key === ' ' && spaceKeyTargetRef.current?.startsWith('room:')) {
        const roomId = spaceKeyTargetRef.current.slice('room:'.length);
        spaceKeyTargetRef.current = null;
        if (event.target === svgRef.current) {
          const room = roomById.get(roomId);
          if (room) {
            handleSelectRoomEntity(room);
          }
        }
      }
    },
    [handleSelectRoomEntity, roomById],
  );

  const handleRoomKeyDown = useCallback(
    (room: SpatialRoom, event: ReactKeyboardEvent<SVGPolygonElement>) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        event.stopPropagation();
        handleSelectRoomEntity(room);
        return;
      }
      if (event.key === ' ') {
        event.preventDefault();
        event.stopPropagation();
        spaceKeyTargetRef.current = `room:${room.id}`;
        return;
      }
      if (
        event.key === 'ArrowUp' ||
        event.key === 'ArrowDown' ||
        event.key === 'ArrowLeft' ||
        event.key === 'ArrowRight'
      ) {
        event.preventDefault();
        event.stopPropagation();
        const neighbor = findSpatialNeighborRoom(room, navigableRooms, event.key);
        if (neighbor) {
          setActiveRovingRoomId(neighbor.id);
          setKeyboardFocusedRoomId(neighbor.id);
          roomElementsRef.current.get(neighbor.id)?.focus();
        }
      }
    },
    [handleSelectRoomEntity, navigableRooms],
  );

  const handleRoomKeyUp = useCallback(
    (room: SpatialRoom, event: ReactKeyboardEvent<SVGPolygonElement>) => {
      if (event.key === ' ' && spaceKeyTargetRef.current === `room:${room.id}`) {
        event.preventDefault();
        event.stopPropagation();
        spaceKeyTargetRef.current = null;
        handleSelectRoomEntity(room);
      }
    },
    [handleSelectRoomEntity],
  );

  const handlePoiKeyDown = useCallback(
    (
      poiKey: string,
      poi: PointOfInterest,
      markerIdxInList: number,
      event: ReactKeyboardEvent<SVGGElement>,
    ) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        event.stopPropagation();
        handleSelectPoiEntity(poi);
        return;
      }
      if (event.key === ' ') {
        event.preventDefault();
        event.stopPropagation();
        spaceKeyTargetRef.current = `poi:${poiKey}`;
        return;
      }
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
        event.preventDefault();
        event.stopPropagation();
        if (visiblePoiMarkers.length > 0) {
          const next = visiblePoiMarkers[(markerIdxInList + 1) % visiblePoiMarkers.length];
          setActiveRovingPoiKey(next.key);
          poiElementsRef.current.get(next.key)?.focus();
        }
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        event.preventDefault();
        event.stopPropagation();
        if (visiblePoiMarkers.length > 0) {
          const prev =
            visiblePoiMarkers[
              (markerIdxInList - 1 + visiblePoiMarkers.length) % visiblePoiMarkers.length
            ];
          setActiveRovingPoiKey(prev.key);
          poiElementsRef.current.get(prev.key)?.focus();
        }
      }
    },
    [handleSelectPoiEntity, visiblePoiMarkers],
  );

  const handlePoiKeyUp = useCallback(
    (poiKey: string, poi: PointOfInterest, event: ReactKeyboardEvent<SVGGElement>) => {
      if (event.key === ' ' && spaceKeyTargetRef.current === `poi:${poiKey}`) {
        event.preventDefault();
        event.stopPropagation();
        spaceKeyTargetRef.current = null;
        handleSelectPoiEntity(poi);
      }
    },
    [handleSelectPoiEntity],
  );

  const poiScale = clamp(1 / Math.pow(currentZoom, 0.42), 0.56, 1.28);
  const zonePalette =
    themeMode === 'dark' ? ZONE_TINT_PALETTE_DARK : ZONE_TINT_PALETTE_LIGHT;

  const containerStyle = useMemo(
    () =>
      ({
        backgroundColor: tokens.map.background,
        '--kgn-2d-focus-ring': tokens.brand.selected,
      }) as CSSProperties,
    [tokens.brand.selected, tokens.map.background],
  );

  const computedAriaLabel =
    ariaLabel ??
    `Bản đồ 2D ${dataset.campus.shortNameVi} ${dataset.floor.labelVi}. Dùng phím cộng trừ để phóng to thu nhỏ, phím mũi tên để di chuyển, phím 0 để căn chỉnh toàn tầng, phím Tab để duyệt phòng.`;

  return (
    <div
      className={`kgn-map-2d${className ? ` ${className}` : ''}`}
      data-testid="keangnam-2d-renderer"
      data-theme-mode={themeMode}
      data-zoom={currentZoom.toFixed(2)}
      style={containerStyle}
    >
      <svg
        ref={svgRef}
        className="kgn-map-2d-svg"
        viewBox={`${viewBox.minX} ${viewBox.minY} ${viewBox.width} ${viewBox.height}`}
        preserveAspectRatio="xMidYMid meet"
        tabIndex={0}
        role="application"
        aria-roledescription="Bản đồ tương tác 2D"
        aria-label={computedAriaLabel}
        onClick={handleBackgroundClick}
        onKeyDown={handleSvgKeyDown}
        onKeyUp={handleSvgKeyUp}
      >
        <defs>
          {/* Subtle architectural floor slab elevation shadow */}
          <filter
            id={floorShadowFilterId}
            x="-6%"
            y="-6%"
            width="112%"
            height="112%"
          >
            <feOffset dx="0" dy="22" in="SourceAlpha" result="offsetAlpha" />
            <feGaussianBlur stdDeviation="28" in="offsetAlpha" result="blurred" />
            <feFlood
              floodColor={themeMode === 'dark' ? '#000000' : '#0F172A'}
              floodOpacity={themeMode === 'dark' ? 0.42 : 0.09}
              result="shadowColor"
            />
            <feComposite in="shadowColor" in2="blurred" operator="in" result="dropShadow" />
            <feMerge>
              <feMergeNode in="dropShadow" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          {/* Clean architectural diagonal hatch pattern for unmapped_area blocks */}
          <pattern
            id={unmappedHatchId}
            width="44"
            height="44"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(-45)"
          >
            <rect width="44" height="44" fill={tokens.map.unknownCoreFill} />
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="44"
              stroke={tokens.map.unknownCoreHatch}
              strokeWidth="12"
            />
          </pattern>

          {/* Subtle muted structural hatch for building_core service shafts */}
          <pattern
            id={coreHatchId}
            width="56"
            height="56"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <rect width="56" height="56" fill={tokens.map.unknownCoreFill} />
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="56"
              stroke={tokens.map.unknownCoreHatch}
              strokeWidth="5"
              strokeOpacity="0.65"
            />
          </pattern>
        </defs>

        {/* Pan/Zoom Transform Root — strictly contains all 11 ordered architectural layers */}
        <g ref={viewportGroupRef} data-viewport-root="true">
          {/* LAYER 1: Base floor slab footprint (Verifier MINOR-1 seamless vestibule coverage) */}
          <g data-layer="1-floor-outline">
            <polygon
              points={pointsToSvgPoints(dataset.floor.polygon)}
              fill={tokens.map.floorFill}
              stroke={tokens.map.floorStroke}
              strokeWidth={18}
              strokeLinejoin="round"
              filter={`url(#${floorShadowFilterId})`}
              data-bg-surface="true"
            />
          </g>

          {/* LAYER 2: Subtle non-saturated zone regions & gentle zone watermarks */}
          <g data-layer="2-zone-polygons" pointerEvents="none">
            {dataset.zones.map((zone) => {
              const tint = zonePalette[zone.id];
              return (
                <g key={zone.id} data-zone-id={zone.id}>
                  <polygon
                    points={pointsToSvgPoints(zone.polygon)}
                    fill={tint}
                    fillOpacity={themeMode === 'dark' ? 0.045 : 0.028}
                    stroke={tint}
                    strokeOpacity={themeMode === 'dark' ? 0.16 : 0.12}
                    strokeWidth={8}
                    strokeDasharray="36 28"
                  />
                  <text
                    x={zone.labelPosition.x}
                    y={zone.labelPosition.y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill={tint}
                    fillOpacity={themeMode === 'dark' ? 0.08 : 0.06}
                    fontSize={420}
                    fontWeight={800}
                    className="kgn-map-2d-label-text"
                    aria-hidden="true"
                  >
                    {zone.code}
                  </text>
                </g>
              );
            })}
          </g>

          {/* LAYER 3: All room surfaces (coded_room, functional_space, unmapped_area, building_core) + decorativeArcs */}
          <g data-layer="3-room-surfaces">
            {dataset.rooms.map((room) => {
              const isSelected = selectedRoomId === room.id;
              const isRovingActive = defaultRovingRoomId === room.id;
              const catToken = tokens.categories[room.category];
              let fill: string;
              let stroke: string;

              if (room.kind === 'unmapped_area') {
                fill = `url(#${unmappedHatchId})`;
                stroke = tokens.map.roomStroke;
              } else if (room.kind === 'building_core') {
                fill = `url(#${coreHatchId})`;
                stroke = tokens.map.wallStroke;
              } else {
                fill = catToken?.fill ?? tokens.map.roomDefaultFill;
                stroke = catToken?.stroke ?? tokens.map.roomStroke;
              }

              return (
                <polygon
                  key={room.id}
                  ref={(el) => {
                    if (el) {
                      roomElementsRef.current.set(room.id, el);
                    } else {
                      roomElementsRef.current.delete(room.id);
                    }
                  }}
                  points={pointsToSvgPoints(room.polygon)}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={6}
                  strokeLinejoin="miter"
                  className="kgn-map-2d-room"
                  role="button"
                  tabIndex={isRovingActive ? 0 : -1}
                  aria-label={buildRoomAriaLabel(room, zoneById)}
                  aria-pressed={isSelected}
                  data-room-id={room.id}
                  data-room-kind={room.kind}
                  data-room-code={room.roomCode ?? undefined}
                  data-room-category={room.category}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSelectRoomEntity(room);
                  }}
                  onPointerEnter={() => {
                    if (controlledHoveredRoomId === undefined) {
                      setInternalHoveredRoomId(room.id);
                    }
                    onHoverRoom?.(room.id);
                  }}
                  onPointerLeave={() => {
                    if (controlledHoveredRoomId === undefined) {
                      setInternalHoveredRoomId((prev) => (prev === room.id ? null : prev));
                    }
                    onHoverRoom?.(null);
                  }}
                  onFocus={() => {
                    setActiveRovingRoomId(room.id);
                    setKeyboardFocusedRoomId(room.id);
                    onHoverRoom?.(room.id);
                  }}
                  onBlur={() => {
                    setKeyboardFocusedRoomId((prev) => (prev === room.id ? null : prev));
                    onHoverRoom?.(null);
                  }}
                  onKeyDown={(e) => handleRoomKeyDown(room, e)}
                  onKeyUp={(e) => handleRoomKeyUp(room, e)}
                />
              );
            })}

            {/* Decorative architectural room arcs (e.g. A07 curved auditorium seating tiers) */}
            {dataset.rooms.map((room) =>
              room.decorativeArcs && room.decorativeArcs.length > 0 ? (
                <g
                  key={`arcs-${room.id}`}
                  data-room-arcs={room.id}
                  pointerEvents="none"
                  aria-hidden="true"
                >
                  {room.decorativeArcs.map((arc) => (
                    <polyline
                      key={arc.id}
                      points={pointsToSvgPoints(arc.points)}
                      fill="none"
                      stroke={
                        tokens.categories[room.category]?.stroke ?? tokens.map.wallStroke
                      }
                      strokeWidth={7}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeOpacity={0.72}
                      data-decorative-arc-id={arc.id}
                      data-arc-kind={arc.kind ?? 'architectural'}
                    />
                  ))}
                </g>
              ) : null,
            )}
          </g>

          {/* LAYER 4: Architectural walls & structural columns */}
          <g data-layer="4-walls-columns" pointerEvents="none" aria-hidden="true">
            {orderedWalls.partitions.map((wall) => (
              <polyline
                key={wall.id}
                points={pointsToSvgPoints(wall.points)}
                fill="none"
                stroke={tokens.map.wallStroke}
                strokeWidth={Math.max(10, wall.thickness)}
                strokeLinecap="round"
                strokeLinejoin="round"
                data-wall-id={wall.id}
                data-wall-kind="partition"
              />
            ))}

            {orderedWalls.dashedPartitions.map((wall) => (
              <polyline
                key={wall.id}
                points={pointsToSvgPoints(wall.points)}
                fill="none"
                stroke={tokens.map.wallExteriorStroke}
                strokeWidth={Math.max(10, wall.thickness)}
                strokeDasharray="36 24"
                strokeLinecap="butt"
                data-wall-id={wall.id}
                data-wall-kind="dashed_partition"
              />
            ))}

            {orderedWalls.cores.map((wall) => (
              <polyline
                key={wall.id}
                points={pointsToSvgPoints(wall.points)}
                fill="none"
                stroke={tokens.map.wallExteriorStroke}
                strokeWidth={Math.max(14, wall.thickness)}
                strokeOpacity={0.85}
                strokeLinecap="square"
                strokeLinejoin="miter"
                data-wall-id={wall.id}
                data-wall-kind="core"
              />
            ))}

            {orderedWalls.exteriors.map((wall) => (
              <polyline
                key={wall.id}
                points={pointsToSvgPoints(wall.points)}
                fill="none"
                stroke={tokens.map.wallExteriorStroke}
                strokeWidth={Math.max(20, wall.thickness)}
                strokeLinecap="square"
                strokeLinejoin="miter"
                data-wall-id={wall.id}
                data-wall-kind="exterior"
              />
            ))}

            {orderedWalls.columns.map((wall) => (
              <polygon
                key={wall.id}
                points={pointsToSvgPoints(wall.polygon ?? wall.points)}
                fill={tokens.map.wallExteriorStroke}
                stroke={tokens.map.floorFill}
                strokeWidth={4}
                data-wall-id={wall.id}
                data-wall-kind="column"
              />
            ))}
          </g>

          {/* LAYER 5: Architectural door thresholds & portal cues (including 4MF car park portal) */}
          <g data-layer="5-doors" pointerEvents="none" aria-hidden="true">
            {doorGeometries.map(({ door, geo }) => {
              const tickHalf = door.kind === 'portal' ? 16 : 12;
              const isPortal = door.kind === 'portal' || door.kind === 'open_threshold';
              const isDouble = door.kind === 'double' || door.kind === 'corridor_double';

              return (
                <g
                  key={door.id}
                  data-door-id={door.id}
                  data-door-kind={door.kind}
                  data-door-portal={geo.is4MFPortal ? '4mf' : undefined}
                >
                  {/* Clean floor-colored opening break through wall stroke */}
                  <line
                    x1={geo.start.x}
                    y1={geo.start.y}
                    x2={geo.end.x}
                    y2={geo.end.y}
                    stroke={tokens.map.floorFill}
                    strokeWidth={24}
                    strokeLinecap="butt"
                  />

                  {/* Crisp architectural threshold bar */}
                  <line
                    x1={geo.start.x}
                    y1={geo.start.y}
                    x2={geo.end.x}
                    y2={geo.end.y}
                    stroke={tokens.map.doorStroke}
                    strokeWidth={isPortal ? 9 : 7}
                    strokeDasharray={isPortal ? '22 14' : undefined}
                    strokeOpacity={isPortal ? 0.92 : 0.85}
                    strokeLinecap="round"
                  />

                  {/* Jamb end-ticks */}
                  <line
                    x1={geo.start.x - geo.normX * tickHalf}
                    y1={geo.start.y - geo.normY * tickHalf}
                    x2={geo.start.x + geo.normX * tickHalf}
                    y2={geo.start.y + geo.normY * tickHalf}
                    stroke={tokens.map.doorStroke}
                    strokeWidth={6}
                    strokeLinecap="round"
                  />
                  <line
                    x1={geo.end.x - geo.normX * tickHalf}
                    y1={geo.end.y - geo.normY * tickHalf}
                    x2={geo.end.x + geo.normX * tickHalf}
                    y2={geo.end.y + geo.normY * tickHalf}
                    stroke={tokens.map.doorStroke}
                    strokeWidth={6}
                    strokeLinecap="round"
                  />

                  {/* Center leaf meeting tick for double doors */}
                  {isDouble && (
                    <line
                      x1={geo.mid.x - geo.normX * 8}
                      y1={geo.mid.y - geo.normY * 8}
                      x2={geo.mid.x + geo.normX * 8}
                      y2={geo.mid.y + geo.normY * 8}
                      stroke={tokens.map.doorStroke}
                      strokeWidth={5}
                      strokeLinecap="round"
                    />
                  )}

                  {/* Architectural ingress chevron indicator for 4MF car park entry */}
                  {geo.is4MFPortal && (
                    <g
                      transform={`translate(${geo.mid.x}, ${geo.mid.y})`}
                      fill="none"
                      stroke={tokens.brand.primary}
                      strokeWidth={9}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M 24 -22 L 2 0 L 24 22" />
                    </g>
                  )}
                </g>
              );
            })}
          </g>

          {/* LAYER 6: Translucent circulation corridor tint & subtle architectural centerline hint */}
          <g data-layer="6-corridors" pointerEvents="none" aria-hidden="true">
            {dataset.corridors.map((corridor) => (
              <g
                key={corridor.id}
                data-corridor-id={corridor.id}
                data-corridor-kind={corridor.kind}
              >
                {corridor.polygon && corridor.polygon.length >= 3 && (
                  <polygon
                    points={pointsToSvgPoints(corridor.polygon)}
                    fill={tokens.map.corridorFill}
                    fillOpacity={themeMode === 'dark' ? 0.36 : 0.42}
                    stroke="none"
                  />
                )}
                {corridor.centerline.length >= 2 && (
                  <polyline
                    points={pointsToSvgPoints(corridor.centerline)}
                    fill="none"
                    stroke={tokens.map.wallStroke}
                    strokeWidth={5}
                    strokeDasharray="24 30"
                    strokeOpacity={themeMode === 'dark' ? 0.24 : 0.32}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
              </g>
            ))}
          </g>

          {/* LAYER 7: Semantic Zoom & Non-Overlapping Responsive Label Engine */}
          <g data-layer="7-room-labels" pointerEvents="none" aria-hidden="true">
            {computedLabels.map((item) => {
              const isSelected = Boolean(item.roomId && item.roomId === selectedRoomId);
              const isHighlighted = Boolean(
                item.roomId && highlightedRoomSet.has(item.roomId),
              );
              const hasSecondary = Boolean(item.secondaryText && item.secondaryFontSize);
              const lineOffset =
                hasSecondary && item.secondaryFontSize
                  ? (item.primaryFontSize + item.secondaryFontSize * 1.1) * 0.28
                  : 0;
              const primaryY = hasSecondary ? item.y - lineOffset : item.y;
              const secondaryY =
                hasSecondary && item.secondaryFontSize
                  ? item.y + item.primaryFontSize * 0.42 + item.secondaryFontSize * 0.22
                  : item.y;

              const primaryFill =
                item.kind === 'zone'
                  ? tokens.brand.deep === '#064E3B' && themeMode === 'dark'
                    ? tokens.brand.softText
                    : tokens.brand.deep
                  : isSelected
                    ? tokens.brand.deep === '#064E3B' && themeMode === 'dark'
                      ? tokens.brand.softText
                      : tokens.brand.deep
                    : isHighlighted
                      ? tokens.brand.primary
                      : tokens.map.labelPrimary;

              const haloStrokeWidth = Math.max(
                8,
                Math.round(item.primaryFontSize * 0.24),
              );

              return (
                <g
                  key={item.id}
                  data-label-id={item.id}
                  data-label-kind={item.kind}
                  data-room-id={item.roomId}
                  data-zone-id={item.zoneId}
                  data-zoom-tier={item.tier}
                >
                  <text
                    x={item.x}
                    y={primaryY}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill={primaryFill}
                    stroke={tokens.map.labelHalo}
                    strokeWidth={haloStrokeWidth}
                    strokeLinejoin="round"
                    paintOrder="stroke"
                    fontSize={item.primaryFontSize}
                    fontWeight={
                      item.kind === 'zone'
                        ? 800
                        : item.kind === 'landmark' || isSelected
                          ? 700
                          : 600
                    }
                    letterSpacing={item.kind === 'zone' ? '0.04em' : '0.01em'}
                    className="kgn-map-2d-label-text"
                  >
                    {item.primaryText}
                  </text>

                  {hasSecondary && item.secondaryText && item.secondaryFontSize && (
                    <text
                      x={item.x}
                      y={secondaryY}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill={tokens.map.labelMuted}
                      stroke={tokens.map.labelHalo}
                      strokeWidth={Math.max(6, Math.round(item.secondaryFontSize * 0.24))}
                      strokeLinejoin="round"
                      paintOrder="stroke"
                      fontSize={item.secondaryFontSize}
                      fontWeight={500}
                      className="kgn-map-2d-label-text"
                    >
                      {item.secondaryText}
                    </text>
                  )}
                </g>
              );
            })}
          </g>

          {/* LAYER 8: Crisp architectural vector POI markers (including dual markers for Restrooms AB) */}
          <g data-layer="8-poi-icons">
            {visiblePoiMarkers.map((entry, idxInList) => {
              const { key, poi, position, markerIndex, markerCount } = entry;
              const accent = getPoiAccentColor(poi, tokens);
              const isSelected =
                selectedPoiId === poi.id ||
                Boolean(poi.linkedRoomId && selectedRoomId === poi.linkedRoomId);
              const isRovingActive = defaultRovingPoiKey === key;
              const poiAriaLabel =
                markerCount > 1
                  ? `${poi.nameVi} (${markerIndex + 1}/${markerCount})`
                  : poi.nameVi;

              return (
                <g
                  key={key}
                  ref={(el) => {
                    if (el) {
                      poiElementsRef.current.set(key, el);
                    } else {
                      poiElementsRef.current.delete(key);
                    }
                  }}
                  transform={`translate(${position.x}, ${position.y}) scale(${poiScale})`}
                  className="kgn-map-2d-poi"
                  role="button"
                  tabIndex={isRovingActive ? 0 : -1}
                  aria-label={poiAriaLabel}
                  aria-pressed={isSelected}
                  data-poi-id={poi.id}
                  data-poi-category={poi.category}
                  data-poi-permanent={poi.isPermanent ? 'true' : 'false'}
                  data-marker-index={markerIndex}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSelectPoiEntity(poi);
                  }}
                  onFocus={() => setActiveRovingPoiKey(key)}
                  onKeyDown={(e) => handlePoiKeyDown(key, poi, idxInList, e)}
                  onKeyUp={(e) => handlePoiKeyUp(key, poi, e)}
                >
                  {/* Selected highlight ring */}
                  {isSelected && (
                    <circle
                      cx={0}
                      cy={0}
                      r={74}
                      fill={tokens.brand.selected}
                      fillOpacity={0.22}
                      stroke={tokens.brand.selected}
                      strokeWidth={9}
                    />
                  )}
                  {/* Crisp architectural circular marker disc */}
                  <circle
                    className="kgn-map-2d-poi-ring"
                    cx={0}
                    cy={0}
                    r={54}
                    fill={tokens.map.poiMarkerBg}
                    stroke={isSelected ? tokens.brand.selected : accent}
                    strokeWidth={10}
                  />
                  {/* Scaled crisp vector glyph */}
                  <g transform="scale(2.4)">
                    <PoiVectorGlyph category={poi.category} stroke={accent} />
                  </g>
                </g>
              );
            })}
          </g>

          {/* LAYER 9: Active Indoor Navigation Route (halo, emerald dashed flowing path, chevrons, green origin & red destination pin) */}
          <g data-layer="9-route-layer" pointerEvents="none" aria-hidden="true">
            {activeRoute && activeRoute.points.length >= 2 && (
              <g
                data-route-active="true"
                data-route-verification={activeRoute.verificationStatus}
              >
                {/* Contrast under-halo */}
                <path
                  d={pointsToSvgPath(activeRoute.points, false)}
                  fill="none"
                  stroke={tokens.map.navigationRouteHalo}
                  strokeWidth={54}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeOpacity={0.94}
                  data-route-halo="true"
                />

                {/* Primary emerald-green dashed route vector path (matches CS2 wayfinding style) */}
                <path
                  d={pointsToSvgPath(activeRoute.points, false)}
                  fill="none"
                  stroke={tokens.map.navigationRoute}
                  strokeWidth={28}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray="66 46"
                  className="kgn-route-path-flow"
                  data-route-path="true"
                />

                {/* Directional flow chevrons with halo backing for crisp contrast over dashes or gaps */}
                {routeChevrons.map((chev, idx) => (
                  <g
                    key={`chev-${idx}`}
                    transform={`translate(${chev.x}, ${chev.y}) rotate(${chev.angleDeg})`}
                    data-route-chevron="true"
                  >
                    <path
                      d="M -16 -13 L 10 0 L -16 13"
                      fill="none"
                      stroke={tokens.map.navigationRouteHalo}
                      strokeWidth={18}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M -16 -13 L 10 0 L -16 13"
                      fill="none"
                      stroke={tokens.map.navigationStartMarker}
                      strokeWidth={8}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </g>
                ))}

                {/* Origin pin (concentric emerald marker matching CS2) */}
                <g
                  transform={`translate(${activeRoute.points[0].x}, ${activeRoute.points[0].y})`}
                  data-route-marker="origin"
                >
                  <circle
                    cx={0}
                    cy={0}
                    r={64}
                    fill={tokens.map.navigationRoute}
                    fillOpacity={0.2}
                    stroke={tokens.map.navigationRoute}
                    strokeWidth={10}
                  />
                  <circle
                    cx={0}
                    cy={0}
                    r={40}
                    fill={tokens.map.navigationRouteHalo}
                    fillOpacity={0.98}
                  />
                  <circle
                    cx={0}
                    cy={0}
                    r={26}
                    fill={tokens.map.navigationStartMarker}
                  />
                </g>

                {/* Vivid red destination target marker & teardrop map pin */}
                <g
                  transform={`translate(${activeRoute.points[activeRoute.points.length - 1].x}, ${activeRoute.points[activeRoute.points.length - 1].y})`}
                  data-route-marker="destination"
                >
                  <circle
                    className="kgn-route-dest-pulse"
                    cx={0}
                    cy={0}
                    r={82}
                    fill={tokens.map.navigationEndMarker}
                  />
                  <ellipse
                    cx={0}
                    cy={8}
                    rx={38}
                    ry={15}
                    fill="rgba(15, 23, 42, 0.22)"
                  />
                  <circle
                    cx={0}
                    cy={0}
                    r={44}
                    fill={tokens.map.navigationRouteHalo}
                    fillOpacity={0.96}
                  />
                  <circle
                    cx={0}
                    cy={0}
                    r={28}
                    fill={tokens.map.navigationEndMarker}
                  />
                  <path
                    d="M 0 0 C -18 -54 -62 -82 -62 -128 A 62 62 0 1 1 62 -128 C 62 -82 18 -54 0 0 Z"
                    fill={tokens.map.navigationEndMarker}
                    stroke={tokens.map.navigationRouteHalo}
                    strokeWidth={12}
                    strokeLinejoin="round"
                    data-route-dest-pin="true"
                  />
                  <circle cx={0} cy={-128} r={22} fill="#FFFFFF" />
                </g>
              </g>
            )}
          </g>

          {/* LAYER 10: Depth-aware Selection, Multi-Room Highlight & Hover Overlays */}
          <g data-layer="10-selection-hover" pointerEvents="none" aria-hidden="true">
            {/* Multi-room search / logical group highlights (e.g. A05 -> A05-1 & A05-2) */}
            {highlightedRoomIds.map((rid) => {
              if (rid === selectedRoomId) return null;
              const room = roomById.get(rid);
              if (!room) return null;
              return (
                <polygon
                  key={`hl-${rid}`}
                  points={pointsToSvgPoints(room.polygon)}
                  fill={tokens.brand.selected}
                  fillOpacity={themeMode === 'dark' ? 0.24 : 0.16}
                  stroke={tokens.brand.primary}
                  strokeWidth={22}
                  strokeLinejoin="round"
                  data-highlight-room-id={rid}
                />
              );
            })}

            {/* Hover overlay */}
            {effectiveHoveredRoomId &&
              effectiveHoveredRoomId !== selectedRoomId &&
              roomById.has(effectiveHoveredRoomId) && (
                <polygon
                  points={pointsToSvgPoints(
                    roomById.get(effectiveHoveredRoomId)!.polygon,
                  )}
                  fill={tokens.map.roomHoverFill}
                  fillOpacity={themeMode === 'dark' ? 0.42 : 0.36}
                  stroke={tokens.brand.primary}
                  strokeWidth={18}
                  strokeLinejoin="round"
                  data-hover-room-id={effectiveHoveredRoomId}
                />
              )}

            {/* Selected room crisp double-contour highlight */}
            {selectedRoomId && roomById.has(selectedRoomId) && (
              <g data-selected-room-id={selectedRoomId}>
                <polygon
                  points={pointsToSvgPoints(roomById.get(selectedRoomId)!.polygon)}
                  fill={tokens.map.roomSelectedFill}
                  fillOpacity={themeMode === 'dark' ? 0.26 : 0.2}
                  stroke={tokens.map.roomSelectedFill}
                  strokeWidth={36}
                  strokeOpacity={0.28}
                  strokeLinejoin="round"
                />
                <polygon
                  points={pointsToSvgPoints(roomById.get(selectedRoomId)!.polygon)}
                  fill="none"
                  stroke={tokens.map.roomSelectedStroke}
                  strokeWidth={22}
                  strokeLinejoin="round"
                />
              </g>
            )}

            {/* Keyboard focus indicator ring */}
            {keyboardFocusedRoomId && roomById.has(keyboardFocusedRoomId) && (
              <polygon
                points={pointsToSvgPoints(roomById.get(keyboardFocusedRoomId)!.polygon)}
                fill="none"
                stroke={tokens.brand.selected}
                strokeWidth={20}
                strokeDasharray="28 16"
                strokeLinejoin="round"
                data-keyboard-focused-room-id={keyboardFocusedRoomId}
              />
            )}
          </g>

          {/* LAYER 11: Optional Temporary Event Overlay (AsiaCALL 2026) — rendered ONLY when eventOverlayActive === true */}
          <g
            data-layer="11-event-overlay"
            data-active={eventOverlayActive ? 'true' : 'false'}
            data-overlay-id={activeEventOverlay?.id}
          >
            {eventOverlayActive && activeEventOverlay && (
              <>
                {/* Plenary & Parallel room highlights (non-mutating translucent tint) */}
                {activeEventOverlay.roomHighlights.map((hl) => {
                  const room = roomById.get(hl.roomId);
                  if (!room) return null;
                  const isPlenary =
                    hl.role === 'plenary' || hl.role === 'plenary_and_parallel';
                  const fill = isPlenary
                    ? tokens.eventOverlay.plenaryFill
                    : tokens.eventOverlay.parallelFill;
                  const stroke = isPlenary
                    ? tokens.eventOverlay.plenaryStroke
                    : tokens.eventOverlay.parallelStroke;
                  const bbox = computeBoundingBox(room.polygon);
                  const pillW = isPlenary ? 190 : 172;
                  const pillH = 44;
                  const roomH = bbox.maxY - bbox.minY;
                  const roomW = bbox.maxX - bbox.minX;
                  const showPill = roomW >= pillW + 40 && roomH >= 245;
                  const pillX = room.labelPosition.x;
                  const pillY = bbox.minY + pillH * 0.5 + 16;

                  return (
                    <g
                      key={`ev-room-${hl.roomId}`}
                      pointerEvents="none"
                      data-event-room-id={hl.roomId}
                      data-event-room-code={hl.roomCode}
                      data-event-role={hl.role}
                    >
                      <polygon
                        points={pointsToSvgPoints(room.polygon)}
                        fill={fill}
                        fillOpacity={themeMode === 'dark' ? 0.34 : 0.32}
                        stroke={stroke}
                        strokeWidth={isPlenary ? 20 : 16}
                        strokeLinejoin="round"
                      />
                      {showPill && (
                        <g aria-hidden="true">
                          <rect
                            x={pillX - pillW * 0.5}
                            y={pillY - pillH * 0.5}
                            width={pillW}
                            height={pillH}
                            rx={pillH * 0.5}
                            fill={tokens.eventOverlay.badgeBg}
                            stroke={stroke}
                            strokeWidth={4}
                          />
                          <text
                            x={pillX}
                            y={pillY}
                            textAnchor="middle"
                            dominantBaseline="central"
                            fill={tokens.eventOverlay.badgeText}
                            fontSize={28}
                            fontWeight={700}
                            className="kgn-map-2d-label-text"
                          >
                            {isPlenary ? 'Plenary' : 'Parallel'}
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}

                {/* Temporary Event Check-in zones (near C20) */}
                {activeEventOverlay.temporaryZones.map((tz) => {
                  const linkedCheckinPoi = poiById.get(tz.poiId);
                  return (
                    <g
                      key={tz.id}
                      data-event-temp-zone={tz.id}
                      data-event-temp-role={tz.role}
                    >
                      <polygon
                        points={pointsToSvgPoints(tz.polygon)}
                        fill={tokens.eventOverlay.checkinFill}
                        fillOpacity={themeMode === 'dark' ? 0.65 : 0.74}
                        stroke={tokens.eventOverlay.checkinStroke}
                        strokeWidth={14}
                        strokeDasharray="24 14"
                        strokeLinejoin="round"
                        pointerEvents="none"
                      />
                      <g
                        transform={`translate(${tz.labelPosition.x}, ${tz.labelPosition.y})`}
                        className="kgn-map-2d-poi"
                        role="button"
                        tabIndex={0}
                        aria-label={tz.nameVi}
                        data-event-checkin-badge={tz.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (linkedCheckinPoi) {
                            handleSelectPoiEntity(linkedCheckinPoi);
                          } else {
                            onSelectPoi?.(tz.poiId, null);
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            e.stopPropagation();
                            if (linkedCheckinPoi) {
                              handleSelectPoiEntity(linkedCheckinPoi);
                            } else {
                              onSelectPoi?.(tz.poiId, null);
                            }
                          } else if (e.key === ' ') {
                            e.preventDefault();
                            e.stopPropagation();
                            spaceKeyTargetRef.current = `event-zone:${tz.id}`;
                          }
                        }}
                        onKeyUp={(e) => {
                          if (
                            e.key === ' ' &&
                            spaceKeyTargetRef.current === `event-zone:${tz.id}`
                          ) {
                            e.preventDefault();
                            e.stopPropagation();
                            spaceKeyTargetRef.current = null;
                            if (linkedCheckinPoi) {
                              handleSelectPoiEntity(linkedCheckinPoi);
                            } else {
                              onSelectPoi?.(tz.poiId, null);
                            }
                          }
                        }}
                      >
                        <rect
                          x={-92}
                          y={-28}
                          width={184}
                          height={56}
                          rx={16}
                          fill={tokens.eventOverlay.badgeBg}
                          stroke={tokens.eventOverlay.checkinStroke}
                          strokeWidth={6}
                        />
                        <text
                          x={0}
                          y={0}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fill={tokens.eventOverlay.badgeText}
                          fontSize={34}
                          fontWeight={700}
                          className="kgn-map-2d-label-text"
                        >
                          Check-in
                        </text>
                      </g>
                    </g>
                  );
                })}

                {/* Event POI Annotations (e.g. Canteen Tea-break / Luncheon subtitle) */}
                {activeEventOverlay.poiAnnotations.map((ann) => {
                  const poi = poiById.get(ann.poiId);
                  if (!poi) return null;
                  const linkedRoom = poi.linkedRoomId
                    ? roomById.get(poi.linkedRoomId)
                    : undefined;
                  const linkedBBox = linkedRoom
                    ? computeBoundingBox(linkedRoom.polygon)
                    : null;
                  const anchorX = linkedRoom ? linkedRoom.labelPosition.x : poi.position.x;
                  const anchorY = linkedBBox ? linkedBBox.maxY - 46 : poi.position.y + 92;
                  const annFontSize = 24;
                  const maxPillW = linkedBBox
                    ? Math.max(240, linkedBBox.maxX - linkedBBox.minX - 44)
                    : 580;
                  const pillW = Math.min(
                    maxPillW,
                    Math.round(estimateTextWidth(ann.subtitleVi, annFontSize) + 34),
                  );

                  return (
                    <g
                      key={`ev-ann-${ann.poiId}`}
                      transform={`translate(${anchorX}, ${anchorY})`}
                      pointerEvents="none"
                      data-event-poi-annotation={ann.poiId}
                    >
                      <rect
                        x={-pillW * 0.5}
                        y={-24}
                        width={pillW}
                        height={48}
                        rx={14}
                        fill={tokens.eventOverlay.badgeBg}
                        stroke={tokens.eventOverlay.badgeBorder}
                        strokeWidth={4}
                      />
                      <text
                        x={0}
                        y={0}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fill={tokens.eventOverlay.badgeText}
                        fontSize={annFontSize}
                        fontWeight={600}
                        className="kgn-map-2d-label-text"
                      >
                        {ann.subtitleVi}
                      </text>
                    </g>
                  );
                })}
              </>
            )}
          </g>
        </g>
      </svg>

      {/* Polite screen-reader live region for room/POI keyboard announcements */}
      <div className="kgn-map-2d-sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>
    </div>
  );
});

export default Keangnam2DRenderer;
