import { apiClient, authHeaders, buildApiUrl, describeError, handleUnauthorized, ApiError } from "./client";
import type { PageResponse } from "./pagination";

export type TranscriptStatus =
  | "uploaded"
  | "processing"
  | "needs_review"
  | "confirmed"
  | "assessment_pending"
  | "completed"
  | "failed";

export type EvidenceStatus =
  | "not_yet_assessed"
  | "insufficient_evidence"
  | "demonstrated_evidence";

export type NotificationType =
  | "upload_transcript"
  | "assessment_available"
  | "confirm_transcript";

export type CurriculumStatus = "draft" | "in_review" | "published" | "archived";

export interface EligibleFileItem {
  id: string;
  title: string;
  filename: string;
  size: number;
  file_type: string;
}

export interface ExtractedCourseRecord {
  course_code: string;
  raw_course_name: string | null;
  matched_curriculum_name: string | null;
  credits: number | null;
  raw_grade: string | null;
  numeric_grade_4: number | null;
  numeric_grade_10: number | null;
  letter_grade: string | null;
  passed: boolean | null;
  semester_label: string | null;
  is_retake: boolean;
  confidence: "confirmed" | "uncertain" | "missing";
  notes: string | null;
}

export interface UnmatchedCourseRecord {
  raw_code: string | null;
  raw_name: string;
  credits: number | null;
  raw_grade: string | null;
  reason: string;
}

