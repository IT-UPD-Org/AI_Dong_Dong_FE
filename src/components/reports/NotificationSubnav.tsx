import { Building2, Calendar, GraduationCap, LayoutGrid } from "lucide-react";
import {
  NOTIFICATION_SUBNAV_ITEMS,
  type NotificationSectionId,
} from "./notificationConfig";

interface Props {
  activeSection: NotificationSectionId;
  onSelectSection: (section: NotificationSectionId) => void;
  counts?: Partial<Record<NotificationSectionId, number>>;
}

const SECTION_ICONS: Record<NotificationSectionId, typeof LayoutGrid> = {
  overview: LayoutGrid,
  department: Building2,
  faculty: GraduationCap,
  event: Calendar,
};

export function NotificationSubnav({ activeSection, onSelectSection, counts }: Props) {
  return (
    <nav
      aria-label="Phân mục thông báo"
      className="flex flex-wrap items-center gap-1.5 rounded-lg border border-border/80 bg-surface/60 p-1"
    >
      {NOTIFICATION_SUBNAV_ITEMS.map((item) => {
        const Icon = SECTION_ICONS[item.id];
        const isActive = activeSection === item.id;
        const count = counts?.[item.id];

        return (
          <button
            key={item.id}
            type="button"
            aria-current={isActive ? "page" : undefined}
            onClick={() => onSelectSection(item.id)}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              isActive
                ? "bg-card text-brand-text font-semibold shadow-2xs ring-1 ring-border"
                : "text-muted-foreground hover:bg-hover/70 hover:text-foreground"
            }`}
          >
            <Icon size={13} className="shrink-0" aria-hidden="true" />
            <span>{item.label}</span>
            {typeof count === "number" && (
              <span
                className={`rounded-full px-1.5 py-0.2 text-[10px] font-mono tabular-nums ${
                  isActive
                    ? "bg-brand/12 text-brand-text"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {count}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
