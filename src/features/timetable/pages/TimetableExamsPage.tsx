import { useMemo, useState } from "react";
import { Calendar, Clock, ExternalLink, FileText, MapPin, Search, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { getCampusShortName, resolveTimetableRoomMapTarget } from "../constants/campus";
import { DateRangeFilter } from "../components/filters/DateRangeFilter";
import { useTimetableOutlet } from "../components/layout/TimetableLayout";
import { EntryTypeBadge, RefreshingBadge } from "../components/shared/DataStatusBadge";
import { EmptyState } from "../components/shared/EmptyState";
import { EndpointUnavailable } from "../components/shared/EndpointUnavailable";
import { ErrorState } from "../components/shared/ErrorState";
import { LoadingState } from "../components/shared/LoadingState";
import { PermissionDenied } from "../components/shared/PermissionDenied";
import { useTimetableQuery } from "../hooks/useTimetableQuery";
import { TIMETABLE_API_ENDPOINTS } from "../services/timetableApi";
import { getTimetableApi } from "../services/timetableService";
import {
  formatDayOfWeek,
  formatOfficialTimeRange,
  formatViDate,
} from "../utils/timetable-format";
import { validateDateRange } from "../utils/timetable-validation";

export function TimetableExamsPage() {
  const { permissions, filters, setFilters, openEntryDetail } = useTimetableOutlet();
  const [classFilter, setClassFilter] = useState(filters.class_code ?? "");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [roomFilter, setRoomFilter] = useState(filters.room ?? "");
  const [formatFilter, setFormatFilter] = useState("");

  const dateRangeError = useMemo(
    () => validateDateRange(filters.date_from, filters.date_to),
    [filters.date_from, filters.date_to],
  );

  const queryKey = JSON.stringify({
    campus: filters.campus,
    academic_year: filters.academic_year,
    semester: filters.semester,
    week: filters.week,
    date_from: filters.date_from,
    date_to: filters.date_to,
    class_code: classFilter.trim().toUpperCase(),
    subject: subjectFilter.trim(),
    room: roomFilter.trim().toUpperCase(),
    exam_format: formatFilter,
  });

  const examsQuery = useTimetableQuery(
    `exams:${queryKey}`,
    (signal) =>
      getTimetableApi().getExams(
        {
          campus: filters.campus,
          academic_year: filters.academic_year,
          semester: filters.semester,
          week: filters.week,
          date_from: filters.date_from,
          date_to: filters.date_to,
          class_code: classFilter.trim().toUpperCase() || undefined,
          subject: subjectFilter.trim() || undefined,
          room: roomFilter.trim().toUpperCase() || undefined,
          exam_format: formatFilter || undefined,
        },
        { signal },
      ),
    permissions.can_view_exams && !dateRangeError,
  );

  if (!permissions.can_view_exams || examsQuery.isPermissionDenied) {
    return (
      <PermissionDenied description="Tài khoản hiện tại không có quyền xem lịch thi." />
    );
  }

  const exams = examsQuery.data?.items ?? [];
  const showStudentCount = permissions.can_view_exam_student_count;

  return (
    <div className="space-y-4">
      {/* Exam Filters */}
      <section className="space-y-3 rounded-xl border border-border bg-card p-4">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search
              size={14}
              aria-hidden="true"
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <input
              type="text"
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              placeholder="Lọc mã lớp (VD: 7254801B01)..."
              aria-label="Lọc lịch thi theo mã lớp"
              className="min-h-9 w-full rounded-lg border border-border bg-field py-1.5 pl-8 pr-3 font-mono text-xs text-foreground outline-none placeholder:font-sans placeholder:text-muted-foreground focus:border-brand"
            />
          </div>

          <input
            type="text"
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            placeholder="Tìm tên hoặc mã môn thi..."
            aria-label="Lọc lịch thi theo môn học"
            className="min-h-9 w-full rounded-lg border border-border bg-field px-3 py-1.5 text-xs text-foreground outline-none placeholder:text-muted-foreground focus:border-brand"
          />

          <input
            type="text"
            value={roomFilter}
            onChange={(e) => setRoomFilter(e.target.value)}
            placeholder="Phòng thi (VD: A301, A304)..."
            aria-label="Lọc lịch thi theo phòng thi"
            className="min-h-9 w-full rounded-lg border border-border bg-field px-3 py-1.5 font-mono text-xs text-foreground outline-none placeholder:font-sans placeholder:text-muted-foreground focus:border-brand"
          />

          <select
            aria-label="Lọc theo hình thức thi"
            value={formatFilter}
            onChange={(e) => setFormatFilter(e.target.value)}
            className="min-h-9 w-full rounded-lg border border-border bg-field px-2.5 py-1.5 text-xs text-foreground outline-none focus:border-brand cursor-pointer"
          >
            <option value="">Tất cả hình thức thi</option>
            <option value="Trắc nghiệm">Trắc nghiệm trên máy</option>
            <option value="Tự luận">Tự luận</option>
            <option value="Vấn đáp">Vấn đáp</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <DateRangeFilter
            dateFrom={filters.date_from}
            dateTo={filters.date_to}
            onChange={(range) => setFilters(range)}
            error={dateRangeError}
          />
          <RefreshingBadge visible={examsQuery.isRefreshing} />
        </div>
      </section>

      {/* Notice reinforcing strict separation of Exam vs Class schedule */}
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <FileText size={14} className="text-rose-600 dark:text-rose-400" aria-hidden="true" />
          <span>
            Lịch thi (<code className="font-mono">entry_type = EXAM</code>) được quản lý độc lập
            với lịch học thường lệ.
          </span>
        </span>
        <span className="font-mono font-semibold text-foreground">{exams.length} ca thi</span>
      </div>

      {/* Results */}
      {examsQuery.isLoading ? (
        <LoadingState variant="list" />
      ) : examsQuery.isUnavailable ? (
        <EndpointUnavailable
          endpoint={TIMETABLE_API_ENDPOINTS.exams}
          onRetry={examsQuery.refetch}
        />
      ) : examsQuery.error ? (
        <ErrorState message={examsQuery.error} onRetry={examsQuery.refetch} />
      ) : exams.length === 0 ? (
        <EmptyState
          variant={filters.week !== undefined ? "no_week_data" : "empty"}
          title={`Không có ca thi nào${filters.week ? ` trong Tuần ${filters.week}` : ""}`}
          description="Thử mở rộng khoảng ngày, đổi cơ sở hoặc xóa bộ lọc tìm kiếm."
          actionLabel="Xóa bộ lọc lịch thi"
          onAction={() => {
            setClassFilter("");
            setSubjectFilter("");
            setRoomFilter("");
            setFormatFilter("");
            setFilters({ date_from: undefined, date_to: undefined, week: undefined });
          }}
        />
      ) : (
        <div
          data-testid="timetable-exams-table"
          className="overflow-hidden rounded-xl border border-border bg-card"
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-surface/65 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <th className="px-3.5 py-2.5">Ngày thi</th>
                  <th className="px-3.5 py-2.5">Giờ & Thời lượng</th>
                  <th className="px-3.5 py-2.5">Môn thi</th>
                  <th className="px-3.5 py-2.5">Lớp</th>
                  <th className="px-3.5 py-2.5">Phòng thi / Cơ sở</th>
                  <th className="px-3.5 py-2.5">Hình thức thi</th>
                  {showStudentCount && <th className="px-3.5 py-2.5 text-right">Sĩ số</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {exams.map((exam) => {
                  const mapRes = resolveTimetableRoomMapTarget(
                    exam.campus,
                    exam.room,
                    exam.map_room_id,
                  );
                  return (
                    <tr
                      key={exam.id}
                      onClick={() => openEntryDetail(exam)}
                      className="transition-colors hover:bg-hover cursor-pointer"
                    >
                      <td className="whitespace-nowrap px-3.5 py-3 align-top">
                        <div className="flex items-center gap-1.5 font-semibold text-foreground">
                          <Calendar size={12} className="text-rose-600 dark:text-rose-400" aria-hidden="true" />
                          <span>{formatDayOfWeek(exam.day_of_week)}</span>
                        </div>
                        <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                          {formatViDate(exam.date)}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3 align-top">
                        <div className="flex items-center gap-1 font-mono font-semibold text-foreground">
                          <Clock size={12} className="text-brand-text" aria-hidden="true" />
                          <span>{formatOfficialTimeRange(exam.start_time, exam.end_time)}</span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          {exam.exam_details?.exam_session ? `${exam.exam_details.exam_session} · ` : ""}
                          {exam.exam_details?.duration_minutes
                            ? `${exam.exam_details.duration_minutes} phút`
                            : "—"}
                        </p>
                      </td>
                      <td className="px-3.5 py-3 align-top">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <EntryTypeBadge entryType="EXAM" />
                          <span className="font-semibold text-foreground">{exam.subject_name}</span>
                        </div>
                        {exam.subject_code && (
                          <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                            {exam.subject_code}
                          </p>
                        )}
                      </td>
                      <td className="px-3.5 py-3 align-top">
                        <span className="inline-block rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] font-medium text-foreground border border-border-subtle">
                          {exam.raw_class_code}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3 align-top">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-semibold text-foreground">{exam.room}</span>
                          {mapRes.available && mapRes.href && (
                            <Link
                              to={mapRes.href}
                              onClick={(e) => e.stopPropagation()}
                              title="Xem vị trí phòng thi trên bản đồ"
                              aria-label={`Xem phòng thi ${exam.room} trên bản đồ`}
                              className="inline-flex items-center gap-0.5 rounded bg-brand-soft px-1.5 py-0.5 text-[10px] font-semibold text-brand-text hover:bg-brand hover:text-brand-foreground"
                            >
                              <MapPin size={10} aria-hidden="true" />
                              <ExternalLink size={9} aria-hidden="true" />
                            </Link>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          {getCampusShortName(exam.campus)}
                        </p>
                      </td>
                      <td className="px-3.5 py-3 align-top text-fg-secondary">
                        {exam.exam_details?.exam_format ?? "Chưa cập nhật"}
                      </td>
                      {showStudentCount && (
                        <td className="whitespace-nowrap px-3.5 py-3 text-right align-top font-mono font-semibold text-foreground">
                          {exam.exam_details?.student_count != null ? (
                            <span className="inline-flex items-center gap-1">
                              <Users size={11} className="text-muted-foreground" aria-hidden="true" />
                              {exam.exam_details.student_count}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
