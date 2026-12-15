import { Check, Copy, RefreshCw, Sparkles } from "lucide-react";
import { useCopyFeedback } from "../../lib/clipboard";
import { formatDateTimeVi, formatPeriodRangeVi } from "../../lib/periodUtils";
import type {
  AnalysisPeriod,
  DataLoadStatus,
  NarrativeAnalysisResponse,
} from "../../types/academic-analytics";
import { NarrativeReportSkeleton } from "./AnalyticsSkeletons";

interface NarrativeAnalysisViewProps {
  classId: string;
  classNameLabel: string;
  period: AnalysisPeriod;
  status: DataLoadStatus;
  progress?: "queued" | "running" | null;
  statusMessage: string | null;
  report: NarrativeAnalysisResponse | null;
  onGenerate: () => void;
}

function buildCopyableReportText(report: NarrativeAnalysisResponse): string {
  const lines: string[] = [
    report.title,
    `Lớp: ${report.class_name || report.class_id} · Kỳ: ${formatPeriodRangeVi(report.period)}`,
    `Thời điểm tạo: ${formatDateTimeVi(report.generated_at)}`,
    "",
  ];

  if (report.sections && report.sections.length > 0) {
    for (const sec of report.sections) {
      lines.push(sec.heading.toUpperCase());
      lines.push(sec.content);
      if (sec.highlights && sec.highlights.length > 0) {
        for (const h of sec.highlights) {
          lines.push(`- ${h}`);
        }
      }
      lines.push("");
    }
  } else {
    lines.push(report.narrative_text);
  }

  return lines.join("\n").trim();
}

