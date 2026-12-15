import { useMemo } from "react";
import { SHIFT_META, WEEK_DAY_NUMBERS } from "../../constants/timetable-status";
import type { TimeShift, TimetableEntry } from "../../types/timetable.types";
import {
  formatDayOfWeek,
  formatViShortDate,
  getVisualSessionBucket,
} from "../../utils/timetable-format";
import { TimetableSessionCard } from "./TimetableSessionCard";

interface TimetableTimeGridProps {
  entries: readonly TimetableEntry[];
  weekStartDate?: string;
  onSelectEntry?: (entry: TimetableEntry) => void;
  showCampus?: boolean;
  showLecturer?: boolean;
}

const SHIFTS: readonly TimeShift[] = ["MORNING", "AFTERNOON", "EVENING"];

function computeDayDateMap(
  weekStartDate: string | undefined,
  entries: readonly TimetableEntry[],
): Map<number, string> {
  const map = new Map<number, string>();
  for (const e of entries) {
    if (!map.has(e.day_of_week) && e.date) {
      map.set(e.day_of_week, e.date);
    }
  }
  if (weekStartDate && /^\d{4}-\d{2}-\d{2}$/.test(weekStartDate)) {
    const start = new Date(`${weekStartDate}T00:00:00Z`);
    if (!Number.isNaN(start.getTime())) {
      WEEK_DAY_NUMBERS.forEach((dayNum, offset) => {
        if (!map.has(dayNum)) {
          const d = new Date(start.getTime() + offset * 86_400_000);
          map.set(dayNum, d.toISOString().slice(0, 10));
        }
      });
    }
  }
  return map;
}

/**
 * Desktop/Tablet 7-day weekly timetable grid grouped by returned visual session buckets
 * (Morning / Afternoon / Evening). Overlapping sessions stack vertically and are never hidden.
 */
export function TimetableTimeGrid({
  entries,
  weekStartDate,
  onSelectEntry,
  showCampus = false,
  showLecturer = false,
}: TimetableTimeGridProps) {
  const dayDates = useMemo(
    () => computeDayDateMap(weekStartDate, entries),
    [weekStartDate, entries],
  );

  const grouped = useMemo(() => {
    const matrix = new Map<string, TimetableEntry[]>();
    for (const entry of entries) {
      const bucket = getVisualSessionBucket(entry);
      const key = `${bucket}:${entry.day_of_week}`;
      const list = matrix.get(key) ?? [];
      list.push(entry);
      matrix.set(key, list);
    }
    return matrix;
  }, [entries]);

  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-card">
      <div className="min-w-[980px]">
        {/* Header Row: Shift Axis + Monday..Sunday */}
        <div className="grid grid-cols-[96px_repeat(7,minmax(0,1fr))] border-b border-border bg-surface/60">
          <div className="flex items-center justify-center border-r border-border-subtle px-2 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Buổi
          </div>
          {WEEK_DAY_NUMBERS.map((dayNum) => {
            const iso = dayDates.get(dayNum);
            const dayCount = entries.filter((e) => e.day_of_week === dayNum).length;
            return (
              <div
                key={dayNum}
                className="flex items-center justify-between gap-1 border-r border-border-subtle px-2.5 py-2.5 last:border-r-0"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-foreground">
                    {formatDayOfWeek(dayNum)}
                  </p>
                  {iso && (
                    <p className="font-mono text-[11px] text-muted-foreground">
                      {formatViShortDate(iso)}
                    </p>
                  )}
                </div>
                {dayCount > 0 && (
                  <span className="rounded-full bg-brand-soft px-1.5 py-0.5 font-mono text-[10px] font-semibold text-brand-text">
                    {dayCount}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Body Rows: Morning / Afternoon / Evening */}
        <div className="divide-y divide-border">
          {SHIFTS.map((shift) => (
            <div
              key={shift}
              className="grid grid-cols-[96px_repeat(7,minmax(0,1fr))]"
            >
              <div className="flex flex-col justify-center border-r border-border-subtle bg-surface/35 px-2.5 py-3">
                <span className="text-xs font-semibold text-foreground">
                  {SHIFT_META[shift].label}
                </span>
                <span className="mt-0.5 text-[10px] text-muted-foreground">
                  {SHIFT_META[shift].hint}
                </span>
              </div>

              {WEEK_DAY_NUMBERS.map((dayNum) => {
                const cellEntries = grouped.get(`${shift}:${dayNum}`) ?? [];
                return (
                  <div
                    key={dayNum}
                    className="flex min-h-[112px] flex-col gap-2 border-r border-border-subtle p-2 last:border-r-0"
                  >
                    {cellEntries.map((entry) => (
                      <TimetableSessionCard
                        key={entry.id}
                        entry={entry}
                        onSelect={onSelectEntry}
                        showCampus={showCampus}
                        showLecturer={showLecturer}
                        compact
                      />
                    ))}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
