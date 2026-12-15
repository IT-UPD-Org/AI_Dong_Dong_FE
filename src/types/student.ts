export type StudentStatus = "active" | "inactive";

/**
 * Core Student model returned by the teacher class endpoints.
 */
export interface Student {
  /** Internal student identifier (displayed in detail view). */
  id: string;
  /** Official student code (Mã sinh viên). */
  student_code: string;
  /** Student full display name. */
  full_name: string;
  /** Institutional student email address. */
  email?: string;
  /** Assigned class identifier. */
  class_id: string;
  /** Enrollment / activity state. */
  status: StudentStatus;
  /** Conversation count within the active time filter (provided by BE). */
  conversation_count?: number;
}

export interface StudentListQuery {
  class_id: string;
  q?: string;
  status?: StudentStatus;
  start_date?: string;
  end_date?: string;
  page?: number;
  limit?: number;
}

export interface StudentListResponse {
  items: Student[];
  total: number;
  page: number;
  limit: number;
}

export interface StudentDetailResponse {
  student: Student;
  conversation_ids: string[];
}

/** Resolution of one student's issue inside an AI analysis result. */
export type ChatResolutionStatus = "resolved" | "unresolved";

/** Resolution of a single conversation summary; `unknown` until an analysis is explicitly run. */
export type ConversationResolutionStatus = ChatResolutionStatus | "unknown";

/**
 * Privacy-safe conversation summary. The original messages, original titles and
 * hidden/tool data are never sent to the teacher UI.
 * `summary` is empty and `resolution_status` is `unknown` until an analysis has run.
 */
export interface ConversationSummaryItem {
  conversation_id: string;
  student_id: string;
  class_id: string;
  /** Generated title only (may be empty before analysis). */
  title?: string | null;
  summary?: string | null;
  created_at: string;
  message_count?: number;
  resolution_status?: ConversationResolutionStatus;
}

/** Detail endpoint returns the same summary-only shape (no `messages`). */
export type ConversationDetail = ConversationSummaryItem;
