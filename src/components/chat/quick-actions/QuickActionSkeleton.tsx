export function QuickActionSkeleton() {
  return (
    <div
      role="status"
      aria-label="Đang tải trợ lý học tập thông minh..."
      className="grid w-full grid-cols-1 gap-3 sm:grid-cols-3"
    >
      <span className="sr-only">Đang tải trợ lý học tập thông minh...</span>
      {[0, 1, 2].map((index) => (
        <div
          key={index}
          aria-hidden="true"
          className="flex min-h-[120px] flex-col justify-between rounded-2xl border border-border bg-card p-4 text-left"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="size-9 rounded-xl bg-muted animate-pulse motion-reduce:animate-none" />
            <div className="h-4 w-14 rounded-full bg-muted/80 animate-pulse motion-reduce:animate-none" />
          </div>
          <div className="mt-3 space-y-2">
            <div className="h-4 w-3/4 rounded-md bg-muted animate-pulse motion-reduce:animate-none" />
            <div className="h-3 w-full rounded-md bg-muted/70 animate-pulse motion-reduce:animate-none" />
            <div className="h-3 w-4/5 rounded-md bg-muted/60 animate-pulse motion-reduce:animate-none" />
          </div>
        </div>
      ))}
    </div>
  );
}
