import type { ReportAnalyticsOverview, ReportCategory, ReportUnitMetric } from "../../api/reports.api";
import { DataOriginBadge } from "./ReportStatusBadge";

interface Props {
  overview: ReportAnalyticsOverview | null;
  activeCategory: ReportCategory | null;
  unitMetrics: ReportUnitMetric[];
}

const TRAINING_PILLARS = [
  { title: "Course Performance", desc: "Hiệu quả học phần, tỷ lệ đạt & phân bố điểm theo kỳ." },
  { title: "Cohort & Class Analytics", desc: "Phân tích tiến độ theo khóa tuyển sinh và lớp chuyên ngành." },
  { title: "Curriculum Effectiveness", desc: "Độ phủ chuẩn đầu ra PLO/PI & hiệu quả khung CTĐT." },
  { title: "Teaching Quality Indicators", desc: "Chỉ số chất lượng giảng dạy và phản hồi học phần." },
  { title: "Training Progress", desc: "Tiến độ tích lũy tín chỉ & điều kiện tốt nghiệp." },
  { title: "Predictive & Decision-support", desc: "Cảnh báo sớm nguy cơ chậm tiến độ & hỗ trợ điều hành." },
];

export function ReportOverviewCards({ overview, activeCategory, unitMetrics }: Props) {
  return (
    <div className="space-y-4">
      {overview && (
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-border bg-elevated p-4">
            <p className="text-xs text-muted-foreground">Tổng báo cáo (phạm vi quyền)</p>
            <p className="mt-1 text-2xl font-bold text-foreground">{overview.total_reports}</p>
          </div>
          <div className="rounded-xl border border-border bg-elevated p-4">
            <p className="text-xs text-muted-foreground">Chờ rà soát / phê duyệt</p>
            <p className="mt-1 text-2xl font-bold text-amber-600 dark:text-amber-400">
              {overview.submitted_count + overview.under_review_count}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-elevated p-4">
            <p className="text-xs text-muted-foreground">Đã phê duyệt &amp; công bố</p>
            <p className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {overview.approved_count + overview.published_count}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-elevated p-4">
            <p className="text-xs text-muted-foreground">Bản nháp / Cần chỉnh sửa</p>
            <p className="mt-1 text-2xl font-bold text-foreground">
              {overview.draft_count + overview.revision_required_count}
            </p>
          </div>
        </section>
      )}

      {activeCategory && (
        <section className="rounded-2xl border border-border bg-elevated p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-foreground">{activeCategory.name}</h2>
              <p className="mt-1 text-xs text-muted-foreground">{activeCategory.description}</p>
              <p className="mt-1.5 text-xs text-muted-foreground">
                Đơn vị chủ trì: <span className="font-medium text-foreground">{activeCategory.responsible_unit}</span>
              </p>
            </div>
            <DataOriginBadge origin={activeCategory.data_origin} />
          </div>

          {activeCategory.available_templates.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {activeCategory.available_templates.map((tpl) => (
                <span
                  key={tpl}
                  className="rounded-md border border-border bg-background px-2.5 py-1 text-[11px] text-muted-foreground"
                >
                  Mẫu: {tpl}
                </span>
              ))}
            </div>
          )}

          {/* Tab 9: Preserve Training Intelligence 6-pillar framework */}
          {activeCategory.id === "training_analytics" && (
            <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {TRAINING_PILLARS.map((pillar) => (
                <div key={pillar.title} className="rounded-xl border border-border bg-background/60 p-3">
                  <p className="font-mono text-xs font-semibold text-brand-text">{pillar.title}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{pillar.desc}</p>
                </div>
              ))}
            </div>
          )}

          {/* Tab 10: Executive cross-unit breakdown */}
          {activeCategory.id === "executive_summary" && unitMetrics.length > 0 && (
            <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
              {unitMetrics.slice(0, 6).map((u) => (
                <div key={u.organizational_unit} className="rounded-xl border border-border bg-background/60 p-3">
                  <p className="truncate text-xs font-semibold text-foreground">{u.organizational_unit}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Tổng: {u.total} · Công bố: {u.published} · Đang xử lý: {u.in_progress}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
