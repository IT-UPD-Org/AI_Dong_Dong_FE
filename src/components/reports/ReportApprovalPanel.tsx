import { useState } from "react";
import { Archive, CheckCircle2, Eye, RotateCcw, Send, Globe } from "lucide-react";
import type { EffectiveReportPermissions, ReportDetail } from "../../api/reports.api";

interface Props {
  report: ReportDetail;
  permissions: EffectiveReportPermissions | null;
  currentUserId: string;
  busy: boolean;
  onTransition: (
    action: "submit" | "review" | "request-revision" | "approve" | "publish" | "archive",
    comment?: string
  ) => Promise<void>;
}

export function ReportApprovalPanel({ report, permissions, currentUserId, busy, onTransition }: Props) {
  const [comment, setComment] = useState("");
  const isOwner = report.created_by === currentUserId;
  const isUniversityScope = permissions?.data_scope === "university";
  const canSubmit = Boolean(permissions?.actions.includes("submit") || permissions?.actions.includes("manage"));
  const canApprove = Boolean(permissions?.can_approve || permissions?.actions.includes("approve"));

  const run = async (
    action: "submit" | "review" | "request-revision" | "approve" | "publish" | "archive",
    confirmMsg?: string
  ) => {
    if (confirmMsg && !window.confirm(confirmMsg)) return;
    await onTransition(action, comment.trim() || undefined);
    setComment("");
  };

  return (
    <div className="rounded-xl border border-border bg-background/60 p-4 space-y-3">
      <p className="text-xs font-semibold text-foreground">Thao tác luồng phê duyệt</p>
      <textarea
        rows={2}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder="Ghi chú rà soát / yêu cầu chỉnh sửa (bắt buộc nếu trả lại chỉnh sửa)..."
        className="w-full rounded-lg border border-border bg-elevated p-2 text-xs text-foreground"
      />
      <div className="flex flex-wrap gap-2">
        {(report.status === "draft" || report.status === "revision_required") &&
          canSubmit &&
          (isOwner || isUniversityScope) && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void run("submit")}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              <Send size={13} /> Gửi duyệt
            </button>
          )}

        {report.status === "submitted" && canApprove && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void run("review")}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50 cursor-pointer"
          >
            <Eye size={13} /> Tiếp nhận rà soát
          </button>
        )}

        {report.status === "under_review" && canApprove && (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => void run("approve", "Xác nhận phê duyệt báo cáo này?")}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 size={13} /> Phê duyệt
            </button>
            <button
              type="button"
              disabled={busy || !comment.trim()}
              onClick={() => void run("request-revision")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 px-3 py-1.5 text-xs font-semibold text-red-700 dark:text-red-300 disabled:opacity-40 cursor-pointer"
            >
              <RotateCcw size={13} /> Yêu cầu chỉnh sửa
            </button>
          </>
        )}

        {report.status === "approved" && canApprove && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void run("publish", "Công bố báo cáo này cho các đơn vị được phân quyền?")}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            <Globe size={13} /> Công bố
          </button>
        )}

        {report.status === "published" && canApprove && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void run("archive", "Chuyển báo cáo này sang lưu trữ lịch sử?")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground hover:border-brand disabled:opacity-50 cursor-pointer"
          >
            <Archive size={13} /> Lưu trữ
          </button>
        )}
      </div>
    </div>
  );
}
