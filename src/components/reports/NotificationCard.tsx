import { ArrowRight, Building2, Calendar, Clock, Eye, EyeOff } from "lucide-react";
import {
  getCategoryDefinition,
  PRIORITY_META,
  SECTION_BADGE_CLASSES,
  SECTION_LABELS,
  type NormalizedNotificationItem,
} from "./notificationConfig";
import { ReportStatusBadge } from "./ReportStatusBadge";

interface Props {
  item: NormalizedNotificationItem;
  onOpenDetail: (item: NormalizedNotificationItem) => void;
  onToggleRead: (id: string) => void;
}

export function NotificationCard({ item, onOpenDetail, onToggleRead }: Props) {
  const catDef = getCategoryDefinition(item.category);
  const CatIcon = catDef.Icon;
  const priorityMeta = PRIORITY_META[item.priority];
  const formattedDate = new Date(item.updated_at || item.created_at).toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

  return (
    <article
      className={`group flex h-full flex-col justify-between rounded-xl border bg-card p-4 transition-all hover:border-brand/50 hover:shadow-sm ${
        item.read_status ? "border-border/80" : "border-brand/35 ring-1 ring-brand/10"
      }`}
    >
      <div className="space-y-2.5">
        {/* Top Row: Section badge + Category badge + Read indicator */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold ${SECTION_BADGE_CLASSES[item.section]}`}
            >
              {SECTION_LABELS[item.section]}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-medium ${catDef.badgeClass}`}
            >
              <CatIcon size={11} className="shrink-0" aria-hidden="true" />
              <span className="truncate max-w-[130px]">{catDef.shortName}</span>
            </span>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleRead(item.id);
            }}
            title={item.read_status ? "Đánh dấu chưa đọc" : "Đánh dấu đã đọc"}
            aria-label={item.read_status ? "Đánh dấu chưa đọc" : "Đánh dấu đã đọc"}
            className="inline-flex shrink-0 items-center gap-1 rounded-md p-1 text-[10px] text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
          >
            {!item.read_status ? (
              <span className="size-2 rounded-full bg-brand" aria-hidden="true" />
            ) : (
              <EyeOff size={12} aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Title */}
        <button
          type="button"
          onClick={() => onOpenDetail(item)}
          className="block w-full text-left cursor-pointer"
        >
          <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-foreground group-hover:text-brand-text">
            {item.title}
          </h3>
        </button>

        {/* Excerpt */}
        <p className="line-clamp-3 text-xs leading-relaxed text-muted-foreground">
          {item.excerpt}
        </p>

        {/* Status + Priority */}
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <ReportStatusBadge status={item.status} />
          {item.priority !== "normal" && (
            <span
              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${priorityMeta.cls}`}
            >
              {priorityMeta.label}
            </span>
          )}
        </div>
      </div>

      {/* Footer metadata & action */}
      <div className="mt-4 space-y-2 border-t border-border/70 pt-3">
        <div className="space-y-1 text-[11px] text-muted-foreground">
          <div className="flex items-center gap-1.5 truncate">
            <Building2 size={12} className="shrink-0 text-muted-foreground/80" aria-hidden="true" />
            <span className="truncate" title={item.source_unit}>
              {item.source_unit}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1">
              <Calendar size={11} className="shrink-0" aria-hidden="true" />
              {formattedDate}
            </span>
            {item.deadline ? (
              <span className="inline-flex items-center gap-1 font-mono text-[10px] font-medium text-amber-700 dark:text-amber-300">
                <Clock size={11} className="shrink-0" aria-hidden="true" />
                {item.deadline}
              </span>
            ) : (
              <span className="truncate font-mono text-[10px]">{item.reporting_period}</span>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between pt-1">
          <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
            <Eye size={11} aria-hidden="true" />
            {item.read_status ? "Đã đọc" : "Chưa đọc"}
          </span>
          <button
            type="button"
            onClick={() => onOpenDetail(item)}
            className="inline-flex items-center gap-1 text-xs font-medium text-brand-text hover:underline cursor-pointer"
          >
            Xem chi tiết
            <ArrowRight size={12} aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}
