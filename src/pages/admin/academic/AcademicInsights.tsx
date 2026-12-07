import {
  AlertCircle,
  AlertTriangle,
  BarChart2,
  CheckCircle2,
  Info,
} from "lucide-react";
import { AnalyticsEmptyState } from "./AnalyticsEmptyState";
import type { AcademicInsightItem } from "./types";

interface AcademicInsightsProps {
  insights: AcademicInsightItem[];
}

const SEVERITY_STYLE: Record<
  AcademicInsightItem["severity"],
  { border: string; iconColor: string; badge: string; Icon: typeof CheckCircle2 }
> = {
  positive: {
    border: "border-l-emerald-600 dark:border-l-emerald-400",
    iconColor: "text-emerald-700 dark:text-emerald-400",
    badge: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
    Icon: CheckCircle2,
  },
  warning: {
    border: "border-l-amber-500",
    iconColor: "text-amber-600 dark:text-amber-400",
    badge: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
    Icon: AlertTriangle,
  },
  critical: {
    border: "border-l-red-600 dark:border-l-red-400",
    iconColor: "text-red-600 dark:text-red-400",
    badge: "bg-red-500/12 text-red-700 dark:text-red-300",
    Icon: AlertCircle,
  },
  info: {
    border: "border-l-blue-600 dark:border-l-blue-400",
    iconColor: "text-blue-600 dark:text-blue-400",
    badge: "bg-blue-500/12 text-blue-700 dark:text-blue-300",
    Icon: Info,
  },
};

export function AcademicInsights({ insights }: AcademicInsightsProps) {
  return (
    <section
      aria-label="Phân tích và nhận định"
      className="rounded-lg border border-border bg-card p-4"
    >
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
            <BarChart2 size={15} className="text-brand-text" />
            Phân tích &amp; Nhận định
          </h2>
          <p className="text-[11px] text-muted-foreground">
            Quan sát thống kê được tính trực tiếp từ dữ liệu thực tế trên hệ thống
          </p>
        </div>
      </div>

      {insights.length === 0 ? (
        <AnalyticsEmptyState
          status="empty"
          compact
          title="Chưa đủ dữ liệu để đưa ra nhận định."
          description="Nhận định sẽ chỉ được tạo khi hệ thống có dữ liệu học vụ thực tế và các chỉ số nền tảng đã được tính toán."
        />
      ) : (
        <div className="grid gap-2.5 md:grid-cols-2">
          {insights.map((item) => {
            const st = SEVERITY_STYLE[item.severity];
            const Icon = st.Icon;
            return (
              <article
                key={item.id}
                className={`rounded-md border border-border/80 border-l-[3px] ${st.border} bg-background/50 p-3`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 min-w-0">
                    <Icon size={14} className={`mt-0.5 shrink-0 ${st.iconColor}`} />
                    <h3 className="text-xs font-semibold leading-4 text-foreground">
                      {item.title}
                    </h3>
                  </div>
                  <span className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${st.badge}`}>
                    {item.metricBadge}
                  </span>
                </div>
                <p className="mt-1.5 pl-5 text-[11px] leading-relaxed text-muted-foreground">
                  {item.detail}
                </p>
                <div className="mt-2 pl-5">
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] text-muted-foreground">
                    <BarChart2 size={10} /> Thống kê dữ liệu hệ thống
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
