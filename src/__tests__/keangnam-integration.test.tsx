import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockWebGLController = vi.hoisted(() => ({
  enabled: false,
  render: vi.fn(),
  dispose: vi.fn(),
  renderListsDispose: vi.fn(),
  setPixelRatio: vi.fn(),
  setSize: vi.fn(),
  setClearColor: vi.fn(),
}));

const mockApiClient = vi.hoisted(() => vi.fn());

vi.mock('../api/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/client')>();
  return {
    ...actual,
    apiClient: (...args: unknown[]) => mockApiClient(...args),
  };
});

vi.mock('three', async (importOriginal) => {
  const actual = await importOriginal<typeof import('three')>();
  class TestableWebGLRenderer {
    domElement: HTMLCanvasElement;
    shadowMap = { enabled: false, type: actual.PCFSoftShadowMap };
    outputColorSpace = actual.SRGBColorSpace;
    renderLists = { dispose: mockWebGLController.renderListsDispose };

    constructor(params?: THREE.WebGLRendererParameters) {
      if (!mockWebGLController.enabled) {
        return new actual.WebGLRenderer(params) as unknown as TestableWebGLRenderer;
      }
      this.domElement = document.createElement('canvas');
    }

    setPixelRatio = mockWebGLController.setPixelRatio;
    setSize = mockWebGLController.setSize;
    setClearColor = mockWebGLController.setClearColor;
    render = mockWebGLController.render;
    dispose = mockWebGLController.dispose;
  }

  return {
    ...actual,
    WebGLRenderer: TestableWebGLRenderer,
  };
});

import { wayfindingApi } from '../api/wayfinding.api';
import { WayfindingStepsCard } from '../components/chat/WayfindingStepsCard';
import { ChatMapCard } from '../features/campus-map/components/chat/ChatMapCard';
import {
  CAMPUS_REGISTRY,
  DEFAULT_CAMPUS_ID,
  isCampusMapAvailable,
  normalizeCampusId,
} from '../features/campus-map/config/campusCapabilities';
import { NO_LIVE_GPS_NOTICE_VI } from '../features/campus-map/core';
import {
  KeangnamCampusExperience,
  REFERENCE_ROUTE_WARNING_TEXT,
} from '../features/campus-map/keangnam-ui';
import { inferMockChatMapBlock } from '../features/campus-map/utils/mockChatMapPreview';
import {
  resolveTimetableRoomMapTarget,
  TIMETABLE_CAMPUS_REGISTRY,
} from '../features/timetable/constants/campus';
import { MapPage } from '../pages/MapPage';

const OFFICIAL_KEANGNAM_ADDRESS =
  'Tầng 4, Tòa nhà Keangnam Landmark 72 (Lô E6), Phường Yên Hòa, Hà Nội';

function LocationProbe() {
  const loc = useLocation();
  return (
    <output data-testid="router-location-probe">
      {loc.pathname}
      {loc.search}
    </output>
  );
}

