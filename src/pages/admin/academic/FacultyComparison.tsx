import { useMemo, useState } from "react";
import { AnalyticsEmptyState } from "./AnalyticsEmptyState";
import type { GroupComparisonRow } from "./types";

interface FacultyComparisonProps {
  facultyRows: GroupComparisonRow[];
  majorRows: GroupComparisonRow[];
}

type ComparisonMetric = "totalStudents" | "uploadRatePercent" | "completionRatePercent";

const METRIC_META: Record<
  ComparisonMetric,
  { label: string; isPercent: boolean; format: (v: number) => string }
> = {
  totalStudents: {
    label: "Tổng số sinh viên",
    isPercent: false,
    format: (v) => `${v.toLocaleString("vi-VN")} SV`,
  },
  uploadRatePercent: {
    label: "Tỷ lệ tải bảng điểm",
    isPercent: true,
    format: (v) => `${v.toFixed(1)}%`,
  },
  completionRatePercent: {
    label: "Tỷ lệ hoàn thành đánh giá",
    isPercent: true,
    format: (v) => `${v.toFixed(1)}%`,
  },
};

export function FacultyComparison({
  facultyRows,
  majorRows,
}: FacultyComparisonProps) {
  const [dimension, setDimension] = useState<"faculty" | "major">("faculty");
  const [metric, setMetric] = useState<ComparisonMetric>("completionRatePercent");

  const activeRows = useMemo(() => {
    const source = dimension === "faculty" ? facultyRows : majorRows;
    return [...source].sort((a, b) => b[metric] - a[metric]);
  }, [dimension, facultyRows, majorRows, metric]);

  const meta = METRIC_META[metric];
  const maxVal = meta.isPercent
    ? 100
    : Math.max(...activeRows.map((r) => r.totalStudents), 1);

  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-foreground">
            So sánh theo Khoa &amp; Ngành đào tạo
          </h2>
          <p className="text-[11px] text-muted-foreground">
            Đối sánh trực tiếp từ dữ liệu thực tế trả về bởi hệ thống học vụ
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex rounded-md border border-border bg-background p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setDimension("faculty")}
              className={`rounded px-2 py-0.5 cursor-pointer ${
                dimension === "faculty"
                  ? "bg-brand-soft/70 font-semibold text-brand-text"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Theo Khoa
            </button>
            <button
              type="button"
              onClick={() => setDimension("major")}
              className={`rounded px-2 py-0.5 cursor-pointer ${
                dimension === "major"
                  ? "bg-brand-soft/70 font-semibold text-brand-text"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Theo Ngành
            </button>
          </div>

          <select
            aria-label="Chọn tiêu chí so sánh"
            value={metric}
            onChange={(e) => setMetric(e.target.value as ComparisonMetric)}
            className="h-7 rounded-md border border-border bg-background px-2 text-[11px] font-medium text-foreground outline-none focus:border-brand cursor-pointer"
          >
            <option value="completionRatePercent">Tỷ lệ hoàn thành đánh giá</option>
            <option value="uploadRatePercent">Tỷ lệ tải bảng điểm</option>
            <option value="totalStudents">Tổng số sinh viên</option>
          </select>
        </div>
      </div>

      {activeRows.length === 0 ? (
        <div className="mt-3">
          <AnalyticsEmptyState
            status="empty"
            title="Chưa có thông tin"
            description={
              dimension === "faculty"
                ? "Hệ thống chưa ghi nhận dữ liệu phân nhóm theo Khoa."
                : "Hệ thống chưa ghi nhận dữ liệu phân nhóm theo Ngành."
            }
          />
        </div>
      ) : (
        <div className="mt-4 space-y-2.5">
          {activeRows.map((row, idx) => {
            const val = row[metric];
            const widthPct = maxVal > 0 ? Math.min(100, (val / maxVal) * 100) : 0;

            return (
              <div key={row.id} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="w-4 shrink-0 font-mono text-[10px] text-muted-foreground">
                      {idx + 1}.
                    </span>
                    <span className="truncate font-medium text-foreground">{row.label}</span>
                    <span className="hidden shrink-0 text-[11px] text-muted-foreground sm:inline">
                      · {row.totalStudents.toLocaleString("vi-VN")} SV
                    </span>
                  </div>
                  <span className="shrink-0 font-mono text-xs font-semibold text-foreground tabular-nums">
                    {meta.format(val)}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-sm bg-muted/80">
                  <div
                    className="h-full rounded-sm bg-brand"
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
