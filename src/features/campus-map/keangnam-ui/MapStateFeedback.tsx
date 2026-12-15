import { useState } from 'react';
import {
  AlertTriangle,
  Database,
  Info,
  Loader2,
  RefreshCw,
  X,
} from 'lucide-react';
import type { MapStateError, MapUiStatus } from './types';

export interface MapStateFeedbackProps {
  readonly status: MapUiStatus;
  readonly webglAvailable: boolean;
  readonly error?: MapStateError | null;
  readonly loadingLabel?: string;
  readonly missingDataTitle?: string;
  readonly missingDataDescription?: string;
  readonly onRetry?: () => void;
  readonly onSwitchCampus?: () => void;
  readonly className?: string;
}

export function MapStateFeedback({
  status,
  webglAvailable,
  error = null,
  loadingLabel = 'Đang tải sơ đồ mặt bằng...',
  missingDataTitle = 'Chưa có dữ liệu sơ đồ không gian',
  missingDataDescription = 'Dữ liệu mặt bằng cho khu vực hoặc tầng này hiện chưa sẵn sàng. Bạn có thể thử tải lại hoặc chuyển sang cơ sở khác.',
  onRetry,
  onSwitchCampus,
  className = '',
}: MapStateFeedbackProps) {
  const [webglBannerDismissed, setWebglBannerDismissed] = useState(false);

  const showWebglBanner =
    !webglAvailable && !webglBannerDismissed && status === 'ready';

  return (
    <>
      {/* Non-blocking dismissible WebGL 2D fallback notice */}
      {showWebglBanner && (
        <div
          role="status"
          aria-live="polite"
          data-testid="webgl-fallback-banner"
          className={`kgn-surface pointer-events-auto flex max-w-[min(32rem,calc(100vw-1.5rem))] items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs text-[var(--kgn-text-secondary)] ${className}`}
        >
          <Info
            className="h-4 w-4 shrink-0 text-[var(--kgn-nav)]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <p className="min-w-0 flex-1 leading-snug">
            Trình duyệt không hỗ trợ WebGL — bản đồ đã tự động chuyển sang chế
            độ 2D.
          </p>
          <button
            type="button"
            onClick={() => setWebglBannerDismissed(true)}
            aria-label="Đóng thông báo chế độ 2D"
            className="kgn-transition-colors flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[var(--kgn-muted)] hover:bg-[var(--kgn-panel-subtle)] hover:text-[var(--kgn-text)] md:min-h-8 md:min-w-8"
          >
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Blocking viewport states: loading, missing-data, error */}
      {status === 'loading' && (
        <div
          role="progressbar"
          aria-busy="true"
          aria-valuetext={loadingLabel}
          data-testid="map-state-loading"
          className="pointer-events-auto absolute inset-0 z-20 flex items-center justify-center bg-[var(--kgn-bg)]/85 p-4"
        >
          <div className="kgn-surface flex w-full max-w-sm flex-col items-center gap-3 rounded-2xl p-6 text-center">
            <span
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--kgn-jade-soft)] text-[var(--kgn-jade)]"
              aria-hidden="true"
            >
              <Loader2 className="h-5 w-5 animate-spin" strokeWidth={1.75} />
            </span>
            <p className="text-sm font-semibold text-[var(--kgn-text)]">
              {loadingLabel}
            </p>
            <p className="text-xs leading-relaxed text-[var(--kgn-muted)]">
              Đang dựng lớp hình học phòng, hành lang và chỉ mục tìm kiếm nội bộ.
            </p>
          </div>
        </div>
      )}

      {status === 'missing-data' && (
        <div
          role="status"
          data-testid="map-state-missing-data"
          className="pointer-events-auto absolute inset-0 z-20 flex items-center justify-center bg-[var(--kgn-bg)]/90 p-4"
        >
          <div className="kgn-surface flex w-full max-w-md flex-col items-center gap-3 rounded-2xl p-6 text-center">
            <span
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--kgn-panel-subtle)] text-[var(--kgn-muted)]"
              aria-hidden="true"
            >
              <Database className="h-5 w-5" strokeWidth={1.75} />
            </span>
            <h2 className="text-base font-semibold text-[var(--kgn-text)]">
              {missingDataTitle}
            </h2>
            <p className="text-xs leading-relaxed text-[var(--kgn-muted)]">
              {missingDataDescription}
            </p>
            {(onRetry || onSwitchCampus) && (
              <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
                {onRetry && (
                  <button
                    type="button"
                    onClick={onRetry}
                    className="kgn-transition-colors inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-[var(--kgn-jade)] px-4 text-xs font-semibold text-white hover:bg-[var(--kgn-jade-deep)]"
                  >
                    <RefreshCw
                      className="h-4 w-4"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span>Thử tải lại</span>
                  </button>
                )}
                {onSwitchCampus && (
                  <button
                    type="button"
                    onClick={onSwitchCampus}
                    className="kgn-transition-colors inline-flex min-h-11 cursor-pointer items-center rounded-xl border border-[var(--kgn-border)] bg-[var(--kgn-panel)] px-4 text-xs font-medium text-[var(--kgn-text)] hover:bg-[var(--kgn-panel-subtle)]"
                  >
                    Chuyển cơ sở khác
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {status === 'error' && (
        <div
          role="alert"
          data-testid="map-state-error"
          className="pointer-events-auto absolute inset-0 z-20 flex items-center justify-center bg-[var(--kgn-bg)]/90 p-4"
        >
          <div className="kgn-surface flex w-full max-w-md flex-col items-center gap-3 rounded-2xl p-6 text-center">
            <span
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--kgn-error-border)] bg-[var(--kgn-error-bg)] text-[var(--kgn-error-text)]"
              aria-hidden="true"
            >
              <AlertTriangle className="h-5 w-5" strokeWidth={1.75} />
            </span>
            <h2 className="text-base font-semibold text-[var(--kgn-text)]">
              {error?.title ?? 'Không thể hiển thị sơ đồ tầng'}
            </h2>
            <p className="text-xs leading-relaxed text-[var(--kgn-muted)]">
              {error?.message ??
                'Đã xảy ra sự cố khi tải dữ liệu mặt bằng. Vui lòng thử lại.'}
            </p>
            {error?.code && (
              <p className="kgn-tabular rounded-md border border-[var(--kgn-border)] bg-[var(--kgn-panel-subtle)] px-2 py-0.5 font-mono text-[11px] text-[var(--kgn-muted)]">
                Mã lỗi: {error.code}
              </p>
            )}
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="kgn-transition-colors mt-1 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-[var(--kgn-jade)] px-4 text-xs font-semibold text-white hover:bg-[var(--kgn-jade-deep)]"
              >
                <RefreshCw
                  className="h-4 w-4"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>Thử tải lại</span>
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
