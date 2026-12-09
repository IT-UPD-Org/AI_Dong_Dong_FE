import type {
  AdminAcademicOverview,
  AdminGroupStatItem,
} from "../../../api/academic.api";
import type {
  AcademicInsightItem,
  AnalyticsFilterState,
  GroupComparisonRow,
  KPIMetric,
} from "./types";

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function toGroupRows(
  items: AdminGroupStatItem[] | undefined,
  dimension: GroupComparisonRow["dimension"],
): GroupComparisonRow[] {
  if (!items || items.length === 0) return [];
  return items.map((item, idx) => {
    const total = item.total_students;
    const uploadRate = total > 0 ? round1((item.uploaded_count / total) * 100) : 0;
    const completionRate = total > 0 ? round1((item.completed_count / total) * 100) : 0;
    return {
      id: `${dimension}-${item.label}-${idx}`,
      dimension,
      label: item.label || "Chưa phân loại",
      totalStudents: total,
      uploadedCount: item.uploaded_count,
      completedCount: item.completed_count,
      uploadRatePercent: uploadRate,
      completionRatePercent: completionRate,
    };
  });
}

export function getAvailableFaculties(overview: AdminAcademicOverview | null): string[] {
  if (!overview?.by_faculty || overview.by_faculty.length === 0) return [];
  return overview.by_faculty
    .map((f) => f.label.trim())
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, "vi"));
}

export function getGroupComparisonRows(
  overview: AdminAcademicOverview | null,
  dimension: GroupComparisonRow["dimension"],
  filters: AnalyticsFilterState,
): GroupComparisonRow[] {
  if (!overview) return [];
  if (dimension === "faculty") {
    const rows = toGroupRows(overview.by_faculty, "faculty");
    return filters.faculty === "all"
      ? rows
      : rows.filter((r) => r.label === filters.faculty);
  }
  if (dimension === "major") {
    return toGroupRows(overview.by_major, "major");
  }
  return toGroupRows(overview.by_cohort, "cohort");
}

/**
 * Builds KPI cards strictly from real backend data (`AdminAcademicOverview`).
 * - Real backend fields display actual values (including genuine 0).
 * - Missing overview displays "Chưa có thông tin".
 * - Metrics not yet provided by the backend display "Chưa có dữ liệu từ hệ thống".
 */
export function buildKPIMetrics(
  overview: AdminAcademicOverview | null,
  filters: AnalyticsFilterState,
): KPIMetric[] {
  const facultyEntry =
    filters.faculty !== "all" && overview?.by_faculty
      ? overview.by_faculty.find((f) => f.label.trim() === filters.faculty)
      : undefined;

  const hasOverview = overview !== null;
  const totalStudents = facultyEntry
    ? facultyEntry.total_students
    : overview?.total_students ?? null;
  const uploadedStudents = facultyEntry
    ? facultyEntry.uploaded_count
    : overview?.students_uploaded ?? null;
  const completedStudents = facultyEntry
    ? facultyEntry.completed_count
    : overview?.students_completed_assessment ?? null;

  const uploadRate =
    facultyEntry
      ? facultyEntry.total_students > 0
        ? round1((facultyEntry.uploaded_count / facultyEntry.total_students) * 100)
        : null
      : overview && overview.total_students > 0
        ? overview.upload_rate_percent
        : null;

  const completionRate =
    facultyEntry
      ? facultyEntry.total_students > 0
        ? round1((facultyEntry.completed_count / facultyEntry.total_students) * 100)
        : null
      : overview && overview.total_students > 0
        ? overview.assessment_completion_rate_percent
        : null;

  return [
    {
      id: "total_students",
      label: "Tổng số sinh viên",
      value: totalStudents !== null ? totalStudents.toLocaleString("vi-VN") : null,
      unit: totalStudents !== null ? "SV" : undefined,
      subtext:
        facultyEntry
          ? `Khoa ${facultyEntry.label}`
          : hasOverview
            ? "Dữ liệu thực tế từ hệ thống"
            : undefined,
      status: totalStudents !== null ? "ready" : "empty",
      emptyLabel: "Chưa có thông tin",
    },
    {
      id: "uploaded_students",
      label: "SV đã tải bảng điểm",
      value: uploadedStudents !== null ? uploadedStudents.toLocaleString("vi-VN") : null,
      unit: uploadedStudents !== null ? "SV" : undefined,
      subtext:
        uploadRate !== null
          ? `Tỷ lệ đồng bộ: ${uploadRate}%`
          : totalStudents === 0
            ? "Chưa có dữ liệu học vụ"
            : undefined,
      status: uploadedStudents !== null ? "ready" : "empty",
      emptyLabel: "Chưa có thông tin",
    },
    {
      id: "avg_gpa",
      label: "Điểm GPA trung bình",
      value: null,
      status: "unsupported",
      emptyLabel: "Chưa có dữ liệu từ hệ thống",
    },
    {
      id: "pass_rate",
      label: "Tỷ lệ đạt học phần",
      value: null,
      status: "unsupported",
      emptyLabel: "Chưa có dữ liệu từ hệ thống",
    },
    {
      id: "warning_rate",
      label: "Tỷ lệ cảnh báo học vụ",
      value: null,
      status: "unsupported",
      emptyLabel: "Chưa có dữ liệu từ hệ thống",
    },
    {
      id: "completion_rate",
      label: "Hoàn thành đánh giá CTĐT",
      value: completionRate !== null ? `${completionRate}%` : null,
      subtext:
        completedStudents !== null && totalStudents !== null && totalStudents > 0
          ? `${completedStudents.toLocaleString("vi-VN")} / ${totalStudents.toLocaleString("vi-VN")} SV`
          : undefined,
      status: completionRate !== null ? "ready" : "empty",
      emptyLabel: "Chưa có thông tin",
    },
  ];
}

