export type TimetableRoleGroup =
  | "PDlearner"
  | "PDteacher"
  | "PDaccountant"
  | "PDheadleader"
  | "Admin";

export interface TimetablePermissions {
  can_view_overview: boolean;
  can_view_classes: boolean;
  can_view_lecturers: boolean;
  can_view_lecturer_phone: boolean;
  can_view_rooms: boolean;
  can_view_exams: boolean;
  can_view_exam_student_count: boolean;
  can_view_changes: boolean;
  can_view_sources: boolean;
  can_view_sync_logs: boolean;
  can_approve_sync: boolean;
  can_use_ai_timetable_query: boolean;
}

export type TimetablePermissionKey = keyof TimetablePermissions;

export interface TimetableCampusOption {
  code: string;
  name: string;
  aliases: string[];
}

export interface TimetableCapabilitiesResponse {
  user_role: TimetableRoleGroup | string;
  permissions: TimetablePermissions;
  default_campus: string;
  available_campuses: TimetableCampusOption[];
}

export const EMPTY_TIMETABLE_PERMISSIONS: TimetablePermissions = {
  can_view_overview: false,
  can_view_classes: false,
  can_view_lecturers: false,
  can_view_lecturer_phone: false,
  can_view_rooms: false,
  can_view_exams: false,
  can_view_exam_student_count: false,
  can_view_changes: false,
  can_view_sources: false,
  can_view_sync_logs: false,
  can_approve_sync: false,
  can_use_ai_timetable_query: false,
};
