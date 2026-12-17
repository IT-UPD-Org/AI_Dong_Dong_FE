import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ApiError } from "../api/client";
import { feedbackApi } from "../api/feedback.api";
import type { User } from "../api/types";
import {
  LOW_RATING_REPORT_THRESHOLD,
  REPORT_SUCCESS_MESSAGE_EN,
  REPORT_SUCCESS_MESSAGE_VI,
  type ConversationFeedbackResponse,
  type MessageFeedbackState,
  type ReportFormValues,
  type ReportModalContext,
  type ReportModalTriggerSource,
  type SubmitAnswerReportRequest,
} from "../types/feedback";

const SESSION_CACHE_PREFIX = "dongdong_answer_feedback_v1";

export interface FeedbackMessageContext {
  conversationId: string;
  messageId: string;
  originalQuestion: string;
  aiAnswer: string;
  responseTimestamp: string | null;
}

interface UseAnswerFeedbackOptions {
  conversationId?: string;
  user: Pick<User, "id" | "role"> | null | undefined;
  /** Changes when the user explicitly starts a fresh empty chat. */
  resetKey?: string;
  language?: "vi" | "en";
}

function cacheStorageKey(userId: string, conversationId: string): string {
  return `${SESSION_CACHE_PREFIX}:${userId}:${conversationId}`;
}

/**
 * Read real confirmed feedback cached in sessionStorage for the current user & conversation.
 * Only ever stores records confirmed by the API — never generates synthetic/mock data.
 */
function readConfirmedSessionCache(
  userId: string | undefined,
  conversationId: string | undefined,
): Record<string, MessageFeedbackState> {
  if (!userId || !conversationId) return {};
  try {
    const raw = window.sessionStorage.getItem(cacheStorageKey(userId, conversationId));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, MessageFeedbackState>;
    if (!parsed || typeof parsed !== "object") return {};
    const sanitized: Record<string, MessageFeedbackState> = {};
    for (const [msgId, entry] of Object.entries(parsed)) {
      if (!entry || typeof entry !== "object") continue;
      if (entry.submittedScore === null && !entry.hasSubmittedReport) continue;
      sanitized[msgId] = {
        messageId: msgId,
        ratingId: entry.ratingId,
        submittedScore:
          typeof entry.submittedScore === "number" ? entry.submittedScore : null,
        ratingStatus:
          typeof entry.submittedScore === "number" ? "submitted" : "unrated",
        hasSubmittedReport: Boolean(entry.hasSubmittedReport),
        reportId: entry.reportId,
        reportStatus: entry.reportStatus,
        reportedAt: entry.reportedAt,
      };
    }
    return sanitized;
  } catch {
    return {};
  }
}

function writeConfirmedSessionCache(
  userId: string | undefined,
  conversationId: string | undefined,
  map: Record<string, MessageFeedbackState>,
): void {
  if (!userId || !conversationId) return;
  try {
    const confirmedOnly: Record<string, MessageFeedbackState> = {};
    for (const [msgId, entry] of Object.entries(map)) {
      if (entry.submittedScore !== null || entry.hasSubmittedReport) {
        confirmedOnly[msgId] = {
          messageId: msgId,
          ratingId: entry.ratingId,
          submittedScore: entry.submittedScore,
          ratingStatus: entry.submittedScore !== null ? "submitted" : "unrated",
          hasSubmittedReport: entry.hasSubmittedReport,
          reportId: entry.reportId,
          reportStatus: entry.reportStatus,
          reportedAt: entry.reportedAt,
        };
      }
    }
    if (Object.keys(confirmedOnly).length === 0) return;
    window.sessionStorage.setItem(
      cacheStorageKey(userId, conversationId),
      JSON.stringify(confirmedOnly),
    );
  } catch {
    // Ignore storage quota or private-browsing errors.
  }
}

