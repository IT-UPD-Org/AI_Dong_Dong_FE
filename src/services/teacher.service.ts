import { ApiError, apiClient } from "../api/client";
import type { User } from "../api/types";
import teacherClassesJson from "../data/teacher-classes.json";
import type {
  ManagedClass,
  ResolvedTeacherProfile,
  TeacherAdvisorRole,
  TeacherClassesConfig,
  TeacherConfigRecord,
} from "../types/teacher";

const ROLE_LABELS: Record<TeacherAdvisorRole, string> = {
  homeroom_teacher: "Giảng viên chủ nhiệm / Cố vấn học tập",
  academic_advisor: "Cố vấn học tập",
  homeroom_and_advisor: "Giảng viên chủ nhiệm / Cố vấn học tập",
};

interface BackendTeacherClassesResponse {
  teacher_id: string;
  email: string;
  name?: string;
  role: TeacherAdvisorRole;
  classes: ManagedClass[];
}

export interface ITeacherService {
  getAllConfiguredTeachers(): TeacherConfigRecord[];
  resolveCurrentTeacher(
    user: Pick<User, "id" | "email" | "display_name" | "role"> | null | undefined,
  ): Promise<ResolvedTeacherProfile>;
}

function getConfig(): TeacherClassesConfig {
  return teacherClassesJson as TeacherClassesConfig;
}

export function formatTeacherRoleLabel(role: TeacherAdvisorRole): string {
  return ROLE_LABELS[role] ?? "Giảng viên chủ nhiệm / Cố vấn học tập";
}

function isBackendEnabled(): boolean {
  return import.meta.env.VITE_TEACHER_ACADEMIC_API_READY === "true";
}

/**
 * Resolves the logged-in teacher and assigned classes.
 * - Uses Backend `GET /api/teacher/me/classes` when connected.
 * - Falls back to temporary class assignment config `src/data/teacher-classes.json`
 *   while ALWAYS prioritizing the logged-in account's `display_name`.
 */
class TeacherService implements ITeacherService {
  getAllConfiguredTeachers(): TeacherConfigRecord[] {
    return getConfig().teachers ?? [];
  }

  async resolveCurrentTeacher(
    user: Pick<User, "id" | "email" | "display_name" | "role"> | null | undefined,
  ): Promise<ResolvedTeacherProfile> {
    if (isBackendEnabled()) {
      try {
        const remote = await apiClient<BackendTeacherClassesResponse>(
          "/api/teacher/me/classes",
        );
        return {
          teacher_id: remote.teacher_id,
          email: user?.email || remote.email,
          display_name:
            user?.display_name?.trim() || remote.name || user?.email || "Giảng viên",
          role: remote.role,
          role_label: formatTeacherRoleLabel(remote.role),
          classes: remote.classes.filter((c) => c.status === "active"),
          assignment_source: "email_match",
        };
      } catch (err) {
        if (!(err instanceof ApiError && (err.status === 404 || err.status === 501))) {
          throw err;
        }
        // Gracefully fall through to temporary teacher-classes.json config
      }
    }

    const teachers = this.getAllConfiguredTeachers();
    const normalizedEmail = user?.email?.trim().toLowerCase() ?? "";

    const exactMatch = normalizedEmail
      ? teachers.find((t) => t.email.trim().toLowerCase() === normalizedEmail)
      : undefined;

    if (exactMatch) {
      const displayName =
        user?.display_name?.trim() || exactMatch.name || user?.email || "Giảng viên";
      return {
        teacher_id: exactMatch.teacher_id,
        email: user?.email || exactMatch.email,
        display_name: displayName,
        role: exactMatch.role,
        role_label: formatTeacherRoleLabel(exactMatch.role),
        classes: exactMatch.classes.filter((c) => c.status === "active"),
        assignment_source: "email_match",
      };
    }

    const allowConfigFallback = import.meta.env.DEV || user?.role === "admin";
    const fallbackTeacher = allowConfigFallback ? teachers[0] : undefined;

    if (fallbackTeacher) {
      const displayName =
        user?.display_name?.trim() ||
        (import.meta.env.DEV ? fallbackTeacher.name : user?.email || "Giảng viên");
      return {
        teacher_id: fallbackTeacher.teacher_id,
        email: user?.email || fallbackTeacher.email,
        display_name: displayName,
        role: fallbackTeacher.role,
        role_label: formatTeacherRoleLabel(fallbackTeacher.role),
        classes: fallbackTeacher.classes.filter((c) => c.status === "active"),
        assignment_source: "dev_config_fallback",
      };
    }

    return {
      teacher_id: user?.id ?? "UNASSIGNED",
      email: user?.email ?? "",
      display_name: user?.display_name?.trim() || user?.email || "Giảng viên",
      role: "homeroom_teacher",
      role_label: formatTeacherRoleLabel("homeroom_teacher"),
      classes: [],
      assignment_source: "unassigned",
    };
  }
}

export const teacherService: ITeacherService = new TeacherService();
