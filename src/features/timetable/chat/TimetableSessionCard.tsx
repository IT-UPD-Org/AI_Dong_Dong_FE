import { Building2, Clock, GraduationCap, MapPin, UserCheck } from "lucide-react";
import { getCampusShortName, resolveTimetableRoomMapTarget } from "../constants/campus";
import { SESSION_CATEGORY_META } from "../constants/timetable-status";
import type { TimetableEntry } from "../types/timetable.types";
import type {
  TimetableSessionItem,
  TimetableSourceRef,
  TimetableTrustMetadata,
} from "../types/timetable-chat.types";
import {
  formatClassCodesDisplay,
  formatDayOfWeek,
  formatLecturerName,
  formatOfficialTimeRange,
  formatPeriodRange,
  formatViDate,
} from "../utils/timetable-format";
import { SafeChatLink } from "./SafeChatLink";
import { TimetableCardTrustFooter } from "./TimetableCardTrustFooter";

function resolveLecturerLine(session: TimetableSessionItem | TimetableEntry): string | null {
  if ("lecturer_name" in session && session.lecturer_name?.trim()) {
    return session.lecturer_name.trim();
  }
  if (session.lecturers && session.lecturers.length > 0) {
    // Only display academic title + name + group tag — never expose private phone numbers.
    return session.lecturers.map((lec) => formatLecturerName(lec)).join(", ");
  }
  if (session.raw_lecturer?.trim()) {
    return session.raw_lecturer.trim();
  }
  return null;
}

function resolveFullEntry(session: TimetableSessionItem | TimetableEntry): TimetableEntry | null {
  if ("entry" in session && session.entry) return session.entry;
  if (
    "id" in session &&
    typeof session.id === "string" &&
    "entry_type" in session &&
    "academic_year" in session &&
    "metadata" in session
  ) {
    return session as TimetableEntry;
  }
  return null;
}

interface TimetableSessionCardProps {
  session: TimetableSessionItem | TimetableEntry;
  fallbackCampus?: string | null;
  showDate?: boolean;
  /** Only render lecturer info when permitted by Backend/caller. */
  showLecturer?: boolean;
  /** Compact inline row style inside Daily/Weekly/Lecturer cards vs standalone card wrapper. */
  variant?: "row" | "standalone";
  trust?: TimetableTrustMetadata | null;
  sources?: TimetableSourceRef[];
  onSelectEntry?: (entry: TimetableEntry) => void;
}

export function TimetableSessionCard({
  session,
  fallbackCampus,
  showDate = false,
  showLecturer = true,
  variant = "row",
  trust,
  sources,
  onSelectEntry,
}: TimetableSessionCardProps) {
  const timeRange = formatOfficialTimeRange(session.start_time, session.end_time);
  const periodRange = formatPeriodRange(session.start_period, session.end_period);
  const campus = session.campus ?? fallbackCampus ?? null;
  const mapTarget = resolveTimetableRoomMapTarget(campus, session.room, session.map_room_id);
  const classDisplay =
    session.raw_class_code?.trim() ||
    (session.class_codes && session.class_codes.length > 0
      ? formatClassCodesDisplay({
          raw_class_code: session.raw_class_code ?? "",
          class_codes: session.class_codes,
        })
      : null);
  const lecturerLine = showLecturer ? resolveLecturerLine(session) : null;
  const fullEntry = resolveFullEntry(session);
  const categoryMeta =
    session.session_category && session.session_category !== "REGULAR"
      ? SESSION_CATEGORY_META[session.session_category]
      : null;

  const content = (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
      {/* Time column */}
      <div className="flex shrink-0 flex-row items-center gap-2 sm:w-28 sm:flex-col sm:items-start sm:gap-0.5">
        <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-brand-text">
          <Clock size={12} className="shrink-0" aria-hidden="true" />
          <span>{timeRange}</span>
        </span>
        {periodRange && (
          <span className="text-[11px] text-muted-foreground">{periodRange}</span>
        )}
        {showDate && session.date && (
          <span className="text-[11px] text-muted-foreground">
            {session.day_of_week ? `${formatDayOfWeek(session.day_of_week, true)} · ` : ""}
            {formatViDate(session.date)}
          </span>
        )}
      </div>

      {/* Main subject & metadata */}
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-1.5">
          {fullEntry && onSelectEntry ? (
            <button
              type="button"
              onClick={() => onSelectEntry(fullEntry)}
              className="text-left text-[13.5px] font-semibold leading-snug text-foreground hover:text-brand-text transition-colors cursor-pointer"
            >
              {session.subject_name}
            </button>
          ) : (
            <p className="text-[13.5px] font-semibold leading-snug text-foreground">
              {session.subject_name}
            </p>
          )}
          {categoryMeta && (
            <span
              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${categoryMeta.badgeClass}`}
            >
              {categoryMeta.label}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {classDisplay && (
            <span className="inline-flex items-center gap-1 font-mono text-[11.5px] text-fg-secondary">
              <GraduationCap size={12} className="shrink-0 text-muted-foreground" aria-hidden="true" />
              <span>{classDisplay}</span>
              {session.group && <span className="text-muted-foreground">({session.group})</span>}
            </span>
          )}

          {lecturerLine && (
            <span className="inline-flex items-center gap-1">
              <UserCheck size={12} className="shrink-0 text-muted-foreground" aria-hidden="true" />
              <span className="truncate max-w-[220px]">{lecturerLine}</span>
            </span>
          )}

          {campus && (
            <span className="inline-flex items-center gap-1">
              <Building2 size={11.5} className="shrink-0 text-muted-foreground" aria-hidden="true" />
              <span>{getCampusShortName(campus)}</span>
            </span>
          )}
        </div>
      </div>

      {/* Room badge / Map link */}
      {session.room && (
        <div className="flex shrink-0 items-center sm:self-center">
          {mapTarget.available && mapTarget.href ? (
            <SafeChatLink
              to={mapTarget.href}
              title={`Xem phòng ${session.room} trên bản đồ`}
              className="inline-flex items-center gap-1 rounded-lg border border-brand/30 bg-brand-soft/60 px-2.5 py-1 font-mono text-xs font-semibold text-brand-text transition-colors hover:bg-brand hover:text-brand-foreground"
            >
              <MapPin size={12} aria-hidden="true" />
              <span>{session.room}</span>
            </SafeChatLink>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1 font-mono text-xs font-medium text-fg-secondary">
              <MapPin size={12} className="text-muted-foreground" aria-hidden="true" />
              <span>{session.room}</span>
            </span>
          )}
        </div>
      )}
    </div>
  );

  if (variant === "standalone") {
    return (
      <article
        data-testid="timetable-session-card"
        className="my-2 overflow-hidden rounded-2xl border border-border bg-card shadow-xs"
      >
        <div className="p-3.5">{content}</div>
        <TimetableCardTrustFooter
          trust={trust}
          sources={sources}
          fallbackAcademicContext={
            session.date
              ? `${session.day_of_week ? `${formatDayOfWeek(session.day_of_week)} · ` : ""}${formatViDate(session.date)}`
              : null
          }
        />
      </article>
    );
  }

  return (
    <div
      data-testid="timetable-session-row"
      className="rounded-xl border border-border/75 bg-surface/55 px-3 py-2.5 transition-colors hover:border-brand/35 hover:bg-surface"
    >
      {content}
    </div>
  );
}
