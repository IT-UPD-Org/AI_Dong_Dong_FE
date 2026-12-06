import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  GitBranch,
  GraduationCap,
  Loader2,
  ShieldAlert,
  Target,
  Upload,
} from "lucide-react";
import {
  academicApi,
  type AcademicAssessment,
  type AcademicNotification,
  type EligibleFileItem,
  type EvidenceStatus,
  type ExtractedCourseRecord,
  type StudentAcademicProfile,
  type TranscriptDetail,
  type TranscriptStatus,
} from "../api/academic.api";
import { ApiError } from "../api/client";
import { useAuth } from "../contexts/AuthContext";

const STATUS_BADGE: Record<TranscriptStatus, { label: string; cls: string }> = {
  uploaded: { label: "Đã tải lên", cls: "bg-blue-500/15 text-blue-700 dark:text-blue-300" },
  processing: { label: "Đang xử lý", cls: "bg-amber-500/15 text-amber-700 dark:text-amber-300" },
  needs_review: { label: "Cần xác nhận", cls: "bg-amber-500/15 text-amber-700 dark:text-amber-300" },
  confirmed: { label: "Đã xác nhận", cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" },
  assessment_pending: { label: "Đang đánh giá", cls: "bg-blue-500/15 text-blue-700 dark:text-blue-300" },
  completed: { label: "Hoàn thành đánh giá", cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" },
  failed: { label: "Xử lý thất bại", cls: "bg-red-500/15 text-red-700 dark:text-red-300" },
};

const EVIDENCE_BADGE: Record<EvidenceStatus, { label: string; cls: string }> = {
  demonstrated_evidence: {
    label: "Có minh chứng học thuật",
    cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  },
  insufficient_evidence: {
    label: "Chưa đủ minh chứng",
    cls: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  },
  not_yet_assessed: {
    label: "Chưa đánh giá",
    cls: "bg-muted text-muted-foreground",
  },
};

type SectionTab = "plo" | "pi" | "gaps" | "career_tree";

export function AcademicDashboardPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [profile, setProfile] = useState<StudentAcademicProfile | null>(null);
  const [assessment, setAssessment] = useState<AcademicAssessment | null>(null);
  const [notifications, setNotifications] = useState<AcademicNotification[]>([]);
  const [availableFiles, setAvailableFiles] = useState<EligibleFileItem[]>([]);
  const [pendingTranscript, setPendingTranscript] = useState<TranscriptDetail | null>(null);
  const [editableCourses, setEditableCourses] = useState<ExtractedCourseRecord[]>([]);

  const [uploading, setUploading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [selectedExistingFileId, setSelectedExistingFileId] = useState("");
  const [activeTab, setActiveTab] = useState<SectionTab>("plo");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isOrdinaryTeacher = user?.role === "teacher";

  const loadAll = useCallback(async () => {
    if (isOrdinaryTeacher) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [prof, notifs, files] = await Promise.all([
        academicApi.getProfile(),
        academicApi.listNotifications(),
        academicApi.listAvailableFiles(),
      ]);
      setProfile(prof);
      setNotifications(notifs);
      setAvailableFiles(files);

      try {
        const stored = await academicApi.getAssessment();
        setAssessment(stored);
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) {
          setAssessment(null);
        } else {
          throw err;
        }
      }

      if (prof.active_transcript_id && prof.last_transcript_status === "needs_review") {
        const detail = await academicApi.getTranscriptDetail(prof.active_transcript_id);
        setPendingTranscript(detail);
        setEditableCourses(detail.courses);
      } else {
        setPendingTranscript(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể tải dữ liệu học vụ.");
    } finally {
      setLoading(false);
    }
  }, [isOrdinaryTeacher]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleUploadFile = async (file: File) => {
    setUploading(true);
    setError(null);
    try {
      const detail = await academicApi.uploadTranscript(file);
      if (detail.status === "needs_review") {
        setPendingTranscript(detail);
        setEditableCourses(detail.courses);
      } else {
        setPendingTranscript(null);
      }
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Tải lên bảng điểm thất bại.");
    } finally {
      setUploading(false);
    }
  };

  const handleSelectExisting = async () => {
    if (!selectedExistingFileId) return;
    setUploading(true);
    setError(null);
    try {
      const detail = await academicApi.selectExistingTranscript(selectedExistingFileId);
      if (detail.status === "needs_review") {
        setPendingTranscript(detail);
        setEditableCourses(detail.courses);
      } else {
        setPendingTranscript(null);
      }
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể xử lý tệp đã chọn.");
    } finally {
      setUploading(false);
    }
  };

  const handleConfirmTranscript = async () => {
    if (!pendingTranscript) return;
    setConfirming(true);
    setError(null);
    try {
      const payload = editableCourses.map((c) => ({
        course_code: c.course_code,
        credits: c.credits,
        raw_grade: c.raw_grade,
        numeric_grade_4: c.numeric_grade_4,
        numeric_grade_10: c.numeric_grade_10,
        letter_grade: c.letter_grade,
        passed: Boolean(c.passed),
        semester_label: c.semester_label,
        is_retake: c.is_retake,
      }));
      const saved = await academicApi.confirmTranscript(pendingTranscript.id, payload);
      setAssessment(saved);
      setPendingTranscript(null);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Xác nhận bảng điểm thất bại.");
    } finally {
      setConfirming(false);
    }
  };

  const careerSemesters = useMemo(() => {
    if (!assessment) return [];
    const grouped = new Map<number, typeof assessment.career_tree.nodes>();
    for (const node of assessment.career_tree.nodes) {
      const list = grouped.get(node.semester_number) ?? [];
      list.push(node);
      grouped.set(node.semester_number, list);
    }
    return Array.from(grouped.entries()).sort((a, b) => a[0] - b[0]);
  }, [assessment]);

  if (isOrdinaryTeacher) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-12">
        <div className="rounded-2xl border border-border bg-elevated p-6 text-center">
          <ShieldAlert className="mx-auto mb-3 text-amber-600 dark:text-amber-400" size={32} />
          <h1 className="text-xl font-semibold text-foreground">Không có quyền truy cập bảng điều khiển sinh viên</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Tài khoản giảng viên không được truy cập trực tiếp dữ liệu đánh giá học vụ của sinh viên.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="w-full min-w-0 px-4 py-6 sm:px-6 sm:py-8">
      <p className="font-mono text-xs uppercase tracking-[.18em] text-brand-text">UAI Academic Intelligence</p>
      <div className="mt-2 mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-[-.05em] text-foreground">
            Đánh giá học vụ &amp; Chuẩn đầu ra
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Kết quả được tính toán xác định theo Chương trình đào tạo chính thức và lưu trữ cố định.
          </p>
        </div>
        {profile?.last_transcript_status && (
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
              STATUS_BADGE[profile.last_transcript_status].cls
            }`}
          >
            <Clock size={14} />
            {STATUS_BADGE[profile.last_transcript_status].label}
          </span>
        )}
      </div>

      {error && (
        <div className="mb-5 flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          <AlertCircle size={16} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Admin Recommendations / Notifications */}
      {notifications.some((n) => !n.is_read) && (
        <section className="mb-6 space-y-2">
          {notifications
            .filter((n) => !n.is_read)
            .map((notif) => (
              <div
                key={notif.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand/30 bg-brand/5 px-4 py-3"
              >
                <div className="flex items-start gap-2.5">
                  <Bell size={16} className="mt-0.5 shrink-0 text-brand-text" />
                  <div>
                    <p className="text-sm font-semibold text-foreground">{notif.title}</p>
                    <p className="text-xs text-muted-foreground">{notif.message}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void academicApi.markNotificationRead(notif.id).then(loadAll);
                  }}
                  className="rounded-lg border border-border bg-elevated px-3 py-1.5 text-xs font-medium text-foreground hover:border-brand cursor-pointer"
                >
                  Đã đọc
                </button>
              </div>
            ))}
        </section>
      )}

      {loading ? (
        <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Đang tải dữ liệu học vụ">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="rounded-xl border border-border bg-elevated p-4 space-y-2.5">
                <div className="h-3 w-24 rounded bg-muted" />
                <div className="h-7 w-20 rounded bg-muted" />
                <div className="h-3 w-28 rounded bg-muted" />
              </div>
            ))}
          </div>
          <div className="rounded-2xl border border-border bg-elevated p-5 space-y-4">
            <div className="h-5 w-56 rounded bg-muted" />
            <div className="grid gap-4 md:grid-cols-2">
              <div className="h-36 rounded-xl border border-dashed border-border bg-muted/40" />
              <div className="h-36 rounded-xl border border-border bg-muted/40" />
            </div>
          </div>
          <div className="rounded-2xl border border-border bg-elevated p-5 space-y-3">
            <div className="flex gap-3 border-b border-border pb-3">
              <div className="h-5 w-28 rounded bg-muted" />
              <div className="h-5 w-28 rounded bg-muted" />
              <div className="h-5 w-28 rounded bg-muted" />
            </div>
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-20 rounded-xl border border-border bg-muted/40" />
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* E1. Academic Overview */}
          {assessment && (
            <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-border bg-elevated p-4">
                <p className="text-xs text-muted-foreground">Tín chỉ tích lũy</p>
                <p className="mt-1 text-2xl font-bold text-foreground">
                  {assessment.summary.completed_credits} / {assessment.summary.total_credits_required}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Còn lại: {assessment.summary.remaining_credits} TC
                </p>
              </div>
              <div className="rounded-xl border border-border bg-elevated p-4">
                <p className="text-xs text-muted-foreground">Tiến độ toàn khóa</p>
                <p className="mt-1 text-2xl font-bold text-brand-text">{assessment.summary.progress_percent}%</p>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full bg-brand transition-all"
                    style={{ width: `${assessment.summary.progress_percent}%` }}
                  />
                </div>
              </div>
              <div className="rounded-xl border border-border bg-elevated p-4">
                <p className="text-xs text-muted-foreground">Học phần hoàn thành</p>
                <p className="mt-1 text-2xl font-bold text-foreground">
                  {assessment.summary.completed_course_count} / {assessment.summary.total_curriculum_course_count}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  CTĐT: {assessment.curriculum_version}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-elevated p-4">
                <p className="text-xs text-muted-foreground">Cập nhật gần nhất</p>
                <p className="mt-1 text-sm font-semibold text-foreground">
                  {new Date(assessment.last_updated_at).toLocaleString("vi-VN")}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Phiên bản đánh giá #{assessment.assessment_version}
                  {assessment.summary.gpa_4 !== null ? ` · GPA4: ${assessment.summary.gpa_4}` : ""}
                </p>
              </div>
            </section>
          )}

          {/* Transcript Upload & Selection Panel */}
          <section className="rounded-2xl border border-border bg-elevated p-5">
            <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
              <FileSpreadsheet size={18} className="text-brand-text" />
              Tải lên hoặc chọn bảng điểm cá nhân
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Hỗ trợ XLSX, XLS, DOCX, PDF (văn bản) và ảnh. Dữ liệu bảng điểm được lưu riêng tư và không dùng để huấn luyện AI.
            </p>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const dropped = e.dataTransfer.files?.[0];
                  if (dropped) void handleUploadFile(dropped);
                }}
                className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
                  isDragging ? "border-brand bg-brand/5" : "border-border bg-background/50"
                }`}
              >
                <Upload size={24} className="mb-2 text-brand-text" />
                <p className="text-sm font-medium text-foreground">Kéo thả tệp bảng điểm vào đây</p>
                <p className="mt-1 text-xs text-muted-foreground">hoặc chọn tệp từ thiết bị (tối đa 20 MB)</p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.docx,.pdf,.png,.jpg,.jpeg,.webp"
                  className="hidden"
                  onChange={(e) => {
                    const picked = e.target.files?.[0];
                    if (picked) void handleUploadFile(picked);
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-3 inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50 cursor-pointer"
                >
                  {uploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                  {uploading ? "Đang xử lý..." : "Chọn tệp bảng điểm"}
                </button>
              </div>

              <div className="flex flex-col justify-between rounded-xl border border-border bg-background/50 p-5">
                <div>
                  <p className="text-sm font-medium text-foreground">Hoặc chọn từ tệp đã tải lên của bạn</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Chỉ hiển thị các tệp thuộc quyền sở hữu của tài khoản hiện tại.
                  </p>
                  <select
                    value={selectedExistingFileId}
                    onChange={(e) => setSelectedExistingFileId(e.target.value)}
                    className="mt-3 w-full rounded-lg border border-border bg-elevated px-3 py-2 text-sm text-foreground"
                  >
                    <option value="">-- Chọn tệp bảng điểm đã tải lên --</option>
                    {availableFiles.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.title} ({f.filename})
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  disabled={!selectedExistingFileId || uploading}
                  onClick={() => void handleSelectExisting()}
                  className="mt-4 w-full rounded-lg border border-border bg-elevated px-4 py-2 text-xs font-semibold text-foreground hover:border-brand disabled:opacity-50 cursor-pointer"
                >
                  Phân tích tệp đã chọn
                </button>
              </div>
            </div>
          </section>

          {/* Pending Transcript Confirmation Panel */}
          {pendingTranscript && (
            <section className="rounded-2xl border border-amber-500/40 bg-amber-500/5 p-5">
              <h2 className="text-base font-semibold text-foreground">
                Xác nhận dữ liệu bảng điểm ({pendingTranscript.source_filename})
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Một số học phần hoặc điểm số cần bạn xác nhận trước khi hệ thống chạy đánh giá chuẩn đầu ra.
              </p>

              {pendingTranscript.extraction_warnings.length > 0 && (
                <ul className="mt-3 list-disc pl-5 text-xs text-amber-700 dark:text-amber-300">
                  {pendingTranscript.extraction_warnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              )}

              {editableCourses.length > 0 && (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-border text-muted-foreground">
                        <th className="py-2 pr-3">Mã HP</th>
                        <th className="py-2 pr-3">Tên học phần</th>
                        <th className="py-2 pr-3">Điểm gốc</th>
                        <th className="py-2 pr-3">Trạng thái đạt</th>
                      </tr>
                    </thead>
                    <tbody>
                      {editableCourses.map((row, idx) => (
                        <tr key={`${row.course_code}-${idx}`} className="border-b border-border/50">
                          <td className="py-2 pr-3 font-mono font-medium text-foreground">{row.course_code}</td>
                          <td className="py-2 pr-3 text-foreground">
                            {row.matched_curriculum_name || row.raw_course_name}
                          </td>
                          <td className="py-2 pr-3 text-muted-foreground">{row.raw_grade ?? "—"}</td>
                          <td className="py-2 pr-3">
                            <select
                              value={row.passed === true ? "pass" : "fail"}
                              onChange={(e) => {
                                const next = [...editableCourses];
                                next[idx] = { ...row, passed: e.target.value === "pass" };
                                setEditableCourses(next);
                              }}
                              className="rounded border border-border bg-elevated px-2 py-1 text-xs text-foreground"
                            >
                              <option value="pass">Đạt</option>
                              <option value="fail">Chưa đạt</option>
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  disabled={confirming}
                  onClick={() => void handleConfirmTranscript()}
                  className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50 cursor-pointer"
                >
                  {confirming ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                  Xác nhận &amp; Chạy đánh giá
                </button>
              </div>
            </section>
          )}

          {/* Detailed Assessment Tabs (E2-E5) */}
          {assessment ? (
            <section className="rounded-2xl border border-border bg-elevated p-5">
              <div className="mb-5 flex flex-wrap gap-1 border-b border-border">
                {(
                  [
                    { id: "plo", label: "Chuẩn đầu ra (PLO)", Icon: GraduationCap },
                    { id: "pi", label: "Chỉ số đánh giá (PI)", Icon: CheckCircle2 },
                    { id: "gaps", label: "Lỗ hổng kỹ năng", Icon: Target },
                    { id: "career_tree", label: "Cây lộ trình (Career Tree)", Icon: GitBranch },
                  ] as const
                ).map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    className={`-mb-px flex items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-sm transition-colors cursor-pointer ${
                      activeTab === id
                        ? "border-brand font-semibold text-brand-text"
                        : "border-transparent text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Icon size={15} />
                    {label}
                  </button>
                ))}
              </div>

              {activeTab === "plo" && (
                <div className="space-y-3">
                  <p className="text-xs text-muted-foreground">
                    Lưu ý: Đánh giá PLO phản ánh minh chứng học phần trong CTĐT, không đồng nghĩa chứng nhận năng lực hành nghề.
                  </p>
                  {assessment.plo_evaluations.map((plo) => (
                    <div key={plo.plo_code} className="rounded-xl border border-border bg-background/50 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-sm font-bold text-foreground">{plo.plo_code}</span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            EVIDENCE_BADGE[plo.evidence_status].cls
                          }`}
                        >
                          {EVIDENCE_BADGE[plo.evidence_status].label}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm text-foreground">{plo.description_vi}</p>
                      <p className="mt-2 text-xs text-muted-foreground">
                        PI có minh chứng: {plo.demonstrated_pis}/{plo.total_pis} · Chưa đủ minh chứng:{" "}
                        {plo.insufficient_pis} · Chưa đánh giá: {plo.not_yet_assessed_pis}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {activeTab === "pi" && (
                <div className="space-y-3">
                  {assessment.pi_evaluations.map((pi) => (
                    <div key={pi.pi_code} className="rounded-xl border border-border bg-background/50 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-foreground">
                          {pi.plo_code} · {pi.pi_code}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            EVIDENCE_BADGE[pi.evidence_status].cls
                          }`}
                        >
                          {EVIDENCE_BADGE[pi.evidence_status].label}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-foreground">{pi.description_vi}</p>
                      {pi.supporting_courses.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {pi.supporting_courses.map((sc) => (
                            <span
                              key={sc.course_code}
                              className="rounded-md border border-border bg-elevated px-2 py-0.5 font-mono text-[11px] text-foreground"
                            >
                              {sc.course_code} ({sc.contribution_level}
                              {sc.is_core_assessed ? ",A" : ""})
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {activeTab === "gaps" && (
                <div className="space-y-3">
                  {assessment.skill_gaps.length === 0 ? (
                    <p className="py-6 text-center text-sm text-muted-foreground">
                      Tất cả chỉ số PI đều đã có minh chứng học thuật.
                    </p>
                  ) : (
                    assessment.skill_gaps.map((gap) => (
                      <div key={gap.pi_code} className="rounded-xl border border-border bg-background/50 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-xs font-bold text-foreground">
                            {gap.plo_code} · {gap.pi_code}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                              EVIDENCE_BADGE[gap.evidence_status].cls
                            }`}
                          >
                            {EVIDENCE_BADGE[gap.evidence_status].label}
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-foreground">{gap.pi_description_vi}</p>
                        {gap.eligible_now_course_codes.length > 0 && (
                          <p className="mt-2 text-xs text-emerald-700 dark:text-emerald-300">
                            Học phần có thể học ngay: {gap.eligible_now_course_codes.join(", ")}
                          </p>
                        )}
                        {gap.recommended_course_codes.length > 0 && (
                          <p className="mt-1 text-xs text-muted-foreground">
                            Học phần liên quan trong CTĐT: {gap.recommended_course_codes.join(", ")}
                          </p>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {activeTab === "career_tree" && (
                <div className="grid gap-4 md:grid-cols-2">
                  {careerSemesters.map(([semNum, nodes]) => (
                    <div key={semNum} className="rounded-xl border border-border bg-background/50 p-4">
                      <h3 className="mb-3 font-mono text-xs font-bold uppercase tracking-wider text-brand-text">
                        Học kỳ {semNum}
                      </h3>
                      <div className="space-y-2">
                        {nodes.map((node) => (
                          <div
                            key={node.course_code}
                            className="flex items-center justify-between gap-2 rounded-lg border border-border bg-elevated px-3 py-2 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-medium text-foreground">
                                <span className="mr-1.5 font-mono text-muted-foreground">{node.course_code}</span>
                                {node.name_vi}
                              </p>
                              <p className="text-[11px] text-muted-foreground">
                                {node.credits} TC · {node.plo_codes.join(", ") || "Đại cương"}
                              </p>
                            </div>
                            <span
                              className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                node.status === "completed"
                                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                  : node.status === "eligible"
                                    ? "bg-blue-500/15 text-blue-700 dark:text-blue-300"
                                    : node.status === "blocked"
                                      ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                      : "bg-muted text-muted-foreground"
                              }`}
                            >
                              {node.status === "completed"
                                ? "Đã đạt"
                                : node.status === "eligible"
                                  ? "Sẵn sàng"
                                  : node.status === "blocked"
                                    ? "Chưa đủ TQ/HT"
                                    : node.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          ) : (
            <section className="rounded-2xl border border-border bg-elevated p-8 text-center">
              <GraduationCap className="mx-auto mb-3 text-muted-foreground" size={32} />
              <h2 className="text-base font-semibold text-foreground">Chưa có kết quả đánh giá học vụ</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Hãy tải lên bảng điểm cá nhân hoặc chọn tệp có sẵn ở trên để hệ thống phân tích và lưu kết quả.
              </p>
            </section>
          )}
        </div>
      )}
    </main>
  );
}
