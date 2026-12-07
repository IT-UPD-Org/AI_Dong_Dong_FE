import type { WorkflowTransitionEntry } from "../../api/reports.api";
import { ReportStatusBadge } from "./ReportStatusBadge";

export function ReportWorkflowTimeline({ history }: { history: WorkflowTransitionEntry[] }) {
  if (history.length === 0) {
    return <p className="text-xs text-muted-foreground">Chưa có lịch sử luồng phê duyệt.</p>;
  }

  return (
    <ol className="space-y-2.5 border-l border-border pl-4">
      {history.map((entry, idx) => (
        <li key={`${entry.transitioned_at}-${idx}`} className="relative text-xs">
          <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-brand" />
          <div className="flex flex-wrap items-center gap-2">
            <ReportStatusBadge status={entry.to_status} />
            <span className="font-medium text-foreground">{entry.actor_name}</span>
            <span className="text-muted-foreground">
              {new Date(entry.transitioned_at).toLocaleString("vi-VN")}
            </span>
          </div>
          {entry.comment && <p className="mt-1 text-muted-foreground">{entry.comment}</p>}
        </li>
      ))}
    </ol>
  );
}
