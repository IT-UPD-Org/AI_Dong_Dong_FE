import { apiClient } from "../api/client";
import type { AnalysisPeriod, ServiceResult } from "../types/academic-analytics";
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
  /** `period` keeps the count and conversation IDs on the same dates as the student list. */
  getStudentDetail(
    classId: string,
    studentId: string,
    period: AnalysisPeriod,
    options?: ServiceRequestOptions,
  ): Promise<ServiceResult<StudentDetailResponse>>;
}

/**
 * Student domain service for `/api/teacher/classes/{class_id}/students`.
 * The server checks class assignment (403 when not assigned). Every error, including
 * 403/404/5xx, is thrown to the caller; there is no mock or local fallback.
 */
export class HttpStudentService implements IStudentService {
  async listStudentsByClass(
    query: StudentListQuery,
    options?: ServiceRequestOptions,
  ): Promise<ServiceResult<StudentListResponse>> {
    const endpoint = `/api/teacher/classes/${encodeURIComponent(query.class_id)}/students`;

    const sp = new URLSearchParams();
    if (query.q?.trim()) sp.set("q", query.q.trim());
    if (query.status) sp.set("status", query.status);
    if (query.start_date) sp.set("start_date", query.start_date);
    if (query.end_date) sp.set("end_date", query.end_date);
    sp.set("page", String(query.page ?? 1));
    sp.set("limit", String(query.limit ?? 50));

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
  }

  async getStudentDetail(
    classId: string,
    studentId: string,
    period: AnalysisPeriod,
    options?: ServiceRequestOptions,
  ): Promise<ServiceResult<StudentDetailResponse>> {
    const endpoint = `/api/teacher/classes/${encodeURIComponent(classId)}/students/${encodeURIComponent(studentId)}`;
    const sp = new URLSearchParams({
      start_date: period.start_date,
      end_date: period.end_date,
    });
    const data = await apiClient<StudentDetailResponse>(
      `${endpoint}?${sp.toString()}`,
      { signal: options?.signal },
    );
    return { status: "ready", data };
  }
}

export const studentService: IStudentService = new HttpStudentService();
