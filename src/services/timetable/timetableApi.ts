import { ApiError, fetchApi } from "../../api/client";
import type {
  AcademicTerm,
  AcademicTermPayload,
  Campus,
  CampusTimetableAvailability,
  GmailConfigUpdatePayload,
  GmailConnectInitResponse,
  GmailIntegrationConfig,
  GmailSyncResult,
  TimetableApiResult,
  TimetableOverviewData,
  TimetablePdfItem,
  TimetablePeriodRule,
  TimetableRetentionConfirmResult,
  TimetableRetentionPreview,
  TimetableRulesPayload,
  TimetableStatus,
  TimetableWeek,
  TimetableWeekFilter,
} from "./timetableTypes";

export interface TimetableRequestOptions {
  signal?: AbortSignal;
}

export interface ITimetableApi {
  // Chat Welcome Screen endpoints
  getStatus(options?: TimetableRequestOptions): Promise<TimetableApiResult<TimetableStatus>>;
  markTimetableSeen(options?: TimetableRequestOptions): Promise<TimetableApiResult<{ marked: boolean }>>;
  getCampuses(options?: TimetableRequestOptions): Promise<TimetableApiResult<Campus[]>>;
  checkCampusTimetable(
    campusId: string,
    options?: TimetableRequestOptions,
  ): Promise<TimetableApiResult<CampusTimetableAvailability>>;

  // Admin Timetable Overview & Gmail Integration
  getOverview(options?: TimetableRequestOptions): Promise<TimetableApiResult<TimetableOverviewData>>;
  getGmailConfig(options?: TimetableRequestOptions): Promise<TimetableApiResult<GmailIntegrationConfig>>;
  updateGmailConfig(
    payload: GmailConfigUpdatePayload,
    options?: TimetableRequestOptions,
  ): Promise<TimetableApiResult<GmailIntegrationConfig>>;
  requestGmailConnect(
    options?: TimetableRequestOptions,
  ): Promise<TimetableApiResult<GmailConnectInitResponse>>;
  disconnectGmail(
    options?: TimetableRequestOptions,
  ): Promise<TimetableApiResult<GmailIntegrationConfig>>;
  syncGmailNow(options?: TimetableRequestOptions): Promise<TimetableApiResult<GmailSyncResult>>;

  // Admin Academic Term Management
  listTerms(options?: TimetableRequestOptions): Promise<TimetableApiResult<AcademicTerm[]>>;
  createTerm(
    payload: AcademicTermPayload,
    options?: TimetableRequestOptions,
  ): Promise<TimetableApiResult<AcademicTerm>>;
  updateTerm(
    termId: string,
    payload: Partial<AcademicTermPayload>,
    options?: TimetableRequestOptions,
  ): Promise<TimetableApiResult<AcademicTerm>>;
  setActiveTerm(
    termId: string,
    options?: TimetableRequestOptions,
  ): Promise<TimetableApiResult<AcademicTerm>>;

  // Admin Weekly Timetable Archive
  listWeeks(
    filter?: TimetableWeekFilter,
    options?: TimetableRequestOptions,
  ): Promise<TimetableApiResult<TimetableWeek[]>>;
  getWeekPdfs(
    weekId: string,
    options?: TimetableRequestOptions,
  ): Promise<TimetableApiResult<TimetablePdfItem[]>>;

  // Admin Period / Session Rules
  listPeriodRules(
    options?: TimetableRequestOptions,
  ): Promise<TimetableApiResult<TimetablePeriodRule[]>>;
  savePeriodRules(
    payload: TimetableRulesPayload,
    options?: TimetableRequestOptions,
  ): Promise<TimetableApiResult<TimetablePeriodRule[]>>;

  // Admin Retention Policy (Preview + Explicit Confirm; Backend-authoritative)
  previewRetention(
    termId?: string,
    options?: TimetableRequestOptions,
  ): Promise<TimetableApiResult<TimetableRetentionPreview>>;
  executeRetention(
    termId: string,
    previewToken?: string,
    options?: TimetableRequestOptions,
  ): Promise<TimetableApiResult<TimetableRetentionConfirmResult>>;
}