/**
 * Generates strictly factual statistical observations ONLY when real backend data exists.
 * Returns an empty array when there is insufficient real data.
 */
export function buildAcademicInsights(
  overview: AdminAcademicOverview | null,
): AcademicInsightItem[] {
  if (!overview || overview.total_students <= 0) {
    return [];
  }

  const insights: AcademicInsightItem[] = [];

  insights.push({
    id: "real-upload-coverage",
    title:
      overview.non_upload_rate_percent >= 50
        ? "Phần lớn sinh viên chưa tải lên bảng điểm"
        : "Tỷ lệ đồng bộ bảng điểm của sinh viên",
    detail: `Hệ thống ghi nhận ${overview.students_uploaded.toLocaleString("vi-VN")}/${overview.total_students.toLocaleString("vi-VN")} sinh viên (${overview.upload_rate_percent}%) đã tải lên bảng điểm; còn ${overview.students_not_uploaded.toLocaleString("vi-VN")} sinh viên (${overview.non_upload_rate_percent}%) chưa tải lên.`,
    metricBadge: `${overview.upload_rate_percent}% đã tải`,
    severity: overview.non_upload_rate_percent >= 50 ? "warning" : "positive",
  });

  if (overview.transcripts_needs_review > 0) {
    insights.push({
      id: "real-needs-review",
      title: "Có bảng điểm đang chờ sinh viên xác nhận",
      detail: `Hiện có ${overview.transcripts_needs_review.toLocaleString("vi-VN")} bảng điểm ở trạng thái cần xác nhận trước khi hoàn tất đánh giá chuẩn đầu ra.`,
      metricBadge: `${overview.transcripts_needs_review} cần xác nhận`,
      severity: "info",
    });
  }

  if (overview.transcripts_failed > 0) {
    insights.push({
      id: "real-failed-transcripts",
      title: "Phát hiện bảng điểm xử lý thất bại",
      detail: `Có ${overview.transcripts_failed.toLocaleString("vi-VN")} bảng điểm gặp lỗi trong quá trình trích xuất và cần được kiểm tra hoặc tải lại.`,
      metricBadge: `${overview.transcripts_failed} lỗi xử lý`,
      severity: "critical",
    });
  }

  if (overview.students_completed_assessment > 0) {
    insights.push({
      id: "real-assessment-completion",
      title: "Tiến độ hoàn tất đánh giá chuẩn đầu ra",
      detail: `${overview.students_completed_assessment.toLocaleString("vi-VN")} sinh viên (${overview.assessment_completion_rate_percent}%) đã có kết quả đánh giá học vụ hoàn chỉnh trên hệ thống.`,
      metricBadge: `${overview.assessment_completion_rate_percent}% hoàn thành`,
      severity: "positive",
    });
  }

  return insights;
}

export async function exportGroupRowsToExcel(rows: GroupComparisonRow[]): Promise<void> {
  if (rows.length === 0) return;
  const XLSX = await import("xlsx");
  const sheetRows = rows.map((r) => ({
    "Phân nhóm": r.dimension === "faculty" ? "Khoa" : r.dimension === "major" ? "Ngành" : "Khóa",
    "Tên đơn vị": r.label,
    "Tổng SV": r.totalStudents,
    "SV đã tải bảng điểm": r.uploadedCount,
    "Tỷ lệ tải (%)": r.uploadRatePercent,
    "SV hoàn thành đánh giá": r.completedCount,
    "Tỷ lệ hoàn thành (%)": r.completionRatePercent,
  }));

  const ws = XLSX.utils.json_to_sheet(sheetRows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "PhanTichDaoTao");
  XLSX.writeFile(wb, "UAI_Phan_Tich_Dao_Tao.xlsx");
}

export function exportGroupRowsToCsv(rows: GroupComparisonRow[]): void {
  if (rows.length === 0) return;
  const headers = [
    "Phân nhóm",
    "Tên đơn vị",
    "Tổng SV",
    "SV đã tải bảng điểm",
    "Tỷ lệ tải (%)",
    "SV hoàn thành đánh giá",
    "Tỷ lệ hoàn thành (%)",
  ];
  const lines = [
    headers.join(","),
    ...rows.map((r) =>
      [
        r.dimension === "faculty" ? "Khoa" : r.dimension === "major" ? "Ngành" : "Khóa",
        `"${r.label.replace(/"/g, '""')}"`,
        r.totalStudents,
        r.uploadedCount,
        r.uploadRatePercent.toFixed(1),
        r.completedCount,
        r.completionRatePercent.toFixed(1),
      ].join(","),
    ),
  ];

  const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "UAI_Phan_Tich_Dao_Tao.csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
