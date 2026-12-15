import { Loader2, RefreshCw, Sparkles } from "lucide-react";
import { formatDateTimeVi, formatPeriodRangeVi } from "../../lib/periodUtils";
import type {
  AnalysisMode,
  AnalysisPeriod,
  AnalyzedIssue,
  ConversationAnalysisResponse,
  DataLoadStatus,
  NarrativeAnalysisResponse,
} from "../../types/academic-analytics";
import { IssueCardsSkeleton } from "./AnalyticsSkeletons";
import { IssueCard } from "./IssueCard";
import { NarrativeAnalysisView } from "./NarrativeAnalysisView";
import { TimeFilter } from "./TimeFilter";

/** Job state shown while waiting for an async analysis job. */
export type AnalysisProgress = "queued" | "running";

export function describeAnalysisProgress(
  progress: AnalysisProgress | null | undefined,
): string {
  return progress === "running"
    ? "Đang phân tích (đang xử lý)..."
    : "Đang xếp hàng chờ phân tích...";
}

interface AIAnalysisPanelProps {
  classId: string;
  classNameLabel: string;
  period: AnalysisPeriod;
  onPeriodChange: (next: AnalysisPeriod) => void;
  activeMode: AnalysisMode;
  onModeChange: (mode: AnalysisMode) => void;
  // Mode A: Conversation Analysis state
  convStatus: DataLoadStatus;
  convMessage: string | null;
  convResult: ConversationAnalysisResponse | null;
  convProgress?: AnalysisProgress | null;
  onRunConversationAnalysis: () => void;
  onInspectIssue: (issue: AnalyzedIssue) => void;
  // Mode B: Narrative Analysis state
  narrativeStatus: DataLoadStatus;
  narrativeMessage: string | null;
  narrativeResult: NarrativeAnalysisResponse | null;
  narrativeProgress?: AnalysisProgress | null;
  onRunNarrativeAnalysis: () => void;
}

