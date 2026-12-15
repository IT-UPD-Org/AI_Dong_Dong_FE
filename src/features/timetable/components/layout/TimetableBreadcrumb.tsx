import { ChevronRight } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { ADMIN_TIMETABLE_BASE_PATH, TIMETABLE_NAV_ITEMS } from "../../constants/timetable-navigation";

export function TimetableBreadcrumb() {
  const location = useLocation();
  const current =
    TIMETABLE_NAV_ITEMS.find((item) =>
      item.end
        ? location.pathname === item.path
        : location.pathname.startsWith(item.path),
    ) ?? TIMETABLE_NAV_ITEMS[0];

  const isOverview = current.path === ADMIN_TIMETABLE_BASE_PATH;

  return (
    <nav
      aria-label="Breadcrumb"
      className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground"
    >
      <Link to="/admin" className="transition-colors hover:text-foreground">
        Quản trị
      </Link>
      <ChevronRight size={12} aria-hidden="true" className="opacity-60" />
      <Link to="/admin/academic" className="transition-colors hover:text-foreground">
        Quản lý đào tạo
      </Link>
      <ChevronRight size={12} aria-hidden="true" className="opacity-60" />
      {isOverview ? (
        <span className="font-medium text-foreground">Quản lý Thời khóa biểu</span>
      ) : (
        <>
          <Link
            to={ADMIN_TIMETABLE_BASE_PATH}
            className="transition-colors hover:text-foreground"
          >
            Quản lý Thời khóa biểu
          </Link>
          <ChevronRight size={12} aria-hidden="true" className="opacity-60" />
          <span className="font-medium text-foreground">{current.label}</span>
        </>
      )}
    </nav>
  );
}
