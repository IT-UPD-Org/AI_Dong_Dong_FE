import { createRef } from 'react';
import '@testing-library/jest-dom/vitest';
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { KEANGNAM_FLOOR_04_DATASET } from '../features/campus-map/campuses/keangnam';
import {
  boundingBoxesOverlap,
  isPointInPolygon,
} from '../features/campus-map/core/geometry/polygon';
import type { RouteResult } from '../features/campus-map/core/types/spatial';
import { getKeangnamThemeTokens } from '../features/campus-map/keangnam-ui/tokens';
import {
  computeFitBoundsTransform,
  computeFloorViewBox,
  computePixelSafeViewBox,
  computePoiMarkerCollisionBoxes,
  computeSemanticLabelLayout,
  DEFAULT_FLOOR_VIEWBOX_PADDING,
  Keangnam2DRenderer,
  LAYER_ORDER,
  POI_MARKER_COLLISION_RADIUS,
  type Keangnam2DRendererHandle,
  type ViewportState,
} from '../features/campus-map/renderers/map-2d';

const SAMPLE_ROUTE: RouteResult = {
  floorId: 'keangnam-floor-04',
  points: [
    { x: 2550, y: 3350 },
    { x: 3322, y: 3350 },
    { x: 3322, y: 4775 },
    { x: 5005, y: 4775 },
    { x: 5005, y: 4880 },
  ],
  verificationStatus: 'image-derived',
  instructions: [
    'Xuất phát từ Thang máy Khu C đi dọc hành lang phía bắc.',
    'Rẽ phải qua sảnh nối dọc trung tâm.',
    'Rẽ trái tới Thư viện (Phòng E01).',
  ],
  warnings: ['Tuyến đường tham khảo dựa trên sơ đồ gốc đã hiệu chỉnh.'],
};

