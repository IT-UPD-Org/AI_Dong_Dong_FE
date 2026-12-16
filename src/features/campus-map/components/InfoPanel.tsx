import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Copy,
  Info,
  List,
  MapPin,
  Navigation,
  X,
} from 'lucide-react';
import type { Building, Campus, MapView } from '../types/campus';
import { ROOM_TYPE_META, type RoomRef } from '../data';
import type { RoomRoute } from '../maps/wayfinding';
import { routeLevels } from './BuildingScene';
import { formatRoomLabel } from '../utils/sceneView';

interface InfoPanelProps {
  campus: Campus;
  view: MapView;
  roomRef: RoomRef | null;
  building: Building | null;
  route: RoomRoute | null;
  showRoute: boolean;
  onToggleRoute: () => void;
  onCloseRoom: () => void;
  onCloseBuilding: () => void;
  onOpenBuilding: (id: string) => void;
  onPickQuickRoom: (roomId: string) => void;
  onMobileExpandedChange?: (expanded: boolean) => void;
}

const ZONE_LABEL: Record<string, string> = {
  wing_long: 'Cánh dài (khối chính)',
  wing_short: 'Cánh ngắn (khối chính)',
  joint: 'Khu nối hai cánh',
  office_block: 'Khối văn phòng nhô ra',
  placeholder: 'Khu vực tổng mặt bằng',
};

const QUICK_SPOTS = [
  { id: '10', label: 'Sảnh Tòa A' },
  { id: '1', label: 'Phòng A101' },
  { id: '12', label: 'Phòng máy 201' },
  { id: '60', label: 'Trung tâm CNTT (T5)' },
  { id: '63', label: 'Thư viện (T6)' },
];

const BUILDING_DESCRIPTIONS: Record<string, { badge: string; badgeClass: string; desc: string }> = {
  B: {
    badge: 'Sẽ bổ sung chi tiết phòng sau',
    badgeClass: 'bg-blue-100 text-blue-800',
    desc: 'Khối giảng đường Tòa B (3 tầng, mái xanh) nằm dọc phía Đông Nam sân khuôn viên, nối từ khu vực Cổng chính xuống phía Nam. Danh sách các phòng của Tòa B sẽ được cập nhật ở giai đoạn tiếp theo.',
  },
  D: {
    badge: 'Đang hoàn thiện',
    badgeClass: 'bg-amber-100 text-amber-800',
    desc: 'Khối công trình Tòa D nằm ở cạnh Tây Nam sân khuôn viên, hiện đang trong quá trình thi công hoàn thiện nên chưa mở truy cập chi tiết.',
  },
  PARKING: {
    badge: 'Khu phụ trợ',
    badgeClass: 'bg-indigo-100 text-indigo-800',
    desc: 'Khu vực Nhà để xe nằm sát mặt ngoài cánh Tây Bắc của Tòa A, tiếp giáp tuyến đường bao quanh trường.',
  },
};

/** Khung panel nổi bên phải (desktop) / bottom sheet (mobile). */
const PANEL_CLASS =
  'map-float absolute inset-x-2 bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-20 flex max-w-[calc(100%-1rem)] flex-col rounded-2xl md:inset-x-auto md:bottom-auto md:right-3 md:top-3 md:max-h-[calc(100%-4.5rem)] md:w-72 md:max-w-none md:overflow-y-auto lg:w-[19rem]';

const CLOSE_BTN_CLASS =
  'flex size-9 shrink-0 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 cursor-pointer md:size-8';

