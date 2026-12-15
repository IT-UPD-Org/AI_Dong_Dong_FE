import { ArrowLeft, ShieldAlert } from "lucide-react";
import { Link } from "react-router-dom";

interface PermissionDeniedProps {
  title?: string;
  description?: string;
  backTo?: string;
  backLabel?: string;
}

export function PermissionDenied({
  title = "Không có quyền truy cập",
  description = "Tài khoản hiện tại chưa được cấp quyền xem phân mục thời khóa biểu này. Vui lòng liên hệ quản trị viên nếu bạn cần được phân quyền.",
  backTo = "/admin/timetable",
  backLabel = "Quay về Quản lý Thời khóa biểu",
}: PermissionDeniedProps) {
  return (
    <div
      role="alert"
      data-testid="timetable-permission-denied"
      className="flex flex-col items-center justify-center rounded-xl border border-border bg-card px-6 py-12 text-center"
    >
      <div className="mb-3 flex size-12 items-center justify-center rounded-2xl border border-amber-300/60 bg-amber-50 text-amber-700 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300">
        <ShieldAlert size={22} aria-hidden="true" />
      </div>
      <h2 className="text-base font-semibold text-foreground">{title}</h2>
      <p className="mt-1.5 max-w-md text-xs leading-relaxed text-muted-foreground">
        {description}
      </p>
      <Link
        to={backTo}
        className="mt-5 inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-4 py-2 text-xs font-medium text-foreground transition-colors hover:bg-hover"
      >
        <ArrowLeft size={14} aria-hidden="true" />
        <span>{backLabel}</span>
      </Link>
    </div>
  );
}
