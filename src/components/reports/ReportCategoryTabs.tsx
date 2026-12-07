import {
  Building2,
  CalendarCheck,
  CalendarClock,
  ClipboardCheck,
  FlaskConical,
  GraduationCap,
  LayoutDashboard,
  ListChecks,
  Lock,
  School,
  Users,
} from "lucide-react";
import type { ReportCategory, ReportCategoryId, ReportCategoryMetric } from "../../api/reports.api";

const ICON_MAP = {
  users: Users,
  "clipboard-check": ClipboardCheck,
  "calendar-check": CalendarCheck,
  "flask-conical": FlaskConical,
  "building-2": Building2,
  school: School,
  "calendar-clock": CalendarClock,
  "list-checks": ListChecks,
  "graduation-cap": GraduationCap,
  "layout-dashboard": LayoutDashboard,
} as const;

interface Props {
  categories: ReportCategory[];
  activeCategoryId: ReportCategoryId;
  metrics: ReportCategoryMetric[];
  onSelect: (id: ReportCategoryId) => void;
}

export function ReportCategoryTabs({ categories, activeCategoryId, metrics, onSelect }: Props) {
  const countByCat = new Map(metrics.map((m) => [m.category_id, m.total]));

  return (
    <div className="mb-6 -mx-4 px-4 sm:mx-0 sm:px-0 overflow-x-auto border-b border-border">
      <div role="tablist" aria-label="10 nhóm báo cáo" className="flex w-max min-w-full gap-1">
        {categories.map((cat) => {
          const Icon = ICON_MAP[cat.icon as keyof typeof ICON_MAP] ?? LayoutDashboard;
          const isActive = activeCategoryId === cat.id;
          const count = countByCat.get(cat.id) ?? 0;
          return (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              disabled={!cat.accessible}
              onClick={() => onSelect(cat.id)}
              className={`-mb-px flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2.5 text-xs sm:text-sm transition-colors ${
                !cat.accessible
                  ? "border-transparent text-muted-foreground/50 cursor-not-allowed"
                  : isActive
                    ? "border-brand font-semibold text-brand-text cursor-pointer"
                    : "border-transparent text-muted-foreground hover:text-foreground cursor-pointer"
              }`}
            >
              <Icon size={15} className="shrink-0" />
              <span>{cat.short_name}</span>
              {!cat.accessible ? (
                <Lock size={12} className="shrink-0" />
              ) : (
                <span className="rounded-full bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
