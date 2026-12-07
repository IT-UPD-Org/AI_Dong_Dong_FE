import { ArrowRight, Building2 } from "lucide-react";
import {
  getCategoriesBySection,
  SECTION_BADGE_CLASSES,
  SECTION_LABELS,
  type ActiveReportCategoryId,
  type OrganizationalSectionId,
} from "./notificationConfig";

interface Props {
  section: OrganizationalSectionId;
  categoryCounts: Partial<Record<ActiveReportCategoryId, number>>;
  onSelectCategory: (categoryId: ActiveReportCategoryId) => void;
}

export function NotificationCategoryGrid({
  section,
  categoryCounts,
  onSelectCategory,
}: Props) {
  const categories = getCategoriesBySection(section);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-foreground">
            Danh mục thông báo &amp; báo cáo — {SECTION_LABELS[section]}
          </h2>
          <p className="text-xs text-muted-foreground">
            Chọn một danh mục ({categories.length} loại) để xem các thông báo, báo cáo và tiến độ cập nhật tương ứng.
          </p>
        </div>
        <span
          className={`inline-flex items-center rounded-md border px-2.5 py-1 text-[11px] font-medium ${SECTION_BADGE_CLASSES[section]}`}
        >
          {categories.length} danh mục
        </span>
      </div>

      <div
        className={`grid grid-cols-1 gap-4 md:grid-cols-2 ${
          categories.length >= 3 ? "xl:grid-cols-3" : "xl:grid-cols-2"
        }`}
      >
        {categories.map((cat) => {
          const Icon = cat.Icon;
          const count = categoryCounts[cat.id] ?? 0;

          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              className="group flex flex-col justify-between rounded-xl border border-border bg-card p-4 text-left transition-all hover:border-brand/60 hover:shadow-sm cursor-pointer"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div
                    className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${cat.badgeClass}`}
                  >
                    <Icon size={18} aria-hidden="true" />
                  </div>
                  <span className="rounded-full bg-muted px-2.5 py-0.5 font-mono text-[11px] font-medium text-foreground tabular-nums">
                    {count} mục
                  </span>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-foreground group-hover:text-brand-text">
                    {cat.name}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    {cat.description}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-border/70 pt-3 text-[11px]">
                <span className="inline-flex items-center gap-1.5 text-muted-foreground truncate">
                  <Building2 size={12} className="shrink-0" aria-hidden="true" />
                  <span className="truncate">{cat.responsibleUnit}</span>
                </span>
                <span className="inline-flex shrink-0 items-center gap-1 font-medium text-brand-text group-hover:translate-x-0.5 transition-transform">
                  Mở danh sách
                  <ArrowRight size={12} aria-hidden="true" />
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
