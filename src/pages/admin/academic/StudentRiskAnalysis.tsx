import { Lock, ShieldAlert } from "lucide-react";
import { AnalyticsEmptyState } from "./AnalyticsEmptyState";

interface StudentRiskAnalysisProps {
  onOpenStudentRecords: () => void;
}

export function StudentRiskAnalysis({
  onOpenStudentRecords,
}: StudentRiskAnalysisProps) {
  return (
    <section
      aria-label="Phân tích rủi ro học vụ"
      className="rounded-lg border border-border bg-card p-4 space-y-3"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <ShieldAlert size={15} className="text-muted-foreground" />
            <h2 className="text-sm font-semibold text-foreground">
              Phân tích rủi ro học vụ sinh viên
            </h2>
          </div>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            Tổng hợp cảnh báo học vụ, GPA thấp, nợ học phần và nguy cơ chậm tiến độ tốt nghiệp (ẩn danh theo nhóm)
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenStudentRecords}
          className="inline-flex h-7 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-[11px] font-medium text-foreground hover:border-brand cursor-pointer"
        >
          <Lock size={11} className="text-muted-foreground" />
          Danh sách sinh viên (Admin)
        </button>
      </div>

      <AnalyticsEmptyState
        status="unsupported"
        title="Chưa có dữ liệu từ hệ thống"
        description="Hệ thống backend chưa cung cấp chỉ số phân loại rủi ro học vụ (Critical / High / Medium / Low). Dữ liệu sẽ hiển thị khi API phân tích rủi ro được tích hợp."
      />
    </section>
  );
}
