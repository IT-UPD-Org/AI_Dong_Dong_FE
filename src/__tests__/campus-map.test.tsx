import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { searchRooms } from '../features/campus-map/maps/search';
import { buildRouteToRoom } from '../features/campus-map/maps/wayfinding';
import { getRoomRef } from '../features/campus-map/data';
import { project } from '../features/campus-map/maps/projection';
import { MapPage } from '../pages/MapPage';
import { EXPLODE_GAP, ROUTE_GAP, floorBaseZ, floorLayout } from '../features/campus-map/components/BuildingScene';

describe('campus map search & wayfinding', () => {
  it('finds rooms by alias, Vietnamese without diacritics, and code', () => {
    const byAlias = searchRooms('X01');
    expect(byAlias.length).toBeGreaterThan(0);
    expect(byAlias.map((h) => h.ref.room.code)).toContain('A201');

    const byName = searchRooms('thu vien');
    expect(byName[0]?.ref.room.room_id).toBe('63');

    const floor5Room = searchRooms('505');
    expect(floor5Room[0]?.ref.room.room_id).toBe('56');
    expect(floor5Room[0]?.ref.floor.level).toBe(5);
  });

  it('builds step-by-step route for upper-floor rooms', () => {
    const ref = getRoomRef('12');
    expect(ref).toBeDefined();
    expect(ref?.room.code).toBe('A201');
    const route = buildRouteToRoom(ref!.building, ref!.floor, ref!.room);
    expect(route).not.toBeNull();
    expect(route!.segments.map((s) => s.level)).toEqual([1, 2]);
    expect(route!.steps.length).toBeGreaterThanOrEqual(3);
  });

  it('supports both iso 2.5D and top 2D projections with aligned orientation', () => {
    const isoA = project([10, 20], 0, { phi: 71, cx: 0, cy: 0, mode: 'iso' });
    const isoB = project([10, 20], 10, { phi: 71, cx: 0, cy: 0, mode: 'iso' });
    expect(isoB[1]).toBeLessThan(isoA[1]);

    const topA = project([10, 20], 0, { phi: 71, cx: 0, cy: 0, mode: 'top' });
    const topB = project([10, 20], 10, { phi: 71, cx: 0, cy: 0, mode: 'top' });
    expect(topA).toEqual(topB);
  });

  it('lays out only the route floors, separated, when showing a route in exploded view', () => {
    const ref = getRoomRef('A402')!;
    const route = buildRouteToRoom(ref.building, ref.floor, ref.room);
    const h = ref.building.floor_height;

    const stack = floorLayout(ref.building, 'exploded', 1, route, 'iso');
    expect(stack.routeStack).toBe(true);
    expect(stack.levels).toEqual([1, 4]);
    expect(stack.z(1)).toBe(0);
    expect(stack.z(4)).toBeCloseTo(h + ROUTE_GAP);
    // Floors the route passes through sit between the two route floors
    expect(stack.z(2)).toBeGreaterThan(stack.z(1));
    expect(stack.z(3)).toBeLessThan(stack.z(4));

    // Without a route (or in flat 2D) every floor is kept with the normal spacing
    const plain = floorLayout(ref.building, 'exploded', 1, null, 'iso');
    expect(plain.routeStack).toBe(false);
    expect(plain.z(4)).toBeCloseTo(floorBaseZ(4, h, 1));
    expect(plain.z(4)).toBeCloseTo(3 * (h + EXPLODE_GAP));
    expect(floorLayout(ref.building, 'exploded', 1, route, 'top').routeStack).toBe(false);
  });
});

