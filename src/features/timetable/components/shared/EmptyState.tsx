import { CalendarX2, Inbox, RotateCcw } from "lucide-react";
import type { ReactNode } from "react";

interface EmptyStateProps {
  title: string;
  description?: string;
  variant?: "empty" | "no_week_data";
  actionLabel?: string;
  onAction?: () => void;
  extraAction?: ReactNode;
}

export function EmptyState({
  title,
  description,
  variant = "empty",
  actionLabel,
  onAction,
  extraAction,
}: EmptyStateProps) {
  const Icon = variant === "no_week_data" ? CalendarX2 : Inbox;

  return (
    <div
      data-testid={variant === "no_week_data" ? "timetable-no-week-data" : "timetable-empty-state"}
      className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-surface/45 px-6 py-10 text-center"
    >
      <div className="mb-3 flex size-11 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground">
        <Icon size={20} aria-hidden="true" />
      </div>
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      {description && (
        <p className="mt-1.5 max-w-md text-xs leading-relaxed text-muted-foreground">
          {description}
        </p>
      )}
      {(onAction || extraAction) && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          {onAction && actionLabel && (
            <button
              type="button"
              onClick={onAction}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-hover cursor-pointer"
            >
              <RotateCcw size={13} aria-hidden="true" />
              <span>{actionLabel}</span>
            </button>
          )}
          {extraAction}
        </div>
      )}
    </div>
  );
}
