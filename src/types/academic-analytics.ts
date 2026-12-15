import type {
  ChatResolutionStatus,
  ConversationResolutionStatus,
} from "./student";

export type AnalysisMode = "conversations" | "narrative";

export type AnalysisPeriodType = "day" | "week" | "month";

export interface AnalysisPeriod {
  type: AnalysisPeriodType;
  /** Inclusive start date in YYYY-MM-DD (local calendar date). */
  start_date: string;
  /** Inclusive end date in YYYY-MM-DD (local calendar date). */
  end_date: string;
}

/**
 * Unified UI state machine distinguishing all backend lifecycle states cleanly.
 */
export type DataLoadStatus =
  | "idle"
  | "loading"
  | "ready"
  | "empty"
  | "not_connected"
  | "error";

/**
 * Typed service envelope returned by frontend service abstractions.
 * Real network/server errors throw ApiError/Error so UI enters `"error"` state.
 */
export type ServiceResult<T> =
  | { status: "ready"; data: T }
  | { status: "empty"; message?: string }
  | { status: "not_connected"; endpoint: string; message: string };

export type IssueAttentionStatus =
  | "attention_required"
  | "monitoring"
  | "resolved";

export interface AnalyzedIssueStudent {
  student_id: string;
  student_code: string;
  full_name: string;
  email?: string;
  resolution_status: ChatResolutionStatus;
  conversation_ids: string[];
  conversation_summaries?: Array<{
    conversation_id: string;
    created_at: string;
    summary: string;
    resolution_status: ConversationResolutionStatus;
  }>;
}

export interface AnalyzedIssue {
  issue_id: string;
  title: string;
  summary: string;
  detailed_analysis?: string;
  /** Number of DISTINCT students mentioning this issue (never raw chat count). */
  student_count: number;
  resolved_count: number;
  unresolved_count: number;
  status: IssueAttentionStatus;
  students: AnalyzedIssueStudent[];
}

/**
 * Mode A — Structured Conversation Analysis API Contract
 */
export interface ConversationAnalysisRequest {
  class_id: string;
  period: AnalysisPeriod;
}

export interface ConversationAnalysisResponse {
  analysis_id: string;
  class_id: string;
  period: AnalysisPeriod;
  generated_at: string;
  total_students: number;
  students_with_conversations: number;
  total_conversations: number;
  total_issues: number;
  issues: AnalyzedIssue[];
}

/**
 * Async Core job envelope returned by both analysis POST endpoints and by
 * `GET /api/teacher/classes/{class_id}/analysis/jobs/{job_id}`.
 * When the period has no data the job may already be `completed` with an empty result (no LLM call).
 */
export type AnalysisJobStatus =
  | "queued"
  | "running"
  | "completed"
  | "failed"
  | "cancelled";

export interface AnalysisJob<TResult> {
  job_id: string;
  class_id: string;
  mode: AnalysisMode;
  status: AnalysisJobStatus;
  created_at: string;
  completed_at?: string | null;
  /** Server-side error text; never rendered directly (generic message is shown instead). */
  error: string | null;
  result: TResult | null;
}

/**
 * Mode B — Natural-Language Narrative Analysis API Contract
 */
export interface NarrativeAnalysisRequest {
  class_id: string;
  period: AnalysisPeriod;
}

export type NarrativeSectionKey =
  | "overview"
  | "key_issues"
  | "attention_points"
  | "general_assessment"
  | "recommendations";

export interface NarrativeReportSection {
  key: NarrativeSectionKey;
  heading: string;
  content: string;
  highlights?: string[];
}

export interface NarrativeAnalysisMetadata {
  total_students: number;
  students_with_conversations: number;
  total_conversations: number;
  model_name?: string;
}

export interface NarrativeAnalysisResponse {
  report_id: string;
  class_id: string;
  class_name?: string;
  period: AnalysisPeriod;
  generated_at: string;
  title: string;
  /** Full natural-language report body (paragraphs separated by blank lines). */
  narrative_text: string;
  /** Optional structured editorial sections for subtle headings & highlights. */
  sections?: NarrativeReportSection[];
  metadata: NarrativeAnalysisMetadata;
}
