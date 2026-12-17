import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type ChangeEvent,
  type KeyboardEvent,
} from "react";
import {
  AlertCircle,
  CheckCircle2,
  Flag,
  Loader2,
  MessageSquareWarning,
  RotateCcw,
} from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";
import {
  LOW_RATING_REPORT_THRESHOLD,
  type AnswerRatingStatus,
  type MessageFeedbackState,
} from "../../types/feedback";
import "./answer-feedback.css";

interface AnswerRatingBarProps {
  messageId: string;
  feedback?: MessageFeedbackState;
  onConfirmRating: (score: number) => void | Promise<unknown>;
  onOpenReportModal: (currentScore: number | null) => void;
}

function getScoreTone(score: number | null): "unrated" | "low" | "good" | "high" {
  if (score === null) return "unrated";
  if (score < LOW_RATING_REPORT_THRESHOLD) return "low";
  if (score < 80) return "good";
  return "high";
}

export function AnswerRatingBar({
  messageId,
  feedback,
  onConfirmRating,
  onOpenReportModal,
}: AnswerRatingBarProps) {
  const { lang } = useLanguage();
  const isEn = lang === "en";
  const sliderId = useId();
  const statusId = useId();

  const submittedScore = feedback?.submittedScore ?? null;
  const serverStatus = feedback?.ratingStatus ?? "unrated";
  const hasSubmittedReport = feedback?.hasSubmittedReport ?? false;

  // Local draft score stays null until the user explicitly chooses a value (never auto-assigns 100%).
  const [draftScore, setDraftScore] = useState<number | null>(submittedScore);
  const [isDragging, setIsDragging] = useState(false);
  const prevMessageIdRef = useRef(messageId);
  const prevSubmittedScoreRef = useRef(submittedScore);

  // Sync restored server score when switching messages or when backend hydration finishes,
  // without wiping fast user interactions on initial mount or after a failed submission.
  useEffect(() => {
    const messageChanged = prevMessageIdRef.current !== messageId;
    const submittedChanged = prevSubmittedScoreRef.current !== submittedScore;
    prevMessageIdRef.current = messageId;
    prevSubmittedScoreRef.current = submittedScore;

    if (messageChanged) {
      setDraftScore(submittedScore);
      setIsDragging(false);
    } else if (submittedChanged && submittedScore !== null) {
      setDraftScore(submittedScore);
    }
  }, [messageId, submittedScore]);

  const hasSelectedScore = draftScore !== null;
  const hasUnsavedChange =
    draftScore !== null &&
    (submittedScore === null || draftScore !== submittedScore || serverStatus === "error");

  const effectiveStatus: AnswerRatingStatus = (() => {
    if (serverStatus === "submitting") return "submitting";
    if (isDragging && hasSelectedScore) return "rating";
    if (serverStatus === "error" && hasSelectedScore) return "error";
    if (hasUnsavedChange) return "rated";
    if (serverStatus === "submitted" && submittedScore !== null) return "submitted";
    return "unrated";
  })();

  const tone = getScoreTone(draftScore);
  const isSubmitting = effectiveStatus === "submitting";
  const sliderNumericValue = draftScore ?? 0;

  const sliderStyle = {
    "--slider-progress": `${hasSelectedScore ? sliderNumericValue : 0}%`,
  } as CSSProperties;

  const handleSliderChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (isSubmitting) return;
    const parsed = Number(event.target.value);
    if (!Number.isNaN(parsed)) {
      setDraftScore(Math.round(Math.min(100, Math.max(0, parsed))));
    }
  };

  const handleSelectEndpoint = (value: number) => {
    if (isSubmitting) return;
    setIsDragging(false);
    setDraftScore(value);
  };

  const handleSliderClick = () => {
    if (isSubmitting) return;
    // If user clicks directly on the 0% edge while still unrated, register 0% explicitly.
    if (draftScore === null) {
      setDraftScore(0);
    }
  };

  const handleSliderKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (isSubmitting) return;
    if (
      draftScore === null &&
      (event.key === "ArrowLeft" ||
        event.key === "ArrowDown" ||
        event.key === "Home")
    ) {
      setDraftScore(0);
    } else if (draftScore === null && event.key === "End") {
      setDraftScore(100);
    }
  };

  const handleConfirm = () => {
    if (draftScore === null || isSubmitting) return;
    setIsDragging(false);
    void onConfirmRating(draftScore);
  };

  const scoreTextClass =
    tone === "low"
      ? "text-amber-700 dark:text-amber-400"
      : tone === "high" || tone === "good"
        ? "text-brand-text"
        : "text-muted-foreground";

  return (
    <section
      data-testid={`answer-rating-${messageId}`}
      data-rating-status={effectiveStatus}
      aria-label={
        isEn ? "Answer satisfaction rating" : "Độ đạt yêu cầu của câu trả lời"
      }
      className="mt-2.5 w-full min-w-0 rounded-xl border border-border-subtle bg-card/75 px-3.5 py-2.5 sm:px-4 sm:py-3 transition-colors"
    >
      {/* Header Row: Title + Current Status Pill */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <label
          htmlFor={sliderId}
          className="text-xs font-semibold text-foreground select-none"
        >
          {isEn ? "Answer satisfaction rating" : "Độ đạt yêu cầu của câu trả lời"}
        </label>

        <div
          id={statusId}
          aria-live="polite"
          className="flex flex-wrap items-center gap-1.5 text-xs"
        >
          {effectiveStatus === "unrated" && (
            <span className="inline-flex items-center rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
              {isEn ? "Not rated yet" : "Chưa đánh giá"}
            </span>
          )}

          {effectiveStatus === "rating" && draftScore !== null && (
            <span
              className={`inline-flex items-center rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-semibold tabular-nums transition-colors ${scoreTextClass}`}
            >
              {isEn ? `Adjusting: ${draftScore}%` : `Đang chọn: ${draftScore}%`}
            </span>
          )}

          {effectiveStatus === "rated" && draftScore !== null && (
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums transition-colors ${
                tone === "low"
                  ? "bg-amber-500/12 text-amber-800 dark:text-amber-300"
                  : "bg-brand-soft text-brand-text"
              }`}
            >
              {isEn ? `Selected: ${draftScore}%` : `Đã chọn: ${draftScore}%`}
            </span>
          )}

          {effectiveStatus === "submitting" && (
            <span className="inline-flex items-center gap-1 rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-medium text-fg-secondary">
              <Loader2 size={12} className="animate-spin" aria-hidden="true" />
              {isEn ? "Saving..." : "Đang gửi..."}
            </span>
          )}

          {effectiveStatus === "submitted" && submittedScore !== null && (
            <>
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2.5 py-0.5 text-[11px] font-semibold text-brand-text tabular-nums">
                <CheckCircle2 size={12} aria-hidden="true" />
                {isEn
                  ? `Recorded · ${submittedScore}%`
                  : `Đã ghi nhận · ${submittedScore}%`}
              </span>
              {hasSubmittedReport && (
                <span className="inline-flex items-center gap-1 rounded-full border border-border bg-surface px-2 py-0.5 text-[11px] font-medium text-fg-secondary">
                  <Flag size={11} aria-hidden="true" />
                  {isEn ? "Reported" : "Đã báo cáo"}
                </span>
              )}
            </>
          )}

          {effectiveStatus === "error" && (
            <span className="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2.5 py-0.5 text-[11px] font-semibold text-destructive">
              <AlertCircle size={12} aria-hidden="true" />
              {isEn ? "Failed to save" : "Gửi thất bại"}
            </span>
          )}
        </div>
      </div>

      {/* Horizontal 0% - 100% Slider Row */}
      <div className="mt-1 flex items-center gap-2 sm:gap-2.5">
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => handleSelectEndpoint(0)}
          aria-label={isEn ? "Set rating to 0%" : "Chọn mức 0%"}
          className="min-h-[36px] min-w-[32px] shrink-0 rounded-md px-1 text-xs font-medium tabular-nums text-muted-foreground transition-colors hover:bg-hover hover:text-foreground disabled:opacity-50 cursor-pointer"
        >
          0%
        </button>

        <div className="relative flex min-w-0 flex-1 items-center">
          <input
            id={sliderId}
            type="range"
            min={0}
            max={100}
            step={1}
            value={sliderNumericValue}
            disabled={isSubmitting}
            data-unrated={hasSelectedScore ? "false" : "true"}
            data-tone={tone}
            style={sliderStyle}
            aria-describedby={statusId}
            aria-valuetext={
              hasSelectedScore
                ? `${draftScore}%`
                : isEn
                  ? "Not rated yet"
                  : "Chưa đánh giá"
            }
            onPointerDown={() => {
              if (!isSubmitting) setIsDragging(true);
            }}
            onPointerUp={() => setIsDragging(false)}
            onPointerCancel={() => setIsDragging(false)}
            onBlur={() => setIsDragging(false)}
            onClick={handleSliderClick}
            onKeyDown={handleSliderKeyDown}
            onChange={handleSliderChange}
            className="answer-rating-slider"
          />
        </div>

        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => handleSelectEndpoint(100)}
          aria-label={isEn ? "Set rating to 100%" : "Chọn mức 100%"}
          className="min-h-[36px] min-w-[38px] shrink-0 rounded-md px-1 text-xs font-medium tabular-nums text-muted-foreground transition-colors hover:bg-hover hover:text-foreground disabled:opacity-50 cursor-pointer"
        >
          100%
        </button>
      </div>

      {/* Bottom Readout + Confirm / Retry / Manual Report Actions */}
      <div className="mt-0.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 text-xs">
          {hasSelectedScore ? (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="text-muted-foreground">
                {isEn ? "Current value:" : "Giá trị hiện tại:"}{" "}
                <strong className={`font-semibold tabular-nums ${scoreTextClass}`}>
                  {draftScore}%
                </strong>
              </span>
              {effectiveStatus === "rated" &&
                draftScore < LOW_RATING_REPORT_THRESHOLD &&
                !hasSubmittedReport && (
                  <span className="text-[11px] text-amber-700 dark:text-amber-400">
                    {isEn
                      ? "Below 50% opens the Report & Feedback form."
                      : "Mức dưới 50% sẽ mở biểu mẫu Báo cáo & Góp ý."}
                  </span>
                )}
            </div>
          ) : (
            <p className="text-[11px] text-muted-foreground">
              {isEn
                ? "Drag the slider or select a score from 0% to 100%."
                : "Kéo thanh trượt hoặc chọn mức từ 0% đến 100% để đánh giá."}
            </p>
          )}

          {effectiveStatus === "error" && feedback?.ratingError && (
            <p role="alert" className="mt-1 text-[11px] font-medium text-destructive">
              {feedback.ratingError}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 shrink-0">
          {effectiveStatus === "error" && (
            <button
              type="button"
              onClick={handleConfirm}
              className="inline-flex min-h-[36px] sm:min-h-[32px] items-center justify-center gap-1.5 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-1.5 text-xs font-semibold text-destructive transition-colors hover:bg-destructive/15 cursor-pointer"
            >
              <RotateCcw size={13} aria-hidden="true" />
              {isEn ? "Retry" : "Thử lại"}
            </button>
          )}

          {(effectiveStatus === "rated" || effectiveStatus === "rating") &&
            hasSelectedScore && (
              <button
                type="button"
                onClick={handleConfirm}
                className="inline-flex min-h-[38px] sm:min-h-[32px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg bg-brand px-3.5 py-1.5 text-xs font-semibold text-brand-foreground shadow-xs transition-colors hover:bg-brand-hover cursor-pointer"
              >
                {submittedScore !== null
                  ? isEn
                    ? "Update rating"
                    : "Cập nhật đánh giá"
                  : isEn
                    ? "Confirm rating"
                    : "Xác nhận đánh giá"}
              </button>
            )}

          {effectiveStatus === "submitted" &&
            submittedScore !== null &&
            submittedScore < LOW_RATING_REPORT_THRESHOLD &&
            !hasSubmittedReport && (
              <button
                type="button"
                onClick={() => onOpenReportModal(submittedScore)}
                className="inline-flex min-h-[36px] sm:min-h-[32px] items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-fg-secondary transition-colors hover:bg-hover hover:text-foreground cursor-pointer"
              >
                <MessageSquareWarning size={13} aria-hidden="true" />
                {isEn ? "Report & Feedback" : "Báo cáo & Góp ý"}
              </button>
            )}
        </div>
      </div>
    </section>
  );
}
