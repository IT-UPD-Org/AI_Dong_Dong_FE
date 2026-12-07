import { AnalyticsEmptyState } from "./AnalyticsEmptyState";

export function AcademicTrendChart() {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="mb-3">
        <h2 className="text-sm font-semibold text-foreground">
          Xu hướng GPA qua các học kỳ
        </h2>
        <p className="text-[11px] text-muted-foreground">
          Biến động điểm trung bình tích lũy theo học kỳ và năm học
        </p>
      </div>

      <AnalyticsEmptyState
        status="unsupported"
        title="Chưa có dữ liệu từ hệ thống"
        description="Chưa có chuỗi thời gian GPA theo học kỳ từ API học vụ. Biểu đồ xu hướng sẽ tự động kích hoạt khi có dữ liệu."
      />
    </div>
  );
}
