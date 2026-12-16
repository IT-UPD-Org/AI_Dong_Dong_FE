import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  FileSearch,
  Info,
  Lock,
  MapPin,
  Navigation,
  ShieldQuestion,
  Unlock,
  X,
} from 'lucide-react';
import {
  ACCESS_STATUS_LABELS,
  VERIFICATION_STATUS_LABELS,
} from './tokens';
import { getCategoryIcon } from './categoryIcons';
import type {
  AccessStatus,
  RoomDetailViewModel,
  VerificationStatus,
} from './types';

export interface RoomDetailsPanelProps {
  readonly room: RoomDetailViewModel | null;
  readonly eventOverlayActive: boolean;
  readonly onClose: () => void;
  readonly onSetAsDestination: (roomId: string) => void;
  readonly onSetAsOrigin: (roomId: string) => void;
  readonly onSelectMemberRoom?: (roomId: string) => void;
  readonly onMobileExpandedChange?: (expanded: boolean) => void;
  readonly enableEscapeKey?: boolean;
  readonly className?: string;
}

function VerificationBadge({
  status,
}: {
  readonly status: VerificationStatus;
}) {
  const label = VERIFICATION_STATUS_LABELS[status];

  if (status === 'confirmed') {
    return (
      <span
        data-testid="room-verification-badge"
        className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-[var(--kgn-jade-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--kgn-jade-soft-text)] dark:border-emerald-900"
      >
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }

  if (status === 'image-derived') {
    return (
      <span
        data-testid="room-verification-badge"
        className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-300"
      >
        <FileSearch className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }

  return (
    <span
      data-testid="room-verification-badge"
      className="inline-flex items-center gap-1 rounded-md border border-[var(--kgn-warn-border)] bg-[var(--kgn-warn-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--kgn-warn-text)]"
    >
      <AlertCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

function AccessBadge({ status }: { readonly status: AccessStatus }) {
  const label = ACCESS_STATUS_LABELS[status];
  const Icon =
    status === 'public'
      ? Unlock
      : status === 'restricted'
        ? Lock
        : ShieldQuestion;

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--kgn-text-secondary)]">
      <Icon
        className="h-3.5 w-3.5 shrink-0 text-[var(--kgn-muted)]"
        strokeWidth={1.75}
        aria-hidden="true"
      />
      <span>{label}</span>
    </span>
  );
}

export function RoomDetailsPanel({
  room,
  eventOverlayActive,
  onClose,
  onSetAsDestination,
  onSetAsOrigin,
  onSelectMemberRoom,
  onMobileExpandedChange,
  enableEscapeKey = true,
  className = '',
}: RoomDetailsPanelProps) {
  const [mobileExpanded, setMobileExpanded] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);

  // Reset mobile sheet to compact peek bar whenever selected room changes
  useEffect(() => {
    setMobileExpanded(false);
    setDesktopCollapsed(false);
  }, [room?.id]);

  useEffect(() => {
    onMobileExpandedChange?.(Boolean(room && mobileExpanded));
  }, [room, mobileExpanded, onMobileExpandedChange]);

  useEffect(() => {
    if (!room || !enableEscapeKey) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (mobileExpanded) {
        setMobileExpanded(false);
      } else {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [room, enableEscapeKey, mobileExpanded, onClose]);

  if (!room) return null;

  const CategoryIcon = getCategoryIcon(room.category);
  const showEventChip = eventOverlayActive && Boolean(room.eventRole);

  return (
    <>
      {desktopCollapsed && (
        <button
          type="button"
          onClick={() => setDesktopCollapsed(false)}
          aria-label={`Mở bảng chi tiết ${room.code ?? room.titleVi}`}
          className="kgn-surface kgn-transition-colors pointer-events-auto hidden min-h-10 cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[var(--kgn-text)] hover:border-[var(--kgn-border-strong)] md:inline-flex"
        >
          <ChevronLeft className="h-4 w-4 text-[var(--kgn-muted)]" strokeWidth={1.75} aria-hidden="true" />
          {room.code && (
            <span className="kgn-tabular rounded bg-[var(--kgn-jade-soft)] px-1.5 py-0.5 font-mono text-xs text-[var(--kgn-jade-soft-text)]">
              {room.code}
            </span>
          )}
          <span className="max-w-36 truncate">{room.titleVi}</span>
        </button>
      )}

      <aside
        aria-label="Chi tiết phòng"
        data-sheet-state={mobileExpanded ? 'expanded' : 'peek'}
        className={`kgn-surface kgn-transition-panel pointer-events-auto flex w-full flex-col rounded-2xl md:w-[360px] md:max-h-[calc(100dvh-7.5rem)] ${
          desktopCollapsed ? 'md:hidden' : ''
        } ${
          mobileExpanded
            ? 'max-h-[70dvh]'
            : 'max-h-none md:max-h-[calc(100dvh-7.5rem)]'
        } ${className}`}
      >
      {/* Mobile sheet handle */}
      <div
        aria-hidden="true"
        className="flex justify-center pt-2 md:hidden"
      >
        <span className="h-1 w-9 rounded-full bg-[var(--kgn-border-strong)]" />
      </div>

      {/* Header / Mobile peek bar */}
      <div className="flex items-start justify-between gap-2 px-4 pb-3 pt-2.5 md:border-b md:border-[var(--kgn-border)] md:pt-3.5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {room.code && (
              <span className="kgn-tabular inline-flex items-center rounded-md bg-[var(--kgn-jade)] px-2 py-0.5 font-mono text-xs font-semibold text-white">
                {room.code}
              </span>
            )}
            <VerificationBadge status={room.verificationStatus} />
          </div>

          <h2 className="mt-1.5 truncate text-base font-semibold leading-snug text-[var(--kgn-text)] md:whitespace-normal">
            {room.titleVi}
          </h2>

          {room.titleEn && (
            <p
              lang="en"
              className="mt-0.5 truncate text-xs text-[var(--kgn-muted)] md:whitespace-normal"
            >
              {room.titleEn}
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {/* Mobile peek/expand toggle */}
          <button
            type="button"
            onClick={() => setMobileExpanded((prev) => !prev)}
            aria-expanded={mobileExpanded}
            aria-label={
              mobileExpanded
                ? 'Thu gọn chi tiết phòng'
                : 'Mở rộng chi tiết phòng'
            }
            className="kgn-transition-colors inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-xl border border-[var(--kgn-border)] bg-[var(--kgn-panel-subtle)] px-2.5 text-xs font-medium text-[var(--kgn-text)] hover:border-[var(--kgn-border-strong)] md:hidden"
          >
            <span>{mobileExpanded ? 'Thu gọn' : 'Chi tiết'}</span>
            {mobileExpanded ? (
              <ChevronDown className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <ChevronUp className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>

          {/* Desktop collapse button */}
          <button
            type="button"
            onClick={() => setDesktopCollapsed(true)}
            aria-label="Thu gọn bảng chi tiết"
            title="Thu gọn bảng chi tiết"
            className="kgn-transition-colors hidden h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[var(--kgn-muted)] hover:bg-[var(--kgn-panel-subtle)] hover:text-[var(--kgn-text)] md:flex"
          >
            <ChevronRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>

          {/* Close button */}
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng chi tiết phòng"
            title="Đóng chi tiết phòng"
            className="kgn-transition-colors flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-xl text-[var(--kgn-muted)] hover:bg-[var(--kgn-panel-subtle)] hover:text-[var(--kgn-text)] md:min-h-9 md:min-w-9 md:rounded-lg"
          >
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Expandable detail body (always visible on desktop, expandable on mobile) */}
      <div
        className={`${
          mobileExpanded ? 'flex' : 'hidden md:flex'
        } kgn-scroll-panel min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto px-4 pb-4 pt-1 md:pt-3.5`}
      >
        {/* Conditional AsiaCALL 2026 Event Role Chip — ONLY when eventOverlayActive === true */}
        {showEventChip && room.eventRole && (
          <div
            data-testid="room-event-role-chip"
            className="flex items-start gap-2 rounded-xl border border-[var(--kgn-event-badge-border)] bg-[var(--kgn-event-badge-bg)] px-3 py-2.5 text-xs text-[var(--kgn-event-badge-text)]"
          >
            <Calendar
              className="mt-0.5 h-4 w-4 shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                {room.eventRole.eventName} · {room.eventRole.label}
              </p>
              {room.eventRole.detail && (
                <p className="mt-0.5 leading-relaxed opacity-90">
                  {room.eventRole.detail}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Architectural metadata table — strictly factual, never shows fabricated m² or capacity */}
        <dl className="grid grid-cols-[100px_minmax(0,1fr)] gap-x-3 gap-y-2 text-xs">
          <dt className="text-[var(--kgn-muted)]">Khu vực</dt>
          <dd className="font-medium text-[var(--kgn-text)]">
            {room.zoneLabel}
          </dd>

          <dt className="text-[var(--kgn-muted)]">Tầng</dt>
          <dd className="kgn-tabular font-medium text-[var(--kgn-text)]">
            {room.floorLabel}
          </dd>

          <dt className="text-[var(--kgn-muted)]">Phân loại</dt>
          <dd className="inline-flex items-center gap-1.5 font-medium text-[var(--kgn-text)]">
            <CategoryIcon
              className="h-3.5 w-3.5 shrink-0 text-[var(--kgn-muted)]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>{room.categoryLabel}</span>
          </dd>

          <dt className="text-[var(--kgn-muted)]">Quyền truy cập</dt>
          <dd>
            <AccessBadge status={room.accessStatus} />
          </dd>

          {room.aliases && room.aliases.length > 0 && (
            <>
              <dt className="text-[var(--kgn-muted)]">Tên gọi khác</dt>
              <dd className="text-[var(--kgn-text-secondary)]">
                {room.aliases.join(', ')}
              </dd>
            </>
          )}
        </dl>

        {/* Logical group member rooms (e.g. A05-1 & A05-2 inside Hội trường A05) */}
        {room.memberRooms && room.memberRooms.length > 0 && (
          <div className="rounded-xl border border-[var(--kgn-border)] bg-[var(--kgn-panel-subtle)] p-3">
            <p className="text-xs font-medium text-[var(--kgn-muted)]">
              Phòng thành phần trong cụm
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {room.memberRooms.map((member) => (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => onSelectMemberRoom?.(member.id)}
                  className="kgn-transition-colors inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--kgn-border)] bg-[var(--kgn-panel)] px-2.5 text-xs font-medium text-[var(--kgn-text)] hover:border-[var(--kgn-jade)] hover:text-[var(--kgn-jade)] md:min-h-8"
                >
                  <span className="kgn-tabular font-mono font-semibold">
                    {member.code}
                  </span>
                  <span className="text-[var(--kgn-muted)]">
                    {member.label}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Architectural notes */}
        {room.notes && room.notes.length > 0 && (
          <div className="flex flex-col gap-1.5 rounded-xl border border-[var(--kgn-border)] bg-[var(--kgn-panel-subtle)] p-3 text-xs leading-relaxed text-[var(--kgn-text-secondary)]">
            {room.notes.map((note, idx) => (
              <p key={idx} className="flex items-start gap-2">
                <Info
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--kgn-muted)]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>{note}</span>
              </p>
            ))}
          </div>
        )}

        {/* Explicit architectural uncertainties */}
        {room.uncertainties && room.uncertainties.length > 0 && (
          <div className="flex flex-col gap-1.5 rounded-xl border border-[var(--kgn-warn-border)] bg-[var(--kgn-warn-bg)] p-3 text-xs leading-relaxed text-[var(--kgn-warn-text)]">
            <p className="font-semibold">Lưu ý đối chiếu thực địa</p>
            <ul className="list-disc space-y-1 pl-4">
              {room.uncertainties.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Wayfinding action buttons */}
        <div className="mt-1 grid grid-cols-1 gap-2 border-t border-[var(--kgn-border)] pt-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => onSetAsDestination(room.id)}
            className="kgn-transition-colors inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[var(--kgn-jade)] px-3 text-xs font-semibold text-white hover:bg-[var(--kgn-jade-deep)] md:min-h-10"
          >
            <Navigation
              className="h-4 w-4 shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>Chỉ đường đến đây</span>
          </button>

          <button
            type="button"
            onClick={() => onSetAsOrigin(room.id)}
            className="kgn-transition-colors inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[var(--kgn-border)] bg-[var(--kgn-panel)] px-3 text-xs font-semibold text-[var(--kgn-text)] hover:border-[var(--kgn-border-strong)] hover:bg-[var(--kgn-panel-subtle)] md:min-h-10"
          >
            <MapPin
              className="h-4 w-4 shrink-0 text-[var(--kgn-jade)]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>Chọn làm điểm đi</span>
          </button>
        </div>
      </div>
      </aside>
    </>
  );
}
