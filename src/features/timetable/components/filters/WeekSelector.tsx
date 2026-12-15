import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import type { TimetableWeek } from "../../types/timetable.types";
import { formatViDate } from "../../utils/timetable-format";

interface WeekSelectorProps {
  week?: number;
  weeks: readonly TimetableWeek[];
  onChange: (week: number | undefined) => void;
}

export function WeekSelector({ week, weeks, onChange }: WeekSelectorProps) {
  const uniqueWeeks = Array.from(
    new Map(weeks.map((w) => [w.week, w])).values(),
  ).sort((a, b) => a.week - b.week);

  const weekNumbers = uniqueWeeks.map((w) => w.week);
  const currentIdx = week !== undefined ? weekNumbers.indexOf(week) : -1;

  const prevWeek =
    week === undefined
      ? uniqueWeeks[0]?.week
      : currentIdx > 0
        ? weekNumbers[currentIdx - 1]
        : Math.max(1, week - 1);

  const nextWeek =
    week === undefined
      ? uniqueWeeks[uniqueWeeks.length - 1]?.week
      : currentIdx >= 0 && currentIdx < weekNumbers.length - 1
        ? weekNumbers[currentIdx + 1]
        : Math.min(53, week + 1);

  return (
    <div className="inline-flex items-center rounded-lg border border-border bg-field">
      <button
        type="button"
        onClick={() => prevWeek !== undefined && onChange(prevWeek)}
        disabled={prevWeek === undefined || (week !== undefined && week <= 1)}
        aria-label="Tuần trước"
        title="Tuần trước"
        className="flex size-9 items-center justify-center rounded-l-lg text-fg-secondary transition-colors hover:bg-hover hover:text-foreground disabled:opacity-40 cursor-pointer"
      >
        <ChevronLeft size={15} aria-hidden="true" />
      </button>

      <div className="relative flex items-center border-x border-border-subtle">
        <Calendar
          size={13}
          aria-hidden="true"
          className="pointer-events-none absolute left-2.5 text-brand-text"
        />
        <select
          aria-label="Chọn tuần học"
          value={week ?? ""}
          onChange={(e) => onChange(e.target.value ? Number(e.target.value) : undefined)}
          className="min-h-9 appearance-none bg-transparent py-1.5 pl-8 pr-6 text-xs font-semibold text-foreground outline-none cursor-pointer"
        >
          <option value="">Tuần hiện hành</option>
          {uniqueWeeks.map((w) => (
            <option key={w.week} value={w.week}>
              Tuần {w.week} ({formatViDate(w.start_date)} – {formatViDate(w.end_date)})
              {w.total_sessions === 0 && w.total_exams === 0 ? " · Chưa có dữ liệu" : ""}
            </option>
          ))}
          {week !== undefined && !weekNumbers.includes(week) && (
            <option value={week}>Tuần {week}</option>
          )}
        </select>
      </div>

      <button
        type="button"
        onClick={() => nextWeek !== undefined && onChange(nextWeek)}
        disabled={nextWeek === undefined || (week !== undefined && week >= 53)}
        aria-label="Tuần tiếp theo"
        title="Tuần tiếp theo"
        className="flex size-9 items-center justify-center rounded-r-lg text-fg-secondary transition-colors hover:bg-hover hover:text-foreground disabled:opacity-40 cursor-pointer"
      >
        <ChevronRight size={15} aria-hidden="true" />
      </button>
    </div>
  );
}
