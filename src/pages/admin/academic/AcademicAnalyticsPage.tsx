import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Loader2,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react";
import {
  academicApi,
  type AdminAcademicOverview,
  type AdminCurriculumImportJob,
  type AdminCurriculumVersion,
  type AdminStudentStatusRow,
  type NotificationType,
} from "../../../api/academic.api";
import { NotificationCenterTab } from "../../../components/reports/NotificationCenterTab";
import { useAuth } from "../../../contexts/AuthContext";
import { AcademicDashboardPage } from "../../AcademicDashboardPage";
import { AcademicAnalyticsHeader } from "./AcademicAnalyticsHeader";
import { AcademicDataTable } from "./AcademicDataTable";
import { AcademicInsights } from "./AcademicInsights";
import { AcademicKPIGrid } from "./AcademicKPIGrid";
import { AcademicTrendChart } from "./AcademicTrendChart";
import { CoursePassRateChart } from "./CoursePassRateChart";
import { FacultyComparison } from "./FacultyComparison";
import { GPAAnalysis } from "./GPAAnalysis";
import { StudentRiskAnalysis } from "./StudentRiskAnalysis";
import {
  buildAcademicInsights,
  buildKPIMetrics,
  exportGroupRowsToCsv,
  exportGroupRowsToExcel,
  getAvailableFaculties,
  getGroupComparisonRows,
} from "./analyticsData";
import type { AcademicAnalyticsTab, AnalyticsFilterState } from "./types";

const VALID_TABS: readonly AcademicAnalyticsTab[] = [
  "analytics",
  "students",
  "curriculum",
  "evaluation",
  "notifications",
];

