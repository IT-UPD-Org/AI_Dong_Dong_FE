import { CalendarCheck2, Clock, FileText, GraduationCap, Info, MapPin } from "lucide-react";
import { getCampusShortName, resolveTimetableRoomMapTarget } from "../constants/campus";
import type { TimetableEntry } from "../types/timetable.types";
import type {
  TimetableExamBlockData,
  TimetableExamItem,
  TimetableSourceRef,
  TimetableTrustMetadata,
} from "../types/timetable-chat.types";
import {
  formatClassCodesDisplay,
  formatDayOfWeek,
  formatOfficialTimeRange,
  formatViDate,
} from "../utils/timetable-format";
import { SafeChatLink } from "./SafeChatLink";
import { TimetableCardTrustFooter } from "./TimetableCardTrustFooter";

interface TimetableExamCardProps {
  data: TimetableExamBlockData;
  trust?: TimetableTrustMetadata | null;
  sources?: TimetableSourceRef[];
  onSelectEntry?: (entry: TimetableEntry) => void;
}

function resolveExamEntry(exam: TimetableExamItem | TimetableEntry): TimetableEntry | null {
  if ("entry" in exam && exam.entry) return exam.entry;
  if (
    "id" in exam &&
    typeof exam.id === "string" &&
    "entry_type" in exam &&
    "academic_year" in exam &&
    "metadata" in exam
  ) {
    return exam as TimetableEntry;
  }
  return null;
}

export function TimetableExamCard({
  data,
  trust,
  sources,
  onSelectEntry,
}: TimetableExamCardProps) {
  const resolvedTrust = data.trust ?? trust;

  return (
    <article
      data-testid="timetable-exam-card"
      className="my-2 overflow-hidden rounded-2xl border border-rose-200/80 dark:border-rose-900/60 bg-card shadow-xs"
    >
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-rose-200/70 dark:border-rose-900/50 bg-rose-50/60 dark:bg-rose-950/25 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-300">
            <CalendarCheck2 size={16} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-foreground leading-tight">
              {data.week != null ? `Lịch thi Tuần ${data.week}` : "Lịch thi"}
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

        <span className="inline-flex items-center rounded-full border border-rose-300/80 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 dark:border-rose-800/80 dark:bg-rose-950/50 dark:text-rose-300">
          {data.exams.length} ca thi
        </span>
      </header>

      {/* Exam rows */}
      <div className="p-3.5">
        {data.exams.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border bg-surface/40 px-3.5 py-4 text-center text-xs text-muted-foreground">
            Không có ca thi nào trong khoảng thời gian đã hỏi.
          </p>
        ) : (
          <div className="space-y-2.5">
            {data.exams.map((exam, idx) => {
              const examDate = ("exam_date" in exam ? exam.exam_date : undefined) ?? exam.date;
              const campus = exam.campus ?? data.campus ?? null;
              const mapTarget = resolveTimetableRoomMapTarget(campus, exam.room, exam.map_room_id);
              const examFormat =
                ("exam_format" in exam ? exam.exam_format : undefined) ??
                exam.exam_details?.exam_format ??
                null;
              const duration =
                ("duration_minutes" in exam ? exam.duration_minutes : undefined) ??
                exam.exam_details?.duration_minutes ??
                null;
              const studentCount =
                ("student_count" in exam ? exam.student_count : undefined) ??
                exam.exam_details?.student_count ??
                null;
              const notes =
                ("notes" in exam ? exam.notes : undefined) ??
                (exam.metadata?.warnings?.length ? exam.metadata.warnings.join(" · ") : null);
              const classDisplay =
                exam.raw_class_code?.trim() ||
                (exam.class_codes && exam.class_codes.length > 0
                  ? formatClassCodesDisplay({
                      raw_class_code: exam.raw_class_code ?? "",
                      class_codes: exam.class_codes,
                    })
                  : null);
              const fullEntry = resolveExamEntry(exam);

              return (
                <div
                  key={exam.id ?? `${exam.subject_name}-${examDate ?? idx}-${idx}`}
                  className="rounded-xl border border-border/80 bg-surface/50 px-3.5 py-3 transition-colors hover:border-rose-300/80 dark:hover:border-rose-800/70"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {fullEntry && onSelectEntry ? (
                          <button
                            type="button"
                            onClick={() => onSelectEntry(fullEntry)}
                            className="text-left text-[13.5px] font-semibold text-foreground hover:text-rose-700 dark:hover:text-rose-300 transition-colors cursor-pointer"
                          >
                            {exam.subject_name}
                          </button>
                        ) : (
                          <p className="text-[13.5px] font-semibold text-foreground">
                            {exam.subject_name}
                          </p>
                        )}
                        {exam.subject_code && (
                          <span className="font-mono text-[11px] text-muted-foreground">
                            ({exam.subject_code})
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        {examDate && (
                          <span className="font-medium text-fg-secondary">
                            {exam.day_of_week ? `${formatDayOfWeek(exam.day_of_week, true)} · ` : ""}
                            {formatViDate(examDate)}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 font-mono font-medium text-rose-700 dark:text-rose-300">
                          <Clock size={12} aria-hidden="true" />
                          <span>{formatOfficialTimeRange(exam.start_time, exam.end_time)}</span>
                        </span>
                        {classDisplay && (
                          <span className="inline-flex items-center gap-1 font-mono text-[11.5px]">
                            <GraduationCap size={12} aria-hidden="true" />
                            <span>{classDisplay}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Exam Room */}
                    {exam.room && (
                      <div className="shrink-0">
                        {mapTarget.available && mapTarget.href ? (
                          <SafeChatLink
                            to={mapTarget.href}
                            title={`Xem phòng thi ${exam.room} trên bản đồ`}
                            className="inline-flex items-center gap-1 rounded-lg border border-brand/30 bg-brand-soft/60 px-2.5 py-1 font-mono text-xs font-semibold text-brand-text transition-colors hover:bg-brand hover:text-brand-foreground"
                          >
                            <MapPin size={12} aria-hidden="true" />
                            <span>{exam.room}</span>
                          </SafeChatLink>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1 font-mono text-xs font-semibold text-fg-secondary">
                            <MapPin size={12} className="text-muted-foreground" aria-hidden="true" />
                            <span>{exam.room}</span>
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Exam Format / Duration / Student Count / Notes */}
                  {(examFormat || duration || studentCount != null || notes) && (
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border/50 pt-2 text-[11.5px] text-muted-foreground">
                      {examFormat && (
                        <span className="inline-flex items-center gap-1 text-fg-secondary">
                          <FileText size={11.5} className="text-muted-foreground" aria-hidden="true" />
                          <span>Hình thức: {examFormat}</span>
                        </span>
                      )}
                      {duration != null && <span>Thời lượng: {duration} phút</span>}
                      {studentCount != null && <span>Sĩ số: {studentCount} SV</span>}
                      {notes && (
                        <span className="inline-flex items-start gap-1 text-amber-800 dark:text-amber-300">
                          <Info size={12} className="mt-0.5 shrink-0" aria-hidden="true" />
                          <span>{notes}</span>
                        </span>
                      )}
                    </div>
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
        fallbackAcademicContext={data.week != null ? `Lịch thi Tuần ${data.week}` : null}
      />
    </article>
  );
}
