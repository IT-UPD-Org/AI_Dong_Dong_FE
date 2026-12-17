import type { UserRole } from "../api/types";

/**
 * Threshold separating positive/acceptable answers from low-quality answers.
 * - Rating < 50%  -> triggers the Report & Feedback Modal automatically.
 * - Rating >= 50% -> saves rating directly without opening the Report Modal.
 */
export const LOW_RATING_REPORT_THRESHOLD = 50;

export type FeedbackIssueType =
  | "incorrect_information"
  | "incomplete_answer"
  | "irrelevant_answer"
  | "outdated_information"
  | "invalid_source"
  | "unclear_explanation"
  | "technical_issue"
  | "other";

export type FeedbackSeverity = "low" | "medium" | "high" | "critical";

export type AnswerRatingStatus =
  | "unrated"
  | "rating"
  | "rated"
  | "submitting"
  | "submitted"
  | "error";

export type ReportProcessingStatus =
  | "open"
  | "in_review"
  | "resolved"
  | "dismissed";

export interface FeedbackIssueOption {
  value: FeedbackIssueType;
  labelVi: string;
  labelEn: string;
}

export const FEEDBACK_ISSUE_OPTIONS: readonly FeedbackIssueOption[] = [
  {
    value: "incorrect_information",
    labelVi: "Sai thông tin",
    labelEn: "Incorrect Information",
  },
  {
    value: "incomplete_answer",
    labelVi: "Thiếu thông tin",
    labelEn: "Incomplete Answer",
  },
  {
    value: "irrelevant_answer",
    labelVi: "Không đúng trọng tâm",
    labelEn: "Irrelevant Answer",
  },
  {
    value: "outdated_information",
    labelVi: "Thông tin lỗi thời",
    labelEn: "Outdated Information",
  },
  {
    value: "invalid_source",
    labelVi: "Nguồn tham khảo không phù hợp",
    labelEn: "Invalid Source",
  },
  {
    value: "unclear_explanation",
    labelVi: "Khó hiểu hoặc diễn đạt chưa rõ",
    labelEn: "Unclear Explanation",
  },
  {
    value: "technical_issue",
    labelVi: "Lỗi kỹ thuật",
    labelEn: "Technical Issue",
  },
  {
    value: "other",
    labelVi: "Khác",
    labelEn: "Other",
  },
] as const;

export interface FeedbackSeverityOption {
  value: FeedbackSeverity;
  badgeLabel: string;
  descriptionVi: string;
  descriptionEn: string;
}

export const FEEDBACK_SEVERITY_OPTIONS: readonly FeedbackSeverityOption[] = [
  {
    value: "low",
    badgeLabel: "Low",
    descriptionVi: "Lỗi nhỏ",
    descriptionEn: "Minor issue",
  },
  {
    value: "medium",
    badgeLabel: "Medium",
    descriptionVi: "Ảnh hưởng trải nghiệm",
    descriptionEn: "Impacts user experience",
  },
  {
    value: "high",
    badgeLabel: "High",
    descriptionVi: "Có thể gây hiểu nhầm hoặc thực hiện sai",
    descriptionEn: "May cause misunderstanding or incorrect actions",
  },
  {
    value: "critical",
    badgeLabel: "Critical",
    descriptionVi: "Ảnh hưởng đến quyền lợi, học vụ hoặc thông tin quan trọng",
    descriptionEn: "Affects student rights, academic affairs, or critical information",
  },
] as const;

/**
 * Core Answer Rating entity (Module 04 contract).
 * Note: Backend MUST derive authoritative user_id from the authenticated JWT token
 * rather than trusting client-supplied identity fields.
 */
export interface AnswerRating {
  rating_id?: string;
  user_id: string;
  conversation_id: string;
  message_id: string;
  /** Integer score from 0 to 100 chosen by the user. */
  rating_score: number;
  created_at?: string;
  updated_at?: string;
}

/**
 * Core Answer Report & Feedback entity (Module 04 contract).
 */
export interface AnswerReport {
  report_id?: string;
  user_id: string;
  user_role: UserRole | string;

  conversation_id: string;
  message_id: string;

