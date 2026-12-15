import { useMemo } from "react";
import { CalendarRange } from "lucide-react";
import { getCampusShortName } from "../constants/campus";
import type { TimetableEntry } from "../types/timetable.types";
import type {
  TimetableSessionItem,
  TimetableSourceRef,
  TimetableTrustMetadata,
  TimetableWeeklyBlockData,
} from "../types/timetable-chat.types";
import { formatDayOfWeek, formatViDate, formatViShortDate } from "../utils/timetable-format";
import { TimetableCardTrustFooter } from "./TimetableCardTrustFooter";
import { TimetableSessionCard } from "./TimetableSessionCard";

interface TimetableWeeklyScheduleCardProps {
  data: TimetableWeeklyBlockData;
  trust?: TimetableTrustMetadata | null;
  sources?: TimetableSourceRef[];
  onSelectEntry?: (entry: TimetableEntry) => void;
}

function getLocalTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

interface DayGroup {
  key: string;
  date: string | null;
  dayOfWeek: number | null;
  sessions: Array<TimetableSessionItem | TimetableEntry>;
}

export function TimetableWeeklyScheduleCard({
  data,
  trust,
  sources,
  onSelectEntry,
}: TimetableWeeklyScheduleCardProps) {
  const todayIso = data.today_date?.slice(0, 10) || getLocalTodayIso();
  const resolvedTrust = data.trust ?? trust;

  const dayGroups = useMemo<DayGroup[]>(() => {
    const map = new Map<string, DayGroup>();

    for (const session of data.sessions) {
      const dateKey = session.date?.slice(0, 10) ?? null;
      const dow = session.day_of_week ?? null;
      const groupKey = dateKey ?? (dow != null ? `dow-${dow}` : "unscheduled");

      const existing = map.get(groupKey);
      if (existing) {
        existing.sessions.push(session);
      } else {
        map.set(groupKey, {
          key: groupKey,
          date: dateKey,
          dayOfWeek: dow,
          sessions: [session],
        });
      }
    }

    return Array.from(map.values()).sort((a, b) => {
      if (a.date && b.date) return a.date.localeCompare(b.date);
      if (a.dayOfWeek != null && b.dayOfWeek != null) return a.dayOfWeek - b.dayOfWeek;
      return a.key.localeCompare(b.key);
    });
  }, [data.sessions]);

  const weekRangeLabel = `${formatViShortDate(data.week_start)} – ${formatViDate(data.week_end)}`;

  return (
    <article
      data-testid="timetable-weekly-card"
      className="my-2 overflow-hidden rounded-2xl border border-border bg-card shadow-xs"
    >
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-surface/65 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-text">
            <CalendarRange size={16} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-foreground leading-tight">
              {data.week != null ? `Lịch học Tuần ${data.week}` : "Lịch học trong tuần"}
            </h3>
            <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
              <span>{weekRangeLabel}</span>
              {data.class_code && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono font-medium text-fg-secondary">{data.class_code}</span>
                </>
              )}
              {data.campus && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{getCampusShortName(data.campus)}</span>
                </>
              )}
            </p>
          </div>
        </div>

        <span className="inline-flex items-center rounded-full border border-border bg-card px-2.5 py-0.5 text-[11px] font-medium text-fg-secondary">
          {data.sessions.length} buổi
        </span>
      </header>

      {/* Grouped by day */}
      <div className="p-3.5">
        {dayGroups.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border bg-surface/40 px-3.5 py-4 text-center text-xs text-muted-foreground">
            Không có buổi học nào trong khoảng thời gian này.
          </p>
        ) : (
          <div className="space-y-3">
            {dayGroups.map((group) => {
              const isToday = Boolean(group.date && group.date === todayIso);
              const headingLabel = group.dayOfWeek
                ? `${formatDayOfWeek(group.dayOfWeek)}${group.date ? ` · ${formatViShortDate(group.date)}` : ""}`
                : group.date
                  ? formatViDate(group.date)
                  : "Chưa rõ ngày";

              return (
                <section
                  key={group.key}
                  data-testid={isToday ? "timetable-weekly-today-group" : "timetable-weekly-day-group"}
                  data-today={isToday ? "true" : "false"}
                  className={`rounded-xl border p-2.5 transition-colors ${
                    isToday
                      ? "border-brand/45 bg-brand-soft/30"
                      : "border-border/60 bg-surface/30"
                  }`}
                >
                  <div className="mb-2 flex items-center justify-between gap-2 px-0.5">
                    <div className="flex items-center gap-2">
                      <h4
                        className={`text-xs font-semibold ${
                          isToday ? "text-brand-text" : "text-fg-secondary"
                        }`}
                      >
                        {headingLabel}
                      </h4>
                      {isToday && (
                        <span className="inline-flex items-center rounded-full bg-brand px-2 py-0.5 text-[10px] font-semibold text-brand-foreground">
                          Hôm nay
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-muted-foreground">
                      {group.sessions.length} buổi
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    {group.sessions.map((session, idx) => (
                      <TimetableSessionCard
                        key={session.id ?? `${group.key}-${session.subject_name}-${idx}`}
                        session={session}
                        fallbackCampus={data.campus}
                        showLecturer={data.show_lecturer_details !== false}
                        onSelectEntry={onSelectEntry}
                      />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>

      <TimetableCardTrustFooter
        trust={resolvedTrust}
        sources={sources}
        fallbackAcademicContext={
          data.week != null ? `Tuần ${data.week} (${weekRangeLabel})` : weekRangeLabel
        }
      />
    </article>
  );
}