function renderMapRoute(initialUrl = '/map') {
  return render(
    <MemoryRouter initialEntries={[initialUrl]}>
      <LocationProbe />
      <Routes>
        <Route path="/map" element={<MapPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  mockWebGLController.enabled = false;
  mockApiClient.mockReset();
  document.documentElement.classList.remove('dark');
  document.documentElement.removeAttribute('data-theme');
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  document.documentElement.classList.remove('dark');
  document.documentElement.removeAttribute('data-theme');
});

describe('Wave 3 System Integration — Multi-Campus Registry, Timetable & MapPage Switching', () => {
  it('aligns KEANGNAM capabilities, aliases, and official address across Campus Map and Timetable registries', () => {
    expect(DEFAULT_CAMPUS_ID).toBe('MINH_KHAI');
    expect(isCampusMapAvailable('MINH_KHAI')).toBe(true);
    expect(isCampusMapAvailable('KEANGNAM')).toBe(true);
    expect(isCampusMapAvailable('keangnam')).toBe(true);
    expect(isCampusMapAvailable('CS3')).toBe(true);
    expect(isCampusMapAvailable('TRUNG_KINH')).toBe(false);

    expect(normalizeCampusId('keangnam')).toBe('KEANGNAM');
    expect(normalizeCampusId('CS3')).toBe('KEANGNAM');
    expect(normalizeCampusId('minh-khai')).toBe('MINH_KHAI');
    expect(normalizeCampusId('trung-kinh')).toBe('TRUNG_KINH');

    expect(CAMPUS_REGISTRY.KEANGNAM.address).toBe(OFFICIAL_KEANGNAM_ADDRESS);
    expect(CAMPUS_REGISTRY.KEANGNAM.detailedBuildings).toEqual([
      'keangnam-landmark72',
    ]);
    expect(TIMETABLE_CAMPUS_REGISTRY.KEANGNAM.address).toBe(
      OFFICIAL_KEANGNAM_ADDRESS,
    );

    const validKeangnamRoom = resolveTimetableRoomMapTarget(
      'KEANGNAM',
      'B12A',
      null,
    );
    expect(validKeangnamRoom.available).toBe(true);
    expect(validKeangnamRoom.resolvedRoomId).toBe('keangnam-f04-b12a');
    expect(validKeangnamRoom.href).toBe(
      '/map?campus=keangnam&floor=keangnam-floor-04&room=keangnam-f04-b12a',
    );

    const unmappedKeangnamRoom = resolveTimetableRoomMapTarget(
      'KEANGNAM',
      'KN-401',
      null,
    );
    expect(unmappedKeangnamRoom.available).toBe(false);
    expect(unmappedKeangnamRoom.href).toBeNull();
  });

  it('defaults /map to Minh Khai, switches MINH_KHAI -> KEANGNAM -> MINH_KHAI cleanly, and blocks coming-soon TRUNG_KINH', () => {
    renderMapRoute('/map');

    // Default /map renders Minh Khai Campus
    expect(
      screen.getAllByText(/Số 4 ngõ Chùa Hưng Ký/i).length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByText('Nhà để xe').length).toBeGreaterThan(0);

    // Open CampusSelector on Minh Khai HUD
    fireEvent.click(screen.getByRole('button', { name: /Chọn cơ sở/i }));
    const listbox = screen.getByRole('listbox', { name: 'Danh sách cơ sở' });

    // Trung Kính is marked Sắp ra mắt and disabled
    const trungKinhOpt = within(listbox).getByRole('option', {
      name: /Cơ sở Trung Kính/i,
    });
    expect(trungKinhOpt).toHaveAttribute('aria-disabled', 'true');
    expect(within(trungKinhOpt).getByText('Sắp ra mắt')).toBeInTheDocument();
    fireEvent.click(trungKinhOpt);
    expect(screen.getAllByText('Nhà để xe').length).toBeGreaterThan(0);

    // Switch to Cơ sở Keangnam
    const keangnamOpt = within(listbox).getByRole('option', {
      name: /Cơ sở Keangnam/i,
    });
    fireEvent.click(keangnamOpt);

    expect(screen.getByText('Phạm vi UPD Tầng 4')).toBeInTheDocument();
    expect(screen.getByTestId('router-location-probe')).toHaveTextContent(
      '/map?campus=keangnam&floor=keangnam-floor-04',
    );

    // Switch back to Cơ sở Minh Khai from inside KeangnamCampusExperience
    fireEvent.click(screen.getByRole('button', { name: /Chọn cơ sở/i }));
    const kgnListbox = screen.getByRole('listbox', { name: 'Danh sách cơ sở' });
    fireEvent.click(
      within(kgnListbox).getByRole('option', { name: /Cơ sở Minh Khai/i }),
    );

    expect(screen.getAllByText('Nhà để xe').length).toBeGreaterThan(0);
    expect(screen.getByTestId('router-location-probe')).toHaveTextContent(
      '/map?campus=minh-khai',
    );
  });

  it('auto-resolves /map?campus=keangnam&room=A05, /map?room=B12A to Keangnam, and keeps /map?room=A402 on Minh Khai', () => {
    // 1. /map?campus=keangnam&room=A05 -> Keangnam with dual highlight for A05-1 & A05-2
    const { container, unmount } = renderMapRoute('/map?campus=keangnam&room=A05');
    const detailsPanel = screen.getByLabelText('Chi tiết phòng');
    expect(detailsPanel).toHaveTextContent('Hội trường A05');
    expect(within(detailsPanel).getByText('A05-1')).toBeInTheDocument();
    expect(within(detailsPanel).getByText('A05-2')).toBeInTheDocument();

    const highlightLayer = container.querySelector(
      'g[data-layer="10-selection-hover"]',
    );
    expect(
      highlightLayer?.querySelector('[data-highlight-room-id="keangnam-f04-a05-1"]'),
    ).not.toBeNull();
    expect(
      highlightLayer?.querySelector('[data-highlight-room-id="keangnam-f04-a05-2"]'),
    ).not.toBeNull();
    unmount();

    // 2. /map?room=B12A (without ?campus=) -> auto-opens Keangnam focused on B12A
    const b12Render = renderMapRoute('/map?room=B12A');
    expect(screen.getByText('Phạm vi UPD Tầng 4')).toBeInTheDocument();
    expect(screen.getByLabelText('Chi tiết phòng')).toHaveTextContent('B12A');
    b12Render.unmount();

    // 3. /map?room=A402 (without ?campus=) -> stays on Minh Khai
    renderMapRoute('/map?room=A402');
    expect(screen.getByText(/Lộ trình nội bộ/i)).toBeInTheDocument();
    expect(screen.queryByText('Phạm vi UPD Tầng 4')).not.toBeInTheDocument();
  });
});

describe('Wave 3 System Integration — Search, A05 Group, POIs, AsiaCALL 2026 Overlay & Theme Sync', () => {
  it('handles searching E01, A11, B12A, A05 dual highlight + member click, invalid C07 empty notice, POI dual highlight, and AsiaCALL 2026 toggle', () => {
    const { container } = render(
      <KeangnamCampusExperience embedded syncUrlParams={false} />,
    );

    const searchInput = screen.getByRole('combobox');

    // 1. Search invalid Zone C odd room code C07 -> zero hits + exact Vietnamese notice
    fireEvent.focus(searchInput);
    fireEvent.change(searchInput, { target: { value: 'C07' } });
    const emptyState = screen.getByTestId('search-empty-state');
    expect(emptyState).toHaveTextContent(
      'Mã phòng không tồn tại trên sơ đồ Tầng 4 Keangnam',
    );

    // 2. Search E01 -> unified Library room
    fireEvent.change(searchInput, { target: { value: 'E01' } });
    const resultsBox = screen.getByRole('listbox', {
      name: 'Kết quả tìm kiếm phòng',
    });
    fireEvent.click(within(resultsBox).getByText(/Thư viện/i));
    expect(screen.getByLabelText('Chi tiết phòng')).toHaveTextContent('E01');

    // 3. Search anomalous room codes A11 and B12A
    fireEvent.focus(searchInput);
    fireEvent.change(searchInput, { target: { value: 'A11' } });
    fireEvent.keyDown(searchInput, { key: 'Enter' });
    expect(screen.getByLabelText('Chi tiết phòng')).toHaveTextContent('A11');

    fireEvent.focus(searchInput);
    fireEvent.change(searchInput, { target: { value: 'B12A' } });
    fireEvent.keyDown(searchInput, { key: 'Enter' });
    expect(screen.getByLabelText('Chi tiết phòng')).toHaveTextContent('B12A');

    // 4. Search logical group A05 -> dual highlight A05-1 & A05-2, then click member A05-1
    fireEvent.focus(searchInput);
    fireEvent.change(searchInput, { target: { value: 'A05' } });
    fireEvent.keyDown(searchInput, { key: 'Enter' });

    const groupPanel = screen.getByLabelText('Chi tiết phòng');
    expect(groupPanel).toHaveTextContent('Hội trường A05');
    const layer10 = container.querySelector('g[data-layer="10-selection-hover"]');
    expect(
      layer10?.querySelector('[data-highlight-room-id="keangnam-f04-a05-1"]'),
    ).not.toBeNull();
    expect(
      layer10?.querySelector('[data-highlight-room-id="keangnam-f04-a05-2"]'),
    ).not.toBeNull();

    // Click member sub-room A05-1 inside RoomDetailsPanel
    const memberA051Btn = within(groupPanel).getByRole('button', {
      name: /A05-1/i,
    });
    fireEvent.click(memberA051Btn);
    expect(screen.getByLabelText('Chi tiết phòng')).toHaveTextContent('A05-1');

    // 5. Click Restrooms AB POI marker -> highlights BOTH West and East compartments
    const restroomsAbPin = container.querySelector(
      '[data-poi-id="keangnam-f04-poi-restrooms-ab"]',
    ) as Element | null;
    expect(restroomsAbPin).not.toBeNull();
    fireEvent.click(restroomsAbPin!);
    const restroomHighlights = container.querySelectorAll(
      'g[data-layer="10-selection-hover"] [data-highlight-room-id]',
    );
    expect(restroomHighlights.length).toBe(2);

    // 6. AsiaCALL 2026 event overlay is OFF by default (no Check-in in Layer 11 or search)
    const eventBtn = screen.getByRole('button', {
      name: 'Sự kiện: AsiaCALL 2026',
    });
    expect(eventBtn).toHaveAttribute('aria-pressed', 'false');
    expect(
      container.querySelector('[data-poi-id="keangnam-f04-event-asiacall2026-checkin"]'),
    ).toBeNull();

    // Toggle AsiaCALL 2026 ON -> Check-in becomes visible & searchable
    fireEvent.click(eventBtn);
    expect(eventBtn).toHaveAttribute('aria-pressed', 'true');
    const checkinMarker = container.querySelector(
      '[data-poi-id="keangnam-f04-event-asiacall2026-checkin"]',
    );
    expect(checkinMarker).not.toBeNull();

    fireEvent.focus(searchInput);
    fireEvent.change(searchInput, { target: { value: 'Check-in' } });
    fireEvent.keyDown(searchInput, { key: 'Enter' });
    expect(screen.getByLabelText('Chi tiết phòng')).toHaveTextContent(/Check-in/i);

    // Turning AsiaCALL 2026 back OFF clears the temporary Check-in selection cleanly
    fireEvent.click(eventBtn);
    expect(eventBtn).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByLabelText('Chi tiết phòng')).not.toBeInTheDocument();
  });

  it('toggles AsiaCALL 2026 event overlay with URL sync inside Router without any React setstate-in-render console error (Major-C3)', () => {
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    renderMapRoute('/map?campus=keangnam');

    const eventBtn = screen.getByRole('button', {
      name: 'Sự kiện: AsiaCALL 2026',
    });
    fireEvent.click(eventBtn);
    expect(eventBtn).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('router-location-probe')).toHaveTextContent(
      'event=asiacall-2026',
    );

    // Select Check-in and toggle AsiaCALL 2026 OFF -> URL updates cleanly with zero setstate-in-render warnings
    const searchInput = screen.getByRole('combobox');
    fireEvent.focus(searchInput);
    fireEvent.change(searchInput, { target: { value: 'Check-in' } });
    fireEvent.keyDown(searchInput, { key: 'Enter' });

    fireEvent.click(eventBtn);
    expect(eventBtn).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByTestId('router-location-probe')).not.toHaveTextContent(
      'event=asiacall-2026',
    );

    const setStateInRenderErrors = consoleErrorSpy.mock.calls.filter((args) =>
      String(args[0] ?? '').includes(
        'Cannot update a component',
      ),
    );
    expect(setStateInRenderErrors).toHaveLength(0);
  });

  it('synchronizes live with UAI Light (Moonlit Cream) and Dark (Black Jade) theme toggles', async () => {
    const { container } = render(
      <KeangnamCampusExperience embedded syncUrlParams={false} />,
    );

    const shell = container.querySelector('.keangnam-map-shell');
    expect(shell).toHaveAttribute('data-theme', 'light');

    await act(async () => {
      document.documentElement.classList.add('dark');
    });

    expect(shell).toHaveAttribute('data-theme', 'dark');
  });
});

