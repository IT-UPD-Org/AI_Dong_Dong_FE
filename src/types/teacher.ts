export type TeacherAdvisorRole =
  | "homeroom_teacher"
  | "academic_advisor"
  | "homeroom_and_advisor";

export type ManagedClassStatus = "active" | "archived";

export interface ManagedClass {
  class_id: string;
  class_name: string;
  academic_year: string;
  major: string;
  student_count: number;
  status: ManagedClassStatus;
}

export interface TeacherConfigRecord {
  teacher_id: string;
  email: string;
  name: string;
  role: TeacherAdvisorRole;
  classes: ManagedClass[];
}

export interface TeacherClassesConfig {
  teachers: TeacherConfigRecord[];
}

/**
 * Resolved runtime profile for the currently logged-in teacher/advisor.
 * Name always comes from the authenticated user account when available.
 */
export interface ResolvedTeacherProfile {
  teacher_id: string;
  email: string;
  /** Display name resolved from authenticated account (never hardcoded in UI). */
  display_name: string;
  role: TeacherAdvisorRole;
  role_label: string;
  classes: ManagedClass[];
  /** Indicates how the class assignment was resolved (exact email vs config fallback). */
  assignment_source: "email_match" | "dev_config_fallback" | "unassigned";
}
