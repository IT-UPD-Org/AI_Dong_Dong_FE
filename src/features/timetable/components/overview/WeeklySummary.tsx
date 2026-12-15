import { Calendar, Clock, RefreshCw } from "lucide-react";
import { Link } from "react-router-dom";
import { getCampusDisplayName } from "../../constants/campus";
import type { TimetablePermissions } from "../../types/timetable-permissions.types";
import type { TimetableOverview } from "../../types/timetable.types";
import { formatViDate, formatViDateTime } from "../../utils/timetable-format";
import { SyncStatusBadge } from "../shared/DataStatusBadge";

interface WeeklySummaryProps {
  overview: TimetableOverview;
  permissions: TimetablePermissions;
}

export function WeeklySummary({ overview, permissions }: WeeklySummaryProps) {
  return (
    <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3.5">
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-text">
          <Calendar size={17} aria-hidden="true" />
        </span>
        <div>
          <p className="text-sm font-semibold text-foreground">
            Tuần {overview.week} · {formatViDate(overview.week_start_date)} –{" "}
            {formatViDate(overview.week_end_date)}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {overview.campus === "ALL" ? "Tất cả cơ sở" : getCampusDisplayName(overview.campus)} ·{" "}
            {overview.semester} ({overview.academic_year})
            {overview.version > 0 ? ` · Phiên bản v${overview.version}` : ""}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 text-xs">
        {overview.last_sync ? (
          <>
            <SyncStatusBadge status={overview.last_sync.status} />
            <span className="inline-flex items-center gap-1 text-muted-foreground">
              <Clock size={12} aria-hidden="true" />
              <span>Đồng bộ: {formatViDateTime(overview.last_sync.completed_at)}</span>
            </span>
            {permissions.can_view_sync_logs && (
              <Link
                to="/admin/timetable/sync"
                className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-foreground hover:bg-hover"
              >
                <RefreshCw size={11} aria-hidden="true" />
                <span>Nhật ký đồng bộ</span>
              </Link>
            )}
          </>
        ) : (
          <span className="text-xs text-muted-foreground">Chưa có lịch sử đồng bộ cho tuần này</span>
        )}
      </div>
    </section>
  );
}
