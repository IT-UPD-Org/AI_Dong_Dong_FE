import { useMemo, useState } from "react";
import { Outlet, useOutletContext } from "react-router-dom";
import { useTimetableFilters } from "../../hooks/useTimetableFilters";
import { useTimetablePermissions } from "../../hooks/useTimetablePermissions";
import { useTimetableQuery } from "../../hooks/useTimetableQuery";
import { TIMETABLE_API_ENDPOINTS } from "../../services/timetableApi";
import { getTimetableApi } from "../../services/timetableService";
import type { TimetableFilters as TimetableFiltersType } from "../../types/timetable-api.types";
import type {
  TimetableCapabilitiesResponse,
  TimetablePermissionKey,
  TimetablePermissions,
} from "../../types/timetable-permissions.types";
import type { TimetableEntry, TimetableWeek } from "../../types/timetable.types";
import { TimetableFilters } from "../filters/TimetableFilters";
import { TimetableDetailPanel } from "../schedule/TimetableDetailPanel";
import { EndpointUnavailable } from "../shared/EndpointUnavailable";
import { ErrorState } from "../shared/ErrorState";
import { LoadingState } from "../shared/LoadingState";
import { PermissionDenied } from "../shared/PermissionDenied";
import { TimetableHeader } from "./TimetableHeader";
import { TimetableNavigation } from "./TimetableNavigation";

export interface TimetableLayoutOutletContext {
  permissions: TimetablePermissions;
  capabilities: TimetableCapabilitiesResponse | null;
  hasPermission: (key: TimetablePermissionKey) => boolean;
  filters: TimetableFiltersType;
  setFilters: (patch: Partial<TimetableFiltersType>, replace?: boolean) => void;
  resetFilters: () => void;
  weeks: readonly TimetableWeek[];
  openEntryDetail: (entry: TimetableEntry) => void;
}

export function useTimetableOutlet() {
  return useOutletContext<TimetableLayoutOutletContext>();
}

export function TimetableLayout() {
  const {
    permissions,
    capabilities,
    loading: permissionsLoading,
    error: permissionsError,
    unavailable: permissionsUnavailable,
    permissionDenied: permissionsDenied,
    hasPermission,
    retry: retryPermissions,
  } = useTimetablePermissions();

  const { filters, setFilters, resetFilters } = useTimetableFilters();
  const [selectedEntry, setSelectedEntry] = useState<TimetableEntry | null>(null);

  const weeksQuery = useTimetableQuery(
    `weeks:${filters.academic_year ?? ""}:${filters.semester ?? ""}`,
    (signal) =>
      getTimetableApi().getWeeks(
        {
          academic_year: filters.academic_year,
          semester: filters.semester,
        },
        { signal },
      ),
    !permissionsLoading &&
      !permissionsError &&
      !permissionsUnavailable &&
      !permissionsDenied &&
      permissions.can_view_overview,
  );

  const weeks = useMemo(() => weeksQuery.data?.items ?? [], [weeksQuery.data]);

  const outletContext = useMemo<TimetableLayoutOutletContext>(
    () => ({
      permissions,
      capabilities,
      hasPermission,
      filters,
      setFilters,
      resetFilters,
      weeks,
      openEntryDetail: setSelectedEntry,
    }),
    [permissions, capabilities, hasPermission, filters, setFilters, resetFilters, weeks],
  );

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-4 px-4 py-5 sm:px-6 sm:py-6">
      <TimetableHeader />

      {permissionsLoading ? (
        <LoadingState variant="overview" label="Đang kiểm tra phân quyền quản lý thời khóa biểu..." />
      ) : permissionsUnavailable ? (
        <EndpointUnavailable
          title="Dịch vụ Quản lý Thời khóa biểu chưa sẵn sàng trên Backend"
          description="Backend chưa kích hoạt API phân quyền thời khóa biểu. Vui lòng hoàn tất tích hợp Backend để quản lý dữ liệu chính thức."
          endpoint={TIMETABLE_API_ENDPOINTS.permissions}
          onRetry={retryPermissions}
        />
      ) : permissionsDenied ? (
        <PermissionDenied
          description={
            permissionsError ??
            "Tài khoản hiện tại không có quyền truy cập khu vực Quản lý Thời khóa biểu."
          }
          backTo="/admin"
          backLabel="Quay về Quản trị"
        />
      ) : permissionsError ? (
        <ErrorState
          title="Không thể tải thông tin phân quyền Thời khóa biểu"
          message={permissionsError}
          onRetry={retryPermissions}
        />
      ) : (
        <>
          <TimetableNavigation permissions={permissions} />

          <TimetableFilters
            filters={filters}
            weeks={weeks}
            onChange={(patch) => setFilters(patch)}
            onReset={resetFilters}
          />

          <div className="min-w-0">
            <Outlet context={outletContext} />
          </div>
        </>
      )}

      <TimetableDetailPanel
        entry={selectedEntry}
        open={Boolean(selectedEntry)}
        onClose={() => setSelectedEntry(null)}
        permissions={permissions}
      />
    </div>
  );
}
