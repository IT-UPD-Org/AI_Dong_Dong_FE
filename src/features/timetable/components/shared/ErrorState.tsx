import { AlertCircle, RefreshCw } from "lucide-react";

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
}

export function ErrorState({
  title = "Không thể tải dữ liệu thời khóa biểu",
  message,
  onRetry,
  retryLabel = "Thử lại",
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      data-testid="timetable-error-state"
      className="flex flex-col items-center justify-center rounded-xl border border-rose-200 bg-rose-50/75 px-6 py-8 text-center dark:border-rose-900/60 dark:bg-rose-950/30"
    >
      <div className="mb-3 flex size-10 items-center justify-center rounded-xl bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-300">
        <AlertCircle size={20} aria-hidden="true" />
      </div>
      <h3 className="text-sm font-semibold text-rose-900 dark:text-rose-200">{title}</h3>
      <p className="mt-1 max-w-lg text-xs leading-relaxed text-rose-700 dark:text-rose-300">
        {message}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-rose-300 bg-card px-3.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-hover cursor-pointer dark:border-rose-800"
        >
          <RefreshCw size={13} aria-hidden="true" />
          <span>{retryLabel}</span>
        </button>
      )}
    </div>
  );
}
