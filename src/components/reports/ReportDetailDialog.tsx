import { useState } from "react";
import { Download, Loader2, Sparkles, X } from "lucide-react";
import {
  reportsApi,
  type EffectiveReportPermissions,
  type ReportAISummary,
  type ReportDetail,
} from "../../api/reports.api";
import { ReportApprovalPanel } from "./ReportApprovalPanel";
import { DataOriginBadge, ReportStatusBadge } from "./ReportStatusBadge";
import { ReportWorkflowTimeline } from "./ReportWorkflowTimeline";

interface Props {
  report: ReportDetail;
  permissions: EffectiveReportPermissions | null;
  currentUserId: string;
  onClose: () => void;
  onUpdated: (updated: ReportDetail) => void;
}

export function ReportDetailDialog({ report, permissions, currentUserId, onClose, onUpdated }: Props) {
  const [busy, setBusy] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<ReportAISummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleTransition = async (
    action: "submit" | "review" | "request-revision" | "approve" | "publish" | "archive",
    comment?: string
  ) => {
    setBusy(true);
    setError(null);
    try {
      const updated = await reportsApi.transition(report.id, action, comment);
      onUpdated(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Chuyển trạng thái thất bại.");
    } finally {
      setBusy(false);
    }
  };

  const handleAISummary = async () => {
    setAiLoading(true);
    setError(null);
    try {
      setAiResult(await reportsApi.generateAISummary(report.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể tạo tóm tắt hỗ trợ AI.");
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-border bg-elevated p-5 sm:p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <ReportStatusBadge status={report.status} />
              <DataOriginBadge origin={report.data_origin} />
              <span className="font-mono text-xs text-muted-foreground">{report.reporting_period}</span>
            </div>
            <h2 className="mt-2 text-lg font-bold text-foreground">{report.title}</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Đơn vị: {report.organizational_unit} · Người lập: {report.created_by_name}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        <div className="mt-4 space-y-5">
          {report.summary && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Tóm tắt</h3>
              <p className="mt-1 text-sm text-foreground whitespace-pre-wrap">{report.summary}</p>
            </div>
          )}

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Dữ liệu báo cáo có cấu trúc
            </h3>
            {Object.keys(report.report_data).length === 0 ? (
              <p className="mt-1 text-xs text-muted-foreground">Chưa có chỉ tiêu chi tiết.</p>
            ) : (
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {Object.entries(report.report_data).map(([k, v]) => (
                  <div key={k} className="rounded-lg border border-border bg-background/60 p-2.5 text-xs">
                    <p className="font-mono text-[11px] text-muted-foreground">{k}</p>
                    <p className="mt-0.5 font-medium text-foreground">
                      {typeof v === "object" ? JSON.stringify(v) : String(v)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Export + AI Assisted Summary */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void reportsApi.exportReport(report.id, "csv")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs text-foreground hover:border-brand cursor-pointer"
            >
              <Download size={13} /> Xuất CSV
            </button>
            <button
              type="button"
              onClick={() => void reportsApi.exportReport(report.id, "json")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs text-foreground hover:border-brand cursor-pointer"
            >
              <Download size={13} /> Xuất JSON
            </button>
            <button
              type="button"
              disabled={aiLoading}
              onClick={() => void handleAISummary()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-brand/40 bg-brand/5 px-3 py-1.5 text-xs font-medium text-brand-text hover:bg-brand/10 disabled:opacity-50 cursor-pointer"
            >
              {aiLoading ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
              Tóm tắt hỗ trợ AI
            </button>
          </div>

          {aiResult && (
            <div className="rounded-xl border border-brand/30 bg-brand/5 p-4 text-xs space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-brand-text">Nội dung hỗ trợ bởi AI (AI-assisted)</span>
                <span className="rounded bg-muted px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                  {aiResult.integration_status}
                </span>
              </div>
              <p className="text-foreground">{aiResult.summary_text}</p>
              {aiResult.suggested_follow_ups.length > 0 && (
                <ul className="list-disc pl-4 text-muted-foreground">
                  {aiResult.suggested_follow_ups.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              )}
              <p className="text-[11px] italic text-muted-foreground">{aiResult.disclaimer}</p>
            </div>
          )}

          <ReportApprovalPanel
            report={report}
            permissions={permissions}
            currentUserId={currentUserId}
            busy={busy}
            onTransition={handleTransition}
          />

          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Lịch sử phê duyệt
            </h3>
            <ReportWorkflowTimeline history={report.workflow_history} />
          </div>
        </div>
      </div>
    </div>
  );
}
