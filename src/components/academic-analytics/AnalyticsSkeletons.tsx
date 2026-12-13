/**
 * Dedicated skeletons matched closely to real UI dimensions to prevent layout shift (CLS).
 */

export function StudentListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div
      className="divide-y divide-border-subtle px-4 animate-pulse motion-reduce:animate-none"
      aria-busy="true"
      aria-label="Đang tải danh sách sinh viên"
    >
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center justify-between gap-3 py-3">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="h-3.5 w-32 rounded bg-muted" />
            <div className="h-2.5 w-24 rounded bg-muted/80" />
          </div>
          <div className="h-4 w-12 rounded-full bg-muted/80" />
        </div>
      ))}
    </div>
  );
}

export function StudentDetailSkeleton() {
  return (
    <div
      className="space-y-4 animate-pulse motion-reduce:animate-none"
      aria-busy="true"
      aria-label="Đang tải thông tin sinh viên"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="rounded-lg bg-surface/60 p-3 space-y-2">
            <div className="h-2.5 w-16 rounded bg-muted" />
            <div className="h-3.5 w-24 rounded bg-muted" />
          </div>
        ))}
      </div>
      <ConversationHistorySkeleton />
    </div>
  );
}

export function ConversationHistorySkeleton({ count = 3 }: { count?: number }) {
  return (
    <div
      className="space-y-2.5 animate-pulse motion-reduce:animate-none"
      aria-busy="true"
      aria-label="Đang tải lịch sử hội thoại"
    >
      <div className="flex gap-2">
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="h-7 w-28 rounded-md bg-muted/80" />
        ))}
      </div>
      <div className="rounded-xl border border-border-subtle bg-surface/40 p-4 space-y-3">
        <div className="h-3 w-40 rounded bg-muted" />
        <div className="h-12 rounded-lg bg-muted/70" />
        <div className="h-16 rounded-lg bg-muted/60" />
      </div>
    </div>
  );
}

export function IssueCardsSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div
      className="space-y-4 animate-pulse motion-reduce:animate-none"
      aria-busy="true"
      aria-label="Đang phân tích hội thoại sinh viên"
    >
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="rounded-xl border border-border-subtle bg-card p-5 space-y-3.5"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="h-4 w-56 rounded bg-muted" />
            <div className="h-4 w-20 rounded-full bg-muted/80" />
          </div>
          <div className="flex gap-4">
            <div className="h-3 w-28 rounded bg-muted/80" />
            <div className="h-3 w-24 rounded bg-muted/70" />
            <div className="h-3 w-24 rounded bg-muted/70" />
          </div>
          <div className="h-1.5 w-full rounded-full bg-muted/70" />
          <div className="space-y-2 pt-1">
            <div className="h-3 w-full rounded bg-muted/70" />
            <div className="h-3 w-4/5 rounded bg-muted/60" />
          </div>
          <div className="flex justify-end">
            <div className="h-4 w-24 rounded bg-muted/80" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function NarrativeReportSkeleton() {
  return (
    <div
      className="rounded-xl border border-border-subtle bg-card p-6 sm:p-8 space-y-6 animate-pulse motion-reduce:animate-none"
      aria-busy="true"
      aria-label="Đang tạo bản phân tích bằng lời"
    >
      <div className="space-y-2">
        <div className="h-3 w-36 rounded bg-muted/80" />
        <div className="h-5 w-64 rounded bg-muted" />
      </div>
      <div className="space-y-2.5">
        <div className="h-3.5 w-full rounded bg-muted/75" />
        <div className="h-3.5 w-11/12 rounded bg-muted/75" />
        <div className="h-3.5 w-5/6 rounded bg-muted/70" />
      </div>
      <div className="space-y-2.5">
        <div className="h-3.5 w-full rounded bg-muted/75" />
        <div className="h-3.5 w-10/12 rounded bg-muted/70" />
        <div className="h-3.5 w-3/4 rounded bg-muted/65" />
      </div>
      <div className="space-y-2.5 border-l-2 border-brand/30 pl-4">
        <div className="h-3.5 w-44 rounded bg-muted" />
        <div className="h-3.5 w-11/12 rounded bg-muted/70" />
        <div className="h-3.5 w-4/5 rounded bg-muted/65" />
      </div>
    </div>
  );
}
