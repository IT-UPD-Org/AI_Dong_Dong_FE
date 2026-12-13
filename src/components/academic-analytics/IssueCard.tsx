import { ArrowRight } from "lucide-react";
import type { AnalyzedIssue } from "../../types/academic-analytics";

interface IssueCardProps {
  index: number;
  issue: AnalyzedIssue;
  onInspect: (issue: AnalyzedIssue) => void;
}

export function IssueCard({ index, issue, onInspect }: IssueCardProps) {
  const numberLabel = String(index + 1).padStart(2, "0");
  const resolvedPercent =
    issue.student_count > 0
      ? Math.round((issue.resolved_count / issue.student_count) * 100)
      : 0;

  const showAttentionBadge = issue.status === "attention_required";

  return (
    <article className="group rounded-xl border border-border-subtle bg-card p-5 transition-colors hover:border-brand/45">
      {/* Row 1: Small Index + Prominent Title + Optional Subtle Status Tag */}
      <div className="flex items-start justify-between gap-3">
        <h4 className="text-[15px] font-semibold leading-snug text-foreground">
          <span className="mr-2 font-mono text-xs font-medium text-muted-foreground">
            {numberLabel}.
          </span>
          {issue.title}
        </h4>

        {showAttentionBadge && (
          <span className="shrink-0 rounded-full bg-amber-500/12 px-2.5 py-0.5 text-[11px] font-medium text-amber-800 dark:text-amber-300">
            Cần quan tâm
          </span>
        )}
      </div>

      {/* Row 2: Clean Distinct Student Count & Resolution Stats */}
      <div className="mt-3 space-y-2">
        <p className="text-sm font-medium text-foreground">
          <span className="font-mono font-semibold tabular-nums">
            {issue.student_count}
          </span>{" "}
          sinh viên đề cập
        </p>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span>
            Đã giải quyết:{" "}
            <strong className="font-mono font-medium tabular-nums text-brand-text">
              {issue.resolved_count}/{issue.student_count}
            </strong>
          </span>
          <span>
            Chưa giải quyết:{" "}
            <strong className="font-mono font-medium tabular-nums text-foreground">
              {issue.unresolved_count}/{issue.student_count}
            </strong>
          </span>
        </div>

        {/* Simple Minimal Progress Bar */}
        <div
          aria-hidden="true"
          className="h-1.5 w-full overflow-hidden rounded-full bg-surface"
        >
          <div
            className="h-full rounded-full bg-brand transition-all duration-300"
            style={{ width: `${resolvedPercent}%` }}
          />
        </div>
      </div>

      {/* Row 3: Concise 2-3 Line Summary */}
      <p className="mt-3.5 line-clamp-3 text-xs leading-relaxed text-fg-secondary sm:text-[13px]">
        <span className="text-muted-foreground">Tóm tắt: </span>
        {issue.summary}
      </p>

      {/* Row 4: Right-Aligned Detail Trigger */}
      <div className="mt-4 flex justify-end">
        <button
          type="button"
          onClick={() => onInspect(issue)}
          className="inline-flex items-center gap-1 text-xs font-medium text-brand-text transition-colors hover:underline cursor-pointer"
        >
          <span>Xem chi tiết</span>
          <ArrowRight size={13} aria-hidden="true" />
        </button>
      </div>
    </article>
  );
}
