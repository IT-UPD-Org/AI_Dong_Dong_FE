import { apiClient } from "./client";
import type {
  AnswerReportStatusResponse,
  ConversationFeedbackResponse,
  ReportAttachmentResponse,
  SubmitAnswerRatingRequest,
  SubmitAnswerRatingResponse,
  SubmitAnswerReportRequest,
  SubmitAnswerReportResponse,
} from "../types/feedback";

/**
 * Proposed Answer Rating & Feedback Backend API endpoints.
 * See `docs/FEEDBACK_BACKEND_REQUIREMENTS.md` and `docs/FEEDBACK_INTEGRATION_MAPPING.md`.
 *
 * Uses the shared UAI `apiClient` (`src/api/client.ts`) so JWT auth headers,
 * `VITE_API_BASE_URL`, 401 unauthorized handling, and FastAPI error parsing stay consistent.
 */
export const FEEDBACK_API_ENDPOINTS = {
  ratings: "/api/v1/feedback/ratings",
  reports: "/api/v1/feedback/reports",
  reportDetail: (reportId: string) =>
    `/api/v1/feedback/reports/${encodeURIComponent(reportId)}`,
  reportAttachments: (reportId: string) =>
    `/api/v1/feedback/reports/${encodeURIComponent(reportId)}/attachments`,
  conversationFeedback: (conversationId: string) =>
    `/api/v1/feedback/conversations/${encodeURIComponent(conversationId)}`,
} as const;

export interface FeedbackIdentityContext {
  userId?: string;
  userRole?: string;
}

export const feedbackApi = {
  /**
   * Submit or update a user's percentage rating (0–100) for a completed AI answer.
   * POST /api/v1/feedback/ratings
   */
  async submitRating(
    payload: SubmitAnswerRatingRequest,
    devContext?: FeedbackIdentityContext,
  ): Promise<SubmitAnswerRatingResponse> {
    if (import.meta.env.DEV && import.meta.env.VITE_ENABLE_FEEDBACK_MOCK === "true") {
      const { devFeedbackMockApi } = await import("../mocks/feedback.mock");
      return devFeedbackMockApi.submitRating(payload, devContext?.userId ?? "");
    }

    return apiClient<SubmitAnswerRatingResponse>(FEEDBACK_API_ENDPOINTS.ratings, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  /**
   * Submit a structured low-rating report / feedback entry for a completed AI answer.
   * POST /api/v1/feedback/reports
   */
  async submitReport(
    payload: SubmitAnswerReportRequest,
    devContext?: FeedbackIdentityContext,
  ): Promise<SubmitAnswerReportResponse> {
    if (import.meta.env.DEV && import.meta.env.VITE_ENABLE_FEEDBACK_MOCK === "true") {
      const { devFeedbackMockApi } = await import("../mocks/feedback.mock");
      return devFeedbackMockApi.submitReport(
        payload,
        devContext?.userId ?? "",
        devContext?.userRole ?? "",
      );
    }

    return apiClient<SubmitAnswerReportResponse>(FEEDBACK_API_ENDPOINTS.reports, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  /**
   * Fetch processing status for a previously submitted report.
   * GET /api/v1/feedback/reports/{report_id}
   */
  async getReportStatus(
    reportId: string,
    signal?: AbortSignal,
  ): Promise<AnswerReportStatusResponse> {
    if (import.meta.env.DEV && import.meta.env.VITE_ENABLE_FEEDBACK_MOCK === "true") {
      const { devFeedbackMockApi } = await import("../mocks/feedback.mock");
      return devFeedbackMockApi.getReportStatus(reportId);
    }

    return apiClient<AnswerReportStatusResponse>(
      FEEDBACK_API_ENDPOINTS.reportDetail(reportId),
      { method: "GET", signal },
    );
  },

  /**
   * Restore previously submitted ratings and reports for the authenticated user
   * when reopening a conversation.
   * GET /api/v1/feedback/conversations/{conversation_id}
   */
  async getConversationFeedback(
    conversationId: string,
    signal?: AbortSignal,
  ): Promise<ConversationFeedbackResponse> {
    if (import.meta.env.DEV && import.meta.env.VITE_ENABLE_FEEDBACK_MOCK === "true") {
      const { devFeedbackMockApi } = await import("../mocks/feedback.mock");
      return devFeedbackMockApi.getConversationFeedback(conversationId);
    }

    return apiClient<ConversationFeedbackResponse>(
      FEEDBACK_API_ENDPOINTS.conversationFeedback(conversationId),
      { method: "GET", signal },
    );
  },

  /**
   * Optional: attach evidence file to an existing report if Backend enables attachments.
   * POST /api/v1/feedback/reports/{report_id}/attachments
   */
  async uploadReportAttachment(
    reportId: string,
    file: File,
  ): Promise<ReportAttachmentResponse> {
    const formData = new FormData();
    formData.append("file", file);
    return apiClient<ReportAttachmentResponse>(
      FEEDBACK_API_ENDPOINTS.reportAttachments(reportId),
      {
        method: "POST",
        body: formData,
      },
    );
  },
};
