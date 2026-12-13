import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import {
  buildDayPeriod,
  buildMonthPeriod,
  buildPeriodForType,
  buildWeekPeriodFromDate,
  formatPeriodRangeVi,
  parseLocalDateKey,
  shiftPeriod,
  toMonthInputValue,
} from "../../lib/periodUtils";
import type {
  AnalysisPeriod,
  AnalysisPeriodType,
} from "../../types/academic-analytics";

interface TimeFilterProps {
  period: AnalysisPeriod;
  onChange: (next: AnalysisPeriod) => void;
  disabled?: boolean;
}

const PERIOD_MODES: Array<{ type: AnalysisPeriodType; label: string }> = [
  { type: "day", label: "Ngày" },
  { type: "week", label: "Tuần" },
  { type: "month", label: "Tháng" },
];

export function TimeFilter({
  period,
  onChange,
  disabled = false,
}: TimeFilterProps) {
  const handleModeChange = (nextType: AnalysisPeriodType) => {
    if (nextType === period.type) return;
    onChange(buildPeriodForType(nextType, new Date()));
  };

  const handleDatePickerChange = (value: string) => {
    if (!value) return;
    if (period.type === "day") {
      onChange(buildDayPeriod(value));
    } else if (period.type === "week") {
      onChange(buildWeekPeriodFromDate(parseLocalDateKey(value)));
    }
  };

  const handleMonthPickerChange = (value: string) => {
    if (!value) return;
    const [y, m] = value.split("-").map(Number);
    if (!y || !m) return;
    onChange(buildMonthPeriod(y, m - 1));
  };

  const handleResetToCurrent = () => {
    onChange(buildPeriodForType(period.type, new Date()));
  };

  const currentShortcutLabel =
    period.type === "day"
      ? "Hôm nay"
      : period.type === "week"
        ? "Tuần này"
        : "Tháng này";

  return (
    <div
      aria-label="Bộ lọc thời gian phân tích"
      className="flex flex-wrap items-center justify-between gap-2.5"
    >
      <div className="flex flex-wrap items-center gap-2">
        {/* Segmented Day / Week / Month */}
        <div
          role="group"
          aria-label="Loại khoảng thời gian"
          className="inline-flex items-center rounded-lg bg-surface p-0.5 text-xs"
        >
          {PERIOD_MODES.map(({ type, label }) => {
            const active = period.type === type;
            return (
              <button
                key={type}
                type="button"
                disabled={disabled}
                aria-pressed={active}
                onClick={() => handleModeChange(type)}
                className={`h-7 rounded-md px-2.5 font-medium transition-colors cursor-pointer disabled:cursor-not-allowed ${
                  active
                    ? "bg-card text-brand-text font-semibold shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* Step back / Picker / Step forward */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={disabled}
            onClick={() => onChange(shiftPeriod(period, -1))}
            aria-label={
              period.type === "day"
                ? "Ngày trước"
                : period.type === "week"
                  ? "Tuần trước"
                  : "Tháng trước"
            }
            className="flex size-8 items-center justify-center rounded-lg border border-border-subtle bg-field text-fg-secondary transition-colors hover:border-brand/50 hover:text-foreground disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft size={14} aria-hidden="true" />
          </button>

          {period.type === "month" ? (
            <input
              type="month"
              aria-label="Chọn tháng và năm"
              disabled={disabled}
              value={toMonthInputValue(period.start_date)}
              onChange={(e) => handleMonthPickerChange(e.target.value)}
              className="h-8 rounded-lg border border-border-subtle bg-field px-2.5 font-mono text-xs text-foreground outline-none focus:border-brand disabled:opacity-50"
            />
          ) : (
            <input
              type="date"
              aria-label={
                period.type === "day"
                  ? "Chọn ngày phân tích"
                  : "Chọn ngày bất kỳ trong tuần phân tích"
              }
              disabled={disabled}
              value={period.start_date}
              onChange={(e) => handleDatePickerChange(e.target.value)}
              className="h-8 rounded-lg border border-border-subtle bg-field px-2.5 font-mono text-xs text-foreground outline-none focus:border-brand disabled:opacity-50"
            />
          )}

          <button
            type="button"
            disabled={disabled}
            onClick={() => onChange(shiftPeriod(period, 1))}
            aria-label={
              period.type === "day"
                ? "Ngày tiếp theo"
                : period.type === "week"
                  ? "Tuần tiếp theo"
                  : "Tháng tiếp theo"
            }
            className="flex size-8 items-center justify-center rounded-lg border border-border-subtle bg-field text-fg-secondary transition-colors hover:border-brand/50 hover:text-foreground disabled:opacity-40 cursor-pointer"
          >
            <ChevronRight size={14} aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          disabled={disabled}
          onClick={handleResetToCurrent}
          className="h-8 rounded-lg px-2 text-xs font-medium text-muted-foreground transition-colors hover:text-brand-text disabled:opacity-40 cursor-pointer"
        >
          {currentShortcutLabel}
        </button>
      </div>

      {/* Quiet Period Readout */}
      <div className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
        <Calendar size={13} className="text-brand-text shrink-0" aria-hidden="true" />
        <span
          data-testid="active-period-range"
          className="font-mono font-medium tabular-nums text-foreground"
        >
          {formatPeriodRangeVi(period)}
        </span>
      </div>
    </div>
  );
}
