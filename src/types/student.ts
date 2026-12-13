export type StudentStatus = "active" | "inactive";

/**
 * Core Student model aligned with the upcoming University SIS / Academic API.
 */
export interface Student {
  /** Internal student identifier from the university API (displayed in detail view). */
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
  /** Optional conversation count within the active time filter (provided by BE). */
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

export type ChatResolutionStatus = "resolved" | "unresolved";

export interface ConversationMessage {
  id: string;
  role: "student" | "assistant";
  content: string;
  created_at: string;
}

export interface ConversationSummaryItem {
  conversation_id: string;
  student_id: string;
  class_id: string;
  title?: string;
  summary?: string;
  created_at: string;
  message_count?: number;
  resolution_status?: ChatResolutionStatus;
}

export interface ConversationDetail {
  conversation_id: string;
  student_id: string;
  class_id: string;
  title?: string;
  summary?: string;
  created_at: string;
  resolution_status?: ChatResolutionStatus;
  messages: ConversationMessage[];
}