describe('Keangnam2DRenderer — 11 ordered SVG layers & spatial completeness', () => {
  it('renders all 11 SVG layers in strict z-order and honors Verifier MINOR-1 floor slab', () => {
    const { container } = render(
      <Keangnam2DRenderer dataset={KEANGNAM_FLOOR_04_DATASET} />,
    );

    const layerNodes = Array.from(container.querySelectorAll('g[data-layer]'));
    const layerNames = layerNodes.map((n) => n.getAttribute('data-layer'));
    expect(layerNames).toEqual([...LAYER_ORDER]);

    // Layer 1: Base floor footprint slab (Verifier MINOR-1)
    const floorLayer = container.querySelector('g[data-layer="1-floor-outline"]');
    const floorPolygon = floorLayer?.querySelector('polygon');
    expect(floorPolygon).toBeInTheDocument();
    expect(floorPolygon).toHaveAttribute(
      'fill',
      getKeangnamThemeTokens('light').map.floorFill,
    );

    // Layer 2: 5 architectural zones
    const zoneNodes = container.querySelectorAll(
      'g[data-layer="2-zone-polygons"] [data-zone-id]',
    );
    expect(zoneNodes).toHaveLength(5);

    // Layer 3: All 81 rooms/spaces (59 coded, 8 functional, 5 unmapped hatched, 9 cores) + A07's 6 seating arcs
    const allRooms = container.querySelectorAll(
      'g[data-layer="3-room-surfaces"] polygon[data-room-id]',
    );
    expect(allRooms).toHaveLength(81);
    expect(
      container.querySelectorAll(
        'g[data-layer="3-room-surfaces"] polygon[data-room-kind="coded_room"]',
      ),
    ).toHaveLength(59);
    expect(
      container.querySelectorAll(
        'g[data-layer="3-room-surfaces"] polygon[data-room-kind="functional_space"]',
      ),
    ).toHaveLength(8);
    const unmappedRooms = container.querySelectorAll(
      'g[data-layer="3-room-surfaces"] polygon[data-room-kind="unmapped_area"]',
    );
    expect(unmappedRooms).toHaveLength(5);
    unmappedRooms.forEach((poly) => {
      expect(poly.getAttribute('fill')).toMatch(/^url\(#kgn-2d-unmapped-hatch-/);
    });
    expect(
      container.querySelectorAll(
        'g[data-layer="3-room-surfaces"] polygon[data-room-kind="building_core"]',
      ),
    ).toHaveLength(9);

    const a07Arcs = container.querySelectorAll(
      'g[data-layer="3-room-surfaces"] [data-room-arcs="keangnam-f04-a07"] polyline[data-decorative-arc-id]',
    );
    expect(a07Arcs).toHaveLength(6);

    // Layer 4: Walls & columns differentiated by kind including dashed A05-1/A05-2 divider and 6 filled columns
    const wallsLayer = container.querySelector('g[data-layer="4-walls-columns"]');
    expect(wallsLayer?.querySelectorAll('[data-wall-kind="exterior"]')).toHaveLength(74);
    expect(wallsLayer?.querySelectorAll('[data-wall-kind="partition"]')).toHaveLength(277);
    expect(wallsLayer?.querySelectorAll('[data-wall-kind="core"]')).toHaveLength(56);
    const dashedWalls = wallsLayer?.querySelectorAll('[data-wall-kind="dashed_partition"]');
    expect(dashedWalls).toHaveLength(1);
    expect(dashedWalls?.[0]).toHaveAttribute('stroke-dasharray');
    expect(wallsLayer?.querySelectorAll('polygon[data-wall-kind="column"]')).toHaveLength(6);

    // Layer 5: 71 doors including 4MF car park entry portal cue
    const doorsLayer = container.querySelector('g[data-layer="5-doors"]');
    expect(doorsLayer?.querySelectorAll('[data-door-id]')).toHaveLength(71);
    expect(
      doorsLayer?.querySelectorAll('[data-door-portal="4mf"]').length,
    ).toBeGreaterThanOrEqual(2);

    // Layer 6: 11 corridors with pointer-events="none"
    const corridorsLayer = container.querySelector('g[data-layer="6-corridors"]');
    expect(corridorsLayer).toHaveAttribute('pointer-events', 'none');
    expect(corridorsLayer?.querySelectorAll('[data-corridor-id]')).toHaveLength(11);
  });
});

describe('computeSemanticLabelLayout — semantic zoom & collision-freedom', () => {
  function assertZeroLabelCollisions(
    labels: ReturnType<typeof computeSemanticLabelLayout>,
  ) {
    for (let i = 0; i < labels.length; i++) {
      for (let j = i + 1; j < labels.length; j++) {
        const overlaps = boundingBoxesOverlap(labels[i].bbox, labels[j].bbox, -1e-3);
        expect(
          overlaps,
          `Label "${labels[i].primaryText}" (${labels[i].id}) collided with "${labels[j].primaryText}" (${labels[j].id})`,
        ).toBe(false);
      }
    }
  }

  function assertZeroPoiDiscCollisions(
    labels: ReturnType<typeof computeSemanticLabelLayout>,
    eventOverlayActive = false,
  ) {
    const poiBoxes = computePoiMarkerCollisionBoxes(
      KEANGNAM_FLOOR_04_DATASET,
      eventOverlayActive,
      POI_MARKER_COLLISION_RADIUS,
    );
    for (const label of labels) {
      for (const poiBox of poiBoxes) {
        const overlaps = boundingBoxesOverlap(label.bbox, poiBox, -1e-3);
        expect(
          overlaps,
          `Label "${label.primaryText}" (${label.id}) overlapped a visible Layer 8 POI marker disc box`,
        ).toBe(false);
      }
    }
  }

  it('low zoom (< 0.75): displays Zone headers (Khu A..E) and major landmarks, suppresses small rooms, zero collisions', () => {
    const labels = computeSemanticLabelLayout(KEANGNAM_FLOOR_04_DATASET, {
      zoom: 0.55,
    });

    const texts = labels.map((l) => l.primaryText);
    expect(texts).toContain('Khu A');
    expect(texts).toContain('Khu B');
    expect(texts).toContain('Khu C');
    expect(texts).toContain('Khu D');
    expect(texts).toContain('Khu E');
    expect(texts).toContain('Thư viện E01');
    expect(texts).toContain('Hội trường A05');
    expect(texts).toContain('Multimedia Lab');
    expect(texts).toContain('Căn tin');

    // Dense small classroom codes must be suppressed at overview zoom
    expect(texts).not.toContain('A01');
    expect(texts).not.toContain('C08');
    expect(texts).not.toContain('D04');
    expect(labels.every((l) => l.tier === 'low')).toBe(true);

    assertZeroLabelCollisions(labels);
    assertZeroPoiDiscCollisions(labels, false);
  });

  it('medium zoom (0.75 <= zoom < 1.55): displays all 59 coded rooms strictly inside polygons, shifts Căn tin clear of POI disc, suppresses redundant WC text, zero collisions', () => {
    const labels = computeSemanticLabelLayout(KEANGNAM_FLOOR_04_DATASET, {
      zoom: 1.0,
    });

    const roomLabels = labels.filter((l) => l.kind === 'room');
    expect(roomLabels).toHaveLength(59);

    const codes = new Set(roomLabels.map((l) => l.primaryText));
    expect(codes.has('A01')).toBe(true);
    expect(codes.has('A05-1')).toBe(true);
    expect(codes.has('A05-2')).toBe(true);
    expect(codes.has('B06')).toBe(true);
    expect(codes.has('B12A')).toBe(true);
    expect(codes.has('C16')).toBe(true);
    expect(codes.has('D04')).toBe(true);
    expect(codes.has('E01')).toBe(true);
    expect(roomLabels.every((l) => l.secondaryText === undefined)).toBe(true);

    // Key functional space labels remain visible and shifted cleanly clear of Layer 8 POI discs
    const functionalLabels = labels.filter((l) => l.kind === 'functional');
    const funcTexts = new Set(functionalLabels.map((l) => l.primaryText));
    expect(funcTexts.has('Căn tin')).toBe(true);
    expect(funcTexts.has('Multimedia Lab')).toBe(true);
    expect(funcTexts.has('Thang máy')).toBe(true);
    expect(funcTexts.has('Không gian mở')).toBe(true);
    expect(funcTexts.has('Lối vào 4MF')).toBe(true);

    // Redundant "WC" text is suppressed at medium zoom (< 1.55) where restroom glyph discs mark compact WC bays
    expect(funcTexts.has('WC')).toBe(false);

    // Verify zero pairwise label overlaps AND zero AABB overlap with active POI marker discs
    assertZeroLabelCollisions(labels);
    assertZeroPoiDiscCollisions(labels, false);

    // Verify every coded room label center & corners remain inside its room polygon (no wall bleeding)
    const roomMap = new Map(KEANGNAM_FLOOR_04_DATASET.rooms.map((r) => [r.id, r]));
    for (const lbl of roomLabels) {
      const room = roomMap.get(lbl.roomId!);
      expect(room).toBeDefined();
      const corners = [
        { x: lbl.bbox.minX, y: lbl.bbox.minY },
        { x: lbl.bbox.maxX, y: lbl.bbox.minY },
        { x: lbl.bbox.maxX, y: lbl.bbox.maxY },
        { x: lbl.bbox.minX, y: lbl.bbox.maxY },
      ];
      for (const corner of corners) {
        expect(
          isPointInPolygon(corner, room!.polygon, true, 1),
          `Room ${lbl.primaryText} label bled across polygon wall at (${corner.x}, ${corner.y})`,
        ).toBe(true);
      }
    }
  });

  it('high zoom (>= 1.55): displays all 59 room codes plus secondary room subtitles where space permits, zero collisions', () => {
    const labels = computeSemanticLabelLayout(KEANGNAM_FLOOR_04_DATASET, {
      zoom: 2.0,
    });

    const roomLabels = labels.filter((l) => l.kind === 'room');
    expect(roomLabels).toHaveLength(59);
    expect(labels.every((l) => l.tier === 'high')).toBe(true);

    const e01 = roomLabels.find((l) => l.primaryText === 'E01');
    expect(e01?.secondaryText).toBe('Thư viện · Library');

    const a051 = roomLabels.find((l) => l.primaryText === 'A05-1');
    expect(a051?.secondaryText).toBe('Hội trường');

    const a07 = roomLabels.find((l) => l.primaryText === 'A07');
    expect(a07?.secondaryText).toBe('Giảng đường');

    const withSubtitles = labels.filter((l) => Boolean(l.secondaryText));
    expect(withSubtitles.length).toBeGreaterThan(20);

    assertZeroLabelCollisions(labels);
    assertZeroPoiDiscCollisions(labels, false);

    // Verify high-zoom 2-line room labels also stay cleanly inside their room polygons
    const roomMap = new Map(KEANGNAM_FLOOR_04_DATASET.rooms.map((r) => [r.id, r]));
    for (const lbl of roomLabels) {
      const room = roomMap.get(lbl.roomId!);
      const corners = [
        { x: lbl.bbox.minX, y: lbl.bbox.minY },
        { x: lbl.bbox.maxX, y: lbl.bbox.minY },
        { x: lbl.bbox.maxX, y: lbl.bbox.maxY },
        { x: lbl.bbox.minX, y: lbl.bbox.maxY },
      ];
      for (const corner of corners) {
        expect(
          isPointInPolygon(corner, room!.polygon, true, 1),
          `High-zoom label for ${lbl.primaryText} bled across polygon wall`,
        ).toBe(true);
      }
    }
  });

  it('maintains zero label collisions and zero POI disc overlaps across the full zoom range [0.45, 6.0] (both permanent and event overlay)', () => {
    const zoomSamples = [0.45, 0.6, 0.74, 0.75, 1.0, 1.35, 1.54, 1.55, 2.2, 4.0, 6.0];
    for (const eventOverlayActive of [false, true]) {
      for (const zoom of zoomSamples) {
        const labels = computeSemanticLabelLayout(KEANGNAM_FLOOR_04_DATASET, {
          zoom,
          eventOverlayActive,
        });
        expect(labels.length).toBeGreaterThan(0);
        assertZeroLabelCollisions(labels);
        assertZeroPoiDiscCollisions(labels, eventOverlayActive);
        if (zoom < 0.75) {
          expect(labels.every((l) => l.tier === 'low')).toBe(true);
        } else if (zoom < 1.55) {
          expect(labels.every((l) => l.tier === 'medium')).toBe(true);
          expect(labels.filter((l) => l.kind === 'room')).toHaveLength(59);
          expect(labels.some((l) => l.primaryText === 'WC')).toBe(false);
        } else {
          expect(labels.every((l) => l.tier === 'high')).toBe(true);
          expect(labels.filter((l) => l.kind === 'room')).toHaveLength(59);
        }
      }
    }
  });

  it('renders the matching semantic zoom tier inside SVG Layer 7 based on initialZoom', () => {
    const { container, unmount } = render(
      <Keangnam2DRenderer dataset={KEANGNAM_FLOOR_04_DATASET} initialZoom={0.55} />,
    );
    const lowLayer = container.querySelector('g[data-layer="7-room-labels"]');
    expect(lowLayer?.textContent).toContain('Khu A');
    expect(lowLayer?.textContent).toContain('Thư viện E01');
    expect(lowLayer?.querySelector('[data-room-id="keangnam-f04-c08"]')).toBeNull();
    unmount();

    const { container: medContainer, unmount: unmountMed } = render(
      <Keangnam2DRenderer dataset={KEANGNAM_FLOOR_04_DATASET} initialZoom={1.0} />,
    );
    const medRoomLabels = medContainer.querySelectorAll(
      'g[data-layer="7-room-labels"] [data-label-kind="room"]',
    );
    expect(medRoomLabels).toHaveLength(59);
    unmountMed();

    const { container: highContainer } = render(
      <Keangnam2DRenderer dataset={KEANGNAM_FLOOR_04_DATASET} initialZoom={2.0} />,
    );
    const highLayer = highContainer.querySelector('g[data-layer="7-room-labels"]');
    expect(highLayer?.textContent).toContain('Thư viện · Library');
    expect(highLayer?.textContent).toContain('Giảng đường');
  });
});

describe('Keangnam2DRenderer — room/POI selection, multi-room A05 highlight, route & event overlay', () => {
  it('selects rooms and POIs on click, renders dual Restrooms AB markers, and highlights A05 multi-room group', () => {
    const onSelectRoom = vi.fn();
    const onSelectPoi = vi.fn();
    const onHoverRoom = vi.fn();

    const { container } = render(
      <Keangnam2DRenderer
        dataset={KEANGNAM_FLOOR_04_DATASET}
        selectedRoomId="keangnam-f04-e01"
        highlightedRoomIds={['keangnam-f04-a05-1', 'keangnam-f04-a05-2']}
        onSelectRoom={onSelectRoom}
        onSelectPoi={onSelectPoi}
        onHoverRoom={onHoverRoom}
      />,
    );

    // Permanent mode shows 8 permanent POIs -> 9 markers (Restrooms AB has 2 markers) and hides Check-in
    const poiLayer = container.querySelector('g[data-layer="8-poi-icons"]');
    expect(poiLayer?.querySelectorAll('[data-poi-id]')).toHaveLength(9);
    expect(
      poiLayer?.querySelectorAll('[data-poi-id="keangnam-f04-poi-restrooms-ab"]'),
    ).toHaveLength(2);
    expect(
      poiLayer?.querySelector('[data-poi-id="keangnam-f04-event-asiacall2026-checkin"]'),
    ).toBeNull();

    // Click room D04
    const d04 = container.querySelector(
      'g[data-layer="3-room-surfaces"] polygon[data-room-id="keangnam-f04-d04"]',
    );
    expect(d04).not.toBeNull();
    fireEvent.pointerEnter(d04!);
    expect(onHoverRoom).toHaveBeenCalledWith('keangnam-f04-d04');
    fireEvent.click(d04!);
    expect(onSelectRoom).toHaveBeenCalledWith('keangnam-f04-d04');

    // Click second Restrooms AB POI marker
    const restroomEastPin = poiLayer?.querySelector(
      '[data-poi-id="keangnam-f04-poi-restrooms-ab"][data-marker-index="1"]',
    );
    expect(restroomEastPin).not.toBeNull();
    fireEvent.click(restroomEastPin!);
    expect(onSelectPoi).toHaveBeenCalledWith(
      'keangnam-f04-poi-restrooms-ab',
      'keangnam-f04-space-restrooms-ab-w',
    );

    // Layer 10: Selection & A05 multi-room group highlight
    const selectionLayer = container.querySelector('g[data-layer="10-selection-hover"]');
    expect(
      selectionLayer?.querySelector('[data-selected-room-id="keangnam-f04-e01"]'),
    ).toBeInTheDocument();
    expect(
      selectionLayer?.querySelector('[data-highlight-room-id="keangnam-f04-a05-1"]'),
    ).toBeInTheDocument();
    expect(
      selectionLayer?.querySelector('[data-highlight-room-id="keangnam-f04-a05-2"]'),
    ).toBeInTheDocument();
  });

  it('renders active navigation route with halo, emerald green dashed path, directional chevrons, green origin pin, and red destination pin', () => {
    const { container, rerender } = render(
      <Keangnam2DRenderer dataset={KEANGNAM_FLOOR_04_DATASET} activeRoute={null} />,
    );

    const routeLayer = container.querySelector('g[data-layer="9-route-layer"]');
    expect(routeLayer?.querySelector('[data-route-path="true"]')).toBeNull();

    rerender(
      <Keangnam2DRenderer dataset={KEANGNAM_FLOOR_04_DATASET} activeRoute={SAMPLE_ROUTE} />,
    );

    const routePath = routeLayer?.querySelector('[data-route-path="true"]');
    expect(routePath).toBeInTheDocument();
    expect(routePath).toHaveAttribute('stroke', '#00A86B');
    expect(routePath).toHaveAttribute('stroke-dasharray');
    expect(routeLayer?.querySelector('[data-route-halo="true"]')).toBeInTheDocument();
    expect(
      routeLayer?.querySelectorAll('[data-route-chevron="true"]').length,
    ).toBeGreaterThan(0);
    expect(routeLayer?.querySelector('[data-route-marker="origin"]')).toBeInTheDocument();
    const destMarker = routeLayer?.querySelector('[data-route-marker="destination"]');
    expect(destMarker).toBeInTheDocument();
    const destPin = destMarker?.querySelector('[data-route-dest-pin="true"]');
    expect(destPin).toBeInTheDocument();
    expect(destPin).toHaveAttribute('fill', '#DC2626');
  });

  it('keeps AsiaCALL 2026 event overlay strictly OFF by default and renders plenary/parallel/Check-in/canteen subtitle when active', () => {
    const roomSnapshotBefore = KEANGNAM_FLOOR_04_DATASET.rooms.map((r) => ({
      id: r.id,
      category: r.category,
      nameVi: r.nameVi,
    }));

    const { container, rerender } = render(
      <Keangnam2DRenderer dataset={KEANGNAM_FLOOR_04_DATASET} />,
    );

    const eventLayer = container.querySelector('g[data-layer="11-event-overlay"]');
    expect(eventLayer).toHaveAttribute('data-active', 'false');
    expect(eventLayer?.children).toHaveLength(0);

    // Enable AsiaCALL 2026 event overlay
    rerender(
      <Keangnam2DRenderer
        dataset={KEANGNAM_FLOOR_04_DATASET}
        eventOverlayActive={true}
      />,
    );

    expect(eventLayer).toHaveAttribute('data-active', 'true');
    expect(eventLayer).toHaveAttribute('data-overlay-id', 'asiacall-2026');

    // Plenary halls A05-1 & A05-2 + 7 Parallel rooms A02..A04, A06..A08, A11 = 9 highlights
    expect(
      eventLayer?.querySelector('[data-event-room-id="keangnam-f04-a05-1"]'),
    ).toHaveAttribute('data-event-role', 'plenary_and_parallel');
    expect(
      eventLayer?.querySelector('[data-event-room-id="keangnam-f04-a05-2"]'),
    ).toHaveAttribute('data-event-role', 'plenary_and_parallel');
    for (const parallelId of [
      'keangnam-f04-a02',
      'keangnam-f04-a03',
      'keangnam-f04-a04',
      'keangnam-f04-a06',
      'keangnam-f04-a07',
      'keangnam-f04-a08',
      'keangnam-f04-a11',
    ]) {
      expect(
        eventLayer?.querySelector(`[data-event-room-id="${parallelId}"]`),
      ).toHaveAttribute('data-event-role', 'parallel');
    }

    // Temporary Check-in zone & clickable badge near C20 + Check-in POI visible in Layer 8
    expect(
      eventLayer?.querySelector(
        '[data-event-temp-zone="keangnam-f04-event-asiacall2026-checkin-zone"]',
      ),
    ).toBeInTheDocument();
    expect(
      eventLayer?.querySelector(
        '[data-event-checkin-badge="keangnam-f04-event-asiacall2026-checkin-zone"]',
      ),
    ).toHaveTextContent('Check-in');
    expect(
      container.querySelector(
        'g[data-layer="8-poi-icons"] [data-poi-id="keangnam-f04-event-asiacall2026-checkin"]',
      ),
    ).toBeInTheDocument();

    // Canteen conference tea-break subtitle
    const canteenAnn = eventLayer?.querySelector(
      '[data-event-poi-annotation="keangnam-f04-poi-canteen"]',
    );
    expect(canteenAnn).toBeInTheDocument();
    expect(canteenAnn).toHaveTextContent(/Tea-break/i);

    // Click temporary Check-in badge invokes onSelectPoi cleanly
    const onSelectPoi = vi.fn();
    rerender(
      <Keangnam2DRenderer
        dataset={KEANGNAM_FLOOR_04_DATASET}
        eventOverlayActive={true}
        onSelectPoi={onSelectPoi}
      />,
    );
    const checkinBadge = eventLayer?.querySelector(
      '[data-event-checkin-badge="keangnam-f04-event-asiacall2026-checkin-zone"]',
    );
    fireEvent.click(checkinBadge!);
    expect(onSelectPoi).toHaveBeenCalledWith(
      'keangnam-f04-event-asiacall2026-checkin',
      null,
    );

    // Permanent dataset rooms remain completely unmutated
    expect(
      KEANGNAM_FLOOR_04_DATASET.rooms.map((r) => ({
        id: r.id,
        category: r.category,
        nameVi: r.nameVi,
      })),
    ).toEqual(roomSnapshotBefore);
  });

  it('switches architectural surface, label, and route colors cleanly between light and dark themes', () => {
    const lightTokens = getKeangnamThemeTokens('light');
    const darkTokens = getKeangnamThemeTokens('dark');

    const { container, rerender } = render(
      <Keangnam2DRenderer
        dataset={KEANGNAM_FLOOR_04_DATASET}
        themeMode="light"
        activeRoute={SAMPLE_ROUTE}
      />,
    );

    const root = screen.getByTestId('keangnam-2d-renderer');
    expect(root).toHaveAttribute('data-theme-mode', 'light');
    expect(
      container.querySelector('g[data-layer="1-floor-outline"] polygon'),
    ).toHaveAttribute('fill', lightTokens.map.floorFill);
    expect(
      container.querySelector('g[data-layer="9-route-layer"] [data-route-path="true"]'),
    ).toHaveAttribute('stroke', lightTokens.map.navigationRoute);

    rerender(
      <Keangnam2DRenderer
        dataset={KEANGNAM_FLOOR_04_DATASET}
        themeMode="dark"
        activeRoute={SAMPLE_ROUTE}
      />,
    );

    expect(root).toHaveAttribute('data-theme-mode', 'dark');
    expect(
      container.querySelector('g[data-layer="1-floor-outline"] polygon'),
    ).toHaveAttribute('fill', darkTokens.map.floorFill);
    expect(
      container.querySelector('g[data-layer="9-route-layer"] [data-route-path="true"]'),
    ).toHaveAttribute('stroke', darkTokens.map.navigationRoute);
  });
});

describe('Keangnam2DRenderer — keyboard navigation, imperative camera handle & 2D/2.5D sync', () => {
  it('supports +, -, 0/Home, arrow pan, spatial room arrow cycling, Enter/Space selection, and Escape clear', () => {
    const onSelectRoom = vi.fn();
    const onSelectPoi = vi.fn();
    const onViewportChange = vi.fn<(state: ViewportState) => void>();
    const ref = createRef<Keangnam2DRendererHandle>();

    const { container } = render(
      <Keangnam2DRenderer
        ref={ref}
        dataset={KEANGNAM_FLOOR_04_DATASET}
        onSelectRoom={onSelectRoom}
        onSelectPoi={onSelectPoi}
        onViewportChange={onViewportChange}
      />,
    );

    const svg = container.querySelector('svg.kgn-map-2d-svg') as SVGSVGElement;
    expect(svg).toHaveAttribute('tabindex', '0');
    expect(svg).toHaveAttribute('role', 'application');
    expect(svg).toHaveAttribute('aria-label');

    // Initial zoom = 1.0
    expect(ref.current?.getViewportState().zoom).toBeCloseTo(1.0, 2);

    // '+' and '=' zoom in
    act(() => {
      svg.focus();
    });
    fireEvent.keyDown(svg, { key: '+' });
    const zoomedIn = ref.current!.getViewportState().zoom;
    expect(zoomedIn).toBeGreaterThan(1.1);

    fireEvent.keyDown(svg, { key: '=' });
    const zoomedInMore = ref.current!.getViewportState().zoom;
    expect(zoomedInMore).toBeGreaterThan(zoomedIn);

    // '-' zooms out
    fireEvent.keyDown(svg, { key: '-' });
    const zoomedBack = ref.current!.getViewportState().zoom;
    expect(zoomedBack).toBeLessThan(zoomedInMore);

    // ArrowRight pans viewport center to the right (+X)
    const centerBeforePan = ref.current!.getViewportState().center;
    fireEvent.keyDown(svg, { key: 'ArrowRight' });
    const centerAfterPan = ref.current!.getViewportState().center;
    expect(centerAfterPan.x).toBeGreaterThan(centerBeforePan.x);

    // '0' and 'Home' reset back to fit-to-floor (zoom = 1.0)
    fireEvent.keyDown(svg, { key: '0' });
    expect(ref.current!.getViewportState().zoom).toBeCloseTo(1.0, 2);

    fireEvent.keyDown(svg, { key: '+' });
    expect(ref.current!.getViewportState().zoom).toBeGreaterThan(1.1);
    fireEvent.keyDown(svg, { key: 'Home' });
    expect(ref.current!.getViewportState().zoom).toBeCloseTo(1.0, 2);

    // Keyboard room selection via Enter and Space
    const roomA01 = container.querySelector(
      'g[data-layer="3-room-surfaces"] polygon[data-room-id="keangnam-f04-a01"]',
    ) as SVGPolygonElement;
    expect(roomA01).toHaveAttribute('aria-label');
    act(() => {
      roomA01.focus();
    });
    fireEvent.keyDown(roomA01, { key: 'Enter' });
    expect(onSelectRoom).toHaveBeenCalledWith('keangnam-f04-a01');

    // Spatial arrow down from A01 moves focus toward A02/adjacent room, Space selects it
    act(() => {
      fireEvent.keyDown(roomA01, { key: 'ArrowDown' });
    });
    const nextFocused = document.activeElement as Element | null;
    expect(nextFocused?.getAttribute('data-room-id')).toBeTruthy();
    expect(nextFocused?.getAttribute('data-room-id')).not.toBe('keangnam-f04-a01');
    fireEvent.keyDown(nextFocused!, { key: ' ' });
    fireEvent.keyUp(nextFocused!, { key: ' ' });
    expect(onSelectRoom).toHaveBeenCalledWith(nextFocused!.getAttribute('data-room-id'));

    // Escape clears selection even when triggered on a focused room
    act(() => {
      fireEvent.keyDown(nextFocused!, { key: 'Escape' });
    });
    expect(onSelectRoom).toHaveBeenLastCalledWith(null);
    expect(onSelectPoi).toHaveBeenLastCalledWith(null, null);
    expect(onViewportChange).toHaveBeenCalled();
  });

  it('supports initialViewport sync, focusBounds imperative framing, and POI-to-linked-room fallback click', () => {
    const ref = createRef<Keangnam2DRendererHandle>();
    const onSelectRoom = vi.fn();

    const { container } = render(
      <Keangnam2DRenderer
        ref={ref}
        dataset={KEANGNAM_FLOOR_04_DATASET}
        initialViewport={{ center: { x: 5005, y: 5105 }, zoom: 1.8 }}
        onSelectRoom={onSelectRoom}
      />,
    );

    // Initial synced viewport is preserved immediately on mount
    const initState = ref.current!.getViewportState();
    expect(initState.zoom).toBeCloseTo(1.8, 2);
    expect(Math.abs(initState.center.x - 5005)).toBeLessThan(10);
    expect(Math.abs(initState.center.y - 5105)).toBeLessThan(10);

    // focusBounds frames A05-1 + A05-2 region cleanly within [0.45, 6]
    act(() => {
      ref.current?.focusBounds(
        { minX: 6870, minY: 2845, maxX: 7375, maxY: 3705 },
        0.16,
        false,
      );
    });
    const afterBounds = ref.current!.getViewportState();
    expect(afterBounds.zoom).toBeGreaterThanOrEqual(0.45);
    expect(afterBounds.zoom).toBeLessThanOrEqual(6);
    expect(Math.abs(afterBounds.center.x - 7122.5)).toBeLessThan(15);
    expect(Math.abs(afterBounds.center.y - 3275)).toBeLessThan(15);

    // Clicking Library POI when onSelectPoi is omitted falls back to selecting linked room E01
    const libPoi = container.querySelector(
      'g[data-layer="8-poi-icons"] [data-poi-id="keangnam-f04-poi-library"]',
    );
    expect(libPoi).not.toBeNull();
    fireEvent.click(libPoi!);
    expect(onSelectRoom).toHaveBeenCalledWith('keangnam-f04-e01');
  });

  it('exposes imperative handle methods and syncs focusTargetPoint for seamless 2D <-> 2.5D handoff', () => {
    const ref = createRef<Keangnam2DRendererHandle>();
    const onViewportChange = vi.fn<(state: ViewportState) => void>();

    const { rerender } = render(
      <Keangnam2DRenderer
        ref={ref}
        dataset={KEANGNAM_FLOOR_04_DATASET}
        onViewportChange={onViewportChange}
      />,
    );

    // focusRoom centers on E01 Library and zooms in
    act(() => {
      ref.current?.focusRoom('keangnam-f04-e01', false);
    });
    const afterE01 = ref.current!.getViewportState();
    expect(afterE01.zoom).toBeGreaterThan(1.5);
    expect(Math.abs(afterE01.center.x - 5005)).toBeLessThan(80);
    expect(Math.abs(afterE01.center.y - 5105)).toBeLessThan(80);

    // focusPoi centers on Canteen
    act(() => {
      ref.current?.focusPoi('keangnam-f04-poi-canteen', false);
    });
    const afterCanteen = ref.current!.getViewportState();
    expect(Math.abs(afterCanteen.center.x - 4950)).toBeLessThan(80);
    expect(Math.abs(afterCanteen.center.y - 3108)).toBeLessThan(80);

    // resetView restores zoom=1.0
    act(() => {
      ref.current?.resetView(false);
    });
    expect(ref.current!.getViewportState().zoom).toBeCloseTo(1.0, 2);

    // focusTargetPoint sync prop centers on given canonical coordinates
    rerender(
      <Keangnam2DRenderer
        ref={ref}
        dataset={KEANGNAM_FLOOR_04_DATASET}
        focusTargetPoint={{ x: 7122, y: 3052 }}
        onViewportChange={onViewportChange}
      />,
    );
    const afterSync = ref.current!.getViewportState();
    expect(Math.abs(afterSync.center.x - 7122)).toBeLessThan(20);
    expect(Math.abs(afterSync.center.y - 3052)).toBeLessThan(20);
    expect(afterSync.zoom).toBeGreaterThanOrEqual(1.65);
  });

  it('computes asymmetric HUD-safe floor viewBox and honors safe insets on focusBounds so RoutePanel never clips Thang máy', () => {
    const bounds = KEANGNAM_FLOOR_04_DATASET.floor.bounds;
    const vb = computeFloorViewBox(bounds);

    // Asymmetric HUD-safe margins: top > bottom > left/right
    const topPad = bounds.minY - vb.minY;
    const bottomPad = vb.minY + vb.height - bounds.maxY;
    const leftPad = bounds.minX - vb.minX;
    const rightPad = vb.minX + vb.width - bounds.maxX;
    expect(topPad).toBeGreaterThan(bottomPad);
    expect(topPad / (bounds.maxY - bounds.minY)).toBeCloseTo(
      DEFAULT_FLOOR_VIEWBOX_PADDING.top,
      2,
    );
    expect(bottomPad / (bounds.maxY - bounds.minY)).toBeCloseTo(
      DEFAULT_FLOOR_VIEWBOX_PADDING.bottom,
      2,
    );
    expect(leftPad).toBe(rightPad);

    // Backward-compatible numeric uniform padding still works
    const symVb = computeFloorViewBox(bounds, 0.055);
    expect(bounds.minY - symVb.minY).toBe(symVb.minY + symVb.height - bounds.maxY);

    // Verify top/bottom pixel clearances for A01, B02, B12, B12A, A10 across all 6 target viewports
    const viewports: Array<[number, number, number, number]> = [
      [1920, 1016, 100, 75],
      [1440, 836, 95, 70],
      [1024, 704, 82, 64],
      [768, 960, 180, 160],
      [390, 788, 220, 200],
      [360, 744, 210, 190],
    ];
    for (const [mw, mh, minTopPx, minBottomPx] of viewports) {
      const scale = Math.min(mw / vb.width, mh / vb.height);
      const oy = (mh - vb.height * scale) * 0.5;
      const a01TopPx = oy + (bounds.minY - vb.minY) * scale;
      const b12BottomClearPx = mh - (oy + (bounds.maxY - vb.minY) * scale);
      expect(a01TopPx).toBeGreaterThanOrEqual(minTopPx);
      expect(b12BottomClearPx).toBeGreaterThanOrEqual(minBottomPx);
    }

    // Route Elevator C -> E01 framed with left RoutePanel pixel safe inset (384px on 1440x836)
    const routeBbox = { minX: 2550, minY: 3210, maxX: 5005, maxY: 5105 };
    const safeVb = computePixelSafeViewBox(vb, 1440, 836, {
      left: 384,
      right: 24,
      top: 108,
      bottom: 76,
    });
    const fit = computeFitBoundsTransform(routeBbox, safeVb, 0.2);
    const svgScale = Math.min(1440 / vb.width, 836 / vb.height);
    const visMinX = vb.centerX - (1440 / svgScale) * 0.5;
    const elevatorLeftWallPx = (2275 * fit.k + fit.tx - visMinX) * svgScale;
    expect(elevatorLeftWallPx).toBeGreaterThan(368);

    // Imperative focusBounds honors optional fractional safeInsets cleanly
    const ref = createRef<Keangnam2DRendererHandle>();
    render(<Keangnam2DRenderer ref={ref} dataset={KEANGNAM_FLOOR_04_DATASET} />);
    act(() => {
      ref.current?.focusBounds(routeBbox, 0.2, false);
    });
    const centeredState = ref.current!.getViewportState();
    act(() => {
      ref.current?.focusBounds(routeBbox, 0.2, false, {
        safeInsets: { left: 0.28 },
      });
    });
    const shiftedState = ref.current!.getViewportState();
    // Shifting safe area right moves viewport center left in canonical coords so the route moves right on screen
    expect(shiftedState.center.x).toBeLessThan(centeredState.center.x - 300);
  });
});
