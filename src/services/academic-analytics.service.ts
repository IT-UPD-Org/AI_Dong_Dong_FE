import { ApiError, apiClient } from "../api/client";
import type {
  ConversationAnalysisRequest,
  ConversationAnalysisResponse,
  NarrativeAnalysisRequest,
  NarrativeAnalysisResponse,
  ServiceResult,
} from "../types/academic-analytics";
import type { ServiceRequestOptions } from "./student.service";

export interface IAcademicAnalyticsService {
  /**
   * Mode A — Structured Conversation Analysis:
   * Clusters student conversations by topic, counts distinct students (N),
   * evaluates resolution status (x/N), and returns linked conversation IDs.
   */
  analyzeConversations(
    request: ConversationAnalysisRequest,
    options?: ServiceRequestOptions,
  ): Promise<ServiceResult<ConversationAnalysisResponse>>;

  /**
   * Mode B — Natural-Language Narrative Analysis:
   * Synthesizes class interactions into an editorial AI-generated text report
   * with overview, key issues, attention points, and advisor recommendations.
   */
  generateNarrativeReport(
    request: NarrativeAnalysisRequest,
    options?: ServiceRequestOptions,
  ): Promise<ServiceResult<NarrativeAnalysisResponse>>;
}

function isBackendEnabled(): boolean {
  return import.meta.env.VITE_TEACHER_ACADEMIC_API_READY === "true";
}

function isNotImplementedError(err: unknown): boolean {
  return err instanceof ApiError && (err.status === 404 || err.status === 501);
}

/**
 * Dual-mode AI Academic Analytics service.
 * Strictly separates Mode A (Conversation Issue Analysis) and Mode B (Narrative Report).
 * Contains zero mock data and never fabricates AI outputs when Backend is unavailable.
 */
export class HttpAcademicAnalyticsService implements IAcademicAnalyticsService {
  constructor(private readonly isEnabled: () => boolean = isBackendEnabled) {}

  async analyzeConversations(
    request: ConversationAnalysisRequest,
    options?: ServiceRequestOptions,
  ): Promise<ServiceResult<ConversationAnalysisResponse>> {
    const endpoint = `/api/teacher/classes/${encodeURIComponent(request.class_id)}/analysis/conversations`;
    if (!this.isEnabled()) {
      return {
        status: "not_connected",
        endpoint,
        message:
          "API phân tích hội thoại AI chưa được kết nối. Vui lòng hoàn thiện tích hợp Backend để chạy phân tích từ dữ liệu thực tế.",
      };
    }

    try {
      const data = await apiClient<ConversationAnalysisResponse>(endpoint, {
        method: "POST",
        body: JSON.stringify({ period: request.period }),
        signal: options?.signal,
      });

      if (data.students_with_conversations === 0 || data.issues.length === 0) {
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
          message: "API phân tích hội thoại AI chưa được kích hoạt trên máy chủ.",
        };
      }
      throw err;
    }
  }

  async generateNarrativeReport(
    request: NarrativeAnalysisRequest,
    options?: ServiceRequestOptions,
  ): Promise<ServiceResult<NarrativeAnalysisResponse>> {
    const endpoint = `/api/teacher/classes/${encodeURIComponent(request.class_id)}/analysis/narrative`;
    if (!this.isEnabled()) {
      return {
        status: "not_connected",
        endpoint,
        message:
          "API tạo bản phân tích bằng lời chưa được kết nối. Vui lòng hoàn thiện tích hợp Backend để sinh nhận định từ dữ liệu thực tế.",
      };
    }

    try {
      const data = await apiClient<NarrativeAnalysisResponse>(endpoint, {
        method: "POST",
        body: JSON.stringify({ period: request.period }),
        signal: options?.signal,
      });

      if (
        data.metadata.students_with_conversations === 0 ||
        (!data.narrative_text?.trim() && (!data.sections || data.sections.length === 0))
      ) {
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
          message: "API tạo bản phân tích bằng lời chưa được kích hoạt trên máy chủ.",
        };
      }
      throw err;
    }
  }
}

export const academicAnalyticsService: IAcademicAnalyticsService =
  new HttpAcademicAnalyticsService();
