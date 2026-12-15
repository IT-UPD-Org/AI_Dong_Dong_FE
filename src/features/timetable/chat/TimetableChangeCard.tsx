import { ArrowRight, CalendarClock, GitCompareArrows } from "lucide-react";
import { getCampusShortName } from "../constants/campus";
import { CHANGE_TYPE_META, CHANGED_FIELD_LABELS } from "../constants/timetable-status";
import type { TimetableEntry } from "../types/timetable.types";
import type {
  ChatTimetableChangeItem,
  TimetableChangesBlockData,
  TimetableSourceRef,
  TimetableTrustMetadata,
} from "../types/timetable-chat.types";
import {
  formatDayOfWeek,
  formatOfficialTimeRange,
  formatViDate,
} from "../utils/timetable-format";
import { TimetableCardTrustFooter } from "./TimetableCardTrustFooter";

interface TimetableChangeCardProps {
  data: TimetableChangesBlockData;
  trust?: TimetableTrustMetadata | null;
  sources?: TimetableSourceRef[];
}

function summarizeEntrySchedule(entry?: TimetableEntry | null): string | null {
  if (!entry) return null;
  const parts: string[] = [];
  if (entry.date) {
    parts.push(
      `${entry.day_of_week ? `${formatDayOfWeek(entry.day_of_week, true)} ` : ""}${formatViDate(entry.date)}`,
    );
  }
  const time = formatOfficialTimeRange(entry.start_time, entry.end_time);
  if (time) parts.push(time);
  if (entry.room) parts.push(`Phòng ${entry.room}`);
  return parts.join(" · ");
}

function resolveChangeSubject(item: ChatTimetableChangeItem): string {
  return (
    item.subject_name?.trim() ||
    item.after?.subject_name ||
    item.before?.subject_name ||
    "Buổi học điều chỉnh"
  );
}

export function TimetableChangeCard({
  data,
  trust,
  sources,
}: TimetableChangeCardProps) {
  const resolvedTrust = data.trust ?? trust;
  const hasVersions = data.from_version != null && data.to_version != null;

  return (
    <article
      data-testid="timetable-changes-card"
      className="my-2 overflow-hidden rounded-2xl border border-amber-200/80 dark:border-amber-900/60 bg-card shadow-xs"
    >
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200/70 dark:border-amber-900/50 bg-amber-50/55 dark:bg-amber-950/20 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300">
            <GitCompareArrows size={16} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-foreground leading-tight">
              {data.week != null
                ? `Thay đổi thời khóa biểu · Tuần ${data.week}`
                : "Thay đổi thời khóa biểu"}
            </h3>
            <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
              {hasVersions && (
                <span className="font-mono font-medium text-fg-secondary">
                  v{data.from_version} → v{data.to_version}
                </span>
              )}
              {hasVersions && data.campus && <span aria-hidden="true">·</span>}
              {data.campus && <span>{getCampusShortName(data.campus)}</span>}
              {data.effective_date && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Hiệu lực: {formatViDate(data.effective_date)}</span>
                </>
              )}
            </p>
          </div>
        </div>

        <span className="inline-flex items-center rounded-full border border-amber-300/80 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:border-amber-800/80 dark:bg-amber-950/50 dark:text-amber-300">
          {data.changes.length} thay đổi
        </span>
      </header>

      {/* Change items */}
      <div className="p-3.5">
        {data.changes.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border bg-surface/40 px-3.5 py-4 text-center text-xs text-muted-foreground">
            Không ghi nhận thay đổi thời khóa biểu nào trong phạm vi này.
          </p>
        ) : (
          <div className="space-y-2.5">
            {data.changes.map((item, idx) => {
              const typeMeta = CHANGE_TYPE_META[item.change_type];
              const subject = resolveChangeSubject(item);
              const previous = item.previous_schedule?.trim() || summarizeEntrySchedule(item.before);
              const next = item.new_schedule?.trim() || summarizeEntrySchedule(item.after);
              const reason = item.reason?.trim() || item.human_summary?.trim() || null;
              const effectiveDate = item.effective_date ?? data.effective_date ?? null;

              return (
                <div
                  key={item.change_id ?? `${subject}-${idx}`}
                  className="rounded-xl border border-border/80 bg-surface/50 px-3.5 py-3 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span
                        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10.5px] font-semibold ${typeMeta.badgeClass}`}
                      >
                        {typeMeta.label}
                      </span>
                      <p className="text-[13.5px] font-semibold text-foreground truncate">
                        {subject}
                      </p>
                    </div>

                    {effectiveDate && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                        <CalendarClock size={11.5} aria-hidden="true" />
                        <span>Hiệu lực: {formatViDate(effectiveDate)}</span>
                      </span>
                    )}
                  </div>

                  {/* Before -> After schedule diff */}
                  {(previous || next) && (
                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-[1fr_auto_1fr] sm:items-center rounded-lg border border-border/60 bg-card px-3 py-2 text-xs">
                      <div className="min-w-0">
                        <span className="block text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                          Lịch trước đây
                        </span>
                        <p
                          className={`mt-0.5 leading-snug ${
                            previous
                              ? "text-muted-foreground line-through decoration-rose-400/70"
                              : "text-muted-foreground/70"
                          }`}
                        >
                          {previous ?? "Không có"}
                        </p>
                      </div>

                      <ArrowRight
                        size={14}
                        className="hidden sm:block text-muted-foreground shrink-0"
                        aria-hidden="true"
                      />

                      <div className="min-w-0">
                        <span className="block text-[10px] font-semibold uppercase tracking-wide text-brand-text">
                          Lịch mới
                        </span>
                        <p className="mt-0.5 font-medium text-foreground leading-snug">
                          {next ?? "Đã hủy buổi học"}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Changed field pills + Reason */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {item.changed_fields?.map((field) => (
                      <span
                        key={field}
                        className="rounded-md border border-border bg-card px-1.5 py-0.5 text-[10.5px] text-fg-secondary"
                      >
                        {CHANGED_FIELD_LABELS[field] ?? field}
                      </span>
                    ))}
                  </div>

                  {reason && (
                    <p className="text-xs leading-relaxed text-fg-secondary">{reason}</p>
                  )}

                  {item.source && (
                    <p className="font-mono text-[10.5px] text-muted-foreground">
                      Nguồn: {item.source}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <TimetableCardTrustFooter
        trust={resolvedTrust}
        sources={sources}
        fallbackAcademicContext={
          data.week != null ? `Tuần ${data.week}` : data.effective_date ? formatViDate(data.effective_date) : null
        }
      />
    </article>
  );
}
