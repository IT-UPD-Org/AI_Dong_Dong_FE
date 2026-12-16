import { useState } from 'react';
import '@testing-library/jest-dom/vitest';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import {
  CampusSelector,
  FloorSelector,
  KEANGNAM_THEME_TOKENS,
  KeangnamMapShell,
  MapLegend,
  MapStateFeedback,
  MapToolbar,
  REFERENCE_ROUTE_WARNING_TEXT,
  RoomDetailsPanel,
  RoomSearchBar,
  RoutePanel,
  getCategoryVisualToken,
  getKeangnamThemeTokens,
  type CampusOption,
  type EventOverlayMetadata,
  type FloorOption,
  type QuickFilterOption,
  type RendererMode,
  type RoomDetailViewModel,
  type RouteEndpointOption,
  type RouteViewModel,
  type SearchResultGroup,
} from '../features/campus-map/keangnam-ui';

const SAMPLE_CAMPUSES: readonly CampusOption[] = [
  {
    id: 'minh-khai',
    name: 'Cơ sở Minh Khai',
    shortName: 'Minh Khai',
    address: 'Số 4 ngõ Chùa Hưng Ký, Hà Nội',
    status: 'available',
  },
  {
    id: 'keangnam',
    name: 'Cơ sở Keangnam Landmark 72',
    shortName: 'Keangnam',
    address: 'Tầng 4, Lô E6, Phường Yên Hòa, Hà Nội',
    status: 'active',
  },
  {
    id: 'trung-kinh',
    name: 'Cơ sở Trung Kính',
    shortName: 'Trung Kính',
    address: '171 phố Trung Kính, Yên Hòa, Hà Nội',
    status: 'coming-soon',
    badgeText: 'Sắp ra mắt',
  },
];

const SAMPLE_FLOORS: readonly FloorOption[] = [
  {
    id: 'keangnam-floor-04',
    level: 4,
    label: 'Tầng 4 (Level 04)',
    shortLabel: 'Tầng 4',
    buildingName: 'Keangnam Landmark 72',
    scopeIndicator: 'Phạm vi UPD Tầng 4',
    available: true,
  },
];

const SAMPLE_QUICK_FILTERS: readonly QuickFilterOption[] = [
  { id: 'qf-library', label: 'Thư viện E01', query: 'E01', category: 'library' },
  { id: 'qf-hall', label: 'Hội trường A05', query: 'A05', category: 'hall' },
  {
    id: 'qf-media',
    label: 'Multimedia Lab',
    query: 'Multimedia Lab',
    category: 'multimedia_lab',
  },
  { id: 'qf-canteen', label: 'Căn tin', query: 'Căn tin', category: 'canteen' },
  {
    id: 'qf-restroom',
    label: 'Nhà vệ sinh',
    query: 'Nhà vệ sinh',
    category: 'restroom',
  },
  {
    id: 'qf-elevator',
    label: 'Thang máy',
    query: 'Thang máy',
    category: 'elevator',
  },
];

const SAMPLE_SEARCH_GROUPS: readonly SearchResultGroup[] = [
  {
    id: 'halls',
    label: 'Hội trường & Cụm phòng',
    items: [
      {
        id: 'keangnam-f04-group-a05',
        kind: 'group',
        code: 'A05',
        titleVi: 'Hội trường A05',
        titleEn: 'Hall A05',
        zoneLabel: 'Khu A',
        category: 'hall',
        verificationStatus: 'confirmed',
        subItems: [
          { id: 'keangnam-f04-a05-1', code: 'A05-1', label: 'Hội trường A05-1' },
          { id: 'keangnam-f04-a05-2', code: 'A05-2', label: 'Hội trường A05-2' },
        ],
      },
    ],
  },
  {
    id: 'pois',
    label: 'Tiện ích khuôn viên',
    items: [
      {
        id: 'keangnam-f04-e01',
        kind: 'poi',
        code: 'E01',
        titleVi: 'Thư viện',
        titleEn: 'Library',
        zoneLabel: 'Khu E',
        category: 'library',
        verificationStatus: 'confirmed',
      },
    ],
  },
];