/** Lộ trình dạng các bước, có nhãn tầng cho từng chặng. */
function RouteSteps({ route, showRoute, onToggleRoute }: { route: RoomRoute; showRoute: boolean; onToggleRoute: () => void }) {
  const levels = routeLevels(route);
  return (
    <div className="mt-3 rounded-xl bg-[#e8f7ef]/70 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#04714a]">
          <Navigation className="h-3.5 w-3.5" />
          Lộ trình nội bộ
        </span>
        <button
          type="button"
          onClick={onToggleRoute}
          className="text-[11px] font-semibold text-[#04714a] underline-offset-2 hover:underline cursor-pointer"
        >
          {showRoute ? 'Ẩn đường' : 'Hiện đường'}
        </button>
      </div>
      {showRoute ? (
        <>
          <div className="mt-1.5 flex flex-wrap items-center gap-1 text-[11px] font-semibold text-slate-600">
            <span>Từ sảnh Tòa A</span>
            {levels.map((l, i) => (
              <span key={l} className="inline-flex items-center gap-1">
                <ArrowRight className="h-3 w-3 text-slate-400" />
                <span
                  className={`rounded-full px-2 py-0.5 ${
                    i === levels.length - 1 ? 'bg-[#04714a] text-white' : 'bg-white text-slate-700'
                  }`}
                >
                  Tầng {l}
                </span>
              </span>
            ))}
          </div>
          <ol className="mt-2.5 space-y-2 border-l-2 border-[#04714a]/25 pl-3 text-xs leading-relaxed text-slate-700">
            {route.steps.map((step, idx) => (
              <li key={idx} className="relative">
                <span className="absolute -left-[1.15rem] top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#04714a] text-[10px] font-bold text-white">
                  {idx + 1}
                </span>
                {step}
              </li>
            ))}
          </ol>
        </>
      ) : (
        <p className="mt-1 text-[11px] text-slate-500">Đường dẫn đang ẩn. Bấm “Hiện đường” để mở lại chế độ 2.5D tách tầng.</p>
      )}
    </div>
  );
}

