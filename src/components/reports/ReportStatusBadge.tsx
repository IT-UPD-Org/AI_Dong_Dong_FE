import type { DataSourceOrigin, ReportStatus } from "../../api/reports.api";

const STATUS_META: Record<ReportStatus, { label: string; cls: string }> = {
  draft: { label: "Bản nháp", cls: "bg-muted text-muted-foreground" },
  submitted: { label: "Đã gửi duyệt", cls: "bg-blue-500/15 text-blue-700 dark:text-blue-300" },
  under_review: { label: "Đang rà soát", cls: "bg-amber-500/15 text-amber-700 dark:text-amber-300" },
  revision_required: { label: "Yêu cầu chỉnh sửa", cls: "bg-red-500/15 text-red-700 dark:text-red-300" },
  approved: { label: "Đã phê duyệt", cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" },
  published: { label: "Đã công bố", cls: "bg-brand/15 text-brand-text" },
  archived: { label: "Đã lưu trữ", cls: "bg-muted text-muted-foreground" },
};

const ORIGIN_META: Record<DataSourceOrigin, { label: string; cls: string }> = {
  verified_service: { label: "Dữ liệu hệ thống", cls: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" },
  user_created: { label: "Báo cáo đơn vị nhập", cls: "bg-blue-500/10 text-blue-700 dark:text-blue-300" },
  demonstration: { label: "Dữ liệu minh họa", cls: "bg-amber-500/10 text-amber-700 dark:text-amber-300" },
  pending_integration: { label: "Chờ tích hợp CSDL trường", cls: "bg-muted text-muted-foreground" },
};

export function ReportStatusBadge({ status }: { status: ReportStatus }) {
  const meta = STATUS_META[status];
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${meta.cls}`}>
      {meta.label}
    </span>
  );
}

export function DataOriginBadge({ origin }: { origin: DataSourceOrigin }) {
  const meta = ORIGIN_META[origin];
  return (
    <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium ${meta.cls}`}>
      {meta.label}
    </span>
  );
}