export function AIAnalysisPanel({
  classId,
  classNameLabel,
  period,
  onPeriodChange,
  activeMode,
  onModeChange,
  convStatus,
  convMessage,
  convResult,
  convProgress = null,
  onRunConversationAnalysis,
  onInspectIssue,
  narrativeStatus,
  narrativeMessage,
  narrativeResult,
  narrativeProgress = null,
  onRunNarrativeAnalysis,
}: AIAnalysisPanelProps) {
  const isConvMode = activeMode === "conversations";
  const isBusy = isConvMode
    ? convStatus === "loading"
    : narrativeStatus === "loading";
  const lastGeneratedAt = isConvMode
    ? convResult?.generated_at ?? null
    : narrativeResult?.generated_at ?? null;

  const handlePrimaryAction = () => {
    if (isConvMode) {
      onRunConversationAnalysis();
    } else {
      onRunNarrativeAnalysis();
    }
  };

  return (
    <section
      aria-labelledby="ai-analytics-heading"
      className="min-w-0 space-y-5"
    >
      {/* Top Section Heading + Controls */}
      <div className="space-y-4 rounded-xl border border-border-subtle bg-card p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-1">
            <h3
              id="ai-analytics-heading"
              className="text-base font-semibold tracking-tight text-foreground sm:text-lg"
            >
              Phân tích học tập &amp; vấn đề sinh viên
            </h3>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Đông Đông AI tổng hợp và phân tích tình hình sinh viên thông qua dữ liệu tương tác
              thực tế.
            </p>
          </div>

          <button
            type="button"
            disabled={!classId || isBusy}
            onClick={handlePrimaryAction}
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-brand px-4 text-xs font-semibold text-brand-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
          >
            {isBusy ? (
              <>
                <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                <span>
                  {describeAnalysisProgress(
                    isConvMode ? convProgress : narrativeProgress,
                  )}
                </span>
              </>
            ) : (
              <>
                <Sparkles size={14} aria-hidden="true" />
                <span>
                  {isConvMode ? "Phân tích hội thoại" : "Tạo bản phân tích"}
                </span>
              </>
            )}
          </button>
        </div>

        {/* Time Filter (Day / Week / Month) */}
        <TimeFilter
          period={period}
          onChange={onPeriodChange}
          disabled={!classId}
        />

        {/* Exclusive Dual-Mode Switcher + Last Run Timestamp */}
        <div className="flex flex-col gap-2.5 border-t border-border-subtle pt-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div
            role="tablist"
            aria-label="Chế độ phân tích AI"
            className="inline-flex self-start rounded-lg bg-surface p-0.5 text-xs"
          >
            <button
              type="button"
              role="tab"
              aria-selected={isConvMode}
              onClick={() => onModeChange("conversations")}
              className={`h-8 rounded-md px-3.5 font-medium transition-colors cursor-pointer ${
                isConvMode
                  ? "bg-card text-brand-text font-semibold shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Phân tích hội thoại
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={!isConvMode}
              onClick={() => onModeChange("narrative")}
              className={`h-8 rounded-md px-3.5 font-medium transition-colors cursor-pointer ${
                !isConvMode
                  ? "bg-card text-brand-text font-semibold shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Phân tích bằng lời
            </button>
          </div>

          {lastGeneratedAt && (
            <p className="text-[11px] text-muted-foreground">
              Phân tích lần cuối:{" "}
              <span className="font-mono text-foreground">
                {formatDateTimeVi(lastGeneratedAt)}
              </span>
            </p>
          )}
        </div>
      </div>

      {/* Mode Description Line */}
      <p className="px-1 text-xs leading-relaxed text-muted-foreground">
        {isConvMode
          ? "AI nhận diện và nhóm các vấn đề mà sinh viên trong lớp đề cập thông qua lịch sử hội thoại với Đông Đông AI."
          : "Đông Đông AI tổng hợp tình hình lớp học thành một bản nhận định bằng ngôn ngữ tự nhiên, giúp giảng viên nhanh chóng nắm bắt những vấn đề nổi bật và đưa ra hướng hỗ trợ phù hợp."}
      </p>

      {/* Active Mode Content Area (Strictly ONE mode rendered at a time) */}
      {isConvMode ? (
        <div role="tabpanel" aria-label="Kết quả phân tích hội thoại">
          {convStatus === "loading" ? (
            <div className="space-y-3" role="status" aria-live="polite">
              <p className="px-1 text-xs font-medium text-brand-text">
                {describeAnalysisProgress(convProgress)} Đông Đông AI đang tổng hợp và phân loại vấn đề từ hội thoại lớp {classNameLabel}...
              </p>
              <IssueCardsSkeleton count={3} />
            </div>
          ) : convStatus === "error" ? (
            <div
              role="alert"
              className="rounded-xl border border-destructive/30 bg-destructive/5 px-6 py-10 text-center space-y-3"
            >
              <p className="text-sm font-semibold text-foreground">
                Không thể hoàn tất phân tích hội thoại
              </p>
              <p className="mx-auto max-w-md text-xs text-muted-foreground">
                {convMessage || "Đã xảy ra lỗi khi gọi dịch vụ phân tích hội thoại."}
              </p>
              <button
                type="button"
                onClick={onRunConversationAnalysis}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-xs font-medium text-foreground hover:border-brand hover:text-brand-text cursor-pointer"
              >
                <RefreshCw size={12} aria-hidden="true" />
                Thử lại
              </button>
            </div>
          ) : convStatus === "not_connected" ? (
            <div className="rounded-xl border border-dashed border-border bg-surface/30 px-6 py-12 text-center space-y-2.5">
              <p className="text-sm font-medium text-foreground">
                Chưa kết nối API phân tích hội thoại
              </p>
              <p className="mx-auto max-w-md text-xs leading-relaxed text-muted-foreground">
                {convMessage ||
                  "Danh sách nhóm vấn đề và thống kê sinh viên sẽ hiển thị sau khi Backend tích hợp Conversation Analysis API."}
              </p>

            </div>
          ) : convStatus === "empty" ? (
            <div className="rounded-xl border border-dashed border-border bg-surface/30 px-6 py-12 text-center space-y-1.5">
              <p className="text-sm font-medium text-foreground">
                Chưa có dữ liệu hội thoại trong khoảng thời gian này.
              </p>
              <p className="mx-auto max-w-md text-xs text-muted-foreground">
                Lớp {classNameLabel} không có hội thoại nào trong khoảng{" "}
                <span className="font-mono">{formatPeriodRangeVi(period)}</span> để phân tích.
              </p>
            </div>
          ) : convStatus === "ready" && convResult ? (
            <div className="space-y-4">
              {convResult.issues.map((issue, idx) => (
                <IssueCard
                  key={issue.issue_id}
                  index={idx}
                  issue={issue}
                  onInspect={onInspectIssue}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-border bg-surface/30 px-6 py-12 text-center space-y-3">
              <div className="mx-auto max-w-md space-y-1.5">
                <p className="text-sm font-medium text-foreground">
                  Chưa có bản phân tích nào.
                </p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Chọn khoảng thời gian phù hợp và nhấn{" "}
                  <strong className="font-medium text-foreground">Phân tích ngay</strong> để AI
                  tổng hợp các nhóm vấn đề từ hội thoại của lớp{" "}
                  <span className="font-mono text-foreground">{classNameLabel || "—"}</span> (
                  <span className="font-mono">{formatPeriodRangeVi(period)}</span>).
                </p>
              </div>
              <button
                type="button"
                disabled={!classId}
                onClick={onRunConversationAnalysis}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand px-4 text-xs font-medium text-brand-foreground transition-opacity hover:opacity-90 disabled:opacity-45 cursor-pointer"
              >
                <Sparkles size={13} aria-hidden="true" />
                Phân tích ngay
              </button>
            </div>
          )}
        </div>
      ) : (
        <div role="tabpanel" aria-label="Kết quả phân tích bằng lời">
          <NarrativeAnalysisView
            classId={classId}
            classNameLabel={classNameLabel}
            period={period}
            status={narrativeStatus}
            progress={narrativeProgress}
            statusMessage={narrativeMessage}
            report={narrativeResult}
            onGenerate={onRunNarrativeAnalysis}
          />
        </div>
      )}
    </section>
  );
}
