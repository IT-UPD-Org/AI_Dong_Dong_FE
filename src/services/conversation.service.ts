import { apiClient } from "../api/client";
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
  /** Summary only: the endpoint never returns original messages. */
  getConversationDetail(
    conversationId: string,
    period: AnalysisPeriod,
    options?: ServiceRequestOptions,
  ): Promise<ServiceResult<ConversationDetail>>;
}

/** Backend maximum per page. */
export const CONVERSATION_PAGE_LIMIT = 200;
/** Safety cap (a 31-day period must stay far below this); beyond it we fail loudly instead of truncating. */
export const CONVERSATION_MAX_PAGES = 50;

function periodQuery(period: AnalysisPeriod, page: number): URLSearchParams {
  return new URLSearchParams({
    period_type: period.type,
    start_date: period.start_date,
    end_date: period.end_date,
    page: String(page),
    limit: String(CONVERSATION_PAGE_LIMIT),
  });
}

/**
 * Collect every page (1..total) of a server-filtered conversation list.
 * Aborting the signal stops the loop. The result is never silently cut short: if the
 * server reports more rows than the page cap allows, an error is thrown.
 */
async function fetchAllConversationPages(
  endpoint: string,
  period: AnalysisPeriod,
  options?: ServiceRequestOptions,
): Promise<PageResponse<ConversationSummaryItem>> {
  const seen = new Map<string, ConversationSummaryItem>();
  let total = 0;

  for (let page = 1; page <= CONVERSATION_MAX_PAGES; page += 1) {
    if (options?.signal?.aborted) {
      throw new DOMException("The operation was aborted.", "AbortError");
    }
    const data = await apiClient<PageResponse<ConversationSummaryItem>>(
      `${endpoint}?${periodQuery(period, page).toString()}`,
      { signal: options?.signal },
    );
    total = data.total;
    for (const item of data.items) seen.set(item.conversation_id, item);
    // Stop when everything has arrived or the server has no more rows for this page.
    if (data.items.length === 0 || page * CONVERSATION_PAGE_LIMIT >= total) {
      return { items: [...seen.values()], total };
    }
  }

  throw new Error(
    "Có quá nhiều hội thoại trong khoảng thời gian này để hiển thị đầy đủ. Vui lòng chọn khoảng thời gian ngắn hơn.",
  );
}

/**
 * Conversation domain service for teacher/advisor class-scoped, summary-only retrieval.
 * Class ownership and date filtering are done by the backend. Real errors are thrown;
 * there is no mock or local fallback.
 */
export class HttpConversationService implements IConversationService {
  async listClassConversations(
    classId: string,
    period: AnalysisPeriod,
    options?: ServiceRequestOptions,
  ): Promise<ServiceResult<PageResponse<ConversationSummaryItem>>> {
    const endpoint = `/api/teacher/classes/${encodeURIComponent(classId)}/conversations`;
    const data = await fetchAllConversationPages(endpoint, period, options);
    if (data.items.length === 0) {
      return {
        status: "empty",
        message: "Chưa có dữ liệu hội thoại trong khoảng thời gian này.",
      };
    }
    return { status: "ready", data };
  }

  async listStudentConversations(
    classId: string,
    studentId: string,
    period: AnalysisPeriod,
    options?: ServiceRequestOptions,
  ): Promise<ServiceResult<PageResponse<ConversationSummaryItem>>> {
    const endpoint = `/api/teacher/classes/${encodeURIComponent(classId)}/students/${encodeURIComponent(studentId)}/conversations`;
    const data = await fetchAllConversationPages(endpoint, period, options);
    if (data.items.length === 0) {
      return {
        status: "empty",
        message: "Chưa có dữ liệu hội thoại trong khoảng thời gian này.",
      };
    }
    return { status: "ready", data };
  }

  async getConversationDetail(
    conversationId: string,
    period: AnalysisPeriod,
    options?: ServiceRequestOptions,
  ): Promise<ServiceResult<ConversationDetail>> {
    const sp = new URLSearchParams({
      start_date: period.start_date,
      end_date: period.end_date,
    });
    const data = await apiClient<ConversationDetail>(
      `/api/teacher/conversations/${encodeURIComponent(conversationId)}?${sp.toString()}`,
      { signal: options?.signal },
    );
    return { status: "ready", data };
  }
}

export const conversationService: IConversationService =
  new HttpConversationService();