function mergeServerFeedback(
  current: Record<string, MessageFeedbackState>,
  server: ConversationFeedbackResponse,
): Record<string, MessageFeedbackState> {
  const next: Record<string, MessageFeedbackState> = { ...current };

  for (const rating of server.ratings ?? []) {
    const msgId = String(rating.message_id);
    const prev = next[msgId];
    next[msgId] = {
      messageId: msgId,
      ratingId: rating.rating_id ?? prev?.ratingId,
      submittedScore: rating.rating_score,
      ratingStatus: "submitted",
      hasSubmittedReport: prev?.hasSubmittedReport ?? false,
      reportId: prev?.reportId,
      reportStatus: prev?.reportStatus,
      reportedAt: prev?.reportedAt,
    };
  }

  for (const report of server.reports ?? []) {
    const msgId = String(report.message_id);
    const prev = next[msgId];
    const score =
      prev?.submittedScore !== undefined && prev.submittedScore !== null
        ? prev.submittedScore
        : report.rating_score;
    next[msgId] = {
      messageId: msgId,
      ratingId: prev?.ratingId,
      submittedScore: score,
      ratingStatus: score !== null ? "submitted" : (prev?.ratingStatus ?? "unrated"),
      hasSubmittedReport: true,
      reportId: report.report_id,
      reportStatus: report.status,
      reportedAt: report.created_at,
    };
  }

  return next;
}

