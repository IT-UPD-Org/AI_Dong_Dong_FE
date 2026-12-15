import { useEffect } from "react";
import {
  AlertTriangle,
  Building2,
  Calendar,
  Clock,
  ExternalLink,
  FileSpreadsheet,
  GraduationCap,
  MapPin,
  Phone,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import {
  getCampusDisplayName,
  resolveTimetableRoomMapTarget,
} from "../../constants/campus";
import { NO_LECTURER_PHONE_GUIDANCE } from "../../constants/timetable-navigation";
import { ROOM_TYPE_META } from "../../constants/timetable-status";
import type { TimetablePermissions } from "../../types/timetable-permissions.types";
import type { TimetableEntry } from "../../types/timetable.types";
import { buildTimetableDeepLink } from "../../utils/timetable-filter";
import {
  formatDayOfWeek,
  formatLecturerName,
  formatOfficialTimeRange,
  formatPeriodRange,
  formatViDate,
} from "../../utils/timetable-format";
import {
  EntryTypeBadge,
  SessionCategoryBadge,
} from "../shared/DataStatusBadge";

interface TimetableDetailPanelProps {
  entry: TimetableEntry | null;
  open: boolean;
  onClose: () => void;
  permissions?: TimetablePermissions;
  /** When false (e.g. inside general Chat), omits admin route deep-links on class chips. */
  allowAdminLinks?: boolean;
}

export function TimetableDetailPanel({
  entry,
  open,
  onClose,
  permissions,
  allowAdminLinks = true,
}: TimetableDetailPanelProps) {
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open || !entry) return null;

  const mapTarget = resolveTimetableRoomMapTarget(
    entry.campus,
    entry.room,
    entry.map_room_id,
  );
  const periodText = formatPeriodRange(entry.start_period, entry.end_period);
  const timeText = formatOfficialTimeRange(entry.start_time, entry.end_time);
  const canViewPhone = Boolean(permissions?.can_view_lecturer_phone);
  const canViewStudentCount = Boolean(permissions?.can_view_exam_student_count);
  const canViewSources = Boolean(permissions?.can_view_sources);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`Chi tiết ${entry.subject_name}`}
      data-testid="timetable-detail-panel"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-overlay backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-over Drawer Panel */}
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-border bg-card shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border bg-surface/65 px-5 py-4">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <EntryTypeBadge entryType={entry.entry_type} />
              {entry.entry_type !== "EXAM" && (
                <SessionCategoryBadge category={entry.session_category} />
              )}
            </div>
            <h2 className="text-base font-bold leading-snug text-foreground">
              {entry.subject_name}
            </h2>
            {entry.subject_code && (
              <p className="font-mono text-xs text-muted-foreground">
                Mã học phần: {entry.subject_code}
                {entry.department ? ` · ${entry.department}` : ""}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng chi tiết buổi học"
            className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-hover hover:text-foreground cursor-pointer"
          >
            <X size={17} aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 text-xs">
          {/* Time & Date */}
          <section className="rounded-xl border border-border bg-surface/40 p-3.5 space-y-2">
            <div className="flex items-center gap-2 text-foreground">
              <Calendar size={14} className="shrink-0 text-brand-text" aria-hidden="true" />
              <span className="font-semibold">
                {formatDayOfWeek(entry.day_of_week)}, {formatViDate(entry.date)}
              </span>
              <span className="text-muted-foreground">
                · Tuần {entry.week} ({entry.semester}, {entry.academic_year})
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-foreground">
              <Clock size={14} className="shrink-0 text-brand-text" aria-hidden="true" />
              <span className="font-mono font-semibold">{timeText}</span>
              {periodText && (
                <span className="rounded bg-card px-2 py-0.5 font-mono text-[11px] text-fg-secondary border border-border-subtle">
                  {periodText}
                </span>
              )}
            </div>
          </section>

          {/* Location & Campus Map Link */}
          <section className="rounded-xl border border-border bg-card p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MapPin size={14} className="shrink-0 text-brand-text" aria-hidden="true" />
                <span className="font-mono text-sm font-bold text-foreground">
                  Phòng {entry.room}
                </span>
              </div>
              {entry.room_type && (
                <span className="rounded-md border border-border bg-surface px-2 py-0.5 text-[11px] font-medium text-fg-secondary">
                  {ROOM_TYPE_META[entry.room_type]?.label ?? entry.room_type}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 text-muted-foreground">
              <Building2 size={13} className="shrink-0" aria-hidden="true" />
              <span>{getCampusDisplayName(entry.campus)}</span>
            </div>

            {mapTarget.available && mapTarget.href ? (
              <Link
                to={mapTarget.href}
                onClick={onClose}
                className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-brand/35 bg-brand-soft/60 px-3 py-1.5 text-xs font-semibold text-brand-text transition-colors hover:bg-brand hover:text-brand-foreground"
              >
                <MapPin size={13} aria-hidden="true" />
                <span>Xem vị trí phòng trên bản đồ</span>
                <ExternalLink size={12} aria-hidden="true" />
              </Link>
            ) : (
              <p className="rounded-lg border border-dashed border-border bg-surface/50 px-2.5 py-2 text-[11px] text-muted-foreground">
                {mapTarget.reason}
              </p>
            )}
          </section>

          {/* Class Codes & Group */}
          <section className="rounded-xl border border-border bg-card p-3.5 space-y-2">
            <div className="flex items-center gap-1.5 font-semibold text-foreground">
              <Users size={14} className="text-brand-text" aria-hidden="true" />
              <span>Lớp học phần</span>
            </div>
            <p className="font-mono text-xs text-fg-secondary">
              Mã hiển thị: <strong className="text-foreground">{entry.raw_class_code}</strong>
              {entry.group ? ` · ${entry.group}` : ""}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {entry.class_codes.map((code) =>
                allowAdminLinks ? (
                  <Link
                    key={code}
                    to={buildTimetableDeepLink("/admin/timetable/classes", {
                      class_code: code,
                      campus: entry.campus,
                      week: entry.week,
                    })}
                    onClick={onClose}
                    className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-2 py-1 font-mono text-[11px] font-semibold text-foreground transition-colors hover:border-brand/50 hover:text-brand-text"
                  >
                    <GraduationCap size={12} aria-hidden="true" />
                    <span>{code}</span>
                  </Link>
                ) : (
                  <span
                    key={code}
                    className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-2 py-1 font-mono text-[11px] font-semibold text-foreground"
                  >
                    <GraduationCap size={12} aria-hidden="true" />
                    <span>{code}</span>
                  </span>
                ),
              )}
            </div>
          </section>

          {/* Lecturers */}
          <section className="rounded-xl border border-border bg-card p-3.5 space-y-2">
            <div className="flex items-center gap-1.5 font-semibold text-foreground">
              <UserCheck size={14} className="text-brand-text" aria-hidden="true" />
              <span>
                {entry.entry_type === "EXAM" ? "Cán bộ coi thi / Giảng viên" : "Giảng viên"}
              </span>
            </div>

            {entry.lecturers.length === 0 ? (
              <p className="text-muted-foreground">
                {entry.raw_lecturer?.trim() || "Chưa cập nhật thông tin giảng viên trong nguồn dữ liệu."}
              </p>
            ) : (
              <div className="space-y-2">
                {entry.lecturers.map((lec, idx) => (
                  <div
                    key={`${lec.lecturer_id ?? lec.name}-${idx}`}
                    className="rounded-lg border border-border-subtle bg-surface/40 p-2.5"
                  >
                    <p className="font-semibold text-foreground">{formatLecturerName(lec)}</p>
                    {lec.department && (
                      <p className="mt-0.5 text-[11px] text-muted-foreground">{lec.department}</p>
                    )}
                    {canViewPhone && lec.phone ? (
                      <p className="mt-1 inline-flex items-center gap-1 font-mono text-[11px] text-brand-text">
                        <Phone size={11} aria-hidden="true" />
                        <span>{lec.phone}</span>
                      </p>
                    ) : (
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {NO_LECTURER_PHONE_GUIDANCE}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Exam Details (only when entry_type === EXAM) */}
          {entry.entry_type === "EXAM" && entry.exam_details && (
            <section className="rounded-xl border border-rose-200/80 bg-rose-50/40 p-3.5 space-y-1.5 dark:border-rose-900/60 dark:bg-rose-950/20">
              <h3 className="font-semibold text-rose-900 dark:text-rose-200">
                Thông tin ca thi
              </h3>
              {entry.exam_details.exam_session && (
                <p className="text-fg-secondary">
                  Ca thi: <strong className="text-foreground">{entry.exam_details.exam_session}</strong>
                </p>
              )}
              {entry.exam_details.exam_format && (
                <p className="text-fg-secondary">
                  Hình thức: <strong className="text-foreground">{entry.exam_details.exam_format}</strong>
                </p>
              )}
              {entry.exam_details.duration_minutes != null && (
                <p className="text-fg-secondary">
                  Thời lượng:{" "}
                  <strong className="font-mono text-foreground">
                    {entry.exam_details.duration_minutes} phút
                  </strong>
                </p>
              )}
              {canViewStudentCount && entry.exam_details.student_count != null && (
                <p className="text-fg-secondary">
                  Số lượng sinh viên:{" "}
                  <strong className="font-mono text-foreground">
                    {entry.exam_details.student_count} SV
                  </strong>
                </p>
              )}
            </section>
          )}

          {/* Source Metadata (Permission-gated: only when can_view_sources) */}
          {canViewSources && entry.metadata && (
            <section className="rounded-xl border border-border bg-surface/40 p-3.5 space-y-1.5">
              <div className="flex items-center gap-1.5 font-semibold text-foreground">
                <FileSpreadsheet size={14} className="text-brand-text" aria-hidden="true" />
                <span>Nguồn dữ liệu chuẩn hóa</span>
              </div>
              <p className="font-mono text-[11px] text-fg-secondary break-all">
                Tệp: {entry.metadata.source_file} ({entry.metadata.source_type})
              </p>
              {entry.metadata.source_sheet && (
                <p className="text-[11px] text-muted-foreground">
                  Sheet: {entry.metadata.source_sheet}
                  {entry.metadata.source_rows?.length
                    ? ` · Dòng ${entry.metadata.source_rows.join(", ")}`
                    : ""}
                </p>
              )}
              {entry.metadata.source_page != null && (
                <p className="text-[11px] text-muted-foreground">
                  Trang PDF: {entry.metadata.source_page}
                </p>
              )}
              <p className="text-[11px] text-muted-foreground">
                Độ tin cậy trích xuất:{" "}
                <span className="font-mono font-semibold text-foreground">
                  {Math.round(entry.metadata.confidence * 100)}%
                </span>
              </p>
              {entry.metadata.warnings.length > 0 && (
                <div className="mt-2 rounded-lg border border-amber-300/70 bg-amber-50/70 p-2 text-[11px] text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200">
                  <div className="flex items-center gap-1 font-semibold">
                    <AlertTriangle size={12} aria-hidden="true" />
                    <span>Cảnh báo dữ liệu nguồn</span>
                  </div>
                  <ul className="mt-1 list-disc pl-4 space-y-0.5">
                    {entry.metadata.warnings.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}
        </div>
      </aside>
    </div>
  );
}
