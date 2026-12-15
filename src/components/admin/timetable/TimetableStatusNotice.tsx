import { AlertCircle, Inbox, Loader2, PlugZap, RefreshCw } from "lucide-react";

export type NoticeVariant = "empty" | "not_configured" | "error" | "processing";

interface TimetableStatusNoticeProps {
  variant: NoticeVariant;
  title: string;
  description?: string;
  onRetry?: () => void;
  retryLabel?: string;
  compact?: boolean;
}

export function TimetableStatusNotice({
  variant,
  title,
  description,
  onRetry,
  retryLabel = "Thử lại",
  compact = false,
}: TimetableStatusNoticeProps) {
  const padding = compact ? "px-3.5 py-4" : "px-4 py-6";

  if (variant === "error") {
    return (
      <div
        role="alert"
        className={`flex flex-col items-center justify-center rounded-xl border border-rose-200 bg-rose-50/70 dark:border-rose-900/60 dark:bg-rose-950/30 text-center ${padding}`}
      >
        <AlertCircle size={18} className="mb-2 text-rose-600 dark:text-rose-400" />
        <p className="text-sm font-medium text-rose-800 dark:text-rose-200">{title}</p>
        {description && (
          <p className="mt-1 max-w-md text-xs text-rose-700/90 dark:text-rose-300/90">
            {description}
          </p>
        )}
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-rose-300 dark:border-rose-800 bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-hover cursor-pointer"
          >
            <RefreshCw size={12} />
            {retryLabel}
          </button>
        )}
      </div>
    );
  }

  if (variant === "processing") {
    return (
      <div
        role="status"
        className={`flex flex-col items-center justify-center rounded-xl border border-brand/25 bg-brand-soft/35 text-center ${padding}`}
      >
        <Loader2 size={18} className="mb-2 animate-spin text-brand-text" />
        <p className="text-sm font-medium text-foreground">{title}</p>
        {description && (
          <p className="mt-1 max-w-md text-xs text-muted-foreground">{description}</p>
        )}
      </div>
    );
  }

  if (variant === "not_configured") {
    return (
      <div
        className={`flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-surface/60 text-center ${padding}`}
      >
        <PlugZap size={18} className="mb-2 text-muted-foreground" />
        <p className="text-sm font-medium text-foreground">{title}</p>
        {description && (
          <p className="mt-1 max-w-md text-xs text-muted-foreground">{description}</p>
        )}
      </div>
    );
  }

  return (
    <div
      className={`flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-surface/50 text-center ${padding}`}
    >
      <Inbox size={18} className="mb-2 text-muted-foreground" />
      <p className="text-sm font-medium text-foreground">{title}</p>
      {description && (
        <p className="mt-1 max-w-md text-xs text-muted-foreground">{description}</p>
      )}
    </div>
  );
}

export function formatTimetableDateTime(value?: string): string {
  if (!value) return "Chưa có";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
