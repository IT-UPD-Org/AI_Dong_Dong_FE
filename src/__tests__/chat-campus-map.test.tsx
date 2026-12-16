import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import {
  DEFAULT_CAMPUS_ID,
  SEND_CAMPUS_CAPABILITIES_TO_BE,
  buildCampusMapCapabilitiesPayload,
  getAvailableCampusIds,
  isCampusMapAvailable,
} from '../features/campus-map/config/campusCapabilities';
import {
  ENABLE_FE_MOCK_CHAT_MAP,
  inferMockChatMapBlock,
} from '../features/campus-map/utils/mockChatMapPreview';
import { ChatMapCard } from '../features/campus-map/components/chat/ChatMapCard';
import { MessageBubble } from '../components/chat/MessageBubble';
import { LanguageProvider } from '../contexts/LanguageContext';

describe('campusCapabilities config', () => {
  it('exposes MINH_KHAI and KEANGNAM as available and TRUNG_KINH as unavailable by default', () => {
    expect(DEFAULT_CAMPUS_ID).toBe('MINH_KHAI');
    expect(SEND_CAMPUS_CAPABILITIES_TO_BE).toBe(false);
    expect(getAvailableCampusIds()).toEqual(['MINH_KHAI', 'KEANGNAM']);
    expect(isCampusMapAvailable('MINH_KHAI')).toBe(true);
    expect(isCampusMapAvailable('KEANGNAM')).toBe(true);
    expect(isCampusMapAvailable('TRUNG_KINH')).toBe(false);
    expect(isCampusMapAvailable('UNKNOWN_CAMPUS')).toBe(false);

    expect(buildCampusMapCapabilitiesPayload()).toEqual({
      available_campuses: ['MINH_KHAI', 'KEANGNAM'],
      unavailable_campuses: ['TRUNG_KINH'],
      default_campus: 'MINH_KHAI',
    });
  });
});

describe('mockChatMapPreview', () => {
  it('infers expected blocks for the 4 chat scenarios when enabled', () => {
    expect(ENABLE_FE_MOCK_CHAT_MAP).toBe(true);

    expect(inferMockChatMapBlock('phòng 402 tòa A')).toMatchObject({
      type: 'campus_map',
      campus_id: 'MINH_KHAI',
      view_mode: 'building',
      building_id: 'A',
      floor_level: 4,
      room_id: '39',
      show_route: true,
    });

    expect(inferMockChatMapBlock('phòng 505 tòa A')).toMatchObject({
      type: 'campus_map',
      campus_id: 'MINH_KHAI',
      view_mode: 'building',
      building_id: 'A',
      floor_level: 5,
      room_id: '56',
      show_route: true,
    });

    expect(inferMockChatMapBlock('thư viện Minh Khai')).toMatchObject({
      type: 'campus_map',
      campus_id: 'MINH_KHAI',
      view_mode: 'building',
      building_id: 'A',
      floor_level: 6,
      room_id: '63',
      show_route: true,
    });

    expect(inferMockChatMapBlock('phòng 402 tòa chính Trung Kính')).toMatchObject({
      type: 'campus_map',
      campus_id: 'TRUNG_KINH',
    });

    expect(inferMockChatMapBlock('xem sơ đồ tòa B')).toMatchObject({
      type: 'campus_map',
      campus_id: 'MINH_KHAI',
      view_mode: 'campus',
      building_id: 'B',
    });

    expect(inferMockChatMapBlock('xin chào, hôm nay trời đẹp')).toBeNull();
  });
});