describe('Wave 3 System Integration — 2D <-> 2.5D State Preservation, WebGL Fallback & RoutePanel Safety', () => {
  it('preserves selected room, search query, active route, and event overlay across lazy-loaded 2D <-> 2.5D mode switches (Major-C5)', async () => {
    mockWebGLController.enabled = true;
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
      ((contextId: string) => {
        if (contextId === 'webgl2' || contextId === 'webgl') {
          return {
            getExtension: vi.fn(() => ({ loseContext: vi.fn() })),
          } as unknown as WebGL2RenderingContext;
        }
        return null;
      }) as unknown as typeof HTMLCanvasElement.prototype.getContext,
    );

    render(<KeangnamCampusExperience embedded syncUrlParams={false} />);

    // Select B12A via search
    const searchInput = screen.getByRole('combobox');
    fireEvent.focus(searchInput);
    fireEvent.change(searchInput, { target: { value: 'B12A' } });
    fireEvent.keyDown(searchInput, { key: 'Enter' });
    expect(screen.getByLabelText('Chi tiết phòng')).toHaveTextContent('B12A');

    // Enable AsiaCALL 2026 overlay
    const eventBtn = screen.getByRole('button', {
      name: 'Sự kiện: AsiaCALL 2026',
    });
    fireEvent.click(eventBtn);
    expect(eventBtn).toHaveAttribute('aria-pressed', 'true');

    // Open RoutePanel & select Elevator C -> E01
    fireEvent.click(screen.getByRole('button', { name: 'Chỉ đường nội bộ' }));
    const originSelect = screen.getByLabelText('Điểm đi (chọn thủ công)');
    const destSelect = screen.getByLabelText('Điểm đến');
    fireEvent.change(originSelect, {
      target: { value: 'keangnam-f04-poi-elevator-c' },
    });
    fireEvent.change(destSelect, { target: { value: 'keangnam-f04-e01' } });
    expect(screen.getByText(/chặng dẫn đường/i)).toBeInTheDocument();

    // Switch 2D -> lazy-loaded 2.5D
    fireEvent.click(screen.getByRole('button', { name: '2.5D' }));
    expect(
      await screen.findByTestId('keangnam-25d-renderer'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Xoay góc nhìn sang trái' }),
    ).toBeInTheDocument();

    // Verify all state is preserved in 2.5D
    expect(screen.getByLabelText('Chi tiết phòng')).toHaveTextContent('B12A');
    expect(searchInput).toHaveValue('B12A');
    expect(screen.getByText(/chặng dẫn đường/i)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Sự kiện: AsiaCALL 2026' }),
    ).toHaveAttribute('aria-pressed', 'true');

    // Switch 2.5D -> 2D
    fireEvent.click(screen.getByRole('button', { name: '2D' }));
    expect(
      screen.queryByTestId('keangnam-25d-renderer'),
    ).not.toBeInTheDocument();
    expect(screen.getByLabelText('Chi tiết phòng')).toHaveTextContent('B12A');
    expect(searchInput).toHaveValue('B12A');
    expect(screen.getByText(/chặng dẫn đường/i)).toBeInTheDocument();
  });

  it('shows non-blocking WebGL 2D fallback banner and disables 2.5D when WebGL is unavailable', () => {
    render(
      <KeangnamCampusExperience
        embedded
        syncUrlParams={false}
        webglAvailableOverride={false}
      />,
    );

    expect(screen.getByTestId('webgl-fallback-banner')).toHaveTextContent(
      /tự động chuyển sang chế độ 2D/i,
    );
    const btn25d = screen.getByRole('button', { name: '2.5D' });
    expect(btn25d).toHaveAttribute('aria-disabled', 'true');
  });

  it('renders deduplicated reference warning, zero metric meters, zero compass bearings, and honest unavailable state for unmapped spaces', () => {
    const { container } = render(
      <KeangnamCampusExperience
        embedded
        syncUrlParams={false}
        webglAvailableOverride={true}
      />,
    );

    // Open RoutePanel and route Elevator C -> E01
    fireEvent.click(screen.getByRole('button', { name: 'Chỉ đường nội bộ' }));
    fireEvent.change(screen.getByLabelText('Điểm đi (chọn thủ công)'), {
      target: { value: 'keangnam-f04-poi-elevator-c' },
    });
    fireEvent.change(screen.getByLabelText('Điểm đến'), {
      target: { value: 'keangnam-f04-e01' },
    });

    const routePanel = screen.getByLabelText('Bảng chỉ đường nội bộ');
    // Minor-4: REFERENCE_ROUTE_WARNING_TEXT appears ONCE (no duplication!)
    expect(
      within(routePanel).getAllByText(REFERENCE_ROUTE_WARNING_TEXT),
    ).toHaveLength(1);

    const stepsList = within(routePanel).getByRole('list', {
      name: 'Các bước di chuyển',
    });
    const instructionsText = stepsList.textContent ?? '';
    expect(instructionsText.length).toBeGreaterThan(10);
    // Zero metric meters & zero compass bearings
    expect(instructionsText).not.toMatch(/\b\d+(?:[.,]\d+)?\s*(?:m|mét|meters?)\b/iu);
    expect(instructionsText).not.toMatch(
      /(?<![\p{L}\p{N}])(?:bắc|nam|đông|tây|north|south|east|west)(?![\p{L}\p{N}])/iu,
    );

    // Route polyline is drawn in Layer 9
    expect(
      container.querySelector('g[data-layer="9-route-layer"] polyline, g[data-layer="9-route-layer"] path'),
    ).not.toBeNull();

    // Click an unmapped_area polygon directly on the SVG and request directions to it
    const unmappedPoly = container.querySelector(
      'g[data-layer="3-room-surfaces"] polygon[data-room-kind="unmapped_area"]',
    );
    expect(unmappedPoly).not.toBeNull();
    fireEvent.click(unmappedPoly!);

    const roomPanel = screen.getByLabelText('Chi tiết phòng');
    fireEvent.click(
      within(roomPanel).getByRole('button', { name: 'Chỉ đường đến đây' }),
    );

    const unavailableBox = screen.getByTestId('route-unavailable-state');
    expect(unavailableBox).toHaveTextContent('Không thể tạo tuyến đường');
    expect(unavailableBox).toHaveTextContent(/chưa được xác định công năng/i);
  });
});

