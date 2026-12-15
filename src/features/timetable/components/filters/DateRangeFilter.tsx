import { X } from "lucide-react";

interface DateRangeFilterProps {
  dateFrom?: string;
  dateTo?: string;
  onChange: (next: { date_from?: string; date_to?: string }) => void;
  error?: string | null;
}

export function DateRangeFilter({
  dateFrom,
  dateTo,
  onChange,
  error,
}: DateRangeFilterProps) {
  const hasValue = Boolean(dateFrom || dateTo);

  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-1.5">
        <input
          type="date"
          aria-label="Từ ngày"
          value={dateFrom ?? ""}
          onChange={(e) => onChange({ date_from: e.target.value || undefined, date_to: dateTo })}
          className="min-h-9 rounded-lg border border-border bg-field px-2.5 py-1 text-xs text-foreground outline-none focus:border-brand"
        />
        <span className="text-xs text-muted-foreground">đến</span>
        <input
          type="date"
          aria-label="Đến ngày"
          value={dateTo ?? ""}
          onChange={(e) => onChange({ date_from: dateFrom, date_to: e.target.value || undefined })}
          className="min-h-9 rounded-lg border border-border bg-field px-2.5 py-1 text-xs text-foreground outline-none focus:border-brand"
        />
        {hasValue && (
          <button
            type="button"
            onClick={() => onChange({ date_from: undefined, date_to: undefined })}
            aria-label="Xóa khoảng ngày"
            className="inline-flex size-8 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:bg-hover hover:text-foreground cursor-pointer"
          >
            <X size={13} aria-hidden="true" />
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-[11px] font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
