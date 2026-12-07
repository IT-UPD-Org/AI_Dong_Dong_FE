import { ApiError, apiClient, authHeaders, buildApiUrl, describeError, handleUnauthorized } from "./client";
import type { PageResponse } from "./pagination";

export type ReportCategoryId =
  | "student_affairs"
  | "examination"
  | "events"
  | "scientific_research"
  | "office_operations"
  | "faculty_operations"
  | "upcoming_events"
  | "work_progress"
  | "training_analytics"
  | "executive_summary";

export type ReportStatus =
  | "draft"
  | "submitted"
  | "under_review"
  | "revision_required"
  | "approved"
  | "published"
  | "archived";

export type ReportPermissionAction =
  | "view"
  | "create"
  | "edit"
  | "submit"
  | "approve"
  | "export"
  | "manage";

export type DataSourceOrigin =
  | "verified_service"
  | "user_created"
  | "demonstration"
  | "pending_integration";

export interface ReportCategory {
  id: ReportCategoryId;
  name: string;
  short_name: string;
  description: string;
  icon: string;
  display_order: number;
  required_permissions: ReportPermissionAction[];
  responsible_unit: string;
  available_templates: string[];
  implementation_status: string;
  data_origin: DataSourceOrigin;
  sensitive: boolean;
  accessible: boolean;
}

export interface WorkflowTransitionEntry {
  from_status: ReportStatus | null;
  to_status: ReportStatus;
  actor_user_id: string;
  actor_name: string;
  comment: string | null;
  transitioned_at: string;
}

export interface ReportSummary {
  id: string;
  report_definition_id: string | null;
  category_id: ReportCategoryId;
  title: string;
  reporting_period: string;
  organizational_unit: string;
  created_by: string;
  created_by_name: string;
  summary: string | null;
  data_origin: DataSourceOrigin;
  status: ReportStatus;
  submitted_at: string | null;
  approved_at: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ReportDetail extends ReportSummary {
  assigned_to: string | null;
  report_data: Record<string, unknown>;
  ai_assisted_summary: string | null;
  workflow_history: WorkflowTransitionEntry[];
  reviewed_at: string | null;
  archived_at: string | null;
}

export interface ReportAnalyticsOverview {
  total_reports: number;
  draft_count: number;
  submitted_count: number;
  under_review_count: number;
  revision_required_count: number;
  approved_count: number;
  published_count: number;
  archived_count: number;
  data_origin: DataSourceOrigin;
}

export interface ReportCategoryMetric {
  category_id: ReportCategoryId;
  category_name: string;
  total: number;
  published: number;
  pending_review: number;
}

export interface ReportUnitMetric {
  organizational_unit: string;
  total: number;
  published: number;
  in_progress: number;
}

export interface EffectiveReportPermissions {
  role: string;
  organizational_unit: string | null;
  unit_type: string | null;
  position: string | null;
  data_scope: "own" | "unit" | "university";
  allowed_categories: ReportCategoryId[];
  actions: ReportPermissionAction[];
  can_approve: boolean;
}

export interface ReportAISummary {
  ai_assisted: boolean;
  integration_status: string;
  summary_text: string;
  suggested_follow_ups: string[];
  disclaimer: string;
}

export interface CreateReportPayload {
  category_id: ReportCategoryId;
  title: string;
  reporting_period: string;
  organizational_unit: string;
  summary?: string;
  report_data: Record<string, unknown>;
}

export const reportsApi = {
  getMyPermissions: () => apiClient<EffectiveReportPermissions>("/api/reports/permissions/me"),

  listCategories: () => apiClient<ReportCategory[]>("/api/reports/categories"),

  getAnalyticsOverview: () => apiClient<ReportAnalyticsOverview>("/api/reports/analytics/overview"),

  getAnalyticsByCategory: () => apiClient<ReportCategoryMetric[]>("/api/reports/analytics/by-category"),

  getAnalyticsByUnit: () => apiClient<ReportUnitMetric[]>("/api/reports/analytics/by-unit"),

  listReports: (params: {
    category_id?: ReportCategoryId;
    status?: ReportStatus | "";
    organizational_unit?: string;
    reporting_period?: string;
    q?: string;
    sort_by?: "updated_at" | "created_at" | "title" | "status";
    sort_dir?: "asc" | "desc";
    page?: number;
    limit?: number;
  }) => {
    const sp = new URLSearchParams();
    if (params.category_id) sp.set("category_id", params.category_id);
    if (params.status) sp.set("status", params.status);
    if (params.organizational_unit) sp.set("organizational_unit", params.organizational_unit);
    if (params.reporting_period) sp.set("reporting_period", params.reporting_period);
    if (params.q) sp.set("q", params.q);
    if (params.sort_by) sp.set("sort_by", params.sort_by);
    if (params.sort_dir) sp.set("sort_dir", params.sort_dir);
    sp.set("page", String(params.page ?? 1));
    sp.set("limit", String(params.limit ?? 20));
    return apiClient<PageResponse<ReportSummary>>(`/api/reports?${sp.toString()}`);
  },

  getReportDetail: (reportId: string) =>
    apiClient<ReportDetail>(`/api/reports/${encodeURIComponent(reportId)}`),

  createReport: (payload: CreateReportPayload) =>
    apiClient<ReportDetail>("/api/reports", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  deleteReport: (reportId: string) =>
    apiClient<void>(`/api/reports/${encodeURIComponent(reportId)}`, { method: "DELETE" }),

  transition: (
    reportId: string,
    action: "submit" | "review" | "request-revision" | "approve" | "publish" | "archive",
    comment?: string
  ) =>
    apiClient<ReportDetail>(`/api/reports/${encodeURIComponent(reportId)}/${action}`, {
      method: "POST",
      body: JSON.stringify({ comment: comment || null }),
    }),

  generateAISummary: (reportId: string) =>
    apiClient<ReportAISummary>(`/api/reports/${encodeURIComponent(reportId)}/ai-summary`, {
      method: "POST",
    }),

  exportReport: async (reportId: string, format: "csv" | "json"): Promise<void> => {
    const response = await fetch(
      buildApiUrl(`/api/reports/${encodeURIComponent(reportId)}/export?format=${format}`),
      { headers: authHeaders() }
    );
    handleUnauthorized(response.status);
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new ApiError(describeError(errorData, response.status), response.status, errorData);
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `report_${reportId}.${format}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },
};
