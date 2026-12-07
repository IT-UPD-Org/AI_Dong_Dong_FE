export type AcademicAnalyticsTab = "analytics" | "students" | "curriculum" | "evaluation" | "notifications";

export type DataAvailabilityStatus = "ready" | "empty" | "unsupported";

export interface AnalyticsFilterState {
  faculty: string; // "all" or exact faculty label returned by backend
}

export interface KPIMetric {
  id: string;
  label: string;
  /** Formatted real value when status === "ready"; null when empty or unsupported. */
  value: string | null;
  unit?: string;
  /** Supporting real subtext (e.g., "4 / 10 SV"), never fabricated deltas. */
  subtext?: string;
  status: DataAvailabilityStatus;
  emptyLabel: string;
}

export interface GroupComparisonRow {
  id: string;
  dimension: "faculty" | "major" | "cohort";
  label: string;
  totalStudents: number;
  uploadedCount: number;
  completedCount: number;
  uploadRatePercent: number;
  completionRatePercent: number;
}

export interface AcademicInsightItem {
  id: string;
  title: string;
  detail: string;
  metricBadge: string;
  severity: "positive" | "info" | "warning" | "critical";
}
