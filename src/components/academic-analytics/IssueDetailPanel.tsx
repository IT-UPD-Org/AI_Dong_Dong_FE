import { useEffect, useMemo, useState } from "react";
import { ExternalLink } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import { formatDateTimeVi, formatPeriodRangeVi } from "../../lib/periodUtils";
import { conversationService } from "../../services/conversation.service";
import type {
  AnalysisPeriod,
  AnalyzedIssue,
  AnalyzedIssueStudent,
  DataLoadStatus,
} from "../../types/academic-analytics";
import type { ChatResolutionStatus, ConversationDetail } from "../../types/student";
import { ConversationHistorySkeleton } from "./AnalyticsSkeletons";
import {
  SUMMARY_ONLY_NOTICE,
  UNANALYZED_SUMMARY_PLACEHOLDER,
  resolutionLabel,
} from "./StudentChatHistory";

interface IssueDetailPanelProps {
  issue: AnalyzedIssue | null;
  period: AnalysisPeriod;
  onClose: () => void;
  onOpenStudent: (studentId: string, conversationId?: string) => void;
}

export function IssueDetailPanel({
  issue,
  period,
  onClose,
  onOpenStudent,
}: IssueDetailPanelProps) {
  const [statusFilter, setStatusFilter] = useState<"all" | ChatResolutionStatus>(
    "all",
  );
  const [selectedConversationId, setSelectedConversationId] = useState<
    string | null
  >(null);
  const [chatStatus, setChatStatus] = useState<DataLoadStatus>("idle");
  const [chatDetail, setChatDetail] = useState<ConversationDetail | null>(null);
  const [chatError, setChatError] = useState<string | null>(null);

  useEffect(() => {
    setStatusFilter("all");
    setSelectedConversationId(null);
    setChatDetail(null);
    setChatStatus("idle");
  }, [issue?.issue_id]);

  useEffect(() => {
    if (!selectedConversationId) {
      setChatDetail(null);
      setChatStatus("idle");
      return;
    }

    const controller = new AbortController();
    setChatStatus("loading");
    setChatError(null);

    conversationService
      .getConversationDetail(selectedConversationId, period, {
        signal: controller.signal,
      })
      .then((res) => {
        if (controller.signal.aborted) return;
        if (res.status === "ready") {
          setChatDetail(res.data);
          setChatStatus("ready");
        } else if (res.status === "not_connected") {
          setChatDetail(null);
          setChatStatus("not_connected");
          setChatError(res.message);
        } else {
          setChatDetail(null);
          setChatStatus("empty");
          setChatError(res.message ?? null);
        }
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setChatDetail(null);
        setChatStatus("error");
        setChatError(
          err instanceof Error
            ? err.message
            : "Không thể tải tóm tắt hội thoại.",
        );
      });

    return () => controller.abort();
  }, [selectedConversationId, period]);

  const filteredStudents = useMemo<AnalyzedIssueStudent[]>(() => {
    if (!issue) return [];
    if (statusFilter === "all") return issue.students;
    return issue.students.filter((s) => s.resolution_status === statusFilter);
  }, [issue, statusFilter]);

  return (
    <Dialog
      open={issue !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl">
        {issue && (
          <>
            <DialogHeader className="shrink-0 border-b border-border-subtle px-6 py-4 pr-12">
              <p className="font-mono text-[11px] text-muted-foreground">
                {issue.issue_id} · {formatPeriodRangeVi(period)}
              </p>
              <DialogTitle className="mt-0.5 text-lg font-semibold text-foreground">
                {issue.title}
              </DialogTitle>
              <DialogDescription className="text-xs leading-relaxed text-fg-secondary">
                {issue.summary}
              </DialogDescription>
            </DialogHeader>

            <div className="min-h-0 flex-1 overflow-y-auto p-6 space-y-6">
              {/* Optional Detailed AI Analysis */}
              {issue.detailed_analysis && (
                <div className="rounded-xl bg-surface/45 p-4 text-xs leading-relaxed text-fg-secondary">
                  <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Phân tích chi tiết
                  </p>
                  <p>{issue.detailed_analysis}</p>
                </div>
              )}

              {/* Compact Summary Line */}
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
                <span>
                  Sinh viên liên quan:{" "}
                  <strong className="font-mono text-sm text-foreground">
                    {issue.student_count}
                  </strong>
                </span>
                <span>
                  Đã giải quyết:{" "}
                  <strong className="font-mono text-sm text-brand-text">
                    {issue.resolved_count}/{issue.student_count}
                  </strong>
                </span>
                <span>
                  Chưa giải quyết:{" "}
                  <strong className="font-mono text-sm text-amber-800 dark:text-amber-300">
                    {issue.unresolved_count}/{issue.student_count}
                  </strong>
                </span>
              </div>

              {/* Filter & Student Table */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-semibold text-foreground">
                    Danh sách sinh viên liên quan
                  </h4>
                  <div className="inline-flex rounded-lg bg-surface p-0.5 text-[11px]">
                    {(
                      [
                        { id: "all", label: `Tất cả (${issue.student_count})` },
                        {
                          id: "unresolved",
                          label: `Chưa giải quyết (${issue.unresolved_count})`,
                        },
                        {
                          id: "resolved",
                          label: `Đã giải quyết (${issue.resolved_count})`,
                        },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setStatusFilter(opt.id)}
                        className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                          statusFilter === opt.id
                            ? "bg-card text-foreground shadow-2xs"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="overflow-x-auto rounded-xl border border-border-subtle bg-card">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-border-subtle bg-surface/50 text-[11px] text-muted-foreground">
                        <th className="px-4 py-2.5 font-medium">Sinh viên</th>
                        <th className="px-3 py-2.5 font-medium">Mã SV</th>
                        <th className="px-3 py-2.5 font-medium">Trạng thái</th>
                        <th className="px-3 py-2.5 font-medium">Hội thoại liên quan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-subtle">
                      {filteredStudents.length === 0 ? (
                        <tr>
                          <td
                            colSpan={4}
                            className="p-5 text-center text-xs text-muted-foreground"
                          >
                            Không có sinh viên ở trạng thái này.
                          </td>
                        </tr>
                      ) : (
                        filteredStudents.map((stu) => (
                          <tr key={stu.student_id} className="align-top hover:bg-hover/50">
                            <td className="px-4 py-3 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => onOpenStudent(stu.student_id)}
                                className="inline-flex items-center gap-1 font-medium text-foreground hover:text-brand-text hover:underline cursor-pointer"
                              >
                                <span>{stu.full_name}</span>
                                <ExternalLink size={11} aria-hidden="true" />
                              </button>
                            </td>
                            <td className="px-3 py-3 font-mono text-[11px] text-fg-secondary whitespace-nowrap">
                              {stu.student_code}
                            </td>
                            <td className="px-3 py-3 whitespace-nowrap">
                              <span
                                className={`text-[11px] font-medium ${
                                  stu.resolution_status === "resolved"
                                    ? "text-brand-text"
                                    : "text-amber-800 dark:text-amber-300"
                                }`}
                              >
                                {stu.resolution_status === "resolved"
                                  ? "Đã giải quyết"
                                  : "Chưa giải quyết"}
                              </span>
                            </td>
                            <td className="px-3 py-3 space-y-1.5">
                              <div className="flex flex-wrap gap-1.5">
                                {stu.conversation_ids.map((cid) => {
                                  const open = selectedConversationId === cid;
                                  return (
                                    <button
                                      key={cid}
                                      type="button"
                                      onClick={() =>
                                        setSelectedConversationId(open ? null : cid)
                                      }
                                      className={`rounded-md border px-2 py-0.5 font-mono text-[10px] transition-colors cursor-pointer ${
                                        open
                                          ? "border-brand bg-brand text-brand-foreground font-semibold"
                                          : "border-border-subtle bg-surface text-brand-text hover:border-brand"
                                      }`}
                                    >
                                      {cid}
                                    </button>
                                  );
                                })}
                              </div>
                              {stu.conversation_summaries &&
                                stu.conversation_summaries.length > 0 && (
                                  <ul className="space-y-1 text-[11px] leading-relaxed text-muted-foreground">
                                    {stu.conversation_summaries.map((cs) => (
                                      <li key={cs.conversation_id}>{cs.summary}</li>
                                    ))}
                                  </ul>
                                )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Inline Conversation Summary Viewer (summary-only; no original messages) */}
              {selectedConversationId && (
                <div className="rounded-xl border border-border-subtle bg-surface/40 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-mono text-xs font-semibold text-foreground">
                      Tóm tắt hội thoại · {selectedConversationId}
                    </p>
                    <button
                      type="button"
                      onClick={() => setSelectedConversationId(null)}
                      className="text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      Đóng
                    </button>
                  </div>

                  {chatStatus === "loading" ? (
                    <ConversationHistorySkeleton count={1} />
                  ) : chatStatus === "not_connected" || chatStatus === "error" ? (
                    <p className="text-xs text-muted-foreground">
                      {chatError || "Không thể hiển thị nội dung hội thoại."}
                    </p>
                  ) : chatDetail ? (
                    <div className="space-y-2">
                      <p className="font-mono text-[11px] text-muted-foreground">
                        {formatDateTimeVi(chatDetail.created_at)}
                      </p>
                      {chatDetail.summary?.trim() ? (
                        <p className="text-xs leading-relaxed text-fg-secondary">
                          {chatDetail.summary}
                        </p>
                      ) : (
                        <p className="text-xs italic leading-relaxed text-muted-foreground">
                          {UNANALYZED_SUMMARY_PLACEHOLDER}
                        </p>
                      )}
                      <p className="text-[11px] text-muted-foreground">
                        Mức độ giải quyết:{" "}
                        <span className="font-medium text-foreground">
                          {resolutionLabel(chatDetail.resolution_status)}
                        </span>
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {SUMMARY_ONLY_NOTICE}
                      </p>
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
