import { ApiError } from "../api/client";
import type {
  AnswerReportStatusResponse,
  ConversationFeedbackResponse,
  SubmitAnswerRatingRequest,
  SubmitAnswerRatingResponse,
  SubmitAnswerReportRequest,
  SubmitAnswerReportResponse,
} from "../types/feedback";

/**
 * Strictly development-only mock adapter for the Answer Rating & Feedback API.
 * Loaded dynamically ONLY when `import.meta.env.DEV && import.meta.env.VITE_ENABLE_FEEDBACK_MOCK === "true"`.
 * Vite strips this module completely from production bundles.
 */

const MOCK_LATENCY_MS = 280;

interface MockStore {
  ratings: Map<string, SubmitAnswerRatingResponse>;
  reports: Map<string, SubmitAnswerReportResponse>;
}

const store: MockStore = {
  ratings: new Map(),
  reports: new Map(),
};

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function makeKey(conversationId: string, messageId: string): string {
  return `${conversationId}::${messageId}`;
}

export const devFeedbackMockApi = {
  async submitRating(
    payload: SubmitAnswerRatingRequest,
    userId: string,
  ): Promise<SubmitAnswerRatingResponse> {
    await wait(MOCK_LATENCY_MS);
    const key = makeKey(payload.conversation_id, payload.message_id);
    const existing = store.ratings.get(key);
    const now = new Date().toISOString();
    const record: SubmitAnswerRatingResponse = {
      rating_id: existing?.rating_id ?? `mock_rat_${crypto.randomUUID().slice(0, 8)}`,
      user_id: userId,
      conversation_id: payload.conversation_id,
      message_id: payload.message_id,
      rating_score: payload.rating_score,
      created_at: existing?.created_at ?? now,
      updated_at: now,
    };
    store.ratings.set(key, record);
    return record;
  },

  async submitReport(
    payload: SubmitAnswerReportRequest,
    userId: string,
    userRole: string,
  ): Promise<SubmitAnswerReportResponse> {
    await wait(MOCK_LATENCY_MS);
    const key = makeKey(payload.conversation_id, payload.message_id);
    if (store.reports.has(key)) {
      throw new ApiError(
        "Bạn đã gửi báo cáo cho câu trả lời này rồi.",
        409,
        { code: "DUPLICATE_REPORT" },
      );
    }

    const now = new Date().toISOString();
    const record: SubmitAnswerReportResponse = {
      report_id: `mock_rpt_${crypto.randomUUID().slice(0, 8)}`,
      user_id: userId,
      user_role: userRole,
      conversation_id: payload.conversation_id,
      message_id: payload.message_id,
      original_question: payload.original_question,
      ai_answer: payload.ai_answer,
      rating_score: payload.rating_score,
      issue_types: payload.issue_types,
      other_issue_detail: payload.other_issue_detail,
      severity: payload.severity,
      description: payload.description,
      expected_answer: payload.expected_answer,
      evidence: payload.evidence,
      response_timestamp: payload.response_timestamp,
      status: "open",
      created_at: now,
      updated_at: now,
    };
    store.reports.set(key, record);
    return record;
  },

  async getReportStatus(reportId: string): Promise<AnswerReportStatusResponse> {
    await wait(120);
    for (const report of store.reports.values()) {
      if (report.report_id === reportId) {
        return {
          report_id: report.report_id,
          conversation_id: report.conversation_id,
          message_id: report.message_id,
          rating_score: report.rating_score,
          issue_types: report.issue_types,
          severity: report.severity,
          status: report.status,
          sheet_sync_status: "synced",
          created_at: report.created_at,
          updated_at: report.updated_at,
        };
      }
    }
    throw new ApiError("Không tìm thấy báo cáo.", 404);
  },

  async getConversationFeedback(
    conversationId: string,
  ): Promise<ConversationFeedbackResponse> {
    await wait(120);
    const ratings = Array.from(store.ratings.values()).filter(
      (r) => r.conversation_id === conversationId,
    );
    const reports = Array.from(store.reports.values())
      .filter((r) => r.conversation_id === conversationId)
      .map((r) => ({
        report_id: r.report_id,
        message_id: r.message_id,
        rating_score: r.rating_score,
        severity: r.severity,
        status: r.status,
        created_at: r.created_at,
      }));
    return {
      conversation_id: conversationId,
      ratings,
      reports,
    };
  },
};
