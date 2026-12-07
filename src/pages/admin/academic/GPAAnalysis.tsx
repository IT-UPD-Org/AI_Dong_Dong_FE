import { AnalyticsEmptyState } from "./AnalyticsEmptyState";

export function GPAAnalysis() {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="mb-3">
        <h2 className="text-sm font-semibold text-foreground">
          Phân bố GPA &amp; Xếp loại học lực
        </h2>
        <p className="text-[11px] text-muted-foreground">
          Phân bổ sinh viên theo mức học lực (Xuất sắc, Giỏi, Khá, Trung bình, Yếu)
        </p>
      </div>

      <AnalyticsEmptyState
        status="unsupported"
        title="Chưa có dữ liệu từ hệ thống"
        description="Hệ thống backend chưa cung cấp thống kê phân bố GPA toàn trường. Biểu đồ sẽ hiển thị khi có dữ liệu thực tế."
      />
    </div>
  );
}
