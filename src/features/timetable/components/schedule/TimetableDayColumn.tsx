import type { TimetableEntry } from "../../types/timetable.types";
import { formatDayOfWeek, formatViShortDate } from "../../utils/timetable-format";
import { TimetableSessionCard } from "./TimetableSessionCard";

interface TimetableDayColumnProps {
  dayOfWeek: number;
  dateLabel?: string;
  entries: readonly TimetableEntry[];
  onSelectEntry?: (entry: TimetableEntry) => void;
  showCampus?: boolean;
  showLecturer?: boolean;
  isToday?: boolean;
}

export function TimetableDayColumn({
  dayOfWeek,
  dateLabel,
  entries,
  onSelectEntry,
  showCampus = false,
  showLecturer = false,
  isToday = false,
}: TimetableDayColumnProps) {
  return (
    <div
      className={`flex min-w-[200px] flex-col rounded-xl border bg-card ${
        isToday ? "border-brand/60 ring-1 ring-brand/20" : "border-border"
      }`}
    >
      <div
        className={`flex items-center justify-between gap-2 border-b px-3 py-2 ${
          isToday ? "border-brand/25 bg-brand-soft/45" : "border-border-subtle bg-surface/50"
        }`}
      >
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-semibold text-foreground">
            {formatDayOfWeek(dayOfWeek)}
          </span>
          {dateLabel && (
            <span className="font-mono text-[11px] text-muted-foreground">
              {formatViShortDate(dateLabel)}
            </span>
          )}
        </div>
        <span className="rounded-full bg-card px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground border border-border-subtle">
          {entries.length}
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-2 p-2">
        {entries.length === 0 ? (
          <div className="flex flex-1 items-center justify-center py-6 text-center text-[11px] text-muted-foreground/75">
            Không có lịch
          </div>
        ) : (
          entries.map((entry) => (
            <TimetableSessionCard
              key={entry.id}
              entry={entry}
              onSelect={onSelectEntry}
              showCampus={showCampus}
              showLecturer={showLecturer}
              compact
            />
          ))
        )}
      </div>
    </div>
  );
}