export function AcademicAnalyticsPage() {
  const { isAdmin } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTabParam = searchParams.get("tab") as AcademicAnalyticsTab | null;
  const [tab, setTabState] = useState<AcademicAnalyticsTab>(
    initialTabParam && VALID_TABS.includes(initialTabParam) ? initialTabParam : "analytics",
  );

  const setTab = useCallback(
    (next: AcademicAnalyticsTab) => {
      setTabState(next);
      setSearchParams(
        (prev) => {
          const updated = new URLSearchParams(prev);
          if (next === "analytics") updated.delete("tab");
          else updated.set("tab", next);
          return updated;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [filters, setFilters] = useState<AnalyticsFilterState>({
    faculty: "all",
  });

  // Live backend state
  const [overview, setOverview] = useState<AdminAcademicOverview | null>(null);
  const [students, setStudents] = useState<AdminStudentStatusRow[]>([]);
  const [studentsTotal, setStudentsTotal] = useState(0);
  const [studentPage, setStudentPage] = useState(1);
  const [searchQ, setSearchQ] = useState("");
  const [uploadFilter, setUploadFilter] = useState<"" | "uploaded" | "not_uploaded">("");
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [recType, setRecType] = useState<NotificationType>("upload_transcript");
  const [recTitle, setRecTitle] = useState("Khuyến nghị tải lên bảng điểm học vụ");
  const [recMessage, setRecMessage] = useState(
    "Vui lòng tải lên bảng điểm cá nhân tại mục Phân tích đào tạo trên UAI để hệ thống đánh giá tiến độ tín chỉ và chuẩn đầu ra.",
  );
  const [sendingRec, setSendingRec] = useState(false);

  const [versions, setVersions] = useState<AdminCurriculumVersion[]>([]);
  const [versionLabel, setVersionLabel] = useState("2026.08-QD901");
  const [importingDocx, setImportingDocx] = useState(false);
  const [lastImportJob, setLastImportJob] = useState<AdminCurriculumImportJob | null>(null);

  const loadData = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const [ov, stu, cur] = await Promise.all([
        academicApi.getAdminOverview(),
        academicApi.listAdminStudents({
          q: searchQ || undefined,
          upload_filter: uploadFilter || undefined,
          page: studentPage,
          limit: 20,
        }),
        academicApi.listAdminCurriculumVersions(1, 50),
      ]);
      setOverview(ov);
      setStudents(stu.items);
      setStudentsTotal(stu.total);
      setVersions(cur.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể tải dữ liệu phân tích đào tạo.");
    } finally {
      setLoading(false);
    }
  }, [isAdmin, searchQ, uploadFilter, studentPage]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Real backend-derived views (zero mock/placeholder datasets)
  const faculties = useMemo(() => getAvailableFaculties(overview), [overview]);
  const kpiMetrics = useMemo(() => buildKPIMetrics(overview, filters), [overview, filters]);
  const facultyRows = useMemo(
    () => getGroupComparisonRows(overview, "faculty", filters),
    [overview, filters],
  );
  const majorRows = useMemo(
    () => getGroupComparisonRows(overview, "major", filters),
    [overview, filters],
  );
  const cohortRows = useMemo(
    () => getGroupComparisonRows(overview, "cohort", filters),
    [overview, filters],
  );
  const allGroupRows = useMemo(
    () => [...facultyRows, ...majorRows, ...cohortRows],
    [facultyRows, majorRows, cohortRows],
  );
  const insights = useMemo(() => buildAcademicInsights(overview), [overview]);

  if (!isAdmin) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-12">
        <div className="rounded-xl border border-border bg-card p-6 text-center">
          <ShieldAlert className="mx-auto mb-3 text-red-600 dark:text-red-400" size={30} />
          <h1 className="text-lg font-semibold text-foreground">403 — Không có quyền truy cập</h1>
          <p className="mt-2 text-xs text-muted-foreground">
            Bảng điều khiển Phân tích đào tạo chỉ dành cho Quản trị viên được ủy quyền.
          </p>
        </div>
      </main>
    );
  }

  const handleSendRecommendations = async () => {
    if (selectedStudentIds.length === 0) return;
    setSendingRec(true);
    setError(null);
    setNotice(null);
    try {
      const res = await academicApi.sendRecommendations({
        recipient_user_ids: selectedStudentIds,
        notification_type: recType,
        title: recTitle,
        message: recMessage,
      });
      setNotice(
        `Đã gửi ${res.sent_count} khuyến nghị (bỏ qua ${res.skipped_duplicate_count} trùng lặp trong ngày).`,
      );
      setSelectedStudentIds([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gửi khuyến nghị thất bại.");
    } finally {
      setSendingRec(false);
    }
  };

  const handleCurriculumUpload = async (file: File) => {
    setImportingDocx(true);
    setError(null);
    setNotice(null);
    try {
      const job = await academicApi.importCurriculumDocx(file, versionLabel.trim() || "2026.08");
      setLastImportJob(job);
      setNotice(`Đã trích xuất CTĐT (${job.source_filename}) với trạng thái: ${job.status}.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import tệp CTĐT thất bại.");
    } finally {
      setImportingDocx(false);
    }
  };

  return (
    <main className="w-full min-w-0 px-4 py-5 sm:px-6 sm:py-6">
      <AcademicAnalyticsHeader
        activeTab={tab}
        onTabChange={setTab}
        filters={filters}
        onFilterChange={setFilters}
        faculties={faculties}
        canExport={allGroupRows.length > 0}
        onExportExcel={() => {
          void exportGroupRowsToExcel(allGroupRows);
        }}
      />

      {error && (
        <div
          role="alert"
          className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300"
        >
          <div className="flex items-center gap-2">
            <AlertCircle size={15} className="shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1 rounded border border-red-500/30 px-2 py-1 text-[11px] font-medium hover:bg-red-500/10 cursor-pointer"
          >
            <RefreshCw size={11} /> Thử lại
          </button>
        </div>
      )}
      {notice && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 size={15} className="shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {tab === "notifications" ? (
        <NotificationCenterTab />
      ) : tab === "evaluation" ? (
        <div className="-mx-4 sm:-mx-6">
          <AcademicDashboardPage />
        </div>
      ) : loading ? (
        <div
          className="space-y-4 animate-pulse"
          aria-busy="true"
          aria-label="Đang tải dữ liệu phân tích đào tạo"
        >
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="rounded-lg border border-border bg-card p-3.5 space-y-2">
                <div className="h-3 w-20 rounded bg-muted" />
                <div className="h-6 w-16 rounded bg-muted" />
                <div className="h-2.5 w-24 rounded bg-muted" />
              </div>
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="h-52 rounded-lg border border-border bg-card" />
            <div className="h-52 rounded-lg border border-border bg-card" />
          </div>
          <div className="h-44 rounded-lg border border-border bg-card" />
        </div>
      ) : (
        <>
          {tab === "analytics" && (
            <div className="space-y-4">
              {/* Live Transcript Pipeline Status Strip (strictly from backend overview) */}
              {overview && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface/50 px-3.5 py-2 text-[11px]">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground">
                    <span className="font-semibold text-foreground">Trạng thái bảng điểm hệ thống:</span>
                    <span>
                      Đã tải: <strong className="text-emerald-700 dark:text-emerald-400 tabular-nums">{overview.students_uploaded}</strong> ({overview.upload_rate_percent}%)
                    </span>
                    <span>
                      Chưa tải: <strong className="text-foreground tabular-nums">{overview.students_not_uploaded}</strong>
                    </span>
                    <span>
                      Đang xử lý: <strong className="text-foreground tabular-nums">{overview.transcripts_processing}</strong>
                    </span>
                    <span>
                      Cần xác nhận: <strong className="text-amber-700 dark:text-amber-400 tabular-nums">{overview.transcripts_needs_review}</strong>
                    </span>
                    <span>
                      Thất bại: <strong className="text-red-600 dark:text-red-400 tabular-nums">{overview.transcripts_failed}</strong>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab("students")}
                    className="font-medium text-brand-text hover:underline cursor-pointer"
                  >
                    Quản lý hồ sơ SV →
                  </button>
                </div>
              )}

              {/* KPI Overview */}
              <AcademicKPIGrid metrics={kpiMetrics} />

              {/* Academic Performance Analysis */}
              <div className="grid gap-4 lg:grid-cols-2">
                <GPAAnalysis />
                <AcademicTrendChart />
              </div>

              {/* Course Pass Rate & Faculty/Major Comparison */}
              <div className="grid gap-4 lg:grid-cols-2">
                <CoursePassRateChart />
                <FacultyComparison facultyRows={facultyRows} majorRows={majorRows} />
              </div>

              {/* Student Academic Risk Analysis */}
              <StudentRiskAnalysis onOpenStudentRecords={() => setTab("students")} />

              {/* Academic Insights */}
              <AcademicInsights insights={insights} />

              {/* Detailed Analytical Data Table */}
              <AcademicDataTable
                rows={allGroupRows}
                onExportCsv={exportGroupRowsToCsv}
                onExportExcel={exportGroupRowsToExcel}
              />
            </div>
          )}

          {tab === "students" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative flex-1 min-w-56">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="text"
                    value={searchQ}
                    onChange={(e) => {
                      setSearchQ(e.target.value);
                      setStudentPage(1);
                    }}
                    placeholder="Tìm theo email hoặc họ tên sinh viên..."
                    className="h-9 w-full rounded-md border border-border bg-card pl-8 pr-3 text-xs text-foreground outline-none focus:border-brand"
                  />
                </div>
                <select
                  value={uploadFilter}
                  onChange={(e) => {
                    setUploadFilter(e.target.value as "" | "uploaded" | "not_uploaded");
                    setStudentPage(1);
                  }}
                  className="h-9 rounded-md border border-border bg-card px-3 text-xs text-foreground outline-none focus:border-brand cursor-pointer"
                >
                  <option value="">Tất cả trạng thái tải lên</option>
                  <option value="uploaded">Đã tải bảng điểm</option>
                  <option value="not_uploaded">Chưa tải bảng điểm</option>
                </select>
              </div>

              <div className="overflow-x-auto rounded-lg border border-border bg-card">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border bg-surface/50 text-[11px] text-muted-foreground">
                      <th className="p-2.5 w-8">Chọn</th>
                      <th className="p-2.5">Sinh viên</th>
                      <th className="p-2.5">Email</th>
                      <th className="p-2.5">Ngành</th>
                      <th className="p-2.5">Bảng điểm</th>
                      <th className="p-2.5 text-right">Tiến độ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {students.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-6 text-center text-muted-foreground">
                          Chưa có thông tin sinh viên phù hợp.
                        </td>
                      </tr>
                    ) : (
                      students.map((s) => (
                        <tr key={s.user_id} className="hover:bg-hover/60">
                          <td className="p-2.5">
                            <input
                              type="checkbox"
                              checked={selectedStudentIds.includes(s.user_id)}
                              onChange={(e) => {
                                setSelectedStudentIds((prev) =>
                                  e.target.checked
                                    ? [...prev, s.user_id]
                                    : prev.filter((id) => id !== s.user_id),
                                );
                              }}
                            />
                          </td>
                          <td className="p-2.5 font-medium text-foreground">{s.display_name}</td>
                          <td className="p-2.5 font-mono text-muted-foreground">{s.email}</td>
                          <td className="p-2.5 text-muted-foreground">{s.major_code ?? "—"}</td>
                          <td className="p-2.5">
                            {s.has_uploaded_transcript ? (
                              <span className="rounded bg-emerald-500/12 px-1.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                                {s.transcript_status ?? "Đã tải"}
                              </span>
                            ) : (
                              <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                                Chưa tải
                              </span>
                            )}
                          </td>
                          <td className="p-2.5 text-right font-mono text-foreground tabular-nums">
                            {s.progress_percent !== null ? `${s.progress_percent}%` : "—"}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Tổng: {studentsTotal} sinh viên</span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    disabled={studentPage <= 1}
                    onClick={() => setStudentPage((p) => p - 1)}
                    className="h-7 rounded border border-border px-2.5 text-foreground disabled:opacity-40 cursor-pointer"
                  >
                    Trước
                  </button>
                  <button
                    type="button"
                    disabled={studentPage * 20 >= studentsTotal}
                    onClick={() => setStudentPage((p) => p + 1)}
                    className="h-7 rounded border border-border px-2.5 text-foreground disabled:opacity-40 cursor-pointer"
                  >
                    Sau
                  </button>
                </div>
              </div>

              {/* Recommendation Sender */}
              <div className="rounded-lg border border-border bg-card p-4 space-y-3">
                <h2 className="text-xs font-semibold text-foreground">
                  Gửi khuyến nghị tới sinh viên đã chọn ({selectedStudentIds.length})
                </h2>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <select
                    value={recType}
                    onChange={(e) => setRecType(e.target.value as NotificationType)}
                    className="h-8 rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
                  >
                    <option value="upload_transcript">Khuyến nghị tải lên bảng điểm</option>
                    <option value="confirm_transcript">Nhắc xác nhận dữ liệu bảng điểm</option>
                    <option value="assessment_available">Thông báo kết quả đánh giá sẵn sàng</option>
                  </select>
                  <input
                    type="text"
                    value={recTitle}
                    onChange={(e) => setRecTitle(e.target.value)}
                    placeholder="Tiêu đề thông báo"
                    className="h-8 rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
                  />
                </div>
                <textarea
                  rows={2}
                  value={recMessage}
                  onChange={(e) => setRecMessage(e.target.value)}
                  className="w-full rounded-md border border-border bg-background p-2.5 text-xs text-foreground"
                />
                <button
                  type="button"
                  disabled={selectedStudentIds.length === 0 || sendingRec}
                  onClick={() => void handleSendRecommendations()}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md bg-brand px-3.5 text-xs font-medium text-brand-foreground hover:opacity-90 disabled:opacity-50 cursor-pointer"
                >
                  <Send size={13} />
                  {sendingRec ? "Đang gửi..." : "Gửi khuyến nghị"}
                </button>
              </div>
            </div>
          )}

          {tab === "curriculum" && (
            <div className="space-y-4">
              <div className="rounded-lg border border-border bg-card p-4">
                <h2 className="text-sm font-semibold text-foreground">
                  Tải lên tệp CTĐT gốc (.docx) — Bảo mật Admin
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Tệp CTĐT gốc được lưu trong kho riêng tư; giảng viên thường, sinh viên và AI không bao giờ có quyền tải hoặc xem tệp gốc.
                </p>
                <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
                  <input
                    type="text"
                    value={versionLabel}
                    onChange={(e) => setVersionLabel(e.target.value)}
                    placeholder="Nhãn phiên bản (vd: 2026.08-QD901)"
                    className="h-8 rounded-md border border-border bg-background px-3 text-xs text-foreground"
                  />
                  <label className="inline-flex h-8 items-center gap-1.5 rounded-md bg-brand px-3.5 text-xs font-medium text-brand-foreground hover:opacity-90 cursor-pointer">
                    {importingDocx ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
                    {importingDocx ? "Đang trích xuất..." : "Chọn tệp DOCX CTĐT"}
                    <input
                      type="file"
                      accept=".docx"
                      className="hidden"
                      disabled={importingDocx}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleCurriculumUpload(f);
                        e.target.value = "";
                      }}
                    />
                  </label>
                </div>

                {lastImportJob && (
                  <div className="mt-3.5 rounded-md border border-border bg-background/60 p-3 text-xs">
                    <p className="font-semibold text-foreground">
                      Kết quả trích xuất: {lastImportJob.source_filename} ({lastImportJob.status})
                    </p>
                    <p className="mt-1 text-muted-foreground">
                      Số lượng: {JSON.stringify(lastImportJob.extracted_counts)}
                    </p>
                    {lastImportJob.validation_issues.length > 0 && (
                      <p className="mt-1 text-amber-700 dark:text-amber-300">
                        Phát hiện {lastImportJob.validation_issues.length} cảnh báo/lỗi cần rà soát.
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-2.5">
                {versions.length === 0 ? (
                  <p className="rounded-lg border border-border bg-card p-6 text-center text-xs text-muted-foreground">
                    Chưa có phiên bản CTĐT nào được tải lên.
                  </p>
                ) : (
                  versions.map((v) => (
                    <div
                      key={v.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-3.5"
                    >
                      <div>
                        <p className="text-xs font-semibold text-foreground">
                          {v.major_name_vi} · <span className="font-mono">{v.curriculum_code}</span> ({v.version_label})
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          {v.total_credits_required} TC · Tệp gốc: {v.source_filename} · Trạng thái:{" "}
                          <strong className="text-foreground">{v.status}</strong>
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void academicApi.downloadOriginalCurriculum(v.id, v.source_filename)}
                          className="inline-flex h-7 items-center gap-1 rounded-md border border-border px-2.5 text-[11px] text-foreground hover:border-brand cursor-pointer"
                        >
                          <Download size={12} /> Tải gốc
                        </button>
                        {v.status !== "published" && (
                          <>
                            <button
                              type="button"
                              onClick={() => void academicApi.publishCurriculumVersion(v.id).then(loadData)}
                              className="inline-flex h-7 items-center gap-1 rounded-md bg-emerald-600 px-2.5 text-[11px] font-medium text-white hover:bg-emerald-700 cursor-pointer"
                            >
                              <CheckCircle2 size={12} /> Phê duyệt &amp; Công bố
                            </button>
                            <button
                              type="button"
                              onClick={() => void academicApi.rejectCurriculumVersion(v.id).then(loadData)}
                              className="inline-flex h-7 items-center gap-1 rounded-md border border-amber-500/40 px-2.5 text-[11px] text-amber-700 dark:text-amber-300 cursor-pointer"
                            >
                              <XCircle size={12} /> Từ chối
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`Xóa phiên bản CTĐT ${v.version_label} và tệp gốc?`)) {
                                  void academicApi.deleteCurriculumVersion(v.id).then(loadData);
                                }
                              }}
                              className="inline-flex h-7 items-center gap-1 rounded-md border border-red-500/40 px-2.5 text-[11px] text-red-700 dark:text-red-300 cursor-pointer"
                            >
                              <Trash2 size={12} /> Xóa
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </>
      )}
    </main>
  );
}
