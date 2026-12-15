import { Clock, MapPin, Users } from "lucide-react";
import { getCampusShortName } from "../../constants/campus";
import { ROOM_TYPE_META, SESSION_CATEGORY_META } from "../../constants/timetable-status";
import type { TimetableEntry } from "../../types/timetable.types";
import {
  formatClassCodesDisplay,
  formatLecturersSummary,
  formatOfficialTimeRange,
  formatPeriodRange,
} from "../../utils/timetable-format";
import { EntryTypeBadge, SessionCategoryBadge } from "../shared/DataStatusBadge";

interface TimetableSessionCardProps {
  entry: TimetableEntry;
  onSelect?: (entry: TimetableEntry) => void;
  showCampus?: boolean;
  /** Normal student schedule focuses on subject/class/time/room; set true on lecturer view. */
  showLecturer?: boolean;
  compact?: boolean;
}

export function TimetableSessionCard({
  entry,
  onSelect,
  showCampus = false,
  showLecturer = false,
  compact = false,
}: TimetableSessionCardProps) {
  const categoryMeta = SESSION_CATEGORY_META[entry.session_category];
  const timeText = formatOfficialTimeRange(entry.start_time, entry.end_time);
  const periodText = formatPeriodRange(entry.start_period, entry.end_period);
  const isMergedClass = entry.class_codes.length > 1;
  const classDisplay = formatClassCodesDisplay(entry);

  return (
    <button
      type="button"
      onClick={() => onSelect?.(entry)}
      data-testid={`timetable-session-card-${entry.id}`}
      className={`group flex w-full flex-col gap-1.5 rounded-lg border border-border border-l-[3px] text-left transition-all hover:border-brand/50 hover:shadow-xs focus-visible:outline-2 focus-visible:outline-brand cursor-pointer ${
        categoryMeta.cardAccentClass
      } ${compact ? "p-2" : "p-2.5"}`}
    >
      {/* Top row: Official time + Period + Category/Exam badge */}
      <div className="flex flex-wrap items-center justify-between gap-1">
        <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold tabular-nums text-foreground">
          <Clock size={11} className="shrink-0 text-brand-text" aria-hidden="true" />
          <span>{timeText}</span>
        </span>
        {entry.entry_type === "EXAM" ? (
          <EntryTypeBadge entryType="EXAM" />
        ) : entry.session_category !== "REGULAR" ? (
          <SessionCategoryBadge category={entry.session_category} />
        ) : null}
      </div>

      {periodText && (
        <p className="font-mono text-[10px] font-medium text-muted-foreground">
          {periodText}
        </p>
      )}

      {/* Subject name — full readability, never clipped away without tooltip */}
      <p
        className="text-xs font-semibold leading-snug text-foreground group-hover:text-brand-text [overflow-wrap:anywhere]"
        title={
          entry.subject_code
            ? `${entry.subject_code} – ${entry.subject_name}`
            : entry.subject_name
        }
      >
        {entry.subject_name}
      </p>

      {/* Room + Campus */}
      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-fg-secondary">
        <span className="inline-flex items-center gap-1 rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] font-semibold text-foreground border border-border-subtle">
          <MapPin size={10} className="shrink-0 text-brand-text" aria-hidden="true" />
          <span>{entry.room}</span>
        </span>
        {entry.room_type === "COMPUTER_LAB" && (
          <span className="rounded bg-surface px-1.5 py-0.5 text-[10px] text-muted-foreground border border-border-subtle">
            {ROOM_TYPE_META.COMPUTER_LAB.shortLabel}
          </span>
        )}
        {showCampus && (
          <span className="text-[10px] font-medium text-muted-foreground">
            · {getCampusShortName(entry.campus)}
          </span>
        )}
      </div>

      {/* Class codes (preserve original merged string + indicate merged count) */}
      <div className="flex flex-wrap items-center gap-1 text-[11px]">
        <span
          className="inline-flex items-center gap-1 rounded bg-muted/70 px-1.5 py-0.5 font-mono text-[10px] font-medium text-fg-secondary"
          title={`Mã lớp: ${entry.class_codes.join(", ")}`}
        >
          <Users size={10} aria-hidden="true" className="shrink-0 opacity-70" />
          <span className="break-all">{classDisplay}</span>
        </span>
        {isMergedClass && (
          <span className="rounded bg-brand-soft px-1.5 py-0.5 text-[10px] font-semibold text-brand-text">
            Ghép {entry.class_codes.length} lớp
          </span>
        )}
        {entry.group && (
          <span className="text-[10px] text-muted-foreground">· {entry.group}</span>
        )}
      </div>

      {showLecturer && (
        <p className="text-[11px] leading-snug text-muted-foreground [overflow-wrap:anywhere]">
          GV: {formatLecturersSummary(entry)}
        </p>
      )}
    </button>
  );
}
