import { apiClient } from './client';
import type { PageResponse } from './pagination';
import type { ManagedClassStatus, TeacherAdvisorRole } from '../types/teacher';

/** `GET /api/admin/teacher-classes` pages by 20; the roster pages by 50. */
export const TEACHER_CLASS_PAGE_SIZE = 20;
export const CLASS_ROSTER_PAGE_SIZE = 50;

/** CSV limits enforced by the backend; checked here only to give a faster message. */
export const ROSTER_CSV_MAX_BYTES = 1024 * 1024;

export interface AdminTeacherClass {
  class_id: string;
  class_name: string;
  academic_year: string;
  major: string;
  student_count?: number;
  status: ManagedClassStatus;
}

/** Fields an admin can set when creating a class. */
export interface AdminTeacherClassInput {
  class_id: string;
  class_name: string;
  academic_year: string;
  major: string;
  status: ManagedClassStatus;
}

/** Same as the create input, without the fixed `class_id`. */
export type AdminTeacherClassChanges = Omit<AdminTeacherClassInput, 'class_id'>;

export interface TeacherClassAssignment {
  teacher_user_id: string;
  role: TeacherAdvisorRole;
  active: boolean;
}

export interface ClassRosterStudent {
  id: string;
  student_code: string;
  full_name: string;
  email: string;
  class_id: string;
  status: 'active' | 'inactive';
  /** Linked login account, or null while the student has not signed in. */
  user_id: string | null;
}

export interface RosterImportError {
  row: number;
  message: string;
}

export interface RosterImportResult {
  added: string[];
  updated: string[];
  invalid: RosterImportError[];
}

function classPath(classId: string): string {
  return `/api/admin/teacher-classes/${encodeURIComponent(classId)}`;
}

export const teacherClassesApi = {
  list(page = 1, limit = TEACHER_CLASS_PAGE_SIZE): Promise<PageResponse<AdminTeacherClass>> {
    return apiClient<PageResponse<AdminTeacherClass>>(
      `/api/admin/teacher-classes?page=${page}&limit=${limit}`,
    );
  },

  create(input: AdminTeacherClassInput): Promise<AdminTeacherClass> {
    return apiClient<AdminTeacherClass>('/api/admin/teacher-classes', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  update(classId: string, changes: AdminTeacherClassChanges): Promise<AdminTeacherClass> {
    return apiClient<AdminTeacherClass>(classPath(classId), {
      method: 'PATCH',
      body: JSON.stringify(changes),
    });
  },

  /** The backend returns a plain list (not `{items}`) for this endpoint. */
  async getAssignments(classId: string): Promise<TeacherClassAssignment[]> {
    const rows = await apiClient<TeacherClassAssignment[]>(`${classPath(classId)}/assignments`);
    return rows.map((item) => ({ ...item, teacher_user_id: String(item.teacher_user_id) }));
  },

  /** Add, change or deactivate one teacher's assignment (`active: false` removes access). */
  saveAssignment(classId: string, assignment: TeacherClassAssignment): Promise<TeacherClassAssignment> {
    return apiClient<TeacherClassAssignment>(`${classPath(classId)}/assignments`, {
      method: 'PUT',
      body: JSON.stringify(assignment),
    });
  },

  listStudents(
    classId: string,
    page = 1,
    limit = CLASS_ROSTER_PAGE_SIZE,
  ): Promise<PageResponse<ClassRosterStudent>> {
    return apiClient<PageResponse<ClassRosterStudent>>(
      `${classPath(classId)}/students?page=${page}&limit=${limit}`,
    );
  },

  /** CSV columns: student_code, full_name, email. Does not approve accounts or change roles. */
  importStudents(classId: string, file: File): Promise<RosterImportResult> {
    const form = new FormData();
    form.append('file', file);
    return apiClient<RosterImportResult>(`${classPath(classId)}/students/import`, {
      method: 'POST',
      body: form,
    });
  },
};
