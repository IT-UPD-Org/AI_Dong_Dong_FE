import {
  Building2,
  CalendarDays,
  FileSpreadsheet,
  FileText,
  GitCompareArrows,
  GraduationCap,
  RefreshCw,
  UserCheck,
} from "lucide-react";
import { NavLink, useLocation } from "react-router-dom";
import { TIMETABLE_NAV_ITEMS } from "../../constants/timetable-navigation";
import type { TimetablePermissions } from "../../types/timetable-permissions.types";

const NAV_ICONS: Record<string, typeof CalendarDays> = {
  overview: CalendarDays,
  classes: GraduationCap,
  lecturers: UserCheck,
  rooms: Building2,
  exams: FileText,
  changes: GitCompareArrows,
  sources: FileSpreadsheet,
  sync: RefreshCw,
};

interface TimetableNavigationProps {
  permissions: TimetablePermissions;
}

export function TimetableNavigation({ permissions }: TimetableNavigationProps) {
  const location = useLocation();
  const preservedSearch = location.search;

  const visibleItems = TIMETABLE_NAV_ITEMS.filter((item) => permissions[item.permission]);

  return (
    <nav
      aria-label="Điều hướng phân hệ Thời khóa biểu"
      className="-mx-4 overflow-x-auto border-b border-border px-4 sm:mx-0 sm:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <div className="flex w-max min-w-full items-center gap-1">
        {visibleItems.map((item) => {
          const Icon = NAV_ICONS[item.id] ?? CalendarDays;
          return (
            <NavLink
              key={item.id}
              to={{ pathname: item.path, search: preservedSearch }}
              end={item.end}
              className={({ isActive }) =>
                `-mb-px flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2 text-xs font-medium transition-colors ${
                  isActive
                    ? "border-brand font-semibold text-brand-text"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`
              }
            >
              <Icon size={14} aria-hidden="true" className="shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