const TIMETABLE_ENDPOINTS = {
  status: "/api/timetable/status",
  markSeen: "/api/timetable/status/seen",
  campuses: "/api/timetable/campuses",
  campusAvailability: (campusId: string) =>
    `/api/timetable/campuses/${encodeURIComponent(campusId)}/availability`,
  adminOverview: "/api/admin/timetable/overview",
  adminGmail: "/api/admin/timetable/gmail",
  adminGmailConnect: "/api/admin/timetable/gmail/connect",
  adminGmailDisconnect: "/api/admin/timetable/gmail/disconnect",
  adminGmailSync: "/api/admin/timetable/gmail/sync",
  adminTerms: "/api/admin/timetable/terms",
  adminTerm: (termId: string) => `/api/admin/timetable/terms/${encodeURIComponent(termId)}`,
  adminTermActivate: (termId: string) =>
    `/api/admin/timetable/terms/${encodeURIComponent(termId)}/activate`,
  adminWeeks: "/api/admin/timetable/weeks",
  adminWeekPdfs: (weekId: string) =>
    `/api/admin/timetable/weeks/${encodeURIComponent(weekId)}/pdfs`,
  adminRules: "/api/admin/timetable/rules",
  adminRetentionPreview: "/api/admin/timetable/retention/preview",
  adminRetentionExecute: "/api/admin/timetable/retention/execute",
} as const;

function isTimetableBackendEnabled(): boolean {
  return import.meta.env.VITE_TIMETABLE_API_READY === "true";
}

function isNotImplemented(err: unknown): boolean {
  return err instanceof ApiError && (err.status === 404 || err.status === 501);
}

function isUnavailable(err: unknown): boolean {
  return err instanceof ApiError && err.status === 503;
}