const SAMPLE_ROOM_A05_1: RoomDetailViewModel = {
  id: 'keangnam-f04-a05-1',
  code: 'A05-1',
  titleVi: 'Hội trường A05-1',
  titleEn: 'Hall / Meeting Room A05-1',
  zoneLabel: 'Khu A',
  floorLabel: 'Tầng 4 (Level 04)',
  category: 'hall',
  categoryLabel: 'Hội trường / Giảng đường',
  verificationStatus: 'confirmed',
  accessStatus: 'unknown',
  aliases: ['A05', 'Hội trường A05-1'],
  notes: ['Thuộc cụm Hội trường A05 dọc hành lang phía đông Khu A.'],
  uncertainties: [
    'Cơ chế vách ngăn giữa A05-1 và A05-2 chưa được khảo sát thực địa.',
  ],
  eventRole: {
    eventId: 'asiacall-2026',
    eventName: 'AsiaCALL 2026',
    roleKind: 'plenary',
    label: 'Phiên toàn thể (Plenary)',
    detail: 'Khai mạc và các phiên diễn giả chính (14–15/11/2026).',
  },
};

const SAMPLE_EVENT_OVERLAY: EventOverlayMetadata = {
  id: 'asiacall-2026',
  label: 'Sự kiện: AsiaCALL 2026',
  description: 'Hiển thị phân bổ phòng họp hội nghị AsiaCALL 2026 (lớp tạm thời)',
};

const SAMPLE_ROUTE_ENDPOINTS: readonly RouteEndpointOption[] = [
  {
    id: 'keangnam-f04-poi-elevator-c',
    label: 'Thang máy (Khu C)',
    zoneLabel: 'Khu C',
    category: 'elevator',
    isSuggestedStart: true,
  },
  {
    id: 'keangnam-f04-poi-parking-4mf',
    label: 'Lối vào từ bãi xe 4MF',
    zoneLabel: 'Khu A',
    category: 'entrance',
    isSuggestedStart: true,
  },
  {
    id: 'keangnam-f04-e01',
    code: 'E01',
    label: 'Thư viện (Phòng E01)',
    zoneLabel: 'Khu E',
    category: 'library',
  },
  {
    id: 'keangnam-f04-a05-1',
    code: 'A05-1',
    label: 'Hội trường A05-1',
    zoneLabel: 'Khu A',
    category: 'hall',
  },
];

describe('Design tokens', () => {
  it('exposes exact light and dark architectural palette tokens for UI and wave-2 renderers', () => {
    const light = getKeangnamThemeTokens('light');
    const dark = getKeangnamThemeTokens('dark');

    expect(light.brand.primary).toBe('#087F5B');
    expect(light.brand.deep).toBe('#064E3B');
    expect(light.brand.soft).toBe('#D1FAE5');
    expect(light.map.background).toBe('#F8FAFC');
    expect(light.map.floorFill).toBe('#FFFFFF');
    expect(light.map.wallStroke).toBe('#CBD5E1');
    expect(light.text.primary).toBe('#172033');
    expect(light.text.muted).toBe('#64748B');
    expect(light.map.navigationRoute).toBe('#00A86B');
    expect(light.map.navigationEndMarker).toBe('#DC2626');
    expect(light.map.roomSelectedFill).toBe('#10B981');
    expect(light.map.unknownCoreFill).toBe('#E2E8F0');

    expect(dark.map.background).toBe('#0B1120');
    expect(dark.map.floorFill).toBe('#131C2E');
    expect(dark.map.wallStroke).toBe('#475569');
    expect(dark.text.primary).toBe('#F1F5F9');
    expect(dark.text.muted).toBe('#94A3B8');
    expect(dark.map.navigationRoute).toBe('#10B981');
    expect(dark.map.navigationEndMarker).toBe('#EF4444');
    expect(dark.map.unknownCoreFill).toBe('#1E293B');

    expect(getCategoryVisualToken('library', 'light').fill).toBe(
      KEANGNAM_THEME_TOKENS.light.categories.library.fill,
    );
  });
});