export interface TranscriptSummary {
  id: string;
  owner_type: "student" | "lecturer_test";
  transcript_version: number;
  source_filename: string;
  file_size: number;
  curriculum_version_id: string;
  status: TranscriptStatus;
  detected_grade_scale: "scale_4" | "scale_10" | "letter" | "unknown";
  course_count: number;
  unmatched_count: number;
  extraction_warnings: string[];
  error_message: string | null;
  confirmed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface TranscriptDetail extends TranscriptSummary {
  courses: ExtractedCourseRecord[];
  unmatched_courses: UnmatchedCourseRecord[];
}

export interface StudentAcademicProfile {
  id: string;
  student_email: string;
  student_code: string | null;
  faculty: string | null;
  major_code: string;
  cohort: string | null;
  curriculum_version_id: string | null;
  active_transcript_id: string | null;
  latest_assessment_id: string | null;
  last_transcript_status: TranscriptStatus | null;
  updated_at: string;
}

export interface AssessmentSummary {
  total_credits_required: number;
  completed_credits: number;
  remaining_credits: number;
  mandatory_completed_credits: number;
  mandatory_total_credits: number;
  elective_completed_credits: number;
  elective_required_credits: number;
  progress_percent: number;
  non_credit_mandatory_completed: string[];
  non_credit_mandatory_remaining: string[];
  graduation_track_status: string;
  estimated_semester: number;
  gpa_4: number | null;
  completed_course_count: number;
  total_curriculum_course_count: number;
}

export interface SupportingCourseEvidence {
  course_code: string;
  course_name: string;
  contribution_level: "I" | "R" | "M";
  is_core_assessed: boolean;
  passed: boolean;
  raw_grade: string | null;
}

export interface PIEvaluationItem {
  plo_code: string;
  pi_code: string;
  description_vi: string;
  evidence_status: EvidenceStatus;
  mapped_course_count: number;
  completed_course_count: number;
  has_mastery_or_core_evidence: boolean;
  supporting_courses: SupportingCourseEvidence[];
}

export interface PLOEvaluationItem {
  plo_code: string;
  competency_group: string;
  description_vi: string;
  evidence_status: EvidenceStatus;
  total_pis: number;
  demonstrated_pis: number;
  insufficient_pis: number;
  not_yet_assessed_pis: number;
  disclaimer: string;
}

export interface SkillGapItem {
  plo_code: string;
  pi_code: string;
  pi_description_vi: string;
  evidence_status: EvidenceStatus;
  recommended_course_codes: string[];
  eligible_now_course_codes: string[];
}

export interface CareerTreeNode {
  course_code: string;
  name_vi: string;
  credits: number;
  semester_number: number;
  knowledge_block: string;
  classification: string;
  status: "completed" | "failed" | "in_progress" | "remaining" | "eligible" | "blocked";
  plo_codes: string[];
}

export interface CareerTreeEdge {
  source_course_code: string;
  target_course_code: string;
  dependency_type: "prerequisite_tq" | "prior_ht" | "corequisite_sh";
}

export interface AcademicAssessment {
  id: string;
  owner_type: "student" | "lecturer_test";
  transcript_record_id: string;
  transcript_version: number;
  curriculum_version_id: string;
  curriculum_version: string;
  assessment_version: number;
  calculation_version: string;
  summary: AssessmentSummary;
  plo_evaluations: PLOEvaluationItem[];
  pi_evaluations: PIEvaluationItem[];
  skill_gaps: SkillGapItem[];
  career_tree: {
    nodes: CareerTreeNode[];
    edges: CareerTreeEdge[];
  };
  calculated_at: string;
  last_updated_at: string;
}

export interface AcademicNotification {
  id: string;
  notification_type: NotificationType;
  title: string;
  message: string;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
}

export interface AdminGroupStatItem {
  label: string;
  total_students: number;
  uploaded_count: number;
  completed_count: number;
}

export interface AdminAcademicOverview {
  total_students: number;
  students_uploaded: number;
  students_not_uploaded: number;
  transcripts_processing: number;
  transcripts_needs_review: number;
  students_completed_assessment: number;
  transcripts_failed: number;
  upload_rate_percent: number;
  non_upload_rate_percent: number;
  processing_rate_percent: number;
  assessment_completion_rate_percent: number;
  by_major: AdminGroupStatItem[];
  by_faculty: AdminGroupStatItem[];
  by_cohort: AdminGroupStatItem[];
}

export interface AdminStudentStatusRow {
  user_id: string;
  student_code: string | null;
  display_name: string;
  email: string;
  faculty: string | null;
  major_code: string | null;
  cohort: string | null;
  has_uploaded_transcript: boolean;
  transcript_status: TranscriptStatus | null;
  has_completed_assessment: boolean;
  progress_percent: number | null;
  last_updated_at: string | null;
}

export interface AdminCurriculumVersion {
  id: string;
  curriculum_code: string;
  major_code: string;
  major_name_vi: string;
  major_name_en: string | null;
  version_label: string;
  decision_number: string | null;
  total_credits_required: number;
  status: CurriculumStatus;
  source_filename: string;
  published_at: string | null;
  created_at: string;
}

export interface ImportValidationIssue {
  severity: "error" | "warning";
  section: string;
  entity_ref: string;
  message: string;
  resolved: boolean;
}

export interface AdminCurriculumImportJob {
  id: string;
  curriculum_version_id: string | null;
  source_filename: string;
  source_sha256: string;
  status: string;
  extracted_counts: Record<string, number>;
  validation_issues: ImportValidationIssue[];
  error_message: string | null;
  created_at: string;
  completed_at: string | null;
}

export interface AdminNotificationHistory {
  id: string;
  recipient_user_id: string;
  sent_by_admin_id: string;
  notification_type: NotificationType;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export const academicApi = {
  // ---- Student endpoints ----
  getProfile: () => apiClient<StudentAcademicProfile>("/api/academic/profile"),

  listNotifications: () => apiClient<AcademicNotification[]>("/api/academic/notifications"),

  markNotificationRead: (id: string) =>
    apiClient<void>(`/api/academic/notifications/${encodeURIComponent(id)}/read`, { method: "POST" }),

  listAvailableFiles: () => apiClient<EligibleFileItem[]>("/api/academic/transcripts/available-files"),

  selectExistingTranscript: (fileId: string) =>
    apiClient<TranscriptDetail>("/api/academic/transcripts/select-existing", {
      method: "POST",
      body: JSON.stringify({ file_id: fileId }),
    }),

  uploadTranscript: (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return apiClient<TranscriptDetail>("/api/academic/transcripts/upload", {
      method: "POST",
      body: formData,
    });
  },

  listTranscripts: (page = 1, limit = 10) =>
    apiClient<PageResponse<TranscriptSummary>>(`/api/academic/transcripts?page=${page}&limit=${limit}`),

  getTranscriptDetail: (recordId: string) =>
    apiClient<TranscriptDetail>(`/api/academic/transcripts/${encodeURIComponent(recordId)}`),

  confirmTranscript: (
    recordId: string,
    courses: Array<{
      course_code: string;
      credits?: number | null;
      raw_grade?: string | null;
      numeric_grade_4?: number | null;
      numeric_grade_10?: number | null;
      letter_grade?: string | null;
      passed: boolean;
      semester_label?: string | null;
      is_retake?: boolean;
    }>
  ) =>
    apiClient<AcademicAssessment>(`/api/academic/transcripts/${encodeURIComponent(recordId)}/confirm`, {
      method: "POST",
      body: JSON.stringify({ courses }),
    }),

  getAssessment: () => apiClient<AcademicAssessment>("/api/academic/assessment"),

  // ---- Admin Academic Dashboard endpoints ----
  getAdminOverview: () => apiClient<AdminAcademicOverview>("/api/admin/academic/overview"),

  listAdminStudents: (params: {
    q?: string;
    upload_filter?: "uploaded" | "not_uploaded" | "";
    transcript_status?: TranscriptStatus | "";
    page?: number;
    limit?: number;
  }) => {
    const sp = new URLSearchParams();
    if (params.q) sp.set("q", params.q);
    if (params.upload_filter) sp.set("upload_filter", params.upload_filter);
    if (params.transcript_status) sp.set("transcript_status", params.transcript_status);
    sp.set("page", String(params.page ?? 1));
    sp.set("limit", String(params.limit ?? 20));
    return apiClient<PageResponse<AdminStudentStatusRow>>(`/api/admin/academic/students?${sp.toString()}`);
  },

  sendRecommendations: (body: {
    recipient_user_ids: string[];
    notification_type: NotificationType;
    title: string;
    message: string;
  }) =>
    apiClient<{ sent_count: number; skipped_duplicate_count: number; invalid_user_count: number }>(
      "/api/admin/academic/recommendations",
      { method: "POST", body: JSON.stringify(body) }
    ),

  listAdminNotifications: (page = 1, limit = 20) =>
    apiClient<PageResponse<AdminNotificationHistory>>(`/api/admin/academic/notifications?page=${page}&limit=${limit}`),

  // ---- Admin Curriculum Management endpoints (Admin-only confidential CTDT) ----
  listAdminCurriculumVersions: (page = 1, limit = 20) =>
    apiClient<PageResponse<AdminCurriculumVersion>>(`/api/admin/curriculum/versions?page=${page}&limit=${limit}`),

  importCurriculumDocx: (file: File, versionLabel: string) => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("version_label", versionLabel);
    return apiClient<AdminCurriculumImportJob>("/api/admin/curriculum/import", {
      method: "POST",
      body: formData,
    });
  },

  publishCurriculumVersion: (versionId: string, forceWithWarnings = true) =>
    apiClient<AdminCurriculumVersion>(`/api/admin/curriculum/versions/${encodeURIComponent(versionId)}/publish`, {
      method: "POST",
      body: JSON.stringify({ force_with_warnings: forceWithWarnings }),
    }),

  rejectCurriculumVersion: (versionId: string) =>
    apiClient<AdminCurriculumVersion>(`/api/admin/curriculum/versions/${encodeURIComponent(versionId)}/reject`, {
      method: "POST",
    }),

  deleteCurriculumVersion: (versionId: string) =>
    apiClient<void>(`/api/admin/curriculum/versions/${encodeURIComponent(versionId)}`, {
      method: "DELETE",
    }),

  downloadOriginalCurriculum: async (versionId: string, filename: string): Promise<void> => {
    const response = await fetch(
      buildApiUrl(`/api/admin/curriculum/versions/${encodeURIComponent(versionId)}/download`),
      { headers: authHeaders() }
    );
    handleUnauthorized(response.status);
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new ApiError(describeError(errorData, response.status), response.status, errorData);
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },
};
