import { useMemo } from "react";
import { BookOpen, GraduationCap, Phone, ShieldAlert, UserCheck } from "lucide-react";
import { getCampusShortName } from "../constants/campus";
import type { TimetableEntry } from "../types/timetable.types";
import type {
  TimetableLecturerBlockData,
  TimetableSourceRef,
  TimetableTrustMetadata,
} from "../types/timetable-chat.types";
import { TimetableCardTrustFooter } from "./TimetableCardTrustFooter";
import { TimetableSessionCard } from "./TimetableSessionCard";

interface TimetableLecturerCardProps {
  data: TimetableLecturerBlockData;
  trust?: TimetableTrustMetadata | null;
  sources?: TimetableSourceRef[];
  onSelectEntry?: (entry: TimetableEntry) => void;
}

export function TimetableLecturerCard({
  data,
  trust,
  sources,
  onSelectEntry,
}: TimetableLecturerCardProps) {
  const { lecturer } = data;
  const resolvedTrust = data.trust ?? trust;

  const fullName = lecturer.title?.trim()
    ? `${lecturer.title.trim()} ${lecturer.name.trim()}`
    : lecturer.name.trim();

  const subjects = useMemo(() => {
    if (lecturer.subjects?.length) return lecturer.subjects;
    const set = new Set<string>();
    for (const s of lecturer.sessions) {
      if (s.subject_name?.trim()) set.add(s.subject_name.trim());
    }
    return Array.from(set);
  }, [lecturer.subjects, lecturer.sessions]);

  const classes = useMemo(() => {
    if (lecturer.classes?.length) return lecturer.classes;
    const set = new Set<string>();
    for (const s of lecturer.sessions) {
      if (s.class_codes?.length) {
        for (const code of s.class_codes) {
          if (code.trim()) set.add(code.trim());
        }
      } else if (s.raw_class_code?.trim()) {
        set.add(s.raw_class_code.trim());
      }
    }
    return Array.from(set);
  }, [lecturer.classes, lecturer.sessions]);

  // Privacy guard: NEVER show phone unless Backend returned it AND authorized it (`can_view_contact !== false`).
  const authorizedPhone =
    lecturer.can_view_contact === false ? null : lecturer.phone?.trim() || null;

  return (
    <article
      data-testid="timetable-lecturer-card"
      className="my-2 overflow-hidden rounded-2xl border border-border bg-card shadow-xs"
    >
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-surface/65 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-text">
            <UserCheck size={16} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-foreground leading-tight">{fullName}</h3>
            <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
              {lecturer.department && <span>{lecturer.department}</span>}
              {lecturer.department && data.campus && <span aria-hidden="true">·</span>}
              {data.campus && <span>{getCampusShortName(data.campus)}</span>}
              {data.week != null && (
                <>
                  {(lecturer.department || data.campus) && <span aria-hidden="true">·</span>}
                  <span>Tuần {data.week}</span>
                </>
              )}
            </p>
          </div>
        </div>

        <span className="inline-flex items-center rounded-full border border-border bg-card px-2.5 py-0.5 text-[11px] font-medium text-fg-secondary">
          {lecturer.sessions.length} buổi giảng
        </span>
      </header>

      <div className="p-3.5 space-y-3">
        {/* Authorized contact OR privacy guidance */}
        {authorizedPhone ? (
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-fg-secondary">
            <Phone size={12} className="text-brand-text" aria-hidden="true" />
            <span className="font-mono">{authorizedPhone}</span>
          </div>
        ) : (
          data.show_contact_guidance && (
            <div className="flex items-start gap-2 rounded-xl border border-border bg-surface/60 px-3 py-2 text-xs text-muted-foreground">
              <ShieldAlert size={14} className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              <span>
                Thông tin liên hệ cá nhân của giảng viên chỉ hiển thị với tài khoản được nhà trường phân quyền.
              </span>
            </div>
          )
        )}

        {/* Subjects & Classes summary pills */}
        {(subjects.length > 0 || classes.length > 0) && (
          <div className="space-y-2">
            {subjects.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground mr-0.5">
                  <BookOpen size={11.5} aria-hidden="true" />
                  <span>Môn dạy:</span>
                </span>
                {subjects.map((subj) => (
                  <span
                    key={subj}
                    className="rounded-md border border-brand/20 bg-brand-soft/45 px-2 py-0.5 text-[11px] font-medium text-brand-text"
                  >
                    {subj}
                  </span>
                ))}
              </div>
            )}

            {classes.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground mr-0.5">
                  <GraduationCap size={11.5} aria-hidden="true" />
                  <span>Lớp:</span>
                </span>
                {classes.map((cls) => (
                  <span
                    key={cls}
                    className="rounded-md border border-border bg-surface px-2 py-0.5 font-mono text-[11px] text-fg-secondary"
                  >
                    {cls}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Teaching sessions */}
        {lecturer.sessions.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border bg-surface/40 px-3.5 py-4 text-center text-xs text-muted-foreground">
            Không có lịch giảng dạy nào trong phạm vi đã tra cứu.
          </p>
        ) : (
          <div className="space-y-2">
            {lecturer.sessions.map((session, idx) => (
              <TimetableSessionCard
                key={session.id ?? `${session.subject_name}-${session.date ?? idx}-${idx}`}
                session={session}
                fallbackCampus={data.campus}
                showDate
                showLecturer={false}
                onSelectEntry={onSelectEntry}
              />
            ))}
          </div>
        )}
      </div>

      <TimetableCardTrustFooter
        trust={resolvedTrust}
        sources={sources}
        fallbackAcademicContext={data.week != null ? `Lịch giảng dạy · Tuần ${data.week}` : null}
      />
    </article>
  );
}
