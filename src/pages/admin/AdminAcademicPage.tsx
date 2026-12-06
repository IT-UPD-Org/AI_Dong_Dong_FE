import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Download,
  Loader2,
  Search,
  Send,
  ShieldAlert,
  Trash2,
  Upload,
  Users,
  XCircle,
} from "lucide-react";
import {
  academicApi,
  type AdminAcademicOverview,
  type AdminCurriculumImportJob,
  type AdminCurriculumVersion,
  type AdminStudentStatusRow,
  type NotificationType,
} from "../../api/academic.api";
import { useAuth } from "../../contexts/AuthContext";

type AdminAcademicTab = "overview" | "students" | "curriculum";

export function AdminAcademicPage() {
  const { isAdmin } = useAuth();
  const [tab, setTab] = useState<AdminAcademicTab>("overview");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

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
    "Vui lòng tải lên bảng điểm cá nhân tại mục Học vụ trên UAI để hệ thống đánh giá tiến độ tín chỉ và chuẩn đầu ra."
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
      setError(err instanceof Error ? err.message : "Không thể tải dữ liệu quản trị học vụ.");
    } finally {
      setLoading(false);
    }
  }, [isAdmin, searchQ, uploadFilter, studentPage]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (!isAdmin) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-12">
        <div className="rounded-2xl border border-border bg-elevated p-6 text-center">
          <ShieldAlert className="mx-auto mb-3 text-red-600 dark:text-red-400" size={32} />
          <h1 className="text-xl font-semibold text-foreground">403 — Không có quyền truy cập</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Bảng điều khiển Quản trị Học vụ chỉ dành cho Quản trị viên được ủy quyền.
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
        `Đã gửi ${res.sent_count} khuyến nghị (bỏ qua ${res.skipped_duplicate_count} trùng lặp trong ngày).`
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
    <main className="w-full min-w-0 px-4 py-6 sm:px-6 sm:py-8">
      <p className="font-mono text-xs uppercase tracking-[.18em] text-brand-text">Quản trị · Học vụ</p>
      <h1 className="mt-2 mb-5 text-3xl sm:text-4xl font-bold tracking-[-.05em] text-foreground">
        Quản trị Đánh giá Học vụ &amp; CTĐT
      </h1>

      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 size={16} />
          <span>{notice}</span>
        </div>
      )}

      <div className="mb-6 flex flex-wrap gap-1 border-b border-border">
        {(
          [
            { id: "overview", label: "Tổng quan & Thống kê", Icon: BarChart3 },
            { id: "students", label: "Sinh viên & Khuyến nghị", Icon: Users },
            { id: "curriculum", label: "Quản lý CTĐT (Bảo mật)", Icon: BookOpen },
          ] as const
        ).map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`-mb-px flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm transition-colors cursor-pointer ${
              tab === id
                ? "border-brand font-semibold text-brand-text"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon size={16} />
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Đang tải dữ liệu quản trị học vụ">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="rounded-xl border border-border bg-elevated p-4 space-y-2.5">
                <div className="h-3 w-24 rounded bg-muted" />
                <div className="h-7 w-20 rounded bg-muted" />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="rounded-xl border border-border bg-elevated p-4 space-y-2">
                <div className="h-3 w-20 rounded bg-muted" />
                <div className="h-6 w-12 rounded bg-muted" />
              </div>
            ))}
          </div>
          <div className="rounded-xl border border-border bg-elevated p-4 space-y-3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-10 rounded-lg bg-muted/50" />
            ))}
          </div>
        </div>
      ) : (
        <>
          {tab === "overview" && overview && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-border bg-elevated p-4">
                  <p className="text-xs text-muted-foreground">Tổng sinh viên</p>
                  <p className="mt-1 text-2xl font-bold text-foreground">{overview.total_students}</p>
                </div>
                <div className="rounded-xl border border-border bg-elevated p-4">
                  <p className="text-xs text-muted-foreground">Đã tải bảng điểm</p>
                  <p className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                    {overview.students_uploaded} ({overview.upload_rate_percent}%)
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-elevated p-4">
                  <p className="text-xs text-muted-foreground">Chưa tải bảng điểm</p>
                  <p className="mt-1 text-2xl font-bold text-amber-600 dark:text-amber-400">
                    {overview.students_not_uploaded} ({overview.non_upload_rate_percent}%)
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-elevated p-4">
                  <p className="text-xs text-muted-foreground">Hoàn thành đánh giá</p>
                  <p className="mt-1 text-2xl font-bold text-brand-text">
                    {overview.students_completed_assessment} ({overview.assessment_completion_rate_percent}%)
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-border bg-elevated p-4">
                  <p className="text-xs text-muted-foreground">Đang xử lý</p>
                  <p className="mt-1 text-xl font-semibold text-foreground">{overview.transcripts_processing}</p>
                </div>
                <div className="rounded-xl border border-border bg-elevated p-4">
                  <p className="text-xs text-muted-foreground">Cần xác nhận</p>
                  <p className="mt-1 text-xl font-semibold text-amber-600 dark:text-amber-400">
                    {overview.transcripts_needs_review}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-elevated p-4">
                  <p className="text-xs text-muted-foreground">Xử lý thất bại</p>
                  <p className="mt-1 text-xl font-semibold text-red-600 dark:text-red-400">
                    {overview.transcripts_failed}
                  </p>
                </div>
              </div>
            </div>
          )}

          {tab === "students" && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-56">
                  <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="text"
                    value={searchQ}
                    onChange={(e) => {
                      setSearchQ(e.target.value);
                      setStudentPage(1);
                    }}
                    placeholder="Tìm theo email hoặc họ tên sinh viên..."
                    className="w-full rounded-lg border border-border bg-elevated py-2 pl-9 pr-3 text-sm text-foreground"
                  />
                </div>
                <select
                  value={uploadFilter}
                  onChange={(e) => {
                    setUploadFilter(e.target.value as "" | "uploaded" | "not_uploaded");
                    setStudentPage(1);
                  }}
                  className="rounded-lg border border-border bg-elevated px-3 py-2 text-sm text-foreground"
                >
                  <option value="">Tất cả trạng thái tải lên</option>
                  <option value="uploaded">Đã tải bảng điểm</option>
                  <option value="not_uploaded">Chưa tải bảng điểm</option>
                </select>
              </div>

              <div className="overflow-x-auto rounded-xl border border-border bg-elevated">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground">
                      <th className="p-3 w-8">Chọn</th>
                      <th className="p-3">Sinh viên</th>
                      <th className="p-3">Email</th>
                      <th className="p-3">Ngành</th>
                      <th className="p-3">Bảng điểm</th>
                      <th className="p-3">Tiến độ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {students.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-6 text-center text-muted-foreground">
                          Không tìm thấy sinh viên phù hợp.
                        </td>
                      </tr>
                    ) : (
                      students.map((s) => (
                        <tr key={s.user_id} className="border-b border-border/50">
                          <td className="p-3">
                            <input
                              type="checkbox"
                              checked={selectedStudentIds.includes(s.user_id)}
                              onChange={(e) => {
                                setSelectedStudentIds((prev) =>
                                  e.target.checked ? [...prev, s.user_id] : prev.filter((id) => id !== s.user_id)
                                );
                              }}
                            />
                          </td>
                          <td className="p-3 font-medium text-foreground">{s.display_name}</td>
                          <td className="p-3 font-mono text-muted-foreground">{s.email}</td>
                          <td className="p-3 text-muted-foreground">{s.major_code ?? "—"}</td>
                          <td className="p-3">
                            {s.has_uploaded_transcript ? (
                              <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-emerald-700 dark:text-emerald-300">
                                {s.transcript_status ?? "Đã tải"}
                              </span>
                            ) : (
                              <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-amber-700 dark:text-amber-300">
                                Chưa tải
                              </span>
                            )}
                          </td>
                          <td className="p-3 text-foreground">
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
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={studentPage <= 1}
                    onClick={() => setStudentPage((p) => p - 1)}
                    className="rounded border border-border px-3 py-1 disabled:opacity-40 cursor-pointer"
                  >
                    Trước
                  </button>
                  <button
                    type="button"
                    disabled={studentPage * 20 >= studentsTotal}
                    onClick={() => setStudentPage((p) => p + 1)}
                    className="rounded border border-border px-3 py-1 disabled:opacity-40 cursor-pointer"
                  >
                    Sau
                  </button>
                </div>
              </div>

              {/* Recommendation Sender */}
              <div className="rounded-xl border border-border bg-elevated p-4 space-y-3">
                <h2 className="text-sm font-semibold text-foreground">
                  Gửi khuyến nghị tới sinh viên đã chọn ({selectedStudentIds.length})
                </h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  <select
                    value={recType}
                    onChange={(e) => setRecType(e.target.value as NotificationType)}
                    className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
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
                    className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
                  />
                </div>
                <textarea
                  rows={2}
                  value={recMessage}
                  onChange={(e) => setRecMessage(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background p-2.5 text-xs text-foreground"
                />
                <button
                  type="button"
                  disabled={selectedStudentIds.length === 0 || sendingRec}
                  onClick={() => void handleSendRecommendations()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50 cursor-pointer"
                >
                  <Send size={14} />
                  {sendingRec ? "Đang gửi..." : "Gửi khuyến nghị"}
                </button>
              </div>
            </div>
          )}

          {tab === "curriculum" && (
            <div className="space-y-6">
              <div className="rounded-xl border border-border bg-elevated p-5">
                <h2 className="text-sm font-semibold text-foreground">Tải lên tệp CTĐT gốc (.docx) — Bảo mật Admin</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Tệp CTĐT gốc được lưu trong kho riêng tư; giảng viên thường, sinh viên và AI không bao giờ có quyền tải hoặc xem tệp gốc.
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <input
                    type="text"
                    value={versionLabel}
                    onChange={(e) => setVersionLabel(e.target.value)}
                    placeholder="Nhãn phiên bản (vd: 2026.08-QD901)"
                    className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                  />
                  <label className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white hover:opacity-90 cursor-pointer">
                    {importingDocx ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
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
                  <div className="mt-4 rounded-lg border border-border bg-background/60 p-3 text-xs">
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

              <div className="space-y-3">
                {versions.length === 0 ? (
                  <p className="rounded-xl border border-border bg-elevated p-6 text-center text-sm text-muted-foreground">
                    Chưa có phiên bản CTĐT nào được tải lên.
                  </p>
                ) : (
                  versions.map((v) => (
                    <div
                      key={v.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-elevated p-4"
                    >
                      <div>
                        <p className="text-sm font-semibold text-foreground">
                          {v.major_name_vi} · <span className="font-mono">{v.curriculum_code}</span> ({v.version_label})
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {v.total_credits_required} TC · Tệp gốc: {v.source_filename} · Trạng thái:{" "}
                          <strong className="text-foreground">{v.status}</strong>
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void academicApi.downloadOriginalCurriculum(v.id, v.source_filename)}
                          className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs text-foreground hover:border-brand cursor-pointer"
                        >
                          <Download size={13} /> Tải gốc
                        </button>
                        {v.status !== "published" && (
                          <>
                            <button
                              type="button"
                              onClick={() => void academicApi.publishCurriculumVersion(v.id).then(loadData)}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 cursor-pointer"
                            >
                              <CheckCircle2 size={13} /> Phê duyệt &amp; Công bố
                            </button>
                            <button
                              type="button"
                              onClick={() => void academicApi.rejectCurriculumVersion(v.id).then(loadData)}
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 px-2.5 py-1.5 text-xs text-amber-700 dark:text-amber-300 cursor-pointer"
                            >
                              <XCircle size={13} /> Từ chối
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`Xóa phiên bản CTĐT ${v.version_label} và tệp gốc?`)) {
                                  void academicApi.deleteCurriculumVersion(v.id).then(loadData);
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-500/40 px-2.5 py-1.5 text-xs text-red-700 dark:text-red-300 cursor-pointer"
                            >
                              <Trash2 size={13} /> Xóa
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
