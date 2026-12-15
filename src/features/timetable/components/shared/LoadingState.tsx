interface LoadingStateProps {
  variant?: "cards" | "grid" | "list" | "overview";
  label?: string;
}

export function LoadingState({
  variant = "grid",
  label = "Đang tải dữ liệu thời khóa biểu...",
}: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-label={label}
      className="space-y-4 animate-pulse motion-reduce:animate-none"
    >
      <span className="sr-only">{label}</span>

      {variant === "overview" && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-24 rounded-xl border border-border bg-card p-4"
              >
                <div className="h-3 w-20 rounded bg-muted" />
                <div className="mt-3 h-7 w-14 rounded bg-muted" />
                <div className="mt-2 h-2.5 w-24 rounded bg-muted/70" />
              </div>
            ))}
          </div>
          <div className="h-72 rounded-xl border border-border bg-card" />
        </>
      )}

      {variant === "grid" && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4 lg:grid-cols-7">
          {Array.from({ length: 7 }).map((_, i) => (
            <div
              key={i}
              className="flex min-h-[260px] flex-col gap-2.5 rounded-xl border border-border bg-card p-3"
            >
              <div className="h-5 w-20 rounded bg-muted" />
              <div className="h-24 rounded-lg bg-muted/70" />
              <div className="h-20 rounded-lg bg-muted/50" />
            </div>
          ))}
        </div>
      )}

      {variant === "list" && (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="h-10 border-b border-border bg-surface/60" />
          <div className="divide-y divide-border-subtle">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4 px-4 py-3.5">
                <div className="h-4 w-24 rounded bg-muted" />
                <div className="h-4 flex-1 rounded bg-muted/70" />
                <div className="h-4 w-20 rounded bg-muted" />
                <div className="h-4 w-28 rounded bg-muted/70" />
              </div>
            ))}
          </div>
        </div>
      )}

      {variant === "cards" && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-36 rounded-xl border border-border bg-card p-4"
            >
              <div className="h-4 w-32 rounded bg-muted" />
              <div className="mt-3 h-3 w-full rounded bg-muted/70" />
              <div className="mt-2 h-3 w-2/3 rounded bg-muted/60" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