/** Bảng thông tin chi tiết phòng / tòa nhà / tổng quan khuôn viên. */
export function InfoPanel({
  campus,
  view,
  roomRef,
  building,
  route,
  showRoute,
  onToggleRoute,
  onCloseRoom,
  onCloseBuilding,
  onOpenBuilding,
  onPickQuickRoom,
  onMobileExpandedChange,
}: InfoPanelProps) {
  const [copied, setCopied] = useState(false);
  const [mobileMinimized, setMobileMinimized] = useState(true);
  const [mobileOverviewOpen, setMobileOverviewOpen] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  // Vào xem chi tiết tòa nhà: tự thu gọn bảng tổng quan trên desktop để khung nhìn tòa nhà rộng tối đa
  useEffect(() => {
    setDesktopCollapsed(view === 'building');
  }, [view]);

  // Mỗi lần chọn phòng/tòa mới: thu gọn sheet mobile để bản đồ thoáng
  useEffect(() => {
    setMobileMinimized(true);
    if (roomRef || building) setMobileOverviewOpen(false);
  }, [roomRef?.room.room_id, building?.building_id]);

  // Báo cho trang cha khi sheet mobile mở cao để ẩn cụm điều khiển, tránh chồng lên nhau
  const isMobileExpanded = Boolean(
    (roomRef && !mobileMinimized) || (building && view === 'campus') || mobileOverviewOpen,
  );
  useEffect(() => {
    onMobileExpandedChange?.(isMobileExpanded);
  }, [isMobileExpanded, onMobileExpandedChange]);

  useEffect(() => {
    if (!mobileOverviewOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOverviewOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileOverviewOpen]);

  const handleCopyLink = (roomId: string) => {
    const url = `${window.location.origin}/map?room=${encodeURIComponent(roomId)}`;
    void navigator.clipboard?.writeText(url);
    setCopied(true);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopied(false), 1800);
  };

  if (roomRef) {
    const { room, floor, building: b } = roomRef;
    const meta = ROOM_TYPE_META[room.room_type];
    const roomTitle = formatRoomLabel(room, ' – ');
    return (
      <aside
        data-mobile-state={mobileMinimized ? 'minimized' : 'expanded'}
        className={`${PANEL_CLASS} md:p-4 ${mobileMinimized ? 'overflow-hidden px-3 py-2' : 'max-h-[52dvh] overflow-y-auto p-3.5'}`}
        aria-label="Thông tin phòng"
      >
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 md:items-start">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
              <span className="h-2 w-2 shrink-0 rounded-full border border-black/10" style={{ background: meta.color }} />
              <span className="truncate">
                {meta.label} · {floor.name}
              </span>
            </div>
            <h2
              className={`mt-0.5 text-sm font-bold tracking-tight text-slate-900 md:text-base ${
                mobileMinimized ? 'truncate md:whitespace-normal' : ''
              }`}
              title={roomTitle}
            >
              {roomTitle}
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => setMobileMinimized((v) => !v)}
              aria-expanded={!mobileMinimized}
              aria-label={mobileMinimized ? 'Mở rộng thông tin phòng' : 'Thu gọn thông tin phòng'}
              className="inline-flex h-9 items-center gap-1 rounded-full bg-[#e8f7ef] px-3 text-[11px] font-semibold text-[#04714a] transition hover:bg-[#d5f0e2] md:hidden cursor-pointer"
            >
              <span className="whitespace-nowrap">{mobileMinimized ? 'Chi tiết / Lộ trình' : 'Thu gọn'}</span>
              {mobileMinimized ? <ChevronUp className="h-3.5 w-3.5 shrink-0" /> : <ChevronDown className="h-3.5 w-3.5 shrink-0" />}
            </button>
            <button type="button" onClick={onCloseRoom} className={CLOSE_BTN_CLASS} aria-label="Đóng thông tin phòng">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className={mobileMinimized ? 'hidden md:block' : 'block'}>
          {route && <RouteSteps route={route} showRoute={showRoute} onToggleRoute={onToggleRoute} />}

          <dl className="mt-3 grid grid-cols-[76px_minmax(0,1fr)] gap-x-2.5 gap-y-1.5 text-xs sm:grid-cols-[84px_minmax(0,1fr)] sm:gap-x-3">
            <dt className="text-slate-400">Tòa nhà</dt>
            <dd className="min-w-0 break-words font-medium text-slate-800">{b.name}</dd>
            <dt className="text-slate-400">Khu vực</dt>
            <dd className="min-w-0 break-words font-medium text-slate-800">{ZONE_LABEL[room.zone] ?? room.zone}</dd>
            {room.unit && (
              <>
                <dt className="text-slate-400">Đơn vị</dt>
                <dd className="min-w-0 break-words font-medium text-slate-800">{room.unit}</dd>
              </>
            )}
            {room.aliases.length > 0 && (
              <>
                <dt className="text-slate-400">Mã tra cứu</dt>
                <dd className="min-w-0 break-words font-mono text-slate-700">{room.aliases.join(', ')}</dd>
              </>
            )}
          </dl>

          {room.note && (
            <p className="mt-3 rounded-xl bg-amber-50/90 px-3 py-2 text-xs leading-relaxed text-amber-900">{room.note}</p>
          )}

          <div className="mt-3 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => handleCopyLink(room.room_id)}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50 md:min-h-8 cursor-pointer"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-[#04714a]" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Đã sao chép link' : 'Sao chép link phòng'}
            </button>
            <span className="text-[11px] text-slate-400">Vị trí phòng mô phỏng</span>
          </div>
        </div>
      </aside>
    );
  }

  if (building && view === 'campus') {
    const info = BUILDING_DESCRIPTIONS[building.building_id] ?? {
      badge: 'Đang hoạt động',
      badgeClass: 'bg-emerald-100 text-emerald-800',
      desc: 'Khối giảng đường chính 6 tầng của cơ sở.',
    };
    return (
      <aside className={`${PANEL_CLASS} max-h-[46dvh] overflow-y-auto p-3.5 md:p-4`} aria-label="Thông tin tòa nhà">
        <div className="flex items-start justify-between gap-2">
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${info.badgeClass}`}>
            {info.badge}
          </span>
          <button type="button" onClick={onCloseBuilding} className={CLOSE_BTN_CLASS} aria-label="Đóng thông tin tòa nhà">
            <X className="h-4 w-4" />
          </button>
        </div>

        <h2 className="mt-2 text-base font-bold text-slate-900">{building.name}</h2>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{info.desc}</p>

        {building.detail_available && (
          <button
            type="button"
            className="mt-3 inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full bg-[#04714a] px-4 text-xs font-semibold text-white transition hover:bg-[#035e3f] md:min-h-9 cursor-pointer"
            onClick={() => onOpenBuilding(building.building_id)}
          >
            Xem chi tiết 6 tầng & phòng
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}
      </aside>
    );
  }

  const overviewContent = (
    <>
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#04714a]">
          <MapPin className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{campus.name}</span>
        </div>
        {mobileOverviewOpen ? (
          <button
            type="button"
            onClick={() => setMobileOverviewOpen(false)}
            className={`${CLOSE_BTN_CLASS} md:hidden`}
            aria-label="Đóng danh sách khu vực"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setDesktopCollapsed(true)}
            className={`${CLOSE_BTN_CLASS} hidden md:flex`}
            aria-label="Thu gọn bảng khu vực"
            title="Thu gọn để mở rộng bản đồ"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        )}
      </div>
      <h2 className="mt-1 text-sm font-bold text-slate-900">{campus.university}</h2>
      {campus.address && <p className="mt-1 text-xs leading-relaxed text-slate-500">{campus.address}</p>}

      {view === 'campus' ? (
        <ul className="mt-3 space-y-1">
          {campus.buildings.map((b) => (
            <li key={b.building_id}>
              <button
                type="button"
                onClick={() => {
                  setMobileOverviewOpen(false);
                  onOpenBuilding(b.building_id);
                }}
                className="flex min-h-10 w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-left text-xs transition hover:bg-[#e8f7ef]/70 md:min-h-0 cursor-pointer"
              >
                <span className="flex items-center gap-2 font-semibold text-slate-800">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: b.style.roof }} />
                  {b.name}
                </span>
                <span className="text-[11px] text-slate-500">
                  {b.status === 'under_construction'
                    ? 'Đang hoàn thiện'
                    : b.detail_available
                      ? `${b.floors.length} tầng →`
                      : b.building_id === 'B'
                        ? '3 tầng (chờ bổ sung)'
                        : 'Khu phụ trợ'}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="mt-3 border-t border-slate-100 pt-3">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Điểm hay tìm (Tòa A)</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {QUICK_SPOTS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setMobileOverviewOpen(false);
                onPickQuickRoom(s.id);
              }}
              className="min-h-9 rounded-full border border-slate-200 bg-white px-3 text-[11px] font-medium text-slate-700 transition hover:border-[#04714a]/50 hover:bg-[#e8f7ef] hover:text-[#04714a] md:min-h-7 cursor-pointer"
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-400">
        <Info className="mt-0.5 h-3 w-3 shrink-0" />
        <span>{campus.disclaimer}</span>
      </p>
    </>
  );

  return (
    <>
      {/* Mobile: nút nổi nhỏ, bản đồ thoáng hoàn toàn theo mặc định */}
      {!mobileOverviewOpen && (
        <button
          type="button"
          onClick={() => setMobileOverviewOpen(true)}
          className="map-float absolute bottom-3 left-3 z-10 inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-xs font-semibold text-slate-800 md:hidden cursor-pointer"
          aria-label="Mở danh sách khu vực và lối tắt"
        >
          <List className="h-4 w-4 text-[#04714a]" />
          <span>Khu vực & Lối tắt</span>
        </button>
      )}

      {mobileOverviewOpen && (
        <>
          <div
            onClick={() => setMobileOverviewOpen(false)}
            aria-hidden="true"
            className="absolute inset-0 z-20 bg-slate-900/30 md:hidden"
          />
          <aside
            className="map-float absolute inset-x-2 bottom-2 z-20 flex max-h-[62dvh] flex-col overflow-y-auto rounded-2xl p-4 md:hidden"
            aria-label="Danh sách khu vực trên bản đồ"
          >
            {overviewContent}
          </aside>
        </>
      )}

      {/* Desktop: bảng tổng quan nổi bên phải, thu gọn được để mở rộng bản đồ */}
      {desktopCollapsed ? (
        <button
          type="button"
          onClick={() => setDesktopCollapsed(false)}
          className="map-float absolute right-3 top-3 z-20 hidden h-10 items-center gap-2 rounded-full px-4 text-xs font-semibold text-slate-800 md:inline-flex cursor-pointer"
          aria-label="Mở bảng khu vực"
        >
          <List className="h-4 w-4 text-[#04714a]" />
          {view === 'building' ? 'Điểm hay tìm' : 'Khu vực & Lối tắt'}
        </button>
      ) : (
        <aside
          className="map-float z-20 hidden max-h-[calc(100%-4.5rem)] flex-col overflow-y-auto rounded-2xl p-4 md:absolute md:right-3 md:top-3 md:flex md:w-72 lg:w-[19rem]"
          aria-label="Hướng dẫn sử dụng"
        >
          {overviewContent}
        </aside>
      )}
    </>
  );
}
