import { apiClient } from "../api/client";
import type { User } from "../api/types";
import type {
  ResolvedTeacherProfile,
  TeacherAdvisorRole,
  TeacherClassesResponse,
} from "../types/teacher";
import type { ServiceRequestOptions } from "./student.service";

const ROLE_LABELS: Record<TeacherAdvisorRole, string> = {
  homeroom_teacher: "Giảng viên chủ nhiệm",
  academic_advisor: "Cố vấn học tập",
  homeroom_and_advisor: "Giảng viên chủ nhiệm / Cố vấn học tập",
};

export interface ITeacherService {
  resolveCurrentTeacher(
    user: Pick<User, "id" | "email" | "display_name" | "role"> | null | undefined,
    options?: ServiceRequestOptions,
  ): Promise<ResolvedTeacherProfile>;
}

export function formatTeacherRoleLabel(role: TeacherAdvisorRole): string {
  return ROLE_LABELS[role] ?? ROLE_LABELS.homeroom_and_advisor;
}

/**
 * Resolves the logged-in teacher and assigned classes from `GET /api/teacher/me/classes`.
 * The backend is the only source of class assignments: real errors (403, 5xx, network)
 * are thrown to the caller; there is no local config or mock fallback.
 */
class TeacherService implements ITeacherService {
  async resolveCurrentTeacher(
    user: Pick<User, "id" | "email" | "display_name" | "role"> | null | undefined,
    options?: ServiceRequestOptions,
  ): Promise<ResolvedTeacherProfile> {
    const remote = await apiClient<TeacherClassesResponse>(
      "/api/teacher/me/classes",
      { signal: options?.signal },
    );
    return {
      teacher_id: remote.teacher_id,
      email: user?.email || remote.email,
      display_name:
        user?.display_name?.trim() || remote.name || user?.email || "Giảng viên",
      role: remote.role,
      role_label: formatTeacherRoleLabel(remote.role),
      classes: (remote.classes ?? []).filter((c) => c.status === "active"),
    };
  }
}

export const teacherService: ITeacherService = new TeacherService();
