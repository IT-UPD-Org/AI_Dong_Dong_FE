export function TimetableOverviewSkeleton() {
  return (
    <div
      role="status"
      aria-label="Đang tải tổng quan thời khóa biểu..."
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
    >
      <span className="sr-only">Đang tải tổng quan thời khóa biểu...</span>
      {[0, 1, 2, 3].map((i) => (
        <div
          key={i}
          aria-hidden="true"
          className="rounded-xl border border-border bg-card p-4 space-y-2.5"
        >
          <div className="h-3.5 w-28 rounded bg-muted animate-pulse motion-reduce:animate-none" />
          <div className="h-6 w-20 rounded bg-muted animate-pulse motion-reduce:animate-none" />
          <div className="h-3 w-36 rounded bg-muted/70 animate-pulse motion-reduce:animate-none" />
        </div>
      ))}
    </div>
  );
}

export function GmailIntegrationSkeleton() {
  return (
    <div
      role="status"
      aria-label="Đang tải trạng thái kết nối Gmail..."
      className="rounded-xl border border-border bg-card p-5 space-y-4"
    >
      <span className="sr-only">Đang tải trạng thái kết nối Gmail...</span>
      <div className="flex items-center justify-between gap-3">
        <div className="h-5 w-44 rounded bg-muted animate-pulse motion-reduce:animate-none" />
        <div className="h-6 w-24 rounded-full bg-muted animate-pulse motion-reduce:animate-none" />
      </div>
      <div className="space-y-2.5">
        <div className="h-10 w-full rounded-lg bg-muted/70 animate-pulse motion-reduce:animate-none" />
        <div className="h-10 w-full rounded-lg bg-muted/70 animate-pulse motion-reduce:animate-none" />
      </div>
      <div className="flex flex-wrap gap-2">
        <div className="h-9 w-32 rounded-lg bg-muted animate-pulse motion-reduce:animate-none" />
        <div className="h-9 w-28 rounded-lg bg-muted/80 animate-pulse motion-reduce:animate-none" />
      </div>
    </div>
  );
}

export function AcademicTermSkeleton() {
  return (
    <div
      role="status"
      aria-label="Đang tải danh sách học kỳ..."
      className="rounded-xl border border-border bg-card p-5 space-y-4"
    >
      <span className="sr-only">Đang tải danh sách học kỳ...</span>
      <div className="flex items-center justify-between gap-3">
        <div className="h-5 w-40 rounded bg-muted animate-pulse motion-reduce:animate-none" />
        <div className="h-9 w-28 rounded-lg bg-muted animate-pulse motion-reduce:animate-none" />
      </div>
      <div className="space-y-2.5">
        {[0, 1].map((i) => (
          <div
            key={i}
            className="h-16 w-full rounded-lg border border-border bg-muted/40 animate-pulse motion-reduce:animate-none"
          />
        ))}
      </div>
    </div>
  );
}

export function WeeklyArchiveSkeleton() {
  return (
    <div
      role="status"
      aria-label="Đang tải danh sách thời khóa biểu theo tuần..."
      className="rounded-xl border border-border bg-card p-5 space-y-4"
    >
      <span className="sr-only">Đang tải danh sách thời khóa biểu theo tuần...</span>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="h-5 w-52 rounded bg-muted animate-pulse motion-reduce:animate-none" />
        <div className="flex flex-wrap gap-2">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-9 w-28 rounded-lg bg-muted/70 animate-pulse motion-reduce:animate-none"
            />
          ))}
        </div>
      </div>
      <div className="space-y-2">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-12 w-full rounded-lg bg-muted/50 animate-pulse motion-reduce:animate-none"
          />
        ))}
      </div>
    </div>
  );
}

export function TimetableRulesSkeleton() {
  return (
    <div
      role="status"
      aria-label="Đang tải cấu hình quy tắc tiết học..."
      className="rounded-xl border border-border bg-card p-5 space-y-3"
    >
      <span className="sr-only">Đang tải cấu hình quy tắc tiết học...</span>
      <div className="h-5 w-48 rounded bg-muted animate-pulse motion-reduce:animate-none" />
      <div className="h-10 w-full rounded-lg bg-muted/50 animate-pulse motion-reduce:animate-none" />
      <div className="h-10 w-full rounded-lg bg-muted/50 animate-pulse motion-reduce:animate-none" />
    </div>
  );
}

export function TimetableSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Đang tải quản lý thời khóa biểu...">
      <span className="sr-only">Đang tải quản lý thời khóa biểu...</span>
      <TimetableOverviewSkeleton />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <GmailIntegrationSkeleton />
        <AcademicTermSkeleton />
      </div>
      <WeeklyArchiveSkeleton />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <TimetableRulesSkeleton />
        <TimetableRulesSkeleton />
      </div>
    </div>
  );
}