export function useAnswerFeedback({
  conversationId,
  user,
  resetKey,
  language = "vi",
}: UseAnswerFeedbackOptions) {
  const isEn = language === "en";
  const userId = user?.id;
  const userRole = user?.role;

  const [feedbackByMessageId, setFeedbackByMessageId] = useState<
    Record<string, MessageFeedbackState>
  >({});
  const [activeReportContext, setActiveReportContext] =
    useState<ReportModalContext | null>(null);
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);

  const feedbackRef = useRef(feedbackByMessageId);
  feedbackRef.current = feedbackByMessageId;

  const inFlightRatingsRef = useRef<Set<string>>(new Set());
  const reportDraftsRef = useRef<Record<string, ReportFormValues>>({});
  const previousConversationRef = useRef<string | undefined>(conversationId);

  // Restore saved ratings & reports whenever a conversation is opened or switched.
  // Never auto-opens the Report Modal during hydration or re-renders.
  useEffect(() => {
    const prevConv = previousConversationRef.current;
    previousConversationRef.current = conversationId;

    // When a brand-new chat receives its first backend conversationId (undefined -> id),
    // preserve any in-memory feedback state without resetting.
    const isInitialAssignment = !prevConv && Boolean(conversationId);

    if (!isInitialAssignment) {
      setActiveReportContext(null);
      setIsSubmittingReport(false);
      inFlightRatingsRef.current.clear();
      reportDraftsRef.current = {};
    }

    if (!conversationId) {
      setFeedbackByMessageId({});
      return;
    }

    const cached = readConfirmedSessionCache(userId, conversationId);
    if (!isInitialAssignment) {
      setFeedbackByMessageId(cached);
    } else if (Object.keys(cached).length > 0) {
      setFeedbackByMessageId((prev) => ({ ...cached, ...prev }));
    }

    if (!userId) return;

    const controller = new AbortController();
    feedbackApi
      .getConversationFeedback(conversationId, controller.signal)
      .then((serverData) => {
        if (controller.signal.aborted) return;
        setFeedbackByMessageId((prev) => {
          const merged = mergeServerFeedback(prev, serverData);
          writeConfirmedSessionCache(userId, conversationId, merged);
          return merged;
        });
      })
      .catch(() => {
        // Silently ignore if the backend feedback read endpoint is not yet live
        // or returns 404/405/501 so normal chat history is never disrupted.
      });

    return () => {
      controller.abort();
    };
  }, [conversationId, userId, resetKey]);

  const updateMessageState = useCallback(
    (
      messageId: string,
      updater: (prev: MessageFeedbackState | undefined) => MessageFeedbackState,
      targetConversationId?: string,
    ) => {
      setFeedbackByMessageId((prev) => {
        const nextEntry = updater(prev[messageId]);
        const nextMap = { ...prev, [messageId]: nextEntry };
        writeConfirmedSessionCache(
          userId,
          targetConversationId || conversationId,
          nextMap,
        );
        return nextMap;
      });
    },
    [userId, conversationId],
  );

  const openReportModal = useCallback(
    (
      ctx: FeedbackMessageContext,
      triggerSource: ReportModalTriggerSource = "manual_button",
      explicitRatingScore?: number | null,
    ) => {
      const existing = feedbackRef.current[ctx.messageId];
      if (existing?.hasSubmittedReport) {
        toast.info(
          isEn
            ? "You have already submitted a report for this answer."
            : "Bạn đã gửi báo cáo cho câu trả lời này rồi.",
        );
        return;
      }

      const resolvedScore =
        explicitRatingScore !== undefined
          ? explicitRatingScore
          : (existing?.submittedScore ?? null);

      setActiveReportContext({
        conversationId: ctx.conversationId,
        messageId: ctx.messageId,
        originalQuestion: ctx.originalQuestion,
        aiAnswer: ctx.aiAnswer,
        ratingScore: resolvedScore,
        responseTimestamp: ctx.responseTimestamp,
        triggerSource,
      });
    },
    [isEn],
  );

  const closeReportModal = useCallback(() => {
    if (isSubmittingReport) return;
    setActiveReportContext(null);
  }, [isSubmittingReport]);

  const getReportDraft = useCallback((messageId: string): ReportFormValues | undefined => {
    return reportDraftsRef.current[messageId];
  }, []);

  const saveReportDraft = useCallback(
    (messageId: string, draft: ReportFormValues) => {
      reportDraftsRef.current[messageId] = draft;
    },
    [],
  );

  const submitRating = useCallback(
    async (ctx: FeedbackMessageContext, rawScore: number): Promise<boolean> => {
      const score = Math.round(Math.min(100, Math.max(0, rawScore)));
      if (inFlightRatingsRef.current.has(ctx.messageId)) return false;

      const existing = feedbackRef.current[ctx.messageId];
      const shouldOpenReportModal =
        score < LOW_RATING_REPORT_THRESHOLD && !existing?.hasSubmittedReport;

      // Per business logic: Rating < 50% opens the Report & Feedback Modal automatically
      // (only if no report was already submitted for this message_id).
      if (shouldOpenReportModal) {
        setActiveReportContext({
          conversationId: ctx.conversationId,
          messageId: ctx.messageId,
          originalQuestion: ctx.originalQuestion,
          aiAnswer: ctx.aiAnswer,
          ratingScore: score,
          responseTimestamp: ctx.responseTimestamp,
          triggerSource: "low_rating",
        });
      }

      inFlightRatingsRef.current.add(ctx.messageId);
      updateMessageState(
        ctx.messageId,
        (prev) => ({
          messageId: ctx.messageId,
          ratingId: prev?.ratingId,
          submittedScore: prev?.submittedScore ?? null,
          ratingStatus: "submitting",
          ratingError: undefined,
          hasSubmittedReport: prev?.hasSubmittedReport ?? false,
          reportId: prev?.reportId,
          reportStatus: prev?.reportStatus,
          reportedAt: prev?.reportedAt,
        }),
        ctx.conversationId,
      );

      try {
        const res = await feedbackApi.submitRating(
          {
            conversation_id: ctx.conversationId,
            message_id: ctx.messageId,
            rating_score: score,
          },
          { userId, userRole },
        );

        updateMessageState(
          ctx.messageId,
          (prev) => ({
            messageId: ctx.messageId,
            ratingId: res.rating_id,
            submittedScore: res.rating_score,
            ratingStatus: "submitted",
            ratingError: undefined,
            hasSubmittedReport: prev?.hasSubmittedReport ?? false,
            reportId: prev?.reportId,
            reportStatus: prev?.reportStatus,
            reportedAt: prev?.reportedAt,
          }),
          ctx.conversationId,
        );

        if (score >= LOW_RATING_REPORT_THRESHOLD) {
          toast.success(
            isEn
              ? `Answer rating saved (${score}%).`
              : `Đã ghi nhận đánh giá câu trả lời (${score}%).`,
          );
        } else if (existing?.hasSubmittedReport) {
          toast.success(
            isEn
              ? `Rating updated (${score}%).`
              : `Đã cập nhật điểm đánh giá (${score}%).`,
          );
        }

        return true;
      } catch (err: unknown) {
        const message =
          err instanceof Error && err.message
            ? err.message
            : isEn
              ? "Could not save your rating. Please try again."
              : "Không thể gửi đánh giá. Vui lòng thử lại.";

        updateMessageState(
          ctx.messageId,
          (prev) => ({
            messageId: ctx.messageId,
            ratingId: prev?.ratingId,
            submittedScore: prev?.submittedScore ?? null,
            ratingStatus: "error",
            ratingError: message,
            hasSubmittedReport: prev?.hasSubmittedReport ?? false,
            reportId: prev?.reportId,
            reportStatus: prev?.reportStatus,
            reportedAt: prev?.reportedAt,
          }),
          ctx.conversationId,
        );

        if (!shouldOpenReportModal) {
          toast.error(message);
        }
        return false;
      } finally {
        inFlightRatingsRef.current.delete(ctx.messageId);
      }
    },
    [isEn, updateMessageState, userId, userRole],
  );

  const submitReport = useCallback(
    async (
      ctx: ReportModalContext,
      values: ReportFormValues,
    ): Promise<{ ok: true; reportId: string } | { ok: false; error: string }> => {
      if (isSubmittingReport) {
        return {
          ok: false,
          error: isEn ? "Submission is already in progress." : "Đang gửi báo cáo...",
        };
      }

      const existing = feedbackRef.current[ctx.messageId];
      if (existing?.hasSubmittedReport) {
        const dupMsg = isEn
          ? "A report has already been submitted for this message."
          : "Bạn đã gửi báo cáo cho câu trả lời này rồi.";
        toast.info(dupMsg);
        setActiveReportContext(null);
        return { ok: false, error: dupMsg };
      }

      setIsSubmittingReport(true);
      const trimmedDescription = values.description.trim();
      const trimmedExpected = values.expectedAnswer.trim();
      const trimmedEvidence = values.evidence.trim();
      const trimmedOther = values.otherIssueDetail.trim();

      const payload: SubmitAnswerReportRequest = {
        conversation_id: ctx.conversationId,
        message_id: ctx.messageId,
        original_question: ctx.originalQuestion,
        ai_answer: ctx.aiAnswer,
        rating_score: ctx.ratingScore,
        issue_types: values.issueTypes,
        ...(values.issueTypes.includes("other") && trimmedOther
          ? { other_issue_detail: trimmedOther }
          : {}),
        severity: values.severity,
        description: trimmedDescription,
        ...(trimmedExpected ? { expected_answer: trimmedExpected } : {}),
        ...(trimmedEvidence ? { evidence: trimmedEvidence } : {}),
        ...(ctx.responseTimestamp
          ? { response_timestamp: ctx.responseTimestamp }
          : {}),
      };

      try {
        const res = await feedbackApi.submitReport(payload, { userId, userRole });

        delete reportDraftsRef.current[ctx.messageId];
        updateMessageState(
          ctx.messageId,
          (prev) => ({
            messageId: ctx.messageId,
            ratingId: prev?.ratingId,
            submittedScore:
              prev?.submittedScore !== null && prev?.submittedScore !== undefined
                ? prev.submittedScore
                : ctx.ratingScore,
            ratingStatus:
              prev?.submittedScore !== null && prev?.submittedScore !== undefined
                ? "submitted"
                : ctx.ratingScore !== null
                  ? "submitted"
                  : (prev?.ratingStatus ?? "unrated"),
            ratingError: undefined,
            hasSubmittedReport: true,
            reportId: res.report_id,
            reportStatus: res.status ?? "open",
            reportedAt: res.created_at,
          }),
          ctx.conversationId,
        );

        setActiveReportContext(null);
        toast.success(isEn ? REPORT_SUCCESS_MESSAGE_EN : REPORT_SUCCESS_MESSAGE_VI);
        return { ok: true, reportId: res.report_id };
      } catch (err: unknown) {
        if (err instanceof ApiError && err.status === 409) {
          delete reportDraftsRef.current[ctx.messageId];
          updateMessageState(
            ctx.messageId,
            (prev) => ({
              messageId: ctx.messageId,
              ratingId: prev?.ratingId,
              submittedScore: prev?.submittedScore ?? ctx.ratingScore,
              ratingStatus:
                (prev?.submittedScore ?? ctx.ratingScore) !== null
                  ? "submitted"
                  : (prev?.ratingStatus ?? "unrated"),
              hasSubmittedReport: true,
              reportId: prev?.reportId,
              reportStatus: prev?.reportStatus ?? "open",
              reportedAt: prev?.reportedAt,
            }),
            ctx.conversationId,
          );
          const dupMsg = isEn
            ? "A report for this answer was already recorded."
            : "Báo cáo cho câu trả lời này đã được ghi nhận trước đó.";
          toast.info(dupMsg);
          setActiveReportContext(null);
          return { ok: false, error: dupMsg };
        }

        const errorMsg =
          err instanceof Error && err.message
            ? err.message
            : isEn
              ? "Failed to submit report. Please check your connection and try again."
              : "Không thể gửi báo cáo. Vui lòng kiểm tra kết nối và thử lại.";
        toast.error(errorMsg);
        return { ok: false, error: errorMsg };
      } finally {
        setIsSubmittingReport(false);
      }
    },
    [isEn, isSubmittingReport, updateMessageState, userId, userRole],
  );

  return {
    feedbackByMessageId,
    activeReportContext,
    isSubmittingReport,
    submitRating,
    openReportModal,
    closeReportModal,
    submitReport,
    getReportDraft,
    saveReportDraft,
  };
}
