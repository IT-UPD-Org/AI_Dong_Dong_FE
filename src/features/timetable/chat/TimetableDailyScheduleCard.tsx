import { CalendarDays } from "lucide-react";
import { getCampusShortName } from "../constants/campus";
import type { TimetableEntry } from "../types/timetable.types";
import type {
  TimetableDailyBlockData,
  TimetableSourceRef,
  TimetableTrustMetadata,
} from "../types/timetable-chat.types";
import { formatDayOfWeek, formatViDate } from "../utils/timetable-format";
import { TimetableCardTrustFooter } from "./TimetableCardTrustFooter";
import { TimetableSessionCard } from "./TimetableSessionCard";

interface TimetableDailyScheduleCardProps {
  data: TimetableDailyBlockData;
  trust?: TimetableTrustMetadata | null;
  sources?: TimetableSourceRef[];
  onSelectEntry?: (entry: TimetableEntry) => void;
}

function inferDayOfWeekFromIso(isoDate?: string | null): number | null {
  if (!isoDate) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim());
  if (!match) return null;
  const dt = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (Number.isNaN(dt.getTime())) return null;
  const jsDay = dt.getDay(); // 0=Sun..6=Sat
  return jsDay === 0 ? 8 : jsDay + 1; // 2=Mon..8=Sun
}

export function TimetableDailyScheduleCard({
  data,
  trust,
  sources,
  onSelectEntry,
}: TimetableDailyScheduleCardProps) {
  const dayOfWeek = data.day_of_week ?? inferDayOfWeekFromIso(data.date);
  const totalSessions = data.total_sessions ?? data.sessions.length;
  const resolvedTrust = data.trust ?? trust;
  const dateLabel = formatViDate(data.date);
  const dayLabel = dayOfWeek ? formatDayOfWeek(dayOfWeek) : null;

  return (
    <article
      data-testid="timetable-daily-card"
      className="my-2 overflow-hidden rounded-2xl border border-border bg-card shadow-xs"
    >
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-surface/65 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-text">
            <CalendarDays size={16} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-foreground leading-tight">
              {dayLabel ? `${dayLabel}, ${dateLabel}` : `Lịch học ngày ${dateLabel}`}
            </h3>
            <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
              {data.class_code && (
                <span className="font-mono font-medium text-fg-secondary">{data.class_code}</span>
              )}
              {data.class_code && data.campus && <span aria-hidden="true">·</span>}
              {data.campus && <span>{getCampusShortName(data.campus)}</span>}
            </p>
          </div>
        </div>

        <span className="inline-flex items-center rounded-full border border-brand/25 bg-brand-soft/75 px-2.5 py-0.5 text-[11px] font-semibold text-brand-text">
          {totalSessions} buổi học
        </span>
      </header>

      {/* Sessions */}
      <div className="p-3.5">
        {data.sessions.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border bg-surface/40 px-3.5 py-4 text-center text-xs text-muted-foreground">
            Không có buổi học nào được lên lịch trong ngày này.
          </p>
        ) : (
          <div className="space-y-2">
            {data.sessions.map((session, index) => (
              <TimetableSessionCard
                key={session.id ?? `${session.subject_name}-${session.start_time ?? index}-${index}`}
                session={session}
                fallbackCampus={data.campus}
                showLecturer={data.show_lecturer_details !== false}
                onSelectEntry={onSelectEntry}
              />
            ))}
          </div>
        )}
      </div>

      <TimetableCardTrustFooter
        trust={resolvedTrust}
        sources={sources}
        fallbackAcademicContext={dayLabel ? `${dayLabel} · ${dateLabel}` : dateLabel}
      />
    </article>
  );
}
