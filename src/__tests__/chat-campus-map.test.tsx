import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import {
  DEFAULT_CAMPUS_ID,
  getAvailableCampusIds,
  isCampusMapAvailable,
} from '../features/campus-map/config/campusCapabilities';
import { ChatMapCard } from '../features/campus-map/components/chat/ChatMapCard';
import { MessageBubble } from '../components/chat/MessageBubble';
import { LanguageProvider } from '../contexts/LanguageContext';

describe('campusCapabilities config', () => {
  it('exposes MINH_KHAI and KEANGNAM as available and TRUNG_KINH as unavailable by default', () => {
    expect(DEFAULT_CAMPUS_ID).toBe('MINH_KHAI');
    expect(getAvailableCampusIds()).toEqual(['MINH_KHAI', 'KEANGNAM']);
    expect(isCampusMapAvailable('MINH_KHAI')).toBe(true);
    expect(isCampusMapAvailable('KEANGNAM')).toBe(true);
    expect(isCampusMapAvailable('TRUNG_KINH')).toBe(false);
    expect(isCampusMapAvailable('UNKNOWN_CAMPUS')).toBe(false);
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

describe('Assistant-directed map rendering', () => {
  it('renders a map only when the assistant emits an explicit Map tag', () => {
    const { rerender } = render(
      <LanguageProvider>
        <MessageBubble
          userPrompt="phòng A402 ở đâu?"
          message={{ id: 'a1', role: 'assistant', content: 'Phòng A402 nằm ở tầng 4.', status: 'completed' }}
        />
      </LanguageProvider>,
    );
    expect(screen.queryByTestId('chat-map-card')).not.toBeInTheDocument();
    rerender(
      <LanguageProvider>
        <MessageBubble
          message={{ id: 'a1', role: 'assistant', content: 'Lộ trình tham khảo.\n\n<Map cs="2" from="8" to="A402" />', status: 'completed' }}
        />
      </LanguageProvider>,
    );
    expect(screen.getByTestId('chat-map-card')).toBeInTheDocument();
  });
});
