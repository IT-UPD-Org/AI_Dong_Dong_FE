import { FormEvent, useEffect, useState } from "react";
import { GraduationCap, Layers, Search, X } from "lucide-react";
import { useTimetableOutlet } from "../components/layout/TimetableLayout";
import { TimetableListView } from "../components/schedule/TimetableListView";
import { TimetableWeekView } from "../components/schedule/TimetableWeekView";
import { ViewModeToggle } from "../components/schedule/ViewModeToggle";
import { RefreshingBadge } from "../components/shared/DataStatusBadge";
import { EmptyState } from "../components/shared/EmptyState";
import { EndpointUnavailable } from "../components/shared/EndpointUnavailable";
import { ErrorState } from "../components/shared/ErrorState";
import { LoadingState } from "../components/shared/LoadingState";
import { PermissionDenied } from "../components/shared/PermissionDenied";
import { useTimetableQuery } from "../hooks/useTimetableQuery";
import { useTimetableViewMode } from "../hooks/useTimetableViewMode";
import { TIMETABLE_API_ENDPOINTS } from "../services/timetableApi";
import { getTimetableApi } from "../services/timetableService";
import type { SessionCategory } from "../types/timetable.types";
import { formatViDate } from "../utils/timetable-format";

const CATEGORY_OPTIONS: Array<{ value: "" | SessionCategory; label: string }> = [
  { value: "", label: "Tất cả loại buổi" },
  { value: "REGULAR", label: "Chính khóa" },
  { value: "MAKEUP", label: "Học bù" },
  { value: "DEMO", label: "Dự giờ / Hội thảo" },
  { value: "EXTERNAL_RENTAL", label: "Thuê phòng" },
];

