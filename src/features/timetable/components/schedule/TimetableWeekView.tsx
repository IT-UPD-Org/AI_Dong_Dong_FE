import { useMemo, useState } from "react";
import { WEEK_DAY_NUMBERS } from "../../constants/timetable-status";
import type { TimetableEntry } from "../../types/timetable.types";
import { formatDayOfWeek } from "../../utils/timetable-format";
import { TimetableDayColumn } from "./TimetableDayColumn";
import { TimetableTimeGrid } from "./TimetableTimeGrid";

interface TimetableWeekViewProps {
  entries: readonly TimetableEntry[];
  weekStartDate?: string;
  onSelectEntry?: (entry: TimetableEntry) => void;
  showCampus?: boolean;
  showLecturer?: boolean;
}

/**
 * Responsive Week View:
 * - Desktop / Tablet (>= md): 7-column shift-grouped `TimetableTimeGrid`.
 * - Mobile (< md): Interactive Day Tabs (T2..CN) + single-day column so content is never squeezed.
 */
export function TimetableWeekView({
  entries,
  weekStartDate,
  onSelectEntry,
  showCampus = false,
  showLecturer = false,
}: TimetableWeekViewProps) {
  const firstActiveDay = useMemo(() => {
    const first = entries[0]?.day_of_week;
    return first && first >= 2 && first <= 8 ? first : 2;
  }, [entries]);

  const [mobileDay, setMobileDay] = useState<number>(firstActiveDay);

  const mobileEntries = useMemo(
    () => entries.filter((e) => e.day_of_week === mobileDay),
    [entries, mobileDay],
  );

  return (
    <div data-testid="timetable-week-view" className="space-y-3">
      {/* Mobile Day Switcher (< md) */}
      <div className="space-y-3 md:hidden">
        <div
          role="tablist"
          aria-label="Chọn ngày trong tuần"
          className="flex gap-1 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {WEEK_DAY_NUMBERS.map((dayNum) => {
            const count = entries.filter((e) => e.day_of_week === dayNum).length;
            const active = mobileDay === dayNum;
            return (
              <button
                key={dayNum}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMobileDay(dayNum)}
                className={`flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? "border-brand bg-brand text-brand-foreground"
                    : "border-border bg-card text-fg-secondary hover:bg-hover"
                }`}
              >
                <span>{formatDayOfWeek(dayNum, true)}</span>
                {count > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.2 font-mono text-[10px] ${
                      active ? "bg-brand-foreground/20" : "bg-brand-soft text-brand-text"
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <TimetableDayColumn
          dayOfWeek={mobileDay}
          dateLabel={mobileEntries[0]?.date}
          entries={mobileEntries}
          onSelectEntry={onSelectEntry}
          showCampus={showCampus}
          showLecturer={showLecturer}
        />
      </div>

      {/* Desktop & Tablet Weekly Grid (>= md) */}
      <div className="hidden md:block">
        <TimetableTimeGrid
          entries={entries}
          weekStartDate={weekStartDate}
          onSelectEntry={onSelectEntry}
          showCampus={showCampus}
          showLecturer={showLecturer}
        />
      </div>
    </div>
  );
}
