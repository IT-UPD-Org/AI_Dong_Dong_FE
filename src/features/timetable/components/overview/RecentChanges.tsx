import { ArrowRight, GitCompareArrows } from "lucide-react";
import { Link } from "react-router-dom";
import type { TimetableFilters } from "../../types/timetable-api.types";
import type { TimetableChangesResponse } from "../../types/timetable.types";
import { buildTimetableDeepLink } from "../../utils/timetable-filter";
import { ChangeTypeBadge } from "../shared/DataStatusBadge";

interface RecentChangesProps {
  changes: TimetableChangesResponse | null;
  filters: TimetableFilters;
}

export function RecentChanges({ changes, filters }: RecentChangesProps) {
  if (!changes || changes.changes.length === 0) return null;

  const preview = changes.changes.slice(0, 3);
  const viewAllHref = buildTimetableDeepLink("/admin/timetable/changes", {
    campus: filters.campus,
    week: filters.week,
  });

  return (
    <section className="rounded-xl border border-border bg-card p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <GitCompareArrows size={16} className="text-brand-text" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-foreground">
            Thay đổi gần đây (v{changes.from_version} → v{changes.to_version})
          </h2>
        </div>
        <Link
          to={viewAllHref}
          className="inline-flex items-center gap-1 text-xs font-medium text-brand-text hover:underline"
        >
          <span>Xem tất cả thay đổi</span>
          <ArrowRight size={13} aria-hidden="true" />
        </Link>
      </div>

      <div className="divide-y divide-border-subtle">
        {preview.map((item) => {
          const ref = item.after ?? item.before;
          return (
            <div
              key={item.change_id}
              className="flex flex-wrap items-start justify-between gap-2 py-2.5 first:pt-0 last:pb-0 text-xs"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <ChangeTypeBadge changeType={item.change_type} />
                  {ref && (
                    <span className="font-semibold text-foreground">
                      {ref.subject_name}
                    </span>
                  )}
                  {ref && (
                    <span className="font-mono text-[11px] text-muted-foreground">
                      ({ref.raw_class_code})
                    </span>
                  )}
                </div>
                {item.human_summary && (
                  <p className="text-muted-foreground leading-relaxed">{item.human_summary}</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
