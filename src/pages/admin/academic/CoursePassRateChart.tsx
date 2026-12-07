import { AnalyticsEmptyState } from "./AnalyticsEmptyState";

export function CoursePassRateChart() {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="mb-3">
        <h2 className="text-sm font-semibold text-foreground">
          Tỷ lệ đạt theo học phần
        </h2>
        <p className="text-[11px] text-muted-foreground">
          Theo dõi tỷ lệ đạt học phần và nhận diện học phần có tỷ lệ không đạt cao
        </p>
      </div>

      <AnalyticsEmptyState
        status="unsupported"
        title="Chưa có dữ liệu từ hệ thống"
        description="Hệ thống backend chưa cung cấp thống kê tỷ lệ đạt theo từng học phần."
      />
    </div>
  );
}