describe('CampusSelector & FloorSelector', () => {
  it('switches to available campuses and blocks selection of coming-soon campuses', () => {
    const onSelectCampus = vi.fn();
    render(
      <CampusSelector
        campuses={SAMPLE_CAMPUSES}
        activeCampusId="keangnam"
        onSelectCampus={onSelectCampus}
      />,
    );

    const trigger = screen.getByRole('button', { name: /Chọn cơ sở/i });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(trigger);

    const listbox = screen.getByRole('listbox', { name: 'Danh sách cơ sở' });
    expect(within(listbox).getByText('Cơ sở Minh Khai')).toBeInTheDocument();
    expect(
      within(listbox).getByText('Cơ sở Keangnam Landmark 72'),
    ).toBeInTheDocument();

    const comingSoonOpt = within(listbox).getByRole('option', {
      name: /Cơ sở Trung Kính/i,
    });
    expect(comingSoonOpt).toHaveAttribute('aria-disabled', 'true');
    expect(within(comingSoonOpt).getByText('Sắp ra mắt')).toBeInTheDocument();

    fireEvent.click(comingSoonOpt);
    expect(onSelectCampus).not.toHaveBeenCalled();

    const minhKhaiOpt = within(listbox).getByRole('option', {
      name: /Cơ sở Minh Khai/i,
    });
    fireEvent.click(minhKhaiOpt);
    expect(onSelectCampus).toHaveBeenCalledWith('minh-khai');
  });

  it('displays active floor label, building badge, and UPD floor scope indicator', () => {
    render(
      <FloorSelector
        floors={SAMPLE_FLOORS}
        activeFloorId="keangnam-floor-04"
      />,
    );

    expect(screen.getByText('Tầng 4 (Level 04)')).toBeInTheDocument();
    expect(screen.getAllByText('Keangnam Landmark 72').length).toBeGreaterThan(
      0,
    );
    expect(screen.getByText('Phạm vi UPD Tầng 4')).toBeInTheDocument();
  });
});

describe('RoomSearchBar', () => {
  it('shows grouped results with logical group sub-items and supports keyboard selection', () => {
    const onSelectItem = vi.fn();
    const onSelectSubItem = vi.fn();
    const onSelectQuickFilter = vi.fn();

    function ControlledSearch() {
      const [query, setQuery] = useState('');
      return (
        <RoomSearchBar
          query={query}
          onQueryChange={setQuery}
          groups={SAMPLE_SEARCH_GROUPS}
          onSelectItem={onSelectItem}
          onSelectSubItem={onSelectSubItem}
          quickFilters={SAMPLE_QUICK_FILTERS}
          onSelectQuickFilter={onSelectQuickFilter}
        />
      );
    }

    render(<ControlledSearch />);

    // Quick-filter POI pills render and trigger callback
    const libraryPill = screen.getByRole('button', { name: 'Thư viện E01' });
    expect(screen.getByRole('button', { name: 'Hội trường A05' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Multimedia Lab' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Căn tin' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Nhà vệ sinh' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Thang máy' })).toBeInTheDocument();

    fireEvent.click(libraryPill);
    expect(onSelectQuickFilter).toHaveBeenCalledWith(SAMPLE_QUICK_FILTERS[0]);

    // Type query to open grouped listbox
    const input = screen.getByRole('combobox');
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'A05' } });

    const listbox = screen.getByRole('listbox', {
      name: 'Kết quả tìm kiếm phòng',
    });
    expect(within(listbox).getByText('Hội trường A05')).toBeInTheDocument();
    expect(within(listbox).getByText('A05-1')).toBeInTheDocument();
    expect(within(listbox).getByText('A05-2')).toBeInTheDocument();

    // ArrowDown moves from parent A05 (idx 0) to sub-item A05-1 (idx 1), Enter selects A05-1
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onSelectSubItem).toHaveBeenCalledWith(
      SAMPLE_SEARCH_GROUPS[0].items[0],
      SAMPLE_SEARCH_GROUPS[0].items[0].subItems![0],
    );
  });

  it('renders an honest empty state when search has zero results and clears on button click', () => {
    const onSelectItem = vi.fn();

    function EmptySearchHarness() {
      const [query, setQuery] = useState('C07');
      return (
        <RoomSearchBar
          query={query}
          onQueryChange={setQuery}
          groups={[]}
          onSelectItem={onSelectItem}
        />
      );
    }

    render(<EmptySearchHarness />);
    const input = screen.getByRole('combobox');
    fireEvent.focus(input);

    const emptyState = screen.getByTestId('search-empty-state');
    expect(emptyState).toBeInTheDocument();
    expect(
      within(emptyState).getByText(/Không tìm thấy kết quả cho/i),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Xóa tìm kiếm' }));
    expect(input).toHaveValue('');
  });

  it('does not commit selection on Enter while IME composition is active', () => {
    const onSelectItem = vi.fn();

    render(
      <RoomSearchBar
        query="A05"
        onQueryChange={vi.fn()}
        groups={SAMPLE_SEARCH_GROUPS}
        onSelectItem={onSelectItem}
      />,
    );

    const input = screen.getByRole('combobox');
    fireEvent.focus(input);
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
    expect(onSelectItem).not.toHaveBeenCalled();
  });
});

