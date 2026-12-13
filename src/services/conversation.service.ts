import { ApiError, apiClient } from "../api/client";
import type { PageResponse } from "../api/pagination";
import type { AnalysisPeriod, ServiceResult } from "../types/academic-analytics";
import type {
  ConversationDetail,
  ConversationSummaryItem,
} from "../types/student";
import type { ServiceRequestOptions } from "./student.service";

export interface IConversationService {
  listClassConversations(
    classId: string,
    period: AnalysisPeriod,
    options?: ServiceRequestOptions,
  ): Promise<ServiceResult<PageResponse<ConversationSummaryItem>>>;
  listStudentConversations(
    classId: string,
    studentId: string,
    period: AnalysisPeriod,
    options?: ServiceRequestOptions,
  ): Promise<ServiceResult<PageResponse<ConversationSummaryItem>>>;
  getConversationDetail(
    conversationId: string,
    options?: ServiceRequestOptions,
  ): Promise<ServiceResult<ConversationDetail>>;
}

function isBackendEnabled(): boolean {
  return import.meta.env.VITE_TEACHER_ACADEMIC_API_READY === "true";
}

function isNotImplementedError(err: unknown): boolean {
  return err instanceof ApiError && (err.status === 404 || err.status === 501);
}

/**
 * Conversation domain service dedicated to teacher/advisor class-scoped chat retrieval.
 * Filtering by class ownership and time range is delegated strictly to Backend APIs.
 * Contains zero mock data.
 */
export class HttpConversationService implements IConversationService {
  constructor(private readonly isEnabled: () => boolean = isBackendEnabled) {}

  async listClassConversations(
    classId: string,
    period: AnalysisPeriod,
    options?: ServiceRequestOptions,
  ): Promise<ServiceResult<PageResponse<ConversationSummaryItem>>> {
    const endpoint = `/api/teacher/classes/${encodeURIComponent(classId)}/conversations`;
    if (!this.isEnabled()) {
      return {
        status: "not_connected",
        endpoint,
        message: "API lịch sử hội thoại theo lớp chưa được kết nối.",
      };
    }

    const sp = new URLSearchParams({
      period_type: period.type,
      start_date: period.start_date,
      end_date: period.end_date,
    });

    try {
      const data = await apiClient<PageResponse<ConversationSummaryItem>>(
        `${endpoint}?${sp.toString()}`,
        { signal: options?.signal },
      );
      if (data.items.length === 0) {
        return {
          status: "empty",
          message: "Chưa có dữ liệu hội thoại trong khoảng thời gian này.",
        };
      }
      return { status: "ready", data };
    } catch (err) {
      if (isNotImplementedError(err)) {
        return {
          status: "not_connected",
          endpoint,
          message: "API lịch sử hội thoại theo lớp chưa được kích hoạt trên máy chủ.",
        };
      }
      throw err;
    }
  }

  async listStudentConversations(
    classId: string,
    studentId: string,
    period: AnalysisPeriod,
    options?: ServiceRequestOptions,
  ): Promise<ServiceResult<PageResponse<ConversationSummaryItem>>> {
    const endpoint = `/api/teacher/classes/${encodeURIComponent(classId)}/students/${encodeURIComponent(studentId)}/conversations`;
    if (!this.isEnabled()) {
      return {
        status: "not_connected",
        endpoint,
        message: "API lịch sử hội thoại sinh viên chưa được kết nối.",
      };
    }

    const sp = new URLSearchParams({
      period_type: period.type,
      start_date: period.start_date,
      end_date: period.end_date,
    });

    try {
      const data = await apiClient<PageResponse<ConversationSummaryItem>>(
        `${endpoint}?${sp.toString()}`,
        { signal: options?.signal },
      );
      if (data.items.length === 0) {
        return {
          status: "empty",
          message: "Chưa có dữ liệu hội thoại trong khoảng thời gian này.",
        };
      }
      return { status: "ready", data };
    } catch (err) {
      if (isNotImplementedError(err)) {
        return {
          status: "not_connected",
          endpoint,
          message: "API lịch sử hội thoại sinh viên chưa được kích hoạt trên máy chủ.",
        };
      }
      throw err;
    }
  }

  async getConversationDetail(
    conversationId: string,
    options?: ServiceRequestOptions,
  ): Promise<ServiceResult<ConversationDetail>> {
    const endpoint = `/api/teacher/conversations/${encodeURIComponent(conversationId)}`;
    if (!this.isEnabled()) {
      return {
        status: "not_connected",
        endpoint,
        message: "API xem chi tiết nội dung hội thoại chưa được kết nối.",
      };
    }

    try {
      const data = await apiClient<ConversationDetail>(endpoint, {
        signal: options?.signal,
      });
      return { status: "ready", data };
    } catch (err) {
      if (isNotImplementedError(err)) {
        return {
          status: "not_connected",
          endpoint,
          message: "API chi tiết hội thoại chưa được kích hoạt trên máy chủ.",
        };
      }
      throw err;
    }
  }
}

export const conversationService: IConversationService =
  new HttpConversationService();
