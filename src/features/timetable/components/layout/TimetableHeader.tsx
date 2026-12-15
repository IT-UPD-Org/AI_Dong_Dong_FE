import { useLocation } from "react-router-dom";
import { ADMIN_TIMETABLE_BASE_PATH, TIMETABLE_NAV_ITEMS } from "../../constants/timetable-navigation";
import { TimetableBreadcrumb } from "./TimetableBreadcrumb";

export function TimetableHeader() {
  const location = useLocation();

  const current =
    TIMETABLE_NAV_ITEMS.find((item) =>
      item.end
        ? location.pathname === item.path
        : location.pathname.startsWith(item.path),
    ) ?? TIMETABLE_NAV_ITEMS[0];

  return (
    <header className="space-y-2">
      <TimetableBreadcrumb />
      <div className="min-w-0">
        <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-brand-text">
          Quản trị · Quản lý đào tạo · Thời khóa biểu
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-[26px]">
          {current.path === ADMIN_TIMETABLE_BASE_PATH
            ? "Quản lý Thời khóa biểu"
            : current.label}
        </h1>
        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground sm:text-[13px]">
          {current.description}
        </p>
      </div>
    </header>
  );
}