export function NarrativeAnalysisView({
  classId,
  classNameLabel,
  period,
  status,
  progress = null,
  statusMessage,
  report,
  onGenerate,
}: NarrativeAnalysisViewProps) {
  const { copied, copy } = useCopyFeedback("Không thể sao chép nội dung báo cáo.");
  const periodLabel = formatPeriodRangeVi(period);

  if (status === "loading") {
    return (
      <div className="space-y-3" role="status" aria-live="polite">
        <p className="text-xs font-medium text-brand-text">
          {progress === "running"
            ? "Đang phân tích (đang xử lý)..."
            : "Đang xếp hàng chờ phân tích..."}{" "}
          Đông Đông AI đang tổng hợp tình hình lớp {classNameLabel} thành bản nhận định...
        </p>
        <NarrativeReportSkeleton />
      </div>
    );
  }

  if (status === "error") {
    return (
      <div
        role="alert"
        className="rounded-xl border border-destructive/30 bg-destructive/5 px-6 py-10 text-center space-y-3"
      >
        <p className="text-sm font-semibold text-foreground">
          Không thể tạo bản phân tích bằng lời
        </p>
        <p className="mx-auto max-w-md text-xs text-muted-foreground">
          {statusMessage || "Đã xảy ra lỗi khi kết nối dịch vụ phân tích AI."}
        </p>
        <button
          type="button"
          onClick={onGenerate}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-xs font-medium text-foreground hover:border-brand hover:text-brand-text cursor-pointer"
        >
          <RefreshCw size={12} aria-hidden="true" />
          Thử lại
        </button>
      </div>
    );
  }

  if (status === "not_connected") {
    return (
      <div className="rounded-xl border border-dashed border-border bg-surface/30 px-6 py-12 text-center space-y-2.5">
        <p className="text-sm font-medium text-foreground">
          Chưa kết nối API phân tích bằng lời
        </p>
        <p className="mx-auto max-w-md text-xs leading-relaxed text-muted-foreground">
          {statusMessage ||
            "Bản nhận định bằng ngôn ngữ tự nhiên sẽ được tạo tự động khi Backend tích hợp Narrative Analysis API."}
        </p>

      </div>
    );
  }

  if (status === "empty") {
    return (
      <div className="rounded-xl border border-dashed border-border bg-surface/30 px-6 py-12 text-center space-y-1.5">
        <p className="text-sm font-medium text-foreground">
          Chưa có dữ liệu hội thoại trong khoảng thời gian này.
        </p>
        <p className="mx-auto max-w-md text-xs text-muted-foreground">
          Không ghi nhận hội thoại của sinh viên lớp {classNameLabel} từ{" "}
          <span className="font-mono">{periodLabel}</span> để tổng hợp nhận định.
        </p>
      </div>
    );
  }

  if (status !== "ready" || !report) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-surface/30 px-6 py-12 text-center space-y-3">
        <div className="mx-auto max-w-md space-y-1.5">
          <p className="text-sm font-medium text-foreground">
            Chưa có bản phân tích nào.
          </p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Đông Đông AI sẽ tổng hợp tình hình lớp{" "}
            <strong className="font-medium text-foreground">{classNameLabel || "—"}</strong> trong
            khoảng <span className="font-mono">{periodLabel}</span> thành một bản nhận định tự
            nhiên, nêu rõ các điểm nổi bật và gợi ý hỗ trợ cho giảng viên.
          </p>
        </div>
        <button
          type="button"
          disabled={!classId}
          onClick={onGenerate}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand px-4 text-xs font-medium text-brand-foreground transition-opacity hover:opacity-90 disabled:opacity-45 cursor-pointer"
        >
          <Sparkles size={13} aria-hidden="true" />
          Phân tích ngay
        </button>
      </div>
    );
  }

  const paragraphs = report.narrative_text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <article
      aria-label="Bản phân tích bằng lời do AI tạo"
      className="rounded-xl border border-border-subtle bg-card p-6 sm:p-8 space-y-6"
    >
      {/* Editorial Report Header */}
      <header className="flex flex-col gap-3 border-b border-border-subtle pb-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-text">
            NHẬN ĐỊNH TÌNH HÌNH SINH VIÊN
          </p>
          <h4 className="text-lg font-semibold tracking-tight text-foreground">
            {report.title}
          </h4>
          <p className="text-xs text-muted-foreground">
            Lớp <span className="font-mono text-foreground">{report.class_name || report.class_id}</span>{" "}
            · Kỳ <span className="font-mono">{formatPeriodRangeVi(report.period)}</span> · Tạo lúc{" "}
            <span className="font-mono">{formatDateTimeVi(report.generated_at)}</span>
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => void copy(buildCopyableReportText(report))}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-field px-3 text-xs font-medium text-fg-secondary transition-colors hover:border-brand/60 hover:text-foreground cursor-pointer"
          >
            {copied ? (
              <>
                <Check size={13} className="text-brand-text" aria-hidden="true" />
                <span className="text-brand-text">Đã sao chép</span>
              </>
            ) : (
              <>
                <Copy size={13} aria-hidden="true" />
                <span>Sao chép</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onGenerate}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-field px-3 text-xs font-medium text-fg-secondary transition-colors hover:border-brand/60 hover:text-brand-text cursor-pointer"
          >
            <RefreshCw size={12} aria-hidden="true" />
            <span>Tạo lại</span>
          </button>
        </div>
      </header>

      {/* Natural-Language Reading Body */}
      <div className="max-w-3xl space-y-5 text-sm leading-7 text-foreground">
        {report.sections && report.sections.length > 0 ? (
          report.sections.map((section) => (
            <section key={section.key} className="space-y-2">
              <h5 className="text-xs font-semibold uppercase tracking-[0.08em] text-brand-text">
                {section.heading}
              </h5>
              <p className="text-sm leading-7 text-foreground/95">
                {section.content}
              </p>
              {section.highlights && section.highlights.length > 0 && (
                <ul className="mt-2 space-y-1.5 border-l-2 border-brand/40 pl-4 text-[13px] leading-6 text-fg-secondary">
                  {section.highlights.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              )}
            </section>
          ))
        ) : (
          paragraphs.map((para, idx) => (
            <p key={idx} className="text-sm leading-7 text-foreground/95">
              {para}
            </p>
          ))
        )}
      </div>

      {/* Quiet Scope Metadata Footer */}
      <footer className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border-subtle pt-4 text-[11px] text-muted-foreground">
        <span>
          Phạm vi dữ liệu:{" "}
          <strong className="font-mono text-foreground">
            {report.metadata.students_with_conversations}/{report.metadata.total_students}
          </strong>{" "}
          sinh viên có tương tác
        </span>
        <span>
          Tổng hội thoại phân tích:{" "}
          <strong className="font-mono text-foreground">
            {report.metadata.total_conversations}
          </strong>
        </span>
        {report.metadata.model_name && (
          <span className="font-mono">{report.metadata.model_name}</span>
        )}
      </footer>
    </article>
  );
}
