import { ApiError, apiClient } from "../api/client";
import type { ServiceResult } from "../types/academic-analytics";
import type {
  StudentDetailResponse,
  StudentListQuery,
  StudentListResponse,
} from "../types/student";

export interface ServiceRequestOptions {
  signal?: AbortSignal;
}

export interface IStudentService {
  listStudentsByClass(
    query: StudentListQuery,
    options?: ServiceRequestOptions,
  ): Promise<ServiceResult<StudentListResponse>>;
  getStudentDetail(
    classId: string,
    studentId: string,
    options?: ServiceRequestOptions,
  ): Promise<ServiceResult<StudentDetailResponse>>;
}

function isBackendEnabled(): boolean {
  return import.meta.env.VITE_TEACHER_ACADEMIC_API_READY === "true";
}

function isNotImplementedError(err: unknown): boolean {
  return err instanceof ApiError && (err.status === 404 || err.status === 501);
}

/**
 * Student domain service prepared for University SIS / Academic API integration.
 * Contains zero mock data; cleanly reports `"not_connected"` until the Backend endpoints
 * defined in `docs/backend-requirements/student-academic-analytics.md` are deployed.
 */
export class HttpStudentService implements IStudentService {
  constructor(private readonly isEnabled: () => boolean = isBackendEnabled) {}

  async listStudentsByClass(
    query: StudentListQuery,
    options?: ServiceRequestOptions,
  ): Promise<ServiceResult<StudentListResponse>> {
    const endpoint = `/api/teacher/classes/${encodeURIComponent(query.class_id)}/students`;
    if (!this.isEnabled()) {
      return {
        status: "not_connected",
        endpoint,
        message:
          "Thông tin sinh viên sẽ được đồng bộ từ hệ thống quản lý đào tạo của Nhà trường.",
      };
    }

    const sp = new URLSearchParams();
    if (query.q?.trim()) sp.set("q", query.q.trim());
    if (query.status) sp.set("status", query.status);
    if (query.start_date) sp.set("start_date", query.start_date);
    if (query.end_date) sp.set("end_date", query.end_date);
    sp.set("page", String(query.page ?? 1));
    sp.set("limit", String(query.limit ?? 50));

    try {
      const data = await apiClient<StudentListResponse>(
        `${endpoint}?${sp.toString()}`,
        { signal: options?.signal },
      );
      if (data.items.length === 0 && data.total === 0) {
        return {
          status: "empty",
          message: "Chưa có dữ liệu sinh viên trong lớp này.",
        };
      }
      return { status: "ready", data };
    } catch (err) {
      if (isNotImplementedError(err)) {
        return {
          status: "not_connected",
          endpoint,
          message:
            "API danh sách sinh viên theo lớp chưa được kích hoạt trên máy chủ.",
        };
      }
      throw err;
    }
  }

  async getStudentDetail(
    classId: string,
    studentId: string,
    options?: ServiceRequestOptions,
  ): Promise<ServiceResult<StudentDetailResponse>> {
    const endpoint = `/api/teacher/classes/${encodeURIComponent(classId)}/students/${encodeURIComponent(studentId)}`;
    if (!this.isEnabled()) {
      return {
        status: "not_connected",
        endpoint,
        message: "API chi tiết hồ sơ sinh viên chưa được kết nối.",
      };
    }

    try {
      const data = await apiClient<StudentDetailResponse>(endpoint, {
        signal: options?.signal,
      });
      return { status: "ready", data };
    } catch (err) {
      if (isNotImplementedError(err)) {
        return {
          status: "not_connected",
          endpoint,
          message: "API chi tiết sinh viên chưa được kích hoạt trên máy chủ.",
        };
      }
      throw err;
    }
  }
}

export const studentService: IStudentService = new HttpStudentService();