describe('Wave 3 System Integration — ChatMapCard, Modal, mockChatMapPreview & UAI Wayfinding API', () => {
  it('infers KEANGNAM ChatMapBlocks for Keangnam prompts & room codes while preserving Minh Khai and Trung Kính rules', () => {
    expect(inferMockChatMapBlock('Phòng A05 ở đâu?')).toMatchObject({
      type: 'campus_map',
      campus_id: 'KEANGNAM',
      room_id: 'keangnam-f04-group-a05',
    });

    expect(inferMockChatMapBlock('Phòng B12A nằm ở đâu?')).toMatchObject({
      type: 'campus_map',
      campus_id: 'KEANGNAM',
      room_id: 'keangnam-f04-b12a',
    });

    expect(
      inferMockChatMapBlock('Thư viện ở cơ sở Landmark 72 nằm ở đâu?'),
    ).toMatchObject({
      type: 'campus_map',
      campus_id: 'KEANGNAM',
      room_id: 'keangnam-f04-e01',
    });

    // Forbidden Zone C odd code must not fabricate a preview block
    expect(inferMockChatMapBlock('Phòng C07 ở đâu?')).toBeNull();

    // Minh Khai & Trung Kính regressions remain intact
    expect(inferMockChatMapBlock('phòng 402 tòa A')).toMatchObject({
      campus_id: 'MINH_KHAI',
      room_id: '39',
    });
    expect(
      inferMockChatMapBlock('phòng 402 tòa chính Trung Kính'),
    ).toMatchObject({
      campus_id: 'TRUNG_KINH',
    });
  });

  it('renders ChatMapCard & ChatMapFullscreenModal for KEANGNAM (including CS3 alias) with A05 dual highlight and clean deep link', () => {
    const initialSearch = window.location.search;

    const { container } = render(
      <ChatMapCard
        data={{
          type: 'campus_map',
          campus_id: 'cs3',
          building_id: 'keangnam-landmark72',
          floor_level: 4,
          room_id: 'keangnam-f04-group-a05',
          show_route: true,
        }}
      />,
    );

    expect(screen.getByTestId('chat-map-card')).toBeInTheDocument();
    expect(screen.getByText('CS Keangnam')).toBeInTheDocument();
    expect(screen.getByText(/A05 · Hội trường A05/i)).toBeInTheDocument();

    const fullLink = screen.getByRole('link', {
      name: 'Mở trang bản đồ đầy đủ',
    });
    expect(fullLink.getAttribute('href')).toContain('campus=keangnam');
    expect(fullLink.getAttribute('href')).toContain(
      'room=keangnam-f04-group-a05',
    );

    // Dual-highlights both A05-1 and A05-2 inside inline preview
    const layer10 = container.querySelector('g[data-layer="10-selection-hover"]');
    expect(
      layer10?.querySelector('[data-highlight-room-id="keangnam-f04-a05-1"]'),
    ).not.toBeNull();
    expect(
      layer10?.querySelector('[data-highlight-room-id="keangnam-f04-a05-2"]'),
    ).not.toBeNull();

    // Opens fullscreen modal with KeangnamCampusExperience and closes on Escape without mutating URL
    fireEvent.click(
      screen.getByRole('button', { name: 'Phóng to toàn màn hình' }),
    );
    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(within(dialog).getByText('Phạm vi UPD Tầng 4')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(window.location.search).toBe(initialSearch);
  });

  it('honors explicit origin_id (4MF -> A06) and adapts KeangnamChatMapCard floating pills to Dark Mode (Minor-C7 & Minor-C8)', async () => {
    const routeBlock = inferMockChatMapBlock(
      'Chỉ đường từ lối vào 4MF đến phòng A06',
    );
    expect(routeBlock).toMatchObject({
      type: 'campus_map',
      campus_id: 'KEANGNAM',
      room_id: 'keangnam-f04-a06',
      origin_id: 'keangnam-f04-poi-parking-4mf',
      show_route: true,
    });

    render(<ChatMapCard data={routeBlock!} />);

    const fullLink = screen.getByRole('link', {
      name: 'Mở trang bản đồ đầy đủ',
    });
    expect(fullLink.getAttribute('href')).toContain(
      'from=keangnam-f04-poi-parking-4mf',
    );
    expect(fullLink.getAttribute('href')).toContain('to=keangnam-f04-a06');

    const floorPill = screen.getByTestId('chat-map-keangnam-floor-pill');
    const selectionPill = screen.getByTestId('chat-map-keangnam-selection-pill');
    expect(floorPill).toHaveAttribute('data-theme', 'light');

    await act(async () => {
      document.documentElement.classList.add('dark');
    });

    expect(floorPill).toHaveAttribute('data-theme', 'dark');
    expect(selectionPill).toHaveAttribute('data-theme', 'dark');
    expect(floorPill.className).toContain('bg-slate-900');
  });

  it('resolves explicit Keangnam wayfinding queries locally without backend round-trip and links WayfindingStepsCard to /map?campus=keangnam', async () => {
    // 1. Explicit Keangnam route with origin & destination -> deterministic ok payload without apiClient call
    const routePayload = await wayfindingApi.query({
      content: 'Chỉ đường từ thang máy đến phòng E01 tại Keangnam',
    });
    expect(mockApiClient).not.toHaveBeenCalled();
    expect(routePayload.status).toBe('ok');
    expect(routePayload.destination?.id).toBe('keangnam-f04-e01');

    render(
      <MemoryRouter>
        <WayfindingStepsCard wayfinding={routePayload} />
      </MemoryRouter>,
    );
    const mapLink = screen.getByRole('link', { name: /Xem bản đồ/i });
    expect(mapLink.getAttribute('href')).toContain('/map?campus=keangnam');
    expect(mapLink.getAttribute('href')).toContain('room=keangnam-f04-e01');
    expect(mapLink.getAttribute('href')).toContain('to=keangnam-f04-e01');

    // 2. Explicit Keangnam route without origin -> manual start prompt with NO_LIVE_GPS_NOTICE_VI
    const manualStartPayload = await wayfindingApi.query({
      content: 'Chỉ đường đến phòng D04',
    });
    expect(mockApiClient).not.toHaveBeenCalled();
    expect(manualStartPayload.status).toBe('ambiguous');
    expect(manualStartPayload.answer).toContain(NO_LIVE_GPS_NOTICE_VI);
    expect(manualStartPayload.candidates.length).toBeGreaterThanOrEqual(2);

    // 3. Minh Khai query -> delegates to backend apiClient unchanged
    mockApiClient.mockResolvedValueOnce({
      status: 'not_wayfinding',
      answer: '',
      start_assumed: false,
      start: null,
      destination: null,
      steps: [],
      candidates: [],
      error_code: null,
      error_message: null,
    });
    await wayfindingApi.query({ content: 'Đường đi tới phòng A201?' });
    expect(mockApiClient).toHaveBeenCalledTimes(1);
    expect(mockApiClient.mock.calls[0][0]).toBe('/api/wayfinding/query');
  });
});