describe('RoomDetailsPanel', () => {
  it('hides AsiaCALL 2026 session role chip when eventOverlayActive is false and shows it when true', () => {
    const onClose = vi.fn();
    const onDest = vi.fn();
    const onOrigin = vi.fn();

    const { rerender } = render(
      <RoomDetailsPanel
        room={SAMPLE_ROOM_A05_1}
        eventOverlayActive={false}
        onClose={onClose}
        onSetAsDestination={onDest}
        onSetAsOrigin={onOrigin}
      />,
    );

    expect(screen.getByTestId('room-verification-badge')).toHaveTextContent(
      'Đã xác minh',
    );
    expect(screen.queryByTestId('room-event-role-chip')).not.toBeInTheDocument();

    rerender(
      <RoomDetailsPanel
        room={SAMPLE_ROOM_A05_1}
        eventOverlayActive={true}
        onClose={onClose}
        onSetAsDestination={onDest}
        onSetAsOrigin={onOrigin}
      />,
    );

    expect(screen.getByTestId('room-event-role-chip')).toHaveTextContent(
      /AsiaCALL 2026.*Phiên toàn thể/i,
    );
  });

  it('handles mobile peek/expand sheet state and wayfinding action buttons', () => {
    const onClose = vi.fn();
    const onDest = vi.fn();
    const onOrigin = vi.fn();
    const onMobileExpandedChange = vi.fn();

    render(
      <RoomDetailsPanel
        room={SAMPLE_ROOM_A05_1}
        eventOverlayActive={false}
        onClose={onClose}
        onSetAsDestination={onDest}
        onSetAsOrigin={onOrigin}
        onMobileExpandedChange={onMobileExpandedChange}
      />,
    );

    const panel = screen.getByLabelText('Chi tiết phòng');
    expect(panel).toHaveAttribute('data-sheet-state', 'peek');

    const expandBtn = screen.getByRole('button', {
      name: 'Mở rộng chi tiết phòng',
    });
    fireEvent.click(expandBtn);
    expect(panel).toHaveAttribute('data-sheet-state', 'expanded');
    expect(onMobileExpandedChange).toHaveBeenLastCalledWith(true);

    fireEvent.click(screen.getByRole('button', { name: 'Chỉ đường đến đây' }));
    expect(onDest).toHaveBeenCalledWith('keangnam-f04-a05-1');

    fireEvent.click(screen.getByRole('button', { name: 'Chọn làm điểm đi' }));
    expect(onOrigin).toHaveBeenCalledWith('keangnam-f04-a05-1');

    // Escape collapses mobile expanded sheet first, then second Escape closes panel
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(panel).toHaveAttribute('data-sheet-state', 'peek');
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('collapses and restores cleanly on desktop without losing selected room state', () => {
    render(
      <RoomDetailsPanel
        room={SAMPLE_ROOM_A05_1}
        eventOverlayActive={false}
        onClose={vi.fn()}
        onSetAsDestination={vi.fn()}
        onSetAsOrigin={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Thu gọn bảng chi tiết' }));
    const restoreBtn = screen.getByRole('button', {
      name: /Mở bảng chi tiết A05-1/i,
    });
    expect(restoreBtn).toBeInTheDocument();

    fireEvent.click(restoreBtn);
    expect(
      screen.queryByRole('button', { name: /Mở bảng chi tiết A05-1/i }),
    ).not.toBeInTheDocument();
  });
});

describe('RoutePanel', () => {
  it('renders reference route verification warning for image-derived routes without fabricated meters', () => {
    const referenceRoute: RouteViewModel = {
      status: 'available',
      verificationStatus: 'image-derived',
      usesImageDerivedSegments: true,
      hasVerifiedMetricScale: false,
      verifiedDistanceMeters: 85,
      steps: [
        {
          id: 'step-1',
          instruction: 'Xuất phát từ Thang máy Khu C đi dọc hành lang phía bắc.',
          landmark: 'Nhà vệ sinh Khu C',
          direction: 'start',
        },
        {
          id: 'step-2',
          instruction: 'Rẽ phải qua hành lang giữa hướng về Không gian mở.',
          direction: 'right',
        },
        {
          id: 'step-3',
          instruction: 'Đi tới Thư viện (Phòng E01) ở bên phải.',
          direction: 'arrive',
        },
      ],
    };

    const onSwap = vi.fn();
    const onClear = vi.fn();

    render(
      <RoutePanel
        open={true}
        onClose={vi.fn()}
        route={referenceRoute}
        endpointOptions={SAMPLE_ROUTE_ENDPOINTS}
        originId="keangnam-f04-poi-elevator-c"
        destinationId="keangnam-f04-e01"
        onOriginChange={vi.fn()}
        onDestinationChange={vi.fn()}
        onSwapEndpoints={onSwap}
        onClearRoute={onClear}
      />,
    );

    expect(screen.getByTestId('route-reference-warning')).toHaveTextContent(
      REFERENCE_ROUTE_WARNING_TEXT,
    );
    expect(screen.getByText('3 chặng dẫn đường')).toBeInTheDocument();
    // Must never display unverified meter distance when hasVerifiedMetricScale is false
    expect(screen.queryByText(/85\s*m/i)).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'Đảo điểm đi và điểm đến' }),
    );
    expect(onSwap).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Xóa tuyến' }));
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it('displays distance in meters only when verified metric scale is explicitly enabled', () => {
    const verifiedRoute: RouteViewModel = {
      status: 'available',
      verificationStatus: 'confirmed',
      usesImageDerivedSegments: false,
      hasVerifiedMetricScale: true,
      verifiedDistanceMeters: 42,
      steps: [
        {
          id: 'step-v1',
          instruction: 'Đi thẳng dọc hành lang chính.',
          direction: 'straight',
        },
      ],
    };

    render(
      <RoutePanel
        open={true}
        onClose={vi.fn()}
        route={verifiedRoute}
        endpointOptions={SAMPLE_ROUTE_ENDPOINTS}
        originId="keangnam-f04-poi-elevator-c"
        destinationId="keangnam-f04-e01"
        onOriginChange={vi.fn()}
        onDestinationChange={vi.fn()}
        onSwapEndpoints={vi.fn()}
        onClearRoute={vi.fn()}
      />,
    );

    expect(
      screen.queryByTestId('route-reference-warning'),
    ).not.toBeInTheDocument();
    expect(screen.getByText('1 chặng dẫn đường · 42 m')).toBeInTheDocument();
  });

  it('renders route unavailable state honestly when destination lacks verified public path', () => {
    const unavailableRoute: RouteViewModel = {
      status: 'unavailable',
      steps: [],
      unavailableReason:
        'Khu vực lõi kỹ thuật chưa có tuyến dẫn đường công khai được xác minh.',
    };

    render(
      <RoutePanel
        open={true}
        onClose={vi.fn()}
        route={unavailableRoute}
        endpointOptions={SAMPLE_ROUTE_ENDPOINTS}
        originId="keangnam-f04-poi-elevator-c"
        destinationId="keangnam-f04-core-ab-mid"
        onOriginChange={vi.fn()}
        onDestinationChange={vi.fn()}
        onSwapEndpoints={vi.fn()}
        onClearRoute={vi.fn()}
      />,
    );

    const unavailableBox = screen.getByTestId('route-unavailable-state');
    expect(unavailableBox).toHaveTextContent('Không thể tạo tuyến đường');
    expect(unavailableBox).toHaveTextContent(
      /lõi kỹ thuật chưa có tuyến dẫn đường công khai/i,
    );
  });
});

describe('MapToolbar & MapLegend', () => {
  it('switches between 2D and 2.5D, exposes orbit buttons only in 2.5D, and disables 2.5D cleanly when WebGL is unavailable', () => {
    const onModeChange = vi.fn();
    const onOrbitLeft = vi.fn();
    const onOrbitRight = vi.fn();
    const onToggleEvent = vi.fn();

    const { rerender } = render(
      <MapToolbar
        rendererMode="2d"
        onRendererModeChange={onModeChange}
        webglAvailable={true}
        onZoomIn={vi.fn()}
        onZoomOut={vi.fn()}
        onFitFloor={vi.fn()}
        onResetCamera={vi.fn()}
        onOrbitLeft={onOrbitLeft}
        onOrbitRight={onOrbitRight}
        eventOverlay={SAMPLE_EVENT_OVERLAY}
        eventOverlayActive={false}
        onToggleEventOverlay={onToggleEvent}
        legendOpen={false}
        onToggleLegend={vi.fn()}
      />,
    );

    // Event overlay button is OFF by default
    const eventBtn = screen.getByRole('button', {
      name: 'Sự kiện: AsiaCALL 2026',
    });
    expect(eventBtn).toHaveAttribute('aria-pressed', 'false');

    // Orbit buttons hidden in 2D
    expect(
      screen.queryByRole('button', { name: 'Xoay góc nhìn sang trái' }),
    ).not.toBeInTheDocument();

    // Switch to 2.5D
    fireEvent.click(screen.getByRole('button', { name: '2.5D' }));
    expect(onModeChange).toHaveBeenCalledWith('2.5d');

    rerender(
      <MapToolbar
        rendererMode="2.5d"
        onRendererModeChange={onModeChange}
        webglAvailable={true}
        onZoomIn={vi.fn()}
        onZoomOut={vi.fn()}
        onFitFloor={vi.fn()}
        onResetCamera={vi.fn()}
        onOrbitLeft={onOrbitLeft}
        onOrbitRight={onOrbitRight}
        eventOverlay={SAMPLE_EVENT_OVERLAY}
        eventOverlayActive={false}
        onToggleEventOverlay={onToggleEvent}
        legendOpen={false}
        onToggleLegend={vi.fn()}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Xoay góc nhìn sang trái' }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Xoay góc nhìn sang phải' }),
    );
    expect(onOrbitLeft).toHaveBeenCalledTimes(1);
    expect(onOrbitRight).toHaveBeenCalledTimes(1);

    // WebGL unavailable disables 2.5D switch cleanly with fallback tooltip
    onModeChange.mockClear();
    rerender(
      <MapToolbar
        rendererMode="2d"
        onRendererModeChange={onModeChange}
        webglAvailable={false}
        onZoomIn={vi.fn()}
        onZoomOut={vi.fn()}
        onFitFloor={vi.fn()}
        onResetCamera={vi.fn()}
        eventOverlay={SAMPLE_EVENT_OVERLAY}
        eventOverlayActive={false}
        onToggleEventOverlay={onToggleEvent}
        legendOpen={false}
        onToggleLegend={vi.fn()}
      />,
    );

    const btn25d = screen.getByRole('button', { name: '2.5D' });
    expect(btn25d).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(btn25d);
    expect(onModeChange).not.toHaveBeenCalled();
    expect(screen.getByRole('tooltip')).toHaveTextContent(
      /WebGL không khả dụng/i,
    );
  });

  it('shows AsiaCALL 2026 legend swatches only when event overlay is active', () => {
    const { rerender } = render(
      <MapLegend
        open={true}
        onClose={vi.fn()}
        eventOverlayActive={false}
        eventOverlay={SAMPLE_EVENT_OVERLAY}
      />,
    );

    expect(
      screen.queryByTestId('legend-event-section'),
    ).not.toBeInTheDocument();

    rerender(
      <MapLegend
        open={true}
        onClose={vi.fn()}
        eventOverlayActive={true}
        eventOverlay={SAMPLE_EVENT_OVERLAY}
      />,
    );

    const eventLegend = screen.getByTestId('legend-event-section');
    expect(eventLegend).toHaveTextContent('Phiên toàn thể (Plenary)');
    expect(eventLegend).toHaveTextContent('Phiên song song (Parallel)');
    expect(eventLegend).toHaveTextContent('Khu vực Check-in (tạm thời)');
  });
});

describe('MapStateFeedback', () => {
  it('renders loading, missing-data, error with retry callback, and dismissible WebGL 2D fallback banner', () => {
    const onRetry = vi.fn();

    const { rerender } = render(
      <MapStateFeedback status="loading" webglAvailable={true} />,
    );
    expect(screen.getByTestId('map-state-loading')).toBeInTheDocument();

    rerender(
      <MapStateFeedback
        status="missing-data"
        webglAvailable={true}
        onRetry={onRetry}
      />,
    );
    expect(screen.getByTestId('map-state-missing-data')).toBeInTheDocument();

    rerender(
      <MapStateFeedback
        status="error"
        webglAvailable={true}
        error={{ message: 'Mất kết nối tải lớp mặt bằng', code: 'E_MAP_404' }}
        onRetry={onRetry}
      />,
    );
    expect(screen.getByTestId('map-state-error')).toHaveTextContent(
      'Mất kết nối tải lớp mặt bằng',
    );
    expect(screen.getByText(/E_MAP_404/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Thử tải lại' }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    rerender(<MapStateFeedback status="ready" webglAvailable={false} />);
    const banner = screen.getByTestId('webgl-fallback-banner');
    expect(banner).toHaveTextContent(/tự động chuyển sang chế độ 2D/i);

    fireEvent.click(
      screen.getByRole('button', { name: 'Đóng thông báo chế độ 2D' }),
    );
    expect(
      screen.queryByTestId('webgl-fallback-banner'),
    ).not.toBeInTheDocument();
  });
});

describe('KeangnamMapShell integration', () => {
  it('connects room detail actions to manual route panel and renders viewport children cleanly', () => {
    function InteractiveShell() {
      const [mode, setMode] = useState<RendererMode>('2d');
      const [query, setQuery] = useState('');
      const [originId, setOriginId] = useState('keangnam-f04-poi-elevator-c');
      const [destId, setDestId] = useState('');
      const [eventActive, setEventActive] = useState(false);

      const route: RouteViewModel = destId
        ? {
            status: 'available',
            usesImageDerivedSegments: true,
            steps: [
              {
                id: 's1',
                instruction: 'Đi dọc hành lang tới điểm đến đã chọn.',
                direction: 'arrive',
              },
            ],
          }
        : { status: 'idle', steps: [] };

      return (
        <KeangnamMapShell
          status="ready"
          campuses={SAMPLE_CAMPUSES}
          activeCampusId="keangnam"
          onSelectCampus={vi.fn()}
          floors={SAMPLE_FLOORS}
          activeFloorId="keangnam-floor-04"
          searchQuery={query}
          onSearchQueryChange={setQuery}
          searchGroups={SAMPLE_SEARCH_GROUPS}
          onSelectSearchItem={vi.fn()}
          quickFilters={SAMPLE_QUICK_FILTERS}
          rendererMode={mode}
          onRendererModeChange={setMode}
          webglAvailable={true}
          onZoomIn={vi.fn()}
          onZoomOut={vi.fn()}
          onFitFloor={vi.fn()}
          onResetCamera={vi.fn()}
          eventOverlay={SAMPLE_EVENT_OVERLAY}
          eventOverlayActive={eventActive}
          onToggleEventOverlay={() => setEventActive((v) => !v)}
          selectedRoom={SAMPLE_ROOM_A05_1}
          onCloseRoomDetails={vi.fn()}
          route={route}
          routeEndpoints={SAMPLE_ROUTE_ENDPOINTS}
          routeOriginId={originId}
          routeDestinationId={destId}
          onRouteOriginChange={setOriginId}
          onRouteDestinationChange={setDestId}
          onSwapRouteEndpoints={() => {
            setOriginId(destId);
            setDestId(originId);
          }}
          onClearRoute={() => setDestId('')}
        >
          <div data-testid="renderer-canvas-slot">2D Renderer Slot</div>
        </KeangnamMapShell>
      );
    }

    render(<InteractiveShell />);

    expect(screen.getByTestId('renderer-canvas-slot')).toBeInTheDocument();
    const floorRegion = screen.getByRole('region', {
      name: /Tầng hiện tại: Tầng 4 \(Level 04\)/i,
    });
    expect(within(floorRegion).getByText('Tầng 4 (Level 04)')).toBeInTheDocument();
    expect(screen.queryByTestId('room-event-role-chip')).not.toBeInTheDocument();

    // Toggling event overlay enables AsiaCALL 2026 role chip
    fireEvent.click(
      screen.getByRole('button', { name: 'Sự kiện: AsiaCALL 2026' }),
    );
    expect(screen.getByTestId('room-event-role-chip')).toBeInTheDocument();

    // Clicking "Chỉ đường đến đây" opens RoutePanel with destination pre-filled
    fireEvent.click(screen.getByRole('button', { name: 'Chỉ đường đến đây' }));
    expect(
      screen.getByRole('complementary', { name: 'Bảng chỉ đường nội bộ' }),
    ).toBeInTheDocument();
    expect(screen.getByTestId('route-reference-warning')).toHaveTextContent(
      REFERENCE_ROUTE_WARNING_TEXT,
    );
  });

  it('recovers mobile MapToolbar visibility immediately after closing expanded RoomDetailsPanel or RoutePanel (Major-C1 & Major-C2)', () => {
    function MobileSheetRecoveryHarness() {
      const [room, setRoom] = useState<RoomDetailViewModel | null>(
        SAMPLE_ROOM_A05_1,
      );
      const [routeOpen, setRouteOpen] = useState(false);

      return (
        <KeangnamMapShell
          status="ready"
          campuses={SAMPLE_CAMPUSES}
          activeCampusId="keangnam"
          onSelectCampus={vi.fn()}
          floors={SAMPLE_FLOORS}
          activeFloorId="keangnam-floor-04"
          searchQuery=""
          onSearchQueryChange={vi.fn()}
          searchGroups={SAMPLE_SEARCH_GROUPS}
          onSelectSearchItem={vi.fn()}
          rendererMode="2.5d"
          onRendererModeChange={vi.fn()}
          webglAvailable={false}
          onZoomIn={vi.fn()}
          onZoomOut={vi.fn()}
          onFitFloor={vi.fn()}
          onResetCamera={vi.fn()}
          selectedRoom={room}
          onCloseRoomDetails={() => setRoom(null)}
          route={{ status: 'idle', steps: [] }}
          routeEndpoints={SAMPLE_ROUTE_ENDPOINTS}
          routeOriginId=""
          routeDestinationId=""
          onRouteOriginChange={vi.fn()}
          onRouteDestinationChange={vi.fn()}
          onSwapRouteEndpoints={vi.fn()}
          onClearRoute={vi.fn()}
          routePanelOpen={routeOpen}
          onRoutePanelOpenChange={setRouteOpen}
        />
      );
    }

    render(<MobileSheetRecoveryHarness />);

    const toolbar = screen.getByRole('toolbar', { name: 'Điều khiển bản đồ' });
    const toolbarAnchor = screen.getByTestId('keangnam-map-toolbar-anchor');

    // When WebGL is unavailable, 2D pill stays strictly active even if rendererMode="2.5d" was passed
    expect(screen.getByRole('button', { name: '2D' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    // RoomDetailsPanel starts in mobile peek state -> MapToolbar visible and lifted above peek bar
    expect(toolbar).toHaveAttribute('data-hidden-mobile', 'false');
    expect(toolbarAnchor).toHaveAttribute('data-mobile-peek-offset', 'true');

    // Expand RoomDetailsPanel -> MapToolbar hides on mobile
    fireEvent.click(
      screen.getByRole('button', { name: 'Mở rộng chi tiết phòng' }),
    );
    expect(toolbar).toHaveAttribute('data-hidden-mobile', 'true');

    // Close RoomDetailsPanel directly while expanded -> MapToolbar recovers immediately!
    fireEvent.click(
      screen.getByRole('button', { name: 'Đóng chi tiết phòng' }),
    );
    expect(toolbar).toHaveAttribute('data-hidden-mobile', 'false');
    expect(toolbarAnchor).toHaveAttribute('data-mobile-peek-offset', 'false');

    // Open RoutePanel (defaults expanded on mobile) -> MapToolbar hides on mobile
    fireEvent.click(
      screen.getByRole('button', { name: 'Chỉ đường nội bộ' }),
    );
    expect(toolbar).toHaveAttribute('data-hidden-mobile', 'true');

    // Close RoutePanel -> MapToolbar recovers immediately!
    fireEvent.click(
      screen.getByRole('button', { name: 'Đóng bảng chỉ đường' }),
    );
    expect(toolbar).toHaveAttribute('data-hidden-mobile', 'false');
    expect(toolbarAnchor).toHaveAttribute('data-mobile-peek-offset', 'false');
  });
});
