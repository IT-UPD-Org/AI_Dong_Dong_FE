import { X } from 'lucide-react';
import type { EventOverlayMetadata, LegendItem, LegendSwatchKind } from './types';

export interface MapLegendProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly eventOverlayActive: boolean;
  readonly eventOverlay?: EventOverlayMetadata | null;
  readonly items?: readonly LegendItem[];
  readonly className?: string;
}

const DEFAULT_LEGEND_ITEMS: readonly LegendItem[] = [
  { id: 'rooms', label: 'Phòng học / Phòng chức năng', swatch: 'room', group: 'spaces' },
  { id: 'library', label: 'Thư viện', swatch: 'library', group: 'spaces' },
  { id: 'hall', label: 'Hội trường / Giảng đường', swatch: 'hall', group: 'spaces' },
  { id: 'multimedia', label: 'Multimedia Lab', swatch: 'multimedia', group: 'spaces' },
  { id: 'canteen', label: 'Căn tin', swatch: 'canteen', group: 'amenities' },
  { id: 'open-space', label: 'Không gian mở', swatch: 'open_space', group: 'amenities' },
  { id: 'restroom', label: 'Nhà vệ sinh', swatch: 'restroom', group: 'amenities' },
  { id: 'elevator', label: 'Thang máy công cộng', swatch: 'elevator', group: 'amenities' },
  { id: 'entrance', label: 'Lối vào / Kết nối bãi xe', swatch: 'entrance', group: 'amenities' },
  {
    id: 'core',
    label: 'Lõi tòa nhà / Khu vực chưa xác minh (không dẫn đường)',
    swatch: 'core',
    group: 'non-routable',
  },
  { id: 'route', label: 'Tuyến chỉ đường nội bộ', swatch: 'route', group: 'navigation' },
];

const DEFAULT_EVENT_LEGEND_ITEMS: readonly LegendItem[] = [
  {
    id: 'event-plenary',
    label: 'Phiên toàn thể (Plenary)',
    swatch: 'event-plenary',
    group: 'event',
  },
  {
    id: 'event-parallel',
    label: 'Phiên song song (Parallel)',
    swatch: 'event-parallel',
    group: 'event',
  },
  {
    id: 'event-checkin',
    label: 'Khu vực Check-in (tạm thời)',
    swatch: 'event-checkin',
    group: 'event',
  },
];

function Swatch({ kind }: { readonly kind: LegendSwatchKind }) {
  if (kind === 'route') {
    return (
      <span
        aria-hidden="true"
        className="flex h-3.5 w-6 shrink-0 items-center gap-0.5"
      >
        <span className="h-0 flex-1 border-t-2 border-dashed border-[var(--kgn-nav)]" />
        <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--kgn-dest)]" />
      </span>
    );
  }

  if (kind === 'core') {
    return (
      <span
        aria-hidden="true"
        className="kgn-hatch-swatch h-3.5 w-4 shrink-0 rounded-[4px] border border-[var(--kgn-border-strong)]"
      />
    );
  }

  if (kind === 'event-plenary') {
    return (
      <span
        aria-hidden="true"
        className="h-3.5 w-4 shrink-0 rounded-[4px] border"
        style={{
          backgroundColor: 'var(--kgn-event-plenary)',
          borderColor: 'var(--kgn-event-plenary-stroke)',
        }}
      />
    );
  }

  if (kind === 'event-parallel') {
    return (
      <span
        aria-hidden="true"
        className="h-3.5 w-4 shrink-0 rounded-[4px] border"
        style={{
          backgroundColor: 'var(--kgn-event-parallel)',
          borderColor: 'var(--kgn-event-parallel-stroke)',
        }}
      />
    );
  }

  if (kind === 'event-checkin') {
    return (
      <span
        aria-hidden="true"
        className="h-3.5 w-4 shrink-0 rounded-[4px] border"
        style={{
          backgroundColor: 'var(--kgn-event-checkin)',
          borderColor: 'var(--kgn-event-checkin-stroke)',
        }}
      />
    );
  }

  const colorMap: Record<
    Exclude<
      LegendSwatchKind,
      'route' | 'core' | 'event-plenary' | 'event-parallel' | 'event-checkin'
    >,
    { bg: string; border: string }
  > = {
    room: {
      bg: 'var(--kgn-cat-room-bg, #F8FAFC)',
      border: 'var(--kgn-cat-room-border, #CBD5E1)',
    },
    library: {
      bg: 'var(--kgn-cat-library-bg, #D1FAE5)',
      border: 'var(--kgn-cat-library-border, #34D399)',
    },
    hall: {
      bg: 'var(--kgn-cat-hall-bg, #EEF2FF)',
      border: 'var(--kgn-cat-hall-border, #A5B4FC)',
    },
    multimedia: {
      bg: 'var(--kgn-cat-multimedia-bg, #FCE7F3)',
      border: 'var(--kgn-cat-multimedia-border, #F472B6)',
    },
    canteen: {
      bg: 'var(--kgn-cat-canteen-bg, #FEF3C7)',
      border: 'var(--kgn-cat-canteen-border, #F59E0B)',
    },
    restroom: {
      bg: 'var(--kgn-cat-restroom-bg, #CCFBF1)',
      border: 'var(--kgn-cat-restroom-border, #2DD4BF)',
    },
    elevator: {
      bg: 'var(--kgn-cat-elevator-bg, #DBEAFE)',
      border: 'var(--kgn-cat-elevator-border, #60A5FA)',
    },
    open_space: {
      bg: 'var(--kgn-cat-open-space-bg, #E0F2FE)',
      border: 'var(--kgn-cat-open-space-border, #38BDF8)',
    },
    entrance: {
      bg: 'var(--kgn-cat-entrance-bg, #D1FAE5)',
      border: 'var(--kgn-cat-entrance-border, #087F5B)',
    },
  };

  const swatchStyle = colorMap[kind];

  return (
    <span
      aria-hidden="true"
      className="h-3.5 w-4 shrink-0 rounded-[4px] border"
      style={{
        backgroundColor: swatchStyle.bg,
        borderColor: swatchStyle.border,
      }}
    />
  );
}

