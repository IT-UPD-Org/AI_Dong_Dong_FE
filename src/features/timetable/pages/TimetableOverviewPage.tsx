import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { TIMETABLE_NAV_ITEMS } from "../constants/timetable-navigation";
import { useTimetableOutlet } from "../components/layout/TimetableLayout";
import { RecentChanges } from "../components/overview/RecentChanges";
import { TimetableStats } from "../components/overview/TimetableStats";
import { WeeklySummary } from "../components/overview/WeeklySummary";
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
import { buildTimetableDeepLink } from "../utils/timetable-filter";

export function TimetableOverviewPage() {
  const { permissions, filters, setFilters, openEntryDetail } = useTimetableOutlet();
  const { viewMode, setViewMode } = useTimetableViewMode("week");

  const filterKey = JSON.stringify({
    campus: filters.campus,
    academic_year: filters.academic_year,
    semester: filters.semester,
    week: filters.week,
  });

  const overviewQuery = useTimetableQuery(
    `overview:${filterKey}`,
    (signal) => getTimetableApi().getOverview(filters, { signal }),
    permissions.can_view_overview,
  );

  const entriesQuery = useTimetableQuery(
    `overview-entries:${filterKey}`,
    (signal) =>
      getTimetableApi().getEntries(
        {
          campus: filters.campus,
          academic_year: filters.academic_year,
          semester: filters.semester,
          week: filters.week,
          entry_type: "CLASS",
          limit: 100,
        },
        { signal },
      ),
    permissions.can_view_overview && permissions.can_view_classes,
  );

  const changesQuery = useTimetableQuery(
    `overview-changes:${filterKey}`,
    (signal) =>
      getTimetableApi().getChanges(
        {
          campus: filters.campus,
          academic_year: filters.academic_year,
          semester: filters.semester,
          week: filters.week,
        },
        { signal },
      ),
    permissions.can_view_overview && permissions.can_view_changes,
  );

  if (!permissions.can_view_overview || overviewQuery.isPermissionDenied) {
    return (
      <PermissionDenied
        description="Tài khoản hiện tại không có quyền xem trang Tổng quan Thời khóa biểu."
        backTo="/admin"
        backLabel="Quay lại Quản trị"
      />
    );
  }

  if (overviewQuery.isLoading) {
    return <LoadingState variant="overview" />;
  }

  if (overviewQuery.isUnavailable) {
    return (
      <EndpointUnavailable
        endpoint={TIMETABLE_API_ENDPOINTS.overview}
        onRetry={overviewQuery.refetch}
      />
    );
  }

  if (overviewQuery.error || !overviewQuery.data) {
    return (
      <ErrorState
        message={overviewQuery.error ?? "Không thể tải tổng quan thời khóa biểu."}
        onRetry={() => {
          overviewQuery.refetch();
          entriesQuery.refetch();
        }}
      />
    );
  }

  const overview = overviewQuery.data;
  const entries = entriesQuery.data?.items ?? [];
  const quickLinks = TIMETABLE_NAV_ITEMS.filter(
    (item) => item.id !== "overview" && permissions[item.permission],
  );

  return (
    <div className="space-y-5">
      <WeeklySummary overview={overview} permissions={permissions} />

      <TimetableStats stats={overview.stats} filters={filters} permissions={permissions} />

      {!overview.has_data ? (
        <EmptyState
          variant="no_week_data"
          title={`Chưa có dữ liệu thời khóa biểu cho Tuần ${overview.week}`}
          description="Tuần học hoặc cơ sở đang chọn chưa có bản lịch được phát hành. Bạn có thể chuyển sang tuần khác để tra cứu."
          actionLabel="Về tuần hiện hành"
          onAction={() => setFilters({ week: undefined })}
        />
      ) : (
        <>
          {permissions.can_view_changes && (
            <RecentChanges changes={changesQuery.data} filters={filters} />
          )}

          {/* Weekly Schedule Preview */}
          {permissions.can_view_classes && (
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-semibold text-foreground">
                    Lịch học tuần {overview.week}
                  </h2>
                  <span className="rounded-full border border-border bg-surface px-2 py-0.5 font-mono text-[11px] font-medium text-muted-foreground">
                    {entries.length} buổi học
                  </span>
                  <RefreshingBadge
                    visible={overviewQuery.isRefreshing || entriesQuery.isRefreshing}
                  />
                </div>
                <ViewModeToggle value={viewMode} onChange={setViewMode} />
              </div>

              {entriesQuery.isLoading ? (
                <LoadingState variant={viewMode === "week" ? "grid" : "list"} />
              ) : entriesQuery.error ? (
                <ErrorState message={entriesQuery.error} onRetry={entriesQuery.refetch} />
              ) : entries.length === 0 ? (
                <EmptyState
                  title="Không có buổi học nào khớp bộ lọc"
                  description="Thử chọn cơ sở khác hoặc đặt lại bộ lọc để xem toàn bộ lịch tuần."
                />
              ) : viewMode === "week" ? (
                <TimetableWeekView
                  entries={entries}
                  weekStartDate={overview.week_start_date}
                  onSelectEntry={openEntryDetail}
                  showCampus={!filters.campus}
                />
              ) : (
                <TimetableListView
                  entries={entries}
                  onSelectEntry={openEntryDetail}
                />
              )}
            </section>
          )}
        </>
      )}

      {/* Quick Navigation to Subsystems */}
      {quickLinks.length > 0 && (
        <section aria-label="Lối tắt phân hệ" className="space-y-2.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Tra cứu chuyên sâu
          </h2>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {quickLinks.map((item) => (
              <Link
                key={item.id}
                to={buildTimetableDeepLink(item.path, {
                  campus: filters.campus,
                  academic_year: filters.academic_year,
                  semester: filters.semester,
                  week: filters.week,
                })}
                className="group flex items-start justify-between gap-2 rounded-xl border border-border bg-card p-3.5 transition-colors hover:border-brand/50 hover:bg-hover/40"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-foreground group-hover:text-brand-text">
                    {item.label}
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground line-clamp-2">
                    {item.description}
                  </p>
                </div>
                <ArrowRight
                  size={14}
                  aria-hidden="true"
                  className="mt-0.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-brand-text"
                />
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
