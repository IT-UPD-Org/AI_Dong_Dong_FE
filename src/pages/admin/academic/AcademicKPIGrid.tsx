import type { KPIMetric } from "./types";

interface AcademicKPIGridProps {
  metrics: KPIMetric[];
}

export function AcademicKPIGrid({ metrics }: AcademicKPIGridProps) {
  return (
    <section
      aria-label="Chỉ số tổng quan đào tạo"
      className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6"
    >
      {metrics.map((m) => {
        const isReady = m.status === "ready" && m.value !== null;

        return (
          <div
            key={m.id}
            className="flex flex-col justify-between rounded-lg border border-border bg-card p-3.5"
          >
            <p className="text-[11px] font-medium leading-4 text-muted-foreground">
              {m.label}
            </p>

            {isReady ? (
              <>
                <div className="mt-2.5 flex items-baseline gap-1 min-w-0">
                  <span className="truncate text-xl font-bold tracking-tight text-foreground tabular-nums">
                    {m.value}
                  </span>
                  {m.unit && (
                    <span className="text-[11px] font-normal text-muted-foreground">
                      {m.unit}
                    </span>
                  )}
                </div>
                <p className="mt-1.5 truncate text-[11px] text-muted-foreground">
                  {m.subtext ?? "Dữ liệu hệ thống"}
                </p>
              </>
            ) : (
              <div className="mt-2.5">
                <p className="text-xs font-medium text-muted-foreground">
                  {m.emptyLabel}
                </p>
                <p className="mt-1 text-[10px] text-muted-foreground/80">
                  {m.status === "unsupported"
                    ? "API chưa hỗ trợ chỉ số này"
                    : "Chưa có dữ liệu học vụ"}
                </p>
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}
