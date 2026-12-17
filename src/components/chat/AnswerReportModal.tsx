import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Info,
  Loader2,
  Send,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useLanguage } from "../../contexts/LanguageContext";
import {
  DEFAULT_REPORT_FORM_VALUES,
  FEEDBACK_ISSUE_OPTIONS,
  FEEDBACK_SEVERITY_OPTIONS,
  type FeedbackIssueType,
  type FeedbackSeverity,
  type ReportFormValues,
  type ReportModalContext,
} from "../../types/feedback";

interface AnswerReportModalProps {
  context: ReportModalContext | null;
  isSubmitting: boolean;
  initialDraft?: ReportFormValues;
  onDraftChange?: (messageId: string, values: ReportFormValues) => void;
  onClose: () => void;
  onSubmit: (
    context: ReportModalContext,
    values: ReportFormValues,
  ) => Promise<{ ok: true; reportId: string } | { ok: false; error: string }>;
}

interface ValidationErrors {
  issueTypes?: string;
  description?: string;
}

function formatResponseTimestamp(iso: string | null, isEn: boolean): string {
  if (!iso) {
    return isEn ? "Unavailable" : "Không có dữ liệu thời gian";
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toLocaleString(isEn ? "en-US" : "vi-VN", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

export function AnswerReportModal({
  context,
  isSubmitting,
  initialDraft,
  onDraftChange,
  onClose,
  onSubmit,
}: AnswerReportModalProps) {
  const { lang } = useLanguage();
  const isEn = lang === "en";

  const formId = useId();
  const issueErrorId = useId();
  const otherInputId = useId();
  const descriptionId = useId();
  const descriptionErrorId = useId();
  const expectedAnswerId = useId();
  const evidenceId = useId();
  const contextPanelId = useId();

  const firstCheckboxRef = useRef<HTMLInputElement | null>(null);
  const descriptionRef = useRef<HTMLTextAreaElement | null>(null);

  const [values, setValues] = useState<ReportFormValues>(
    initialDraft ?? DEFAULT_REPORT_FORM_VALUES,
  );
  const [validationErrors, setValidationErrors] = useState<ValidationErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isContextExpanded, setIsContextExpanded] = useState(false);

  const activeMessageId = context?.messageId ?? null;

  // Reset form state only when switching to a different message_id.
  useEffect(() => {
    if (!activeMessageId) return;
    setValues(initialDraft ?? DEFAULT_REPORT_FORM_VALUES);
    setValidationErrors({});
    setSubmitError(null);
    setIsContextExpanded(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeMessageId]);

  const updateValues = (updater: (prev: ReportFormValues) => ReportFormValues) => {
    setValues((prev) => {
      const next = updater(prev);
      if (activeMessageId) {
        onDraftChange?.(activeMessageId, next);
      }
      return next;
    });
  };

  const toggleIssueType = (issueType: FeedbackIssueType) => {
    updateValues((prev) => {
      const exists = prev.issueTypes.includes(issueType);
      const nextTypes = exists
        ? prev.issueTypes.filter((item) => item !== issueType)
        : [...prev.issueTypes, issueType];
      return {
        ...prev,
        issueTypes: nextTypes,
        otherIssueDetail: nextTypes.includes("other") ? prev.otherIssueDetail : "",
      };
    });
    setValidationErrors((prev) =>
      prev.issueTypes ? { ...prev, issueTypes: undefined } : prev,
    );
    setSubmitError(null);
  };

  const handleSeverityChange = (severity: FeedbackSeverity) => {
    updateValues((prev) => ({ ...prev, severity }));
    setSubmitError(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!context || isSubmitting) return;

    const nextErrors: ValidationErrors = {};
    if (values.issueTypes.length === 0) {
      nextErrors.issueTypes = isEn
        ? "Please select at least one issue category."
        : "Vui lòng chọn ít nhất một phân loại vấn đề.";
    }
    if (!values.description.trim()) {
      nextErrors.description = isEn
        ? "Please describe the issue before submitting."
        : "Vui lòng nhập mô tả vấn đề trước khi gửi báo cáo.";
    }

    if (nextErrors.issueTypes || nextErrors.description) {
      setValidationErrors(nextErrors);
      if (nextErrors.issueTypes) {
        firstCheckboxRef.current?.focus();
      } else if (nextErrors.description) {
        descriptionRef.current?.focus();
      }
      return;
    }

    setValidationErrors({});
    setSubmitError(null);

    const result = await onSubmit(context, values);
    if (!result.ok) {
      // Preserve all entered fields so the user can retry after network/server failures.
      setSubmitError(result.error);
    }
  };

  const hasOtherSelected = values.issueTypes.includes("other");
  const isOpen = Boolean(context);

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open && !isSubmitting) {
          onClose();
        }
      }}
    >
      <DialogContent
        showCloseButton={!isSubmitting}
        className="flex max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-2xl flex-col gap-0 overflow-hidden rounded-2xl border border-border bg-elevated p-0 text-foreground shadow-2xl sm:max-w-2xl"
      >
        {/* Header */}
        <DialogHeader className="shrink-0 border-b border-border bg-surface/65 px-4 py-4 pr-12 sm:px-6">
          <DialogTitle className="font-display text-xl sm:text-2xl font-normal leading-snug text-foreground">
            {isEn ? "Report & Feedback" : "Báo cáo & Góp ý"}
          </DialogTitle>
          <DialogDescription className="text-xs sm:text-[13.5px] leading-relaxed text-fg-secondary">
            {isEn
              ? "Dong Dong AI always wants to improve answer quality. Let us know what issue you encountered so the development team can support you better."
              : "Đông Đông luôn muốn cải thiện chất lượng câu trả lời. Hãy cho chúng tôi biết vấn đề bạn gặp phải để đội ngũ phát triển có thể hỗ trợ tốt hơn."}
          </DialogDescription>
        </DialogHeader>

        {/* Scrollable Body */}
        <form
          id={formId}
          onSubmit={(e) => void handleSubmit(e)}
          noValidate
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5">
            {/* Gentle low-rating contextual notice */}
            {context?.triggerSource === "low_rating" &&
              context.ratingScore !== null && (
                <div
                  role="status"
                  className="flex items-start gap-2.5 rounded-xl border border-amber-500/25 bg-amber-500/8 px-3.5 py-2.5 text-xs leading-relaxed text-fg-secondary"
                >
                  <Info
                    size={16}
                    className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400"
                    aria-hidden="true"
                  />
                  <p>
                    {isEn ? (
                      <>
                        You rated this answer{" "}
                        <strong className="font-semibold text-foreground tabular-nums">
                          {context.ratingScore}%
                        </strong>
                        . You can submit feedback below to help Dong Dong AI improve, or close this window anytime.
                      </>
                    ) : (
                      <>
                        Bạn vừa đánh giá câu trả lời ở mức{" "}
                        <strong className="font-semibold text-foreground tabular-nums">
                          {context.ratingScore}%
                        </strong>
                        . Bạn có thể báo cáo hoặc góp ý để giúp Đông Đông cải thiện chất lượng, hoặc đóng cửa sổ nếu chưa cần gửi báo cáo.
                      </>
                    )}
                  </p>
                </div>
              )}

            {/* API Submit Error Banner (preserves form contents for retry) */}
            {submitError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-destructive/35 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive"
              >
                <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                <div className="min-w-0 space-y-0.5">
                  <p className="font-semibold">
                    {isEn ? "Unable to submit report" : "Không thể gửi báo cáo"}
                  </p>
                  <p className="leading-relaxed opacity-95">{submitError}</p>
                </div>
              </div>
            )}

            {/* 4.1 Issue Categories (Multi-select checkboxes) */}
            <fieldset
              aria-describedby={validationErrors.issueTypes ? issueErrorId : undefined}
              className="space-y-2.5"
            >
              <legend className="text-xs sm:text-[13px] font-semibold text-foreground">
                {isEn ? "Issue category" : "Phân loại vấn đề"}{" "}
                <span className="text-destructive" aria-hidden="true">
                  *
                </span>
                <span className="ml-1.5 font-normal text-muted-foreground">
                  {isEn ? "(Select one or more)" : "(Có thể chọn nhiều)"}
                </span>
              </legend>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {FEEDBACK_ISSUE_OPTIONS.map((option, idx) => {
                  const checked = values.issueTypes.includes(option.value);
                  const checkboxId = `${formId}-issue-${option.value}`;
                  const label = isEn ? option.labelEn : option.labelVi;

                  return (
                    <label
                      key={option.value}
                      htmlFor={checkboxId}
                      className={`group flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-xs sm:text-[13px] transition-colors select-none ${
                        checked
                          ? "border-brand bg-brand-soft/75 font-medium text-foreground"
                          : "border-border bg-field text-fg-secondary hover:border-brand/40 hover:bg-hover hover:text-foreground"
                      } ${isSubmitting ? "pointer-events-none opacity-60" : ""}`}
                    >
                      <input
                        ref={idx === 0 ? firstCheckboxRef : undefined}
                        id={checkboxId}
                        type="checkbox"
                        name="issue_types"
                        value={option.value}
                        checked={checked}
                        disabled={isSubmitting}
                        onChange={() => toggleIssueType(option.value)}
                        className="sr-only peer"
                      />
                      <span
                        aria-hidden="true"
                        className={`flex size-4.5 shrink-0 items-center justify-center rounded-md border transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring ${
                          checked
                            ? "border-brand bg-brand text-brand-foreground"
                            : "border-muted-foreground/50 bg-card text-transparent"
                        }`}
                      >
                        <Check size={12} strokeWidth={3} />
                      </span>
                      <span className="min-w-0 leading-snug">{label}</span>
                    </label>
                  );
                })}
              </div>

              {validationErrors.issueTypes && (
                <p
                  id={issueErrorId}
                  role="alert"
                  className="text-xs font-medium text-destructive"
                >
                  {validationErrors.issueTypes}
                </p>
              )}

              {/* Conditional extra description when "Other" is checked */}
              {hasOtherSelected && (
                <div className="pt-1 animate-in fade-in slide-in-from-top-1 duration-150">
                  <label
                    htmlFor={otherInputId}
                    className="block text-xs font-medium text-fg-secondary"
                  >
                    {isEn ? "Specify other issue" : "Mô tả bổ sung cho mục Khác"}
                  </label>
                  <input
                    id={otherInputId}
                    name="other_issue_detail"
                    type="text"
                    maxLength={200}
                    disabled={isSubmitting}
                    value={values.otherIssueDetail}
                    onChange={(e) => {
                      updateValues((prev) => ({
                        ...prev,
                        otherIssueDetail: e.target.value,
                      }));
                    }}
                    placeholder={
                      isEn
                        ? "Briefly specify the other issue you encountered..."
                        : "Nhập ngắn gọn loại vấn đề khác bạn gặp phải..."
                    }
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-border bg-field px-3.5 py-2 text-base sm:text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-brand"
                  />
                </div>
              )}
            </fieldset>

            {/* 4.2 Severity (Single-select 4 levels) */}
            <fieldset className="space-y-2.5">
              <legend className="text-xs sm:text-[13px] font-semibold text-foreground">
                {isEn ? "Impact severity" : "Mức độ ảnh hưởng"}
              </legend>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {FEEDBACK_SEVERITY_OPTIONS.map((option) => {
                  const selected = values.severity === option.value;
                  const radioId = `${formId}-severity-${option.value}`;
                  const isCritical = option.value === "critical";
                  const isHigh = option.value === "high";

                  const selectedStyle = isCritical
                    ? "border-destructive/55 bg-destructive/8 text-foreground"
                    : isHigh
                      ? "border-amber-500/50 bg-amber-500/10 text-foreground"
                      : "border-brand bg-brand-soft/70 text-foreground";

                  const badgeStyle = isCritical
                    ? "bg-destructive/15 text-destructive"
                    : isHigh
                      ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                      : option.value === "medium"
                        ? "bg-brand-soft text-brand-text"
                        : "bg-surface text-fg-secondary";

                  return (
                    <label
                      key={option.value}
                      htmlFor={radioId}
                      className={`flex min-h-[48px] cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2.5 transition-colors select-none ${
                        selected
                          ? selectedStyle
                          : "border-border bg-field hover:border-brand/40 hover:bg-hover"
                      } ${isSubmitting ? "pointer-events-none opacity-60" : ""}`}
                    >
                      <input
                        id={radioId}
                        type="radio"
                        name="severity"
                        value={option.value}
                        checked={selected}
                        disabled={isSubmitting}
                        onChange={() => handleSeverityChange(option.value)}
                        className="mt-1 size-4 shrink-0 accent-[var(--brand)] cursor-pointer"
                      />
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${badgeStyle}`}
                          >
                            {isCritical && (
                              <AlertTriangle size={11} aria-hidden="true" />
                            )}
                            {option.badgeLabel}
                          </span>
                        </div>
                        <p className="text-xs leading-snug text-fg-secondary">
                          {isEn ? option.descriptionEn : option.descriptionVi}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {/* 4.3 Feedback Content (3 fields) */}
            <div className="space-y-4">
              {/* A. Mô tả vấn đề (Required) */}
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor={descriptionId}
                    className="text-xs sm:text-[13px] font-semibold text-foreground"
                  >
                    {isEn ? "Issue description" : "Mô tả vấn đề"}{" "}
                    <span className="text-destructive" aria-hidden="true">
                      *
                    </span>
                  </label>
                  <span className="text-[11px] tabular-nums text-muted-foreground">
                    {values.description.length}/2000
                  </span>
                </div>
                <textarea
                  ref={descriptionRef}
                  id={descriptionId}
                  name="description"
                  rows={3}
                  maxLength={2000}
                  required
                  disabled={isSubmitting}
                  aria-invalid={Boolean(validationErrors.description)}
                  aria-describedby={
                    validationErrors.description ? descriptionErrorId : undefined
                  }
                  value={values.description}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    updateValues((prev) => ({ ...prev, description: nextVal }));
                    if (nextVal.trim() && validationErrors.description) {
                      setValidationErrors((prev) => ({
                        ...prev,
                        description: undefined,
                      }));
                    }
                    setSubmitError(null);
                  }}
                  placeholder={
                    isEn
                      ? "Describe what is inaccurate in the answer..."
                      : "Hãy mô tả điều chưa chính xác trong câu trả lời..."
                  }
                  className={`mt-1.5 w-full resize-y rounded-xl border bg-field px-3.5 py-2.5 text-base sm:text-sm leading-relaxed text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-brand ${
                    validationErrors.description
                      ? "border-destructive focus:border-destructive"
                      : "border-border"
                  }`}
                />
                {validationErrors.description && (
                  <p
                    id={descriptionErrorId}
                    role="alert"
                    className="mt-1 text-xs font-medium text-destructive"
                  >
                    {validationErrors.description}
                  </p>
                )}
              </div>

              {/* B. Câu trả lời mong muốn (Optional) */}
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor={expectedAnswerId}
                    className="text-xs sm:text-[13px] font-semibold text-foreground"
                  >
                    {isEn ? "Expected answer" : "Câu trả lời mong muốn"}{" "}
                    <span className="font-normal text-muted-foreground">
                      {isEn ? "(optional)" : "(không bắt buộc)"}
                    </span>
                  </label>
                  <span className="text-[11px] tabular-nums text-muted-foreground">
                    {values.expectedAnswer.length}/2000
                  </span>
                </div>
                <textarea
                  id={expectedAnswerId}
                  name="expected_answer"
                  rows={2}
                  maxLength={2000}
                  disabled={isSubmitting}
                  value={values.expectedAnswer}
                  onChange={(e) => {
                    updateValues((prev) => ({
                      ...prev,
                      expectedAnswer: e.target.value,
                    }));
                  }}
                  placeholder={
                    isEn
                      ? "How should Dong Dong AI answer this question?"
                      : "Theo bạn, Đông Đông nên trả lời như thế nào?"
                  }
                  className="mt-1.5 w-full resize-y rounded-xl border border-border bg-field px-3.5 py-2.5 text-base sm:text-sm leading-relaxed text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-brand"
                />
              </div>

              {/* C. Nguồn tham khảo hoặc minh chứng (Optional) */}
              <div>
                <label
                  htmlFor={evidenceId}
                  className="block text-xs sm:text-[13px] font-semibold text-foreground"
                >
                  {isEn
                    ? "Reference source or evidence"
                    : "Nguồn tham khảo hoặc minh chứng"}{" "}
                  <span className="font-normal text-muted-foreground">
                    {isEn ? "(optional)" : "(không bắt buộc)"}
                  </span>
                </label>
                <input
                  id={evidenceId}
                  name="evidence"
                  type="text"
                  maxLength={1000}
                  disabled={isSubmitting}
                  value={values.evidence}
                  onChange={(e) => {
                    updateValues((prev) => ({ ...prev, evidence: e.target.value }));
                  }}
                  placeholder={
                    isEn
                      ? "Document URL, official regulation, or reference note (optional)."
                      : "Đường dẫn tài liệu, văn bản hoặc thông tin tham khảo (không bắt buộc)."
                  }
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-border bg-field px-3.5 py-2 text-base sm:text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-brand"
                />
              </div>
            </div>

            {/* 4.4 Collapsible Context Information */}
            {context && (
              <div className="rounded-xl border border-border-subtle bg-surface/60 overflow-hidden">
                <button
                  type="button"
                  aria-expanded={isContextExpanded}
                  aria-controls={contextPanelId}
                  onClick={() => setIsContextExpanded((prev) => !prev)}
                  className="flex min-h-[44px] w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs font-semibold text-foreground transition-colors hover:bg-hover cursor-pointer"
                >
                  <span className="min-w-0">
                    {isEn
                      ? "Reported answer details"
                      : "Thông tin câu trả lời đang được báo cáo"}
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                    {context.ratingScore !== null && (
                      <span className="rounded-md bg-card px-2 py-0.5 tabular-nums text-fg-secondary border border-border-subtle">
                        {context.ratingScore}%
                      </span>
                    )}
                    {isContextExpanded ? (
                      <ChevronUp size={15} aria-hidden="true" />
                    ) : (
                      <ChevronDown size={15} aria-hidden="true" />
                    )}
                  </span>
                </button>

                {isContextExpanded && (
                  <div
                    id={contextPanelId}
                    className="space-y-3 border-t border-border-subtle px-3.5 py-3 text-xs text-fg-secondary"
                  >
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div className="rounded-lg bg-card px-3 py-2 border border-border-subtle">
                        <p className="text-[11px] font-medium text-muted-foreground">
                          {isEn ? "Rating score" : "Điểm đánh giá"}
                        </p>
                        <p className="mt-0.5 font-semibold text-foreground tabular-nums">
                          {context.ratingScore !== null
                            ? `${context.ratingScore}%`
                            : isEn
                              ? "Not rated yet"
                              : "Chưa đánh giá"}
                        </p>
                      </div>
                      <div className="rounded-lg bg-card px-3 py-2 border border-border-subtle">
                        <p className="text-[11px] font-medium text-muted-foreground">
                          {isEn ? "Response time" : "Thời gian phản hồi"}
                        </p>
                        <p className="mt-0.5 font-semibold text-foreground">
                          {formatResponseTimestamp(context.responseTimestamp, isEn)}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-lg bg-card px-3 py-2 border border-border-subtle">
                      <p className="text-[11px] font-medium text-muted-foreground">
                        {isEn ? "Original question" : "Câu hỏi gốc"}
                      </p>
                      <p className="mt-1 max-h-24 overflow-y-auto whitespace-pre-wrap [overflow-wrap:anywhere] text-foreground leading-relaxed">
                        {context.originalQuestion ||
                          (isEn ? "(No original question)" : "(Không có câu hỏi gốc)")}
                      </p>
                    </div>

                    <div className="rounded-lg bg-card px-3 py-2 border border-border-subtle">
                      <p className="text-[11px] font-medium text-muted-foreground">
                        {isEn ? "AI answer" : "Câu trả lời AI"}
                      </p>
                      <p className="mt-1 max-h-36 overflow-y-auto whitespace-pre-wrap [overflow-wrap:anywhere] text-fg-secondary leading-relaxed">
                        {context.aiAnswer}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 4.5 Action Footer */}
          <DialogFooter className="m-0 shrink-0 flex-col-reverse gap-2 rounded-none border-t border-border bg-surface/65 px-4 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:flex-row sm:justify-end sm:px-6">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={onClose}
              className="min-h-[44px] sm:min-h-[38px] w-full sm:w-auto rounded-xl px-4 text-xs sm:text-sm font-medium cursor-pointer"
            >
              {isEn ? "Cancel" : "Hủy"}
            </Button>

            <Button
              type="submit"
              disabled={isSubmitting}
              className="min-h-[44px] sm:min-h-[38px] w-full sm:w-auto rounded-xl bg-brand px-5 text-xs sm:text-sm font-semibold text-brand-foreground hover:bg-brand-hover cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={15} className="animate-spin" aria-hidden="true" />
                  {isEn ? "Submitting..." : "Đang gửi báo cáo..."}
                </>
              ) : (
                <>
                  <Send size={14} aria-hidden="true" />
                  {isEn ? "Submit report" : "Gửi báo cáo"}
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