describe('ChatMapCard & ChatMapFullscreenModal', () => {
  it('renders room A402 inline in 2.5D separated floors without changing URL, opens fullscreen modal, and closes on Escape', () => {
    const initialSearch = window.location.search;

    const { container } = render(
      <ChatMapCard
        data={{
          type: 'campus_map',
          campus_id: 'MINH_KHAI',
          view_mode: 'building',
          building_id: 'A',
          floor_level: 4,
          room_id: '39',
          show_route: true,
        }}
      />,
    );

    expect(screen.getByTestId('chat-map-card')).toBeInTheDocument();
    expect(screen.getByText('CS Minh Khai')).toBeInTheDocument();
    expect(screen.getByText(/Tòa A · Tầng 4 · A402/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Mở trang bản đồ đầy đủ' })).toHaveAttribute(
      'href',
      '/map?room=39',
    );

    // Displays route directly in 2.5D separated floors (Floor 1 + Floor 4 with stair climb)
    expect(container.querySelector('.building-scene.is-route-stack')).not.toBeNull();
    expect([...container.querySelectorAll('g.floor')].map((g) => g.getAttribute('data-floor'))).toEqual(['1', '4']);
    expect(container.querySelectorAll('.route-line-climb')).toHaveLength(1);

    // Open fullscreen modal while room A402 route is active & verify separated 2.5D floors inside modal
    fireEvent.click(screen.getByRole('button', { name: 'Phóng to toàn màn hình' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(dialog.querySelector('.building-scene.is-route-stack')).not.toBeNull();
    expect([...dialog.querySelectorAll('g.floor')].map((g) => g.getAttribute('data-floor'))).toEqual(['1', '4']);
    expect(dialog.querySelectorAll('.route-line-climb')).toHaveLength(1);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Floor switching stays local and never mutates URL
    fireEvent.click(screen.getByRole('button', { name: 'T6' }));
    expect(screen.getByText(/Tòa A · Tầng 6/i)).toBeInTheDocument();
    expect(window.location.search).toBe(initialSearch);

    // Mobile touch guard toggles smoothly
    fireEvent.click(screen.getByRole('button', { name: 'Chạm để tương tác' }));
    expect(screen.getByRole('button', { name: 'Xong' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Xong' }));
    expect(screen.getByRole('button', { name: 'Chạm để tương tác' })).toBeInTheDocument();
  });

  it('renders polite fallback for unavailable TRUNG_KINH campus and allows switching to Minh Khai', () => {
    render(
      <ChatMapCard
        data={{
          type: 'campus_map',
          campus_id: 'TRUNG_KINH',
        }}
      />,
    );

    expect(screen.getByTestId('chat-map-fallback')).toBeInTheDocument();
    expect(screen.getByText(/Bản đồ tương tác cho Cơ sở Trung Kính/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Xem sơ đồ Cơ sở Minh Khai/i }));
    expect(screen.getByTestId('chat-map-card')).toBeInTheDocument();
    expect(screen.getByText('CS Minh Khai')).toBeInTheDocument();
  });
});

describe('MessageBubble campus_map integration', () => {
  it('renders real ui_blocks campus_map without Preview FE badge', () => {
    render(
      <LanguageProvider>
        <MessageBubble
          message={{
            id: 'a1',
            role: 'assistant',
            content: 'Phòng 402 nằm ở tầng 4 Tòa A.',
            status: 'completed',
            ui_blocks: [
              {
                type: 'campus_map',
                campus_id: 'MINH_KHAI',
                view_mode: 'building',
                building_id: 'A',
                floor_level: 4,
                room_id: '39',
                show_route: true,
              },
            ],
          }}
        />
      </LanguageProvider>,
    );

    expect(screen.getByTestId('chat-map-card')).toBeInTheDocument();
    expect(screen.queryByText('Preview FE')).not.toBeInTheDocument();
  });

  it('renders FE mock preview card when ui_blocks is absent and userPrompt matches', () => {
    render(
      <LanguageProvider>
        <MessageBubble
          userPrompt="phòng 402 tòa chính Trung Kính"
          message={{
            id: 'a2',
            role: 'assistant',
            content: 'Phòng 402 tại 171 Trung Kính...',
            status: 'completed',
          }}
        />
      </LanguageProvider>,
    );

    expect(screen.getByTestId('chat-map-fallback')).toBeInTheDocument();
    expect(screen.getByText('Preview FE')).toBeInTheDocument();
  });
});