  original_question: string;
  ai_answer: string;

  /** Integer score from 0 to 100 (or null if reported directly via Flag before rating). */
  rating_score: number | null;

  issue_types: FeedbackIssueType[];
  /** Optional extra detail when "other" is selected in issue_types. */
  other_issue_detail?: string;
  severity: FeedbackSeverity;

  description: string;
  expected_answer?: string;
  evidence?: string;

  /** ISO timestamp of the AI response being reported (context metadata). */
  response_timestamp?: string;
  status?: ReportProcessingStatus;
  created_at?: string;
  updated_at?: string;
}

export interface SubmitAnswerRatingRequest {
  conversation_id: string;
  message_id: string;
  rating_score: number;
}

export interface SubmitAnswerRatingResponse extends AnswerRating {
  rating_id: string;
  created_at: string;
  updated_at?: string;
}

export interface SubmitAnswerReportRequest {
  conversation_id: string;
  message_id: string;
  original_question: string;
  ai_answer: string;
  rating_score: number | null;
  issue_types: FeedbackIssueType[];
  other_issue_detail?: string;
  severity: FeedbackSeverity;
  description: string;
  expected_answer?: string;
  evidence?: string;
  response_timestamp?: string;
}

export interface SubmitAnswerReportResponse extends AnswerReport {
  report_id: string;
  status: ReportProcessingStatus;
  created_at: string;
}

export interface AnswerReportStatusResponse {
  report_id: string;
  conversation_id: string;
  message_id: string;
  rating_score: number | null;
  issue_types: FeedbackIssueType[];
  severity: FeedbackSeverity;
  status: ReportProcessingStatus;
  sheet_sync_status?: "pending" | "synced" | "failed";
  created_at: string;
  updated_at?: string;
}

export interface ConversationFeedbackResponse {
  conversation_id: string;
  ratings: AnswerRating[];
  reports: Array<{
    report_id: string;
    message_id: string;
    rating_score: number | null;
    severity: FeedbackSeverity;
    status: ReportProcessingStatus;
    created_at: string;
  }>;
}

export interface ReportAttachmentResponse {
  attachment_id: string;
  report_id: string;
  filename: string;
  content_type: string;
  size_bytes: number;
  created_at: string;
}

/** Per-message UI state tracked independently for every completed AI answer. */
export interface MessageFeedbackState {
  messageId: string;
  ratingId?: string;
  /** Currently confirmed/saved rating score (0..100), or null if never submitted yet. */
  submittedScore: number | null;
  ratingStatus: AnswerRatingStatus;
  ratingError?: string;
  /** Whether a report has already been submitted for this message_id. */
  hasSubmittedReport: boolean;
  reportId?: string;
  reportStatus?: ReportProcessingStatus;
  reportedAt?: string;
}

export type ReportModalTriggerSource = "low_rating" | "manual_button" | "flag_action";

/** Context payload passed into AnswerReportModal from the target completed AI message. */
export interface ReportModalContext {
  conversationId: string;
  messageId: string;
  originalQuestion: string;
  aiAnswer: string;
  /** Current user-selected rating score (0..100), or null if opened before rating. */
  ratingScore: number | null;
  responseTimestamp: string | null;
  triggerSource: ReportModalTriggerSource;
}

export interface ReportFormValues {
  issueTypes: FeedbackIssueType[];
  otherIssueDetail: string;
  severity: FeedbackSeverity;
  description: string;
  expectedAnswer: string;
  evidence: string;
}

export const DEFAULT_REPORT_FORM_VALUES: ReportFormValues = {
  issueTypes: [],
  otherIssueDetail: "",
  severity: "medium",
  description: "",
  expectedAnswer: "",
  evidence: "",
};

export const REPORT_SUCCESS_MESSAGE_VI =
  "Cảm ơn bạn đã đóng góp! Báo cáo đã được ghi nhận và sẽ giúp Đông Đông cải thiện chất lượng phục vụ.";

export const REPORT_SUCCESS_MESSAGE_EN =
  "Thank you for your contribution! Your report has been recorded and will help Dong Dong AI improve response quality.";
