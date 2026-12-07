import { useState } from "react";
import { Loader2, Plus, X } from "lucide-react";
import { reportsApi, type ReportCategory, type ReportDetail } from "../../api/reports.api";

interface Props {
  category: ReportCategory;
  defaultUnit: string;
  onClose: () => void;
  onCreated: (report: ReportDetail) => void;
}

const CATEGORY_DEFAULT_FIELDS: Record<string, Array<{ key: string; label: string; placeholder: string }>> = {
  student_affairs: [
    { key: "conduct_score_completion_rate", label: "Tỷ lệ hoàn thành ĐRL (%)", placeholder: "vd: 92%" },
    { key: "outstanding_student_cases", label: "Số trường hợp tồn đọng", placeholder: "vd: 4" },
  ],
  examination: [
    { key: "exams_completed", label: "Số ca thi đã hoàn thành", placeholder: "vd: 48" },
    { key: "grading_progress_percent", label: "Tiến độ rọc phách & chấm thi (%)", placeholder: "vd: 80%" },
    { key: "pending_score_entries", label: "Số lớp học phần chưa nhập điểm", placeholder: "vd: 3" },
  ],
  events: [
    { key: "event_name", label: "Tên sự kiện", placeholder: "Tên sự kiện chính" },
    { key: "participant_count", label: "Số lượng tham gia", placeholder: "vd: 250" },
  ],
  scientific_research: [
    { key: "active_projects", label: "Số đề tài đang triển khai", placeholder: "vd: 12" },
    { key: "publications_count", label: "Số công bố / bài báo", placeholder: "vd: 6" },
  ],
  office_operations: [
    { key: "assigned_tasks", label: "Số đầu việc được giao", placeholder: "vd: 20" },
    { key: "completed_tasks", label: "Số đầu việc hoàn thành", placeholder: "vd: 17" },
  ],
  faculty_operations: [
    { key: "faculty_tasks_completed", label: "Tiến độ nhiệm vụ khoa (%)", placeholder: "vd: 85%" },
    { key: "academic_advising_notes", label: "Ghi chú cố vấn học tập", placeholder: "Tóm tắt tình hình học vụ" },
  ],
  upcoming_events: [
    { key: "event_date", label: "Ngày diễn ra dự kiến", placeholder: "YYYY-MM-DD" },
    { key: "preparation_deadline", label: "Hạn hoàn tất chuẩn bị", placeholder: "YYYY-MM-DD" },
    { key: "early_warning", label: "Cảnh báo sớm (nếu có)", placeholder: "Không có / Mô tả rủi ro" },
  ],
  work_progress: [
    { key: "completion_percent", label: "Tỷ lệ hoàn thành (%)", placeholder: "vd: 75" },
    { key: "delayed_tasks_count", label: "Số đầu việc trễ hạn", placeholder: "vd: 2" },
    { key: "dependencies", label: "Phụ thuộc liên đơn vị", placeholder: "Đơn vị phối hợp" },
  ],
  training_analytics: [
    { key: "course_pass_rate", label: "Tỷ lệ đạt học phần (%)", placeholder: "vd: 88%" },
    { key: "cohort_focus", label: "Khóa / Lớp trọng tâm", placeholder: "vd: K2023 - CNTT" },
  ],
  executive_summary: [
    { key: "key_kpis", label: "KPI trọng yếu toàn trường", placeholder: "Tóm tắt chỉ số chính" },
    { key: "critical_issues", label: "Vấn đề tồn đọng cần chỉ đạo", placeholder: "Mô tả ngắn gọn" },
  ],
};

export function ReportCreateDialog({ category, defaultUnit, onClose, onCreated }: Props) {
  const [title, setTitle] = useState("");
  const [period, setPeriod] = useState("HK1-2026");
  const [unit, setUnit] = useState(defaultUnit || category.responsible_unit);
  const [summary, setSummary] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const schemaFields = CATEGORY_DEFAULT_FIELDS[category.id] ?? [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const reportData: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(fields)) {
        if (v.trim()) reportData[k] = v.trim();
      }
      const created = await reportsApi.createReport({
        category_id: category.id,
        title: title.trim(),
        reporting_period: period.trim(),
        organizational_unit: unit.trim(),
        summary: summary.trim() || undefined,
        report_data: reportData,
      });
      onCreated(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Tạo báo cáo thất bại.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-border bg-elevated p-5 sm:p-6 shadow-xl space-y-4"
      >
        <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-brand-text">{category.short_name}</p>
            <h2 className="mt-1 text-lg font-bold text-foreground">Tạo báo cáo mới (Bản nháp)</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {error && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-medium text-foreground">Tiêu đề báo cáo *</label>
            <input
              required
              minLength={3}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={`vd: ${category.available_templates[0] ?? category.name}`}
              className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block font-medium text-foreground">Kỳ báo cáo *</label>
              <input
                required
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
              />
            </div>
            <div>
              <label className="block font-medium text-foreground">Đơn vị lập báo cáo *</label>
              <input
                required
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
              />
            </div>
          </div>

          <div>
            <label className="block font-medium text-foreground">Tóm tắt nội dung</label>
            <textarea
              rows={2}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Tóm tắt ngắn gọn tình hình và đề xuất..."
              className="mt-1 w-full rounded-lg border border-border bg-background p-2.5 text-sm text-foreground"
            />
          </div>

          {schemaFields.length > 0 && (
            <div className="space-y-2.5 border-t border-border pt-3">
              <p className="font-semibold text-foreground">Chỉ tiêu đặc thù của {category.short_name}</p>
              {schemaFields.map((f) => (
                <div key={f.key}>
                  <label className="block text-muted-foreground">{f.label}</label>
                  <input
                    type="text"
                    value={fields[f.key] ?? ""}
                    onChange={(e) => setFields((prev) => ({ ...prev, [f.key]: e.target.value }))}
                    placeholder={f.placeholder}
                    className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-1.5 text-sm text-foreground"
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-border pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-border px-4 py-2 text-xs font-medium text-foreground cursor-pointer"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            {submitting ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
            Lưu bản nháp
          </button>
        </div>
      </form>
    </div>
  );
}