export function MapLegend({
  open,
  onClose,
  eventOverlayActive,
  eventOverlay = null,
  items = DEFAULT_LEGEND_ITEMS,
  className = '',
}: MapLegendProps) {
  if (!open) return null;

  const spaces = items.filter((i) => i.group === 'spaces');
  const amenities = items.filter((i) => i.group === 'amenities');
  const nonRoutable = items.filter((i) => i.group === 'non-routable');
  const navigation = items.filter((i) => i.group === 'navigation');

  const eventItems: readonly LegendItem[] = eventOverlay?.legendItems
    ? eventOverlay.legendItems.map((entry) => ({
        id: entry.id,
        label: entry.label,
        swatch:
          entry.roleKind === 'plenary'
            ? 'event-plenary'
            : entry.roleKind === 'parallel'
              ? 'event-parallel'
              : 'event-checkin',
        group: 'event',
      }))
    : DEFAULT_EVENT_LEGEND_ITEMS;

  return (
    <aside
      aria-label="Chú giải sơ đồ tầng"
      className={`kgn-surface kgn-scroll-panel kgn-transition-panel max-h-[min(24rem,56dvh)] w-[min(20rem,calc(100vw-1.5rem))] overflow-y-auto rounded-2xl p-4 ${className}`}
    >
      <div className="flex items-center justify-between gap-2 border-b border-[var(--kgn-border)] pb-2.5">
        <h2 className="text-sm font-semibold text-[var(--kgn-text)]">
          Chú giải sơ đồ
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng chú giải"
          className="kgn-transition-colors flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[var(--kgn-muted)] hover:bg-[var(--kgn-panel-subtle)] hover:text-[var(--kgn-text)]"
        >
          <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>

      <div className="mt-3 flex flex-col gap-3 text-xs">
        {spaces.length > 0 && (
          <section>
            <h3 className="mb-1.5 font-medium text-[var(--kgn-muted)]">
              Không gian &amp; Phòng
            </h3>
            <ul className="space-y-1.5">
              {spaces.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center gap-2 text-[var(--kgn-text-secondary)]"
                >
                  <Swatch kind={item.swatch} />
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {amenities.length > 0 && (
          <section>
            <h3 className="mb-1.5 font-medium text-[var(--kgn-muted)]">
              Tiện ích &amp; Lối vào
            </h3>
            <ul className="space-y-1.5">
              {amenities.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center gap-2 text-[var(--kgn-text-secondary)]"
                >
                  <Swatch kind={item.swatch} />
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {(nonRoutable.length > 0 || navigation.length > 0) && (
          <section>
            <h3 className="mb-1.5 font-medium text-[var(--kgn-muted)]">
              Cấu trúc &amp; Dẫn đường
            </h3>
            <ul className="space-y-1.5">
              {[...nonRoutable, ...navigation].map((item) => (
                <li
                  key={item.id}
                  className="flex items-start gap-2 text-[var(--kgn-text-secondary)]"
                >
                  <span className="mt-0.5">
                    <Swatch kind={item.swatch} />
                  </span>
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {eventOverlayActive && (
          <section
            data-testid="legend-event-section"
            className="rounded-xl border border-[var(--kgn-event-badge-border)] bg-[var(--kgn-event-badge-bg)] p-2.5"
          >
            <h3 className="mb-1.5 font-medium text-[var(--kgn-event-badge-text)]">
              {eventOverlay?.label ?? 'Lớp sự kiện: AsiaCALL 2026'}
            </h3>
            <ul className="space-y-1.5">
              {eventItems.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center gap-2 text-[var(--kgn-text)]"
                >
                  <Swatch kind={item.swatch} />
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </aside>
  );
}