export function TimetableClassesPage() {
  const { permissions, filters, setFilters, openEntryDetail } = useTimetableOutlet();
  const { viewMode, setViewMode } = useTimetableViewMode("week");
  const [searchInput, setSearchInput] = useState(filters.class_code ?? "");

  useEffect(() => {
    setSearchInput(filters.class_code ?? "");
  }, [filters.class_code]);

  const activeClassCode = filters.class_code?.trim().toUpperCase() || undefined;
  const includeExams = Boolean(filters.include_exams && permissions.can_view_exams);

  const classesListQuery = useTimetableQuery(
    `avail-classes:${filters.campus ?? ""}:${filters.week ?? ""}`,
    (signal) =>
      getTimetableApi().getAvailableClasses(
        { campus: filters.campus, week: filters.week },
        { signal },
      ),
    permissions.can_view_classes,
  );

  const queryKey = JSON.stringify({
    activeClassCode,
    campus: filters.campus,
    academic_year: filters.academic_year,
    semester: filters.semester,
    week: filters.week,
    date: filters.date,
    session_category: filters.session_category,
    includeExams,
  });

  const classDetailQuery = useTimetableQuery(
    `class-detail:${queryKey}`,
    (signal) =>
      getTimetableApi().getClassTimetable(
        activeClassCode!,
        {
          campus: filters.campus,
          academic_year: filters.academic_year,
          semester: filters.semester,
          week: filters.week,
          date: filters.date,
          session_category: filters.session_category,
          include_exams: includeExams,
        },
        { signal },
      ),
    permissions.can_view_classes && Boolean(activeClassCode),
  );

  const allEntriesQuery = useTimetableQuery(
    `class-all-entries:${queryKey}`,
    (signal) =>
      getTimetableApi().getEntries(
        {
          campus: filters.campus,
          academic_year: filters.academic_year,
          semester: filters.semester,
          week: filters.week,
          date: filters.date,
          session_category: filters.session_category,
          entry_type: "CLASS",
          limit: 100,
        },
        { signal },
      ),
    permissions.can_view_classes && !activeClassCode,
  );

  if (!permissions.can_view_classes || classDetailQuery.isPermissionDenied || allEntriesQuery.isPermissionDenied) {
    return (
      <PermissionDenied description="Tài khoản hiện tại không có quyền tra cứu lịch theo lớp." />
    );
  }

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    setFilters({ class_code: searchInput.trim().toUpperCase() || undefined });
  }

  const activeQuery = activeClassCode ? classDetailQuery : allEntriesQuery;
  const entries = activeClassCode
    ? classDetailQuery.data?.entries ?? []
    : allEntriesQuery.data?.items ?? [];
  const mergedWith = activeClassCode ? classDetailQuery.data?.merged_with ?? [] : [];
  const availableClasses = classesListQuery.data ?? [];

  return (
    <div className="space-y-4">
      {/* Class Search & Secondary Filters */}
      <section className="space-y-3 rounded-xl border border-border bg-card p-4">
        <form onSubmit={handleSearchSubmit} className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search
              size={14}
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Nhập mã lớp hoặc lớp ghép (VD: 7254801B01, 7253201B03+B04)..."
              aria-label="Tìm kiếm mã lớp"
              className="min-h-9 w-full rounded-lg border border-border bg-field py-1.5 pl-9 pr-8 font-mono text-xs text-foreground outline-none placeholder:font-sans placeholder:text-muted-foreground focus:border-brand"
            />
            {searchInput && (
              <button
                type="button"
                aria-label="Xóa mã lớp"
                onClick={() => {
                  setSearchInput("");
                  setFilters({ class_code: undefined });
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X size={13} aria-hidden="true" />
              </button>
            )}
          </div>

          <button
            type="submit"
            className="min-h-9 rounded-lg bg-brand px-4 py-1.5 text-xs font-semibold text-brand-foreground transition-colors hover:bg-brand-hover cursor-pointer"
          >
            Tra cứu lớp
          </button>

          <select
            aria-label="Lọc theo loại buổi"
            value={filters.session_category ?? ""}
            onChange={(e) =>
              setFilters({
                session_category: (e.target.value || undefined) as SessionCategory | undefined,
              })
            }
            className="min-h-9 rounded-lg border border-border bg-field px-2.5 py-1.5 text-xs text-foreground outline-none focus:border-brand cursor-pointer"
          >
            {CATEGORY_OPTIONS.map((opt) => (
              <option key={opt.label} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <input
            type="date"
            aria-label="Lọc theo ngày cụ thể"
            value={filters.date ?? ""}
            onChange={(e) => setFilters({ date: e.target.value || undefined })}
            className="min-h-9 rounded-lg border border-border bg-field px-2.5 py-1.5 text-xs text-foreground outline-none focus:border-brand"
          />

          {permissions.can_view_exams && activeClassCode && (
            <label className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-border bg-surface/60 px-3 py-1.5 text-xs font-medium text-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={includeExams}
                onChange={(e) =>
                  setFilters({ include_exams: e.target.checked ? true : undefined })
                }
                className="accent-brand"
              />
              <span>Hiển thị kèm lịch thi</span>
            </label>
          )}
        </form>

        {/* Quick Class Code Chips */}
        {availableClasses.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[11px] font-medium text-muted-foreground">Lớp gợi ý:</span>
            {availableClasses.map((code) => {
              const selected = activeClassCode === code;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() =>
                    setFilters({ class_code: selected ? undefined : code })
                  }
                  className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium transition-colors cursor-pointer ${
                    selected
                      ? "border-brand bg-brand text-brand-foreground"
                      : "border-border bg-surface text-fg-secondary hover:border-brand/50 hover:text-foreground"
                  }`}
                >
                  {code}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Selected Class Summary + Merged Class Banner */}
      {activeClassCode && classDetailQuery.data && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand/25 bg-brand-soft/35 px-4 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <GraduationCap size={16} className="text-brand-text" aria-hidden="true" />
            <span className="font-mono text-sm font-bold text-foreground">
              {classDetailQuery.data.class_code}
            </span>
            {classDetailQuery.data.department && (
              <span className="text-fg-secondary">· {classDetailQuery.data.department}</span>
            )}
            <span className="text-muted-foreground">
              · Tuần {classDetailQuery.data.week} (
              {formatViDate(classDetailQuery.data.week_start_date)} –{" "}
              {formatViDate(classDetailQuery.data.week_end_date)})
            </span>
          </div>

          {mergedWith.length > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-brand/30 bg-card px-2.5 py-1 text-[11px] font-medium text-brand-text">
              <Layers size={12} aria-hidden="true" />
              <span>Có buổi ghép lớp cùng: {mergedWith.join(", ")}</span>
            </span>
          )}
        </div>
      )}

      {/* Results Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-foreground">
            {activeClassCode ? `Lịch học lớp ${activeClassCode}` : "Toàn bộ lịch học theo tuần"}
          </h2>
          <span className="rounded-full border border-border bg-surface px-2 py-0.5 font-mono text-[11px] font-medium text-muted-foreground">
            {entries.length} buổi
          </span>
          <RefreshingBadge visible={activeQuery.isRefreshing} />
        </div>
        <ViewModeToggle value={viewMode} onChange={setViewMode} />
      </div>

      {/* Results Body */}
      {activeQuery.isLoading ? (
        <LoadingState variant={viewMode === "week" ? "grid" : "list"} />
      ) : activeQuery.isUnavailable ? (
        <EndpointUnavailable
          endpoint={activeClassCode ? TIMETABLE_API_ENDPOINTS.classTimetable(activeClassCode) : TIMETABLE_API_ENDPOINTS.entries}
          onRetry={activeQuery.refetch}
        />
      ) : activeQuery.error ? (
        <ErrorState message={activeQuery.error} onRetry={activeQuery.refetch} />
      ) : entries.length === 0 ? (
        <EmptyState
          variant={filters.week !== undefined ? "no_week_data" : "empty"}
          title={
            activeClassCode
              ? `Không có lịch học cho lớp ${activeClassCode}${filters.week ? ` trong tuần ${filters.week}` : ""}`
              : `Không có lịch học${filters.week ? ` trong tuần ${filters.week}` : ""}`
          }
          description="Kiểm tra lại mã lớp, cơ sở hoặc chuyển sang tuần học khác có dữ liệu."
          actionLabel="Đặt lại tìm kiếm lớp"
          onAction={() => {
            setSearchInput("");
            setFilters({
              class_code: undefined,
              date: undefined,
              session_category: undefined,
              week: undefined,
            });
          }}
        />
      ) : viewMode === "week" ? (
        <TimetableWeekView
          entries={entries}
          weekStartDate={classDetailQuery.data?.week_start_date}
          onSelectEntry={openEntryDetail}
          showCampus={!filters.campus}
        />
      ) : (
        <TimetableListView entries={entries} onSelectEntry={openEntryDetail} />
      )}
    </div>
  );
}
