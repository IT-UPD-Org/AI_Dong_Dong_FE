import { FormEvent, useEffect, useState } from "react";
import { Building2, Phone, Search, UserCheck, X } from "lucide-react";
import { getCampusShortName } from "../constants/campus";
import { NO_LECTURER_PHONE_GUIDANCE } from "../constants/timetable-navigation";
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

export function TimetableLecturersPage() {
  const { permissions, filters, setFilters, openEntryDetail } = useTimetableOutlet();
  const { viewMode, setViewMode } = useTimetableViewMode("list");

  const [queryInput, setQueryInput] = useState(filters.lecturer ?? "");
  const [selectedLecturerId, setSelectedLecturerId] = useState<string | null>(null);

  useEffect(() => {
    setQueryInput(filters.lecturer ?? "");
  }, [filters.lecturer]);

  const listKey = JSON.stringify({
    q: filters.lecturer,
    campus: filters.campus,
    department: filters.department,
    week: filters.week,
  });

  const lecturersQuery = useTimetableQuery(
    `lecturers:${listKey}`,
    (signal) =>
      getTimetableApi().getLecturers(
        {
          q: filters.lecturer,
          campus: filters.campus,
          department: filters.department,
          week: filters.week,
        },
        { signal },
      ),
    permissions.can_view_lecturers,
  );

  const lecturers = lecturersQuery.data?.items ?? [];

  // Select first matching lecturer automatically when list updates
  useEffect(() => {
    if (lecturers.length === 0) {
      setSelectedLecturerId(null);
      return;
    }
    if (!selectedLecturerId || !lecturers.some((l) => l.lecturer_id === selectedLecturerId)) {
      setSelectedLecturerId(lecturers[0].lecturer_id);
    }
  }, [lecturers, selectedLecturerId]);

  const scheduleQuery = useTimetableQuery(
    `lecturer-schedule:${selectedLecturerId ?? ""}:${filters.campus ?? ""}:${filters.week ?? ""}`,
    (signal) =>
      getTimetableApi().getLecturerTimetable(
        selectedLecturerId!,
        { campus: filters.campus, week: filters.week },
        { signal },
      ),
    permissions.can_view_lecturers && Boolean(selectedLecturerId),
  );

  if (!permissions.can_view_lecturers || lecturersQuery.isPermissionDenied) {
    return (
      <PermissionDenied description="Tài khoản hiện tại không có quyền tra cứu lịch giảng viên." />
    );
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFilters({ lecturer: queryInput.trim() || undefined });
  }

  const activeLecturer = scheduleQuery.data?.lecturer;
  const entries = scheduleQuery.data?.entries ?? [];

  return (
    <div className="space-y-4">
      {/* Search Bar */}
      <form
        onSubmit={handleSubmit}
        className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-3.5"
      >
        <div className="relative min-w-[220px] flex-1">
          <Search
            size={14}
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <input
            type="text"
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value)}
            placeholder="Tìm giảng viên theo họ tên (hỗ trợ không dấu, VD: Nguyen Manh Dung)..."
            aria-label="Tìm kiếm giảng viên"
            className="min-h-9 w-full rounded-lg border border-border bg-field py-1.5 pl-9 pr-8 text-xs text-foreground outline-none placeholder:text-muted-foreground focus:border-brand"
          />
          {queryInput && (
            <button
              type="button"
              aria-label="Xóa từ khóa giảng viên"
              onClick={() => {
                setQueryInput("");
                setFilters({ lecturer: undefined });
              }}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <X size={13} aria-hidden="true" />
            </button>
          )}
        </div>

        <input
          type="text"
          value={filters.department ?? ""}
          onChange={(e) => setFilters({ department: e.target.value || undefined })}
          placeholder="Lọc theo khoa (VD: CNTT)..."
          aria-label="Lọc theo khoa"
          className="min-h-9 w-full rounded-lg border border-border bg-field px-3 py-1.5 text-xs text-foreground outline-none placeholder:text-muted-foreground focus:border-brand sm:w-52"
        />

        <button
          type="submit"
          className="min-h-9 rounded-lg bg-brand px-4 py-1.5 text-xs font-semibold text-brand-foreground transition-colors hover:bg-brand-hover cursor-pointer"
        >
          Tìm giảng viên
        </button>
      </form>

      {lecturersQuery.isLoading ? (
        <LoadingState variant="cards" />
      ) : lecturersQuery.isUnavailable ? (
        <EndpointUnavailable
          endpoint={TIMETABLE_API_ENDPOINTS.lecturers}
          onRetry={lecturersQuery.refetch}
        />
      ) : lecturersQuery.error ? (
        <ErrorState message={lecturersQuery.error} onRetry={lecturersQuery.refetch} />
      ) : lecturers.length === 0 ? (
        <EmptyState
          title="Không tìm thấy giảng viên phù hợp"
          description="Thử tìm với tên khác, bỏ lọc khoa hoặc chọn lại cơ sở."
          actionLabel="Xóa bộ lọc giảng viên"
          onAction={() => {
            setQueryInput("");
            setFilters({ lecturer: undefined, department: undefined });
          }}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left Column: Lecturer Directory */}
          <div className="space-y-2 lg:col-span-4">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-semibold text-foreground">
                Danh sách giảng viên ({lecturers.length})
              </span>
              <RefreshingBadge visible={lecturersQuery.isRefreshing} />
            </div>

            <div className="flex flex-col gap-2 max-h-[600px] overflow-y-auto pr-0.5">
              {lecturers.map((lec) => {
                const active = lec.lecturer_id === selectedLecturerId;
                return (
                  <button
                    key={lec.lecturer_id}
                    type="button"
                    onClick={() => setSelectedLecturerId(lec.lecturer_id)}
                    className={`flex w-full flex-col gap-1.5 rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                      active
                        ? "border-brand bg-brand-soft/40 shadow-2xs"
                        : "border-border bg-card hover:border-brand/40 hover:bg-hover/40"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-semibold text-foreground">
                        {lec.title ? `${lec.title} ` : ""}
                        {lec.name}
                      </p>
                      <span className="shrink-0 rounded-full bg-surface px-2 py-0.5 font-mono text-[10px] font-semibold text-brand-text border border-border-subtle">
                        {lec.session_count} buổi
                      </span>
                    </div>
                    {lec.department && (
                      <p className="text-[11px] text-muted-foreground">{lec.department}</p>
                    )}
                    <div className="flex flex-wrap items-center gap-1">
                      {lec.campuses.map((c) => (
                        <span
                          key={c}
                          className="rounded bg-surface px-1.5 py-0.5 text-[10px] text-fg-secondary border border-border-subtle"
                        >
                          {getCampusShortName(c)}
                        </span>
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Column: Selected Lecturer Timetable */}
          <div className="space-y-4 lg:col-span-8">
            {activeLecturer && (
              <section className="rounded-xl border border-border bg-card p-4 space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-text">
                      <UserCheck size={17} aria-hidden="true" />
                    </span>
                    <div>
                      <h2 className="text-sm font-bold text-foreground">
                        {activeLecturer.title ? `${activeLecturer.title} ` : ""}
                        {activeLecturer.name}
                      </h2>
                      {activeLecturer.department && (
                        <p className="text-xs text-muted-foreground">{activeLecturer.department}</p>
                      )}
                    </div>
                  </div>
                  <ViewModeToggle value={viewMode} onChange={setViewMode} />
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                  <span className="inline-flex items-center gap-1 text-fg-secondary">
                    <Building2 size={13} className="text-brand-text" aria-hidden="true" />
                    Cơ sở:{" "}
                    {activeLecturer.campuses.map((c) => getCampusShortName(c)).join(", ")}
                  </span>

                  {permissions.can_view_lecturer_phone && activeLecturer.phone ? (
                    <span className="inline-flex items-center gap-1 font-mono font-semibold text-brand-text">
                      <Phone size={12} aria-hidden="true" />
                      <span>{activeLecturer.phone}</span>
                    </span>
                  ) : (
                    <span className="text-[11px] text-muted-foreground">
                      {NO_LECTURER_PHONE_GUIDANCE}
                    </span>
                  )}
                </div>
              </section>
            )}

            {scheduleQuery.isLoading ? (
              <LoadingState variant={viewMode === "week" ? "grid" : "list"} />
            ) : scheduleQuery.isUnavailable ? (
              <EndpointUnavailable
                endpoint={TIMETABLE_API_ENDPOINTS.lecturers}
                onRetry={scheduleQuery.refetch}
              />
            ) : scheduleQuery.error ? (
              <ErrorState message={scheduleQuery.error} onRetry={scheduleQuery.refetch} />
            ) : entries.length === 0 ? (
              <EmptyState
                variant={filters.week !== undefined ? "no_week_data" : "empty"}
                title={`Không có lịch giảng dạy${filters.week ? ` trong Tuần ${filters.week}` : ""}`}
                description="Giảng viên này không có lịch giảng dạy khớp cơ sở/tuần đang chọn."
              />
            ) : viewMode === "week" ? (
              <TimetableWeekView
                entries={entries}
                onSelectEntry={openEntryDetail}
                showCampus={!filters.campus}
                showLecturer
              />
            ) : (
              <TimetableListView
                entries={entries}
                onSelectEntry={openEntryDetail}
                showLecturer
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
