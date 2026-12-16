import { useEffect, useId, useState } from 'react';
import {
  AlertTriangle,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  ChevronUp,
  CornerUpLeft,
  CornerUpRight,
  Flag,
  Info,
  MapPin,
  Navigation,
  RouteOff,
  Trash2,
  X,
} from 'lucide-react';
import type {
  RouteEndpointOption,
  RouteStepDirection,
  RouteViewModel,
} from './types';

export interface RoutePanelProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly route: RouteViewModel;
  readonly endpointOptions: readonly RouteEndpointOption[];
  readonly originId: string;
  readonly destinationId: string;
  readonly onOriginChange: (id: string) => void;
  readonly onDestinationChange: (id: string) => void;
  readonly onSwapEndpoints: () => void;
  readonly onClearRoute: () => void;
  readonly onMobileExpandedChange?: (expanded: boolean) => void;
  readonly className?: string;
}

export const REFERENCE_ROUTE_WARNING_TEXT =
  'Tuyến tham khảo từ sơ đồ – cần đối chiếu thực địa';

function StepDirectionIcon({
  direction,
}: {
  readonly direction?: RouteStepDirection;
}) {
  switch (direction) {
    case 'start':
      return <MapPin className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />;
    case 'left':
      return <CornerUpLeft className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />;
    case 'right':
      return <CornerUpRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />;
    case 'arrive':
      return <Flag className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />;
    default:
      return <ArrowUp className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />;
  }
}