async function parseJson<T>(response: Response): Promise<T> {
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

/**
 * Production HTTP adapter for University Timetable & Chat Quick Action APIs.
 *
 * Uses the project's shared `fetchApi` client (`src/api/client.ts`).
 * When `VITE_TIMETABLE_API_READY` is not `"true"`, returns honest `"not_configured"`
 * envelopes instead of fabricating timetable schedules, Gmail connections, or fake metrics.
 */
export class HttpTimetableApi implements ITimetableApi {
  constructor(private readonly isEnabled: () => boolean = isTimetableBackendEnabled) {}

  private async requestJson<T>(
    endpoint: string,
    init: RequestInit,
    notConfiguredMessage: string,
  ): Promise<TimetableApiResult<T>> {
    if (!this.isEnabled()) {
      return {
        status: "not_configured",
        endpoint,
        message: notConfiguredMessage,
      };
    }

    try {
      const response = await fetchApi(endpoint, init);
      const data = await parseJson<T>(response);
      return { status: "ready", data };
    } catch (err) {
      if (isNotImplemented(err)) {
        return {
          status: "not_configured",
          endpoint,
          message: notConfiguredMessage,
        };
      }
      if (isUnavailable(err)) {
        return {
          status: "unavailable",
          endpoint,
          message: "Dịch vụ thời khóa biểu tạm thời không khả dụng.",
        };
      }
      throw err;
    }
  }

  async getStatus(
    options?: TimetableRequestOptions,
  ): Promise<TimetableApiResult<TimetableStatus>> {
    return this.requestJson<TimetableStatus>(
      TIMETABLE_ENDPOINTS.status,
      { method: "GET", signal: options?.signal },
      "Chức năng thời khóa biểu chưa được kết nối Backend.",
    );
  }

  async markTimetableSeen(
    options?: TimetableRequestOptions,
  ): Promise<TimetableApiResult<{ marked: boolean }>> {
    return this.requestJson<{ marked: boolean }>(
      TIMETABLE_ENDPOINTS.markSeen,
      { method: "POST", signal: options?.signal },
      "API đánh dấu đã xem thời khóa biểu chưa được kết nối.",
    );
  }

  async getCampuses(
    options?: TimetableRequestOptions,
  ): Promise<TimetableApiResult<Campus[]>> {
    const result = await this.requestJson<Campus[] | { items: Campus[] }>(
      TIMETABLE_ENDPOINTS.campuses,
      { method: "GET", signal: options?.signal },
      "Danh sách cơ sở học tập chưa được đồng bộ từ Backend.",
    );
    if (result.status !== "ready") return result;
    const items = Array.isArray(result.data) ? result.data : result.data.items;
    if (items.length === 0) {
      return { status: "empty", message: "Chưa có dữ liệu cơ sở học tập.", reason: "generic" };
    }
    return { status: "ready", data: items };
  }

  async checkCampusTimetable(
    campusId: string,
    options?: TimetableRequestOptions,
  ): Promise<TimetableApiResult<CampusTimetableAvailability>> {
    return this.requestJson<CampusTimetableAvailability>(
      TIMETABLE_ENDPOINTS.campusAvailability(campusId),
      { method: "GET", signal: options?.signal },
      "Hiện tại UAI chưa có thông tin thời khóa biểu cho cơ sở này. Vui lòng thử lại sau khi dữ liệu được cập nhật.",
    );
  }

  async getOverview(
    options?: TimetableRequestOptions,
  ): Promise<TimetableApiResult<TimetableOverviewData>> {
    return this.requestJson<TimetableOverviewData>(
      TIMETABLE_ENDPOINTS.adminOverview,
      { method: "GET", signal: options?.signal },
      "Chức năng chưa được kết nối.",
    );
  }

  async getGmailConfig(
    options?: TimetableRequestOptions,
  ): Promise<TimetableApiResult<GmailIntegrationConfig>> {
    return this.requestJson<GmailIntegrationConfig>(
      TIMETABLE_ENDPOINTS.adminGmail,
      { method: "GET", signal: options?.signal },
      "Chưa kết nối nguồn dữ liệu.",
    );
  }

  async updateGmailConfig(
    payload: GmailConfigUpdatePayload,
    options?: TimetableRequestOptions,
  ): Promise<TimetableApiResult<GmailIntegrationConfig>> {
    return this.requestJson<GmailIntegrationConfig>(
      TIMETABLE_ENDPOINTS.adminGmail,
      {
        method: "PUT",
        body: JSON.stringify(payload),
        signal: options?.signal,
      },
      "API cấu hình nguồn Gmail chưa được kết nối Backend.",
    );
  }

  async requestGmailConnect(
    options?: TimetableRequestOptions,
  ): Promise<TimetableApiResult<GmailConnectInitResponse>> {
    return this.requestJson<GmailConnectInitResponse>(
      TIMETABLE_ENDPOINTS.adminGmailConnect,
      { method: "POST", signal: options?.signal },
      "Kết nối Gmail OAuth cần Backend cung cấp endpoint xác thực.",
    );
  }

  async disconnectGmail(
    options?: TimetableRequestOptions,
  ): Promise<TimetableApiResult<GmailIntegrationConfig>> {
    return this.requestJson<GmailIntegrationConfig>(
      TIMETABLE_ENDPOINTS.adminGmailDisconnect,
      { method: "POST", signal: options?.signal },
      "API ngắt kết nối Gmail chưa được kết nối Backend.",
    );
  }

  async syncGmailNow(
    options?: TimetableRequestOptions,
  ): Promise<TimetableApiResult<GmailSyncResult>> {
    return this.requestJson<GmailSyncResult>(
      TIMETABLE_ENDPOINTS.adminGmailSync,
      { method: "POST", signal: options?.signal },
      "API đồng bộ Gmail thời khóa biểu chưa được kết nối Backend.",
    );
  }

  async listTerms(
    options?: TimetableRequestOptions,
  ): Promise<TimetableApiResult<AcademicTerm[]>> {
    const result = await this.requestJson<AcademicTerm[] | { items: AcademicTerm[] }>(
      TIMETABLE_ENDPOINTS.adminTerms,
      { method: "GET", signal: options?.signal },
      "Chưa thiết lập học kỳ.",
    );
    if (result.status !== "ready") return result;
    const items = Array.isArray(result.data) ? result.data : result.data.items;
    if (items.length === 0) {
      return {
        status: "empty",
        message: "Chưa thiết lập học kỳ.",
        reason: "no_term_configured",
      };
    }
    return { status: "ready", data: items };
  }

  async createTerm(
    payload: AcademicTermPayload,
    options?: TimetableRequestOptions,
  ): Promise<TimetableApiResult<AcademicTerm>> {
    return this.requestJson<AcademicTerm>(
      TIMETABLE_ENDPOINTS.adminTerms,
      {
        method: "POST",
        body: JSON.stringify(payload),
        signal: options?.signal,
      },
      "API tạo học kỳ chưa được kết nối Backend.",
    );
  }

  async updateTerm(
    termId: string,
    payload: Partial<AcademicTermPayload>,
    options?: TimetableRequestOptions,
  ): Promise<TimetableApiResult<AcademicTerm>> {
    return this.requestJson<AcademicTerm>(
      TIMETABLE_ENDPOINTS.adminTerm(termId),
      {
        method: "PATCH",
        body: JSON.stringify(payload),
        signal: options?.signal,
      },
      "API cập nhật học kỳ chưa được kết nối Backend.",
    );
  }

  async setActiveTerm(
    termId: string,
    options?: TimetableRequestOptions,
  ): Promise<TimetableApiResult<AcademicTerm>> {
    return this.requestJson<AcademicTerm>(
      TIMETABLE_ENDPOINTS.adminTermActivate(termId),
      { method: "POST", signal: options?.signal },
      "API chuyển học kỳ đang hoạt động chưa được kết nối Backend.",
    );
  }

  async listWeeks(
    filter?: TimetableWeekFilter,
    options?: TimetableRequestOptions,
  ): Promise<TimetableApiResult<TimetableWeek[]>> {
    const sp = new URLSearchParams();
    if (filter?.academicYear) sp.set("academic_year", filter.academicYear);
    if (filter?.semester) sp.set("semester", filter.semester);
    if (filter?.weekNumber !== undefined) sp.set("week_number", String(filter.weekNumber));
    if (filter?.status && filter.status !== "all") sp.set("status", filter.status);
    const query = sp.toString();
    const endpoint = query
      ? `${TIMETABLE_ENDPOINTS.adminWeeks}?${query}`
      : TIMETABLE_ENDPOINTS.adminWeeks;

    const result = await this.requestJson<TimetableWeek[] | { items: TimetableWeek[] }>(
      endpoint,
      { method: "GET", signal: options?.signal },
      "Chưa có dữ liệu thời khóa biểu.",
    );
    if (result.status !== "ready") return result;
    const items = Array.isArray(result.data) ? result.data : result.data.items;
    if (items.length === 0) {
      return {
        status: "empty",
        message: "Chưa có dữ liệu thời khóa biểu.",
        reason: "no_zip_data",
      };
    }
    return { status: "ready", data: items };
  }

  async getWeekPdfs(
    weekId: string,
    options?: TimetableRequestOptions,
  ): Promise<TimetableApiResult<TimetablePdfItem[]>> {
    const result = await this.requestJson<TimetablePdfItem[] | { items: TimetablePdfItem[] }>(
      TIMETABLE_ENDPOINTS.adminWeekPdfs(weekId),
      { method: "GET", signal: options?.signal },
      "API xem danh sách PDF theo tuần chưa được kết nối Backend.",
    );
    if (result.status !== "ready") return result;
    const items = Array.isArray(result.data) ? result.data : result.data.items;
    if (items.length === 0) {
      return {
        status: "empty",
        message: "Chưa có tệp PDF nào trong tuần này.",
        reason: "no_zip_data",
      };
    }
    return { status: "ready", data: items };
  }

  async listPeriodRules(
    options?: TimetableRequestOptions,
  ): Promise<TimetableApiResult<TimetablePeriodRule[]>> {
    const result = await this.requestJson<
      TimetablePeriodRule[] | { rules: TimetablePeriodRule[] }
    >(
      TIMETABLE_ENDPOINTS.adminRules,
      { method: "GET", signal: options?.signal },
      "API cấu hình quy tắc tiết học chưa được kết nối Backend.",
    );
    if (result.status !== "ready") return result;
    const rules = Array.isArray(result.data) ? result.data : result.data.rules;
    if (rules.length === 0) {
      return {
        status: "empty",
        message: "Chưa cấu hình quy tắc tiết học.",
        reason: "generic",
      };
    }
    return { status: "ready", data: rules };
  }

  async savePeriodRules(
    payload: TimetableRulesPayload,
    options?: TimetableRequestOptions,
  ): Promise<TimetableApiResult<TimetablePeriodRule[]>> {
    const result = await this.requestJson<
      TimetablePeriodRule[] | { rules: TimetablePeriodRule[] }
    >(
      TIMETABLE_ENDPOINTS.adminRules,
      {
        method: "PUT",
        body: JSON.stringify(payload),
        signal: options?.signal,
      },
      "API lưu quy tắc tiết học chưa được kết nối Backend.",
    );
    if (result.status !== "ready") return result;
    const rules = Array.isArray(result.data) ? result.data : result.data.rules;
    return { status: "ready", data: rules };
  }

  async previewRetention(
    termId?: string,
    options?: TimetableRequestOptions,
  ): Promise<TimetableApiResult<TimetableRetentionPreview>> {
    const endpoint = termId
      ? `${TIMETABLE_ENDPOINTS.adminRetentionPreview}?term_id=${encodeURIComponent(termId)}`
      : TIMETABLE_ENDPOINTS.adminRetentionPreview;
    return this.requestJson<TimetableRetentionPreview>(
      endpoint,
      { method: "POST", signal: options?.signal },
      "Chức năng lưu trữ sẽ khả dụng khi Backend được kết nối.",
    );
  }

  async executeRetention(
    termId: string,
    previewToken?: string,
    options?: TimetableRequestOptions,
  ): Promise<TimetableApiResult<TimetableRetentionConfirmResult>> {
    return this.requestJson<TimetableRetentionConfirmResult>(
      TIMETABLE_ENDPOINTS.adminRetentionExecute,
      {
        method: "POST",
        body: JSON.stringify({ term_id: termId, preview_token: previewToken }),
        signal: options?.signal,
      },
      "Chức năng lưu trữ sẽ khả dụng khi Backend được kết nối.",
    );
  }
}

export const timetableApi: ITimetableApi = new HttpTimetableApi();
export { TIMETABLE_ENDPOINTS };