describe('MapPage UI', () => {
  it('renders Tòa A, Tòa B, Tòa D, Nhà để xe and switches between 2.5D and 2D flat view', () => {
    render(
      <MemoryRouter initialEntries={['/map']}>
        <Routes>
          <Route path="/map" element={<MapPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getAllByText(/Số 4 ngõ Chùa Hưng Ký/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Nhà để xe').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Tòa B').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Tòa D/i).length).toBeGreaterThan(0);

    // Bấm vào Tòa B để xem thông báo chờ bổ sung phòng
    fireEvent.click(screen.getByRole('button', { name: /Tòa B\s*3 tầng/i }));
    expect(screen.getByText(/Sẽ bổ sung chi tiết phòng sau/i)).toBeInTheDocument();

    // Đóng panel Tòa B rồi mở Tòa A (6 tầng)
    fireEvent.click(screen.getByRole('button', { name: 'Đóng thông tin tòa nhà' }));
    fireEvent.click(screen.getByRole('button', { name: /Tòa A\s*6 tầng/i }));
    expect(screen.getByRole('navigation', { name: 'Chọn tầng' })).toBeInTheDocument();

    // Chuyển sang chế độ 2D Phẳng
    const toggleBtn = screen.getByTitle('Đổi chế độ 2.5D / 2D phẳng');
    fireEvent.click(toggleBtn);
    expect(toggleBtn).toHaveTextContent('2D');
  });

  it('auto-opens a room passed via ?room= query param', () => {
    render(
      <MemoryRouter initialEntries={['/map?room=A201']}>
        <Routes>
          <Route path="/map" element={<MapPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: /A201/i })).toBeInTheDocument();
    expect(screen.getByText(/Lộ trình nội bộ/i)).toBeInTheDocument();
  });

  it('shows the route straight away in separated 2.5D floors, with the stair climb', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/map?room=A402']}>
        <Routes>
          <Route path="/map" element={<MapPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByRole('button', { name: 'Tách tầng' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTitle('Đổi chế độ 2.5D / 2D phẳng')).toHaveTextContent('2.5D');
    expect(container.querySelector('.building-scene.is-route-stack')).not.toBeNull();
    // Only the start floor and the destination floor are drawn in full
    expect([...container.querySelectorAll('g.floor')].map((g) => g.getAttribute('data-floor'))).toEqual(['1', '4']);
    expect(container.querySelectorAll('.route-line-climb')).toHaveLength(1);
    expect(container.querySelector('.pill-route')).toHaveTextContent(/Cầu thang chính\s*·\s*lên Tầng 4/);

    // Turning off "Tách tầng" goes back to the single destination floor
    fireEvent.click(screen.getByRole('button', { name: 'Tách tầng' }));
    expect(container.querySelector('.is-route-stack')).toBeNull();
  });

  it('does not stack floors when switching from 2.5D separated route to 2D, and restores cleanly', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/map?room=A402']}>
        <Routes>
          <Route path="/map" element={<MapPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect([...container.querySelectorAll('g.floor')].map((g) => g.getAttribute('data-floor'))).toEqual(['1', '4']);

    const toggleProj = screen.getByTitle('Đổi chế độ 2.5D / 2D phẳng');
    fireEvent.click(toggleProj);
    expect(toggleProj).toHaveTextContent('2D');
    expect(container.querySelector('.is-route-stack')).toBeNull();
    // Only the active destination floor renders in flat 2D — never stacked floors
    expect([...container.querySelectorAll('g.floor')].map((g) => g.getAttribute('data-floor'))).toEqual(['4']);

    // Switching back to 2.5D restores the separated route stack
    fireEvent.click(toggleProj);
    expect(toggleProj).toHaveTextContent('2.5D');
    expect(container.querySelector('.is-route-stack')).not.toBeNull();
    expect([...container.querySelectorAll('g.floor')].map((g) => g.getAttribute('data-floor'))).toEqual(['1', '4']);
  });

  it('toggles route off and back on cleanly without losing the toggle button', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/map?room=A402']}>
        <Routes>
          <Route path="/map" element={<MapPage />} />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Ẩn đường' }));
    expect(container.querySelector('.is-route-stack')).toBeNull();
    expect([...container.querySelectorAll('g.floor')].map((g) => g.getAttribute('data-floor'))).toEqual(['4']);

    const showBtn = screen.getByRole('button', { name: 'Hiện đường' });
    expect(showBtn).toBeInTheDocument();
    fireEvent.click(showBtn);
    expect(container.querySelector('.is-route-stack')).not.toBeNull();
    expect([...container.querySelectorAll('g.floor')].map((g) => g.getAttribute('data-floor'))).toEqual(['1', '4']);
  });

  it('supports mobile collapsible overview sheet and room sheet minimize toggle', () => {
    render(
      <MemoryRouter initialEntries={['/map']}>
        <Routes>
          <Route path="/map" element={<MapPage />} />
        </Routes>
      </MemoryRouter>,
    );

    // Mobile overview trigger opens bottom sheet and closes with Escape
    const openSheetBtn = screen.getByRole('button', { name: 'Mở danh sách khu vực và lối tắt' });
    fireEvent.click(openSheetBtn);
    expect(screen.getByLabelText('Danh sách khu vực trên bản đồ')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByLabelText('Danh sách khu vực trên bản đồ')).not.toBeInTheDocument();
  });

  it('starts FloorBar collapsed on mobile pill and collapses after picking a floor', () => {
    render(
      <MemoryRouter initialEntries={['/map']}>
        <Routes>
          <Route path="/map" element={<MapPage />} />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Tòa A\s*6 tầng/i }));

    // Collapsed by default as a 1-line pill showing building + active floor
    const togglePill = screen.getByRole('button', { name: 'Mở chọn tầng' });
    expect(togglePill).toHaveAttribute('aria-expanded', 'false');
    expect(togglePill).toHaveTextContent(/Tòa A\s*·\s*Tầng 1/i);
    const panel = document.getElementById('floorbar-panel');
    expect(panel).toHaveAttribute('data-mobile-open', 'false');

    // Expand pill, pick Tầng 2, and verify pill updates & collapses cleanly
    fireEvent.click(togglePill);
    expect(screen.getByRole('button', { name: 'Thu gọn chọn tầng' })).toHaveAttribute('aria-expanded', 'true');
    expect(panel).toHaveAttribute('data-mobile-open', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'Tầng 2' }));
    const collapsedPill = screen.getByRole('button', { name: 'Mở chọn tầng' });
    expect(collapsedPill).toHaveAttribute('aria-expanded', 'false');
    expect(collapsedPill).toHaveTextContent(/Tòa A\s*·\s*Tầng 2/i);
    expect(panel).toHaveAttribute('data-mobile-open', 'false');
  });

  it('starts room InfoPanel minimized on mobile peek bar and hides ViewControls only when expanded', () => {
    render(
      <MemoryRouter initialEntries={['/map?room=A203']}>
        <Routes>
          <Route path="/map" element={<MapPage />} />
        </Routes>
      </MemoryRouter>,
    );

    const panel = screen.getByLabelText('Thông tin phòng');
    const viewControls = screen.getByRole('toolbar', { name: 'Điều khiển góc nhìn' });

    // Minimized peek bar by default on mobile; ViewControls remains visible
    expect(panel).toHaveAttribute('data-mobile-state', 'minimized');
    expect(viewControls).toHaveAttribute('data-hidden-mobile', 'false');

    const expandBtn = screen.getByRole('button', { name: 'Mở rộng thông tin phòng' });
    expect(expandBtn).toHaveAttribute('aria-expanded', 'false');
    expect(expandBtn).toHaveTextContent('Chi tiết / Lộ trình');

    // Expanding InfoPanel hides ViewControls on mobile to prevent overlap
    fireEvent.click(expandBtn);
    expect(panel).toHaveAttribute('data-mobile-state', 'expanded');
    expect(viewControls).toHaveAttribute('data-hidden-mobile', 'true');

    const collapseBtn = screen.getByRole('button', { name: 'Thu gọn thông tin phòng' });
    expect(collapseBtn).toHaveAttribute('aria-expanded', 'true');
    expect(collapseBtn).toHaveTextContent('Thu gọn');

    // Collapsing restores ViewControls on mobile
    fireEvent.click(collapseBtn);
    expect(panel).toHaveAttribute('data-mobile-state', 'minimized');
    expect(viewControls).toHaveAttribute('data-hidden-mobile', 'false');
  });
});