export function RoutePanel({
  open,
  onClose,
  route,
  endpointOptions,
  originId,
  destinationId,
  onOriginChange,
  onDestinationChange,
  onSwapEndpoints,
  onClearRoute,
  onMobileExpandedChange,
  className = '',
}: RoutePanelProps) {
  const [mobileExpanded, setMobileExpanded] = useState(true);
  const originSelectId = useId();
  const destinationSelectId = useId();

  useEffect(() => {
    if (open) setMobileExpanded(true);
  }, [open, originId, destinationId]);

  useEffect(() => {
    onMobileExpandedChange?.(open && mobileExpanded);
  }, [open, mobileExpanded, onMobileExpandedChange]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const suggestedStarts = endpointOptions.filter((opt) => opt.isSuggestedStart);
  const otherEndpoints = endpointOptions.filter((opt) => !opt.isSuggestedStart);

  const showReferenceWarning =
    route.status === 'available' &&
    Boolean(
      route.usesImageDerivedSegments ||
        route.verificationStatus === 'image-derived',
    );

  const showVerifiedMeters =
    route.status === 'available' &&
    route.hasVerifiedMetricScale === true &&
    typeof route.verifiedDistanceMeters === 'number' &&
    Number.isFinite(route.verifiedDistanceMeters) &&
    route.verifiedDistanceMeters > 0;

  const additionalWarnings = (route.warnings ?? []).filter(
    (warning) => !showReferenceWarning || warning !== REFERENCE_ROUTE_WARNING_TEXT,
  );

  return (
    <aside
      aria-label="Bảng chỉ đường nội bộ"
      data-sheet-state={mobileExpanded ? 'expanded' : 'peek'}
      className={`kgn-surface kgn-transition-panel pointer-events-auto flex w-full flex-col rounded-2xl md:w-[356px] md:max-h-[calc(100dvh-7.5rem)] ${
        mobileExpanded ? 'max-h-[72dvh]' : 'max-h-none'
      } ${className}`}
    >
      {/* Mobile drag bar */}
      <div aria-hidden="true" className="flex justify-center pt-2 md:hidden">
        <span className="h-1 w-9 rounded-full bg-[var(--kgn-border-strong)]" />
      </div>

      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-[var(--kgn-border)] px-4 pb-3 pt-2.5 md:pt-3.5">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--kgn-nav-soft)] text-[var(--kgn-nav)]"
            aria-hidden="true"
          >
            <Navigation className="h-4 w-4" strokeWidth={1.75} />
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold text-[var(--kgn-text)]">
              Chỉ đường nội bộ
            </h2>
            <p className="truncate text-[11px] text-[var(--kgn-muted)]">
              Chọn điểm thủ công · Không dùng GPS trực tiếp
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => setMobileExpanded((prev) => !prev)}
            aria-expanded={mobileExpanded}
            aria-label={
              mobileExpanded
                ? 'Thu gọn bảng chỉ đường'
                : 'Mở rộng bảng chỉ đường'
            }
            className="kgn-transition-colors inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-xl border border-[var(--kgn-border)] bg-[var(--kgn-panel-subtle)] px-2.5 text-xs font-medium text-[var(--kgn-text)] md:hidden"
          >
            <span>{mobileExpanded ? 'Thu gọn' : 'Chi tiết'}</span>
            {mobileExpanded ? (
              <ChevronDown className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <ChevronUp className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng chỉ đường"
            className="kgn-transition-colors flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-xl text-[var(--kgn-muted)] hover:bg-[var(--kgn-panel-subtle)] hover:text-[var(--kgn-text)] md:min-h-9 md:min-w-9 md:rounded-lg"
          >
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div
        className={`${
          mobileExpanded ? 'flex' : 'hidden md:flex'
        } kgn-scroll-panel min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto p-4`}
      >
        {/* Manual Start & Destination Selector */}
        <div className="flex items-center gap-2">
          <div className="flex min-w-0 flex-1 flex-col gap-2.5">
            <div className="flex flex-col gap-1">
              <label
                htmlFor={originSelectId}
                className="text-xs font-medium text-[var(--kgn-muted)]"
              >
                Điểm đi (chọn thủ công)
              </label>
              <select
                id={originSelectId}
                value={originId}
                onChange={(event) => onOriginChange(event.target.value)}
                className="kgn-transition-colors h-11 w-full rounded-xl border border-[var(--kgn-border)] bg-[var(--kgn-panel)] px-3 text-xs font-medium text-[var(--kgn-text)] focus:border-[var(--kgn-jade)] md:h-10"
              >
                <option value="">Chọn điểm xuất phát...</option>
                {suggestedStarts.length > 0 && (
                  <optgroup label="Lối vào gợi ý">
                    {suggestedStarts.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.code ? `${opt.code} · ${opt.label}` : opt.label}
                      </option>
                    ))}
                  </optgroup>
                )}
                {otherEndpoints.length > 0 && (
                  <optgroup label="Phòng &amp; Tiện ích">
                    {otherEndpoints.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.code ? `${opt.code} · ${opt.label}` : opt.label}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor={destinationSelectId}
                className="text-xs font-medium text-[var(--kgn-muted)]"
              >
                Điểm đến
              </label>
              <select
                id={destinationSelectId}
                value={destinationId}
                onChange={(event) => onDestinationChange(event.target.value)}
                className="kgn-transition-colors h-11 w-full rounded-xl border border-[var(--kgn-border)] bg-[var(--kgn-panel)] px-3 text-xs font-medium text-[var(--kgn-text)] focus:border-[var(--kgn-jade)] md:h-10"
              >
                <option value="">Chọn điểm đến...</option>
                {endpointOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.code ? `${opt.code} · ${opt.label}` : opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={onSwapEndpoints}
            aria-label="Đảo điểm đi và điểm đến"
            title="Đảo chiều"
            className="kgn-transition-colors mt-4 flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[var(--kgn-border)] bg-[var(--kgn-panel-subtle)] text-[var(--kgn-text-secondary)] hover:border-[var(--kgn-border-strong)] hover:text-[var(--kgn-text)] md:min-h-10 md:min-w-10"
          >
            <ArrowUpDown className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        {/* Route States */}
        {route.status === 'idle' && (
          <div className="flex items-start gap-2.5 rounded-xl border border-[var(--kgn-border)] bg-[var(--kgn-panel-subtle)] p-3 text-xs leading-relaxed text-[var(--kgn-muted)]">
            <Info
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--kgn-jade)]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <p>
              Chọn điểm xuất phát (ví dụ: Thang máy Khu C hoặc Lối vào 4MF) và
              phòng cần đến để xem hướng dẫn đi theo hành lang công khai.
            </p>
          </div>
        )}

        {route.status === 'unavailable' && (
          <div
            role="status"
            data-testid="route-unavailable-state"
            className="flex flex-col gap-2 rounded-xl border border-[var(--kgn-warn-border)] bg-[var(--kgn-warn-bg)] p-3.5 text-xs text-[var(--kgn-warn-text)]"
          >
            <div className="flex items-center gap-2 font-semibold">
              <RouteOff
                className="h-4 w-4 shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>Không thể tạo tuyến đường</span>
            </div>
            <p className="leading-relaxed">
              {route.unavailableReason ??
                'Điểm đến hoặc hành lang kết nối chưa có dữ liệu lối đi công khai được xác minh.'}
            </p>
          </div>
        )}

        {route.status === 'available' && (
          <div className="flex flex-col gap-3">
            {/* Prominent verification notice banner for image-derived route segments */}
            {showReferenceWarning && (
              <div
                role="note"
                data-testid="route-reference-warning"
                className="flex items-start gap-2 rounded-xl border border-[var(--kgn-warn-border)] bg-[var(--kgn-warn-bg)] px-3 py-2.5 text-xs font-medium leading-snug text-[var(--kgn-warn-text)]"
              >
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>{REFERENCE_ROUTE_WARNING_TEXT}</span>
              </div>
            )}

            {/* Route summary header — topological steps only unless verified scale exists */}
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--kgn-border)] bg-[var(--kgn-panel-subtle)] px-3 py-2 text-xs">
              <span className="kgn-tabular font-semibold text-[var(--kgn-text)]">
                {route.steps.length} chặng dẫn đường
                {showVerifiedMeters
                  ? ` · ${Math.round(route.verifiedDistanceMeters as number)} m`
                  : ''}
              </span>
              <button
                type="button"
                onClick={onClearRoute}
                className="kgn-transition-colors inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-lg px-2 text-xs font-medium text-[var(--kgn-muted)] hover:bg-[var(--kgn-panel)] hover:text-[var(--kgn-text)]"
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>Xóa tuyến</span>
              </button>
            </div>

            {/* Ordered step-by-step instructions */}
            <ol
              aria-label="Các bước di chuyển"
              className="flex flex-col gap-2"
            >
              {route.steps.map((step, index) => (
                <li
                  key={step.id}
                  className="flex items-start gap-2.5 rounded-xl border border-[var(--kgn-border)] bg-[var(--kgn-panel)] p-2.5 text-xs"
                >
                  <span
                    className={`kgn-tabular flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${
                      step.direction === 'arrive'
                        ? 'bg-[var(--kgn-dest)] text-white'
                        : step.direction === 'start'
                          ? 'bg-[var(--kgn-jade)] text-white'
                          : 'bg-[var(--kgn-panel-subtle)] text-[var(--kgn-text-secondary)]'
                    }`}
                    aria-hidden="true"
                  >
                    <StepDirectionIcon direction={step.direction} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="leading-relaxed text-[var(--kgn-text)]">
                      <span className="kgn-tabular mr-1.5 font-mono text-[11px] font-semibold text-[var(--kgn-muted)]">
                        {index + 1}.
                      </span>
                      {step.instruction}
                    </p>
                    {step.landmark && (
                      <p className="mt-1 text-[11px] text-[var(--kgn-muted)]">
                        Mốc nhận diện: {step.landmark}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ol>

            {/* Additional route warnings (deduplicated against top reference banner) */}
            {additionalWarnings.length > 0 && (
              <ul className="space-y-1 rounded-xl border border-[var(--kgn-border)] bg-[var(--kgn-panel-subtle)] px-3 py-2 text-[11px] leading-relaxed text-[var(--kgn-muted)]">
                {additionalWarnings.map((warning, idx) => (
                  <li key={idx}>{warning}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
