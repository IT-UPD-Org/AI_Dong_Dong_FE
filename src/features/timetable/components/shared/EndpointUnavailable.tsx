import { PlugZap, RefreshCw } from "lucide-react";

interface EndpointUnavailableProps {
  title?: string;
  description?: string;
  endpoint?: string;
  onRetry?: () => void;
}

export function EndpointUnavailable({
  title = "Dịch vụ Thời khóa biểu chưa khả dụng trên máy chủ",
  description = "API quản lý thời khóa biểu chưa được kích hoạt hoặc chưa triển khai tại Backend. Dữ liệu sẽ tự động hiển thị ngay khi dịch vụ sẵn sàng.",
  endpoint,
  onRetry,
}: EndpointUnavailableProps) {
  return (
    <div
      role="status"
      data-testid="timetable-endpoint-unavailable"
      className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-surface/50 px-6 py-10 text-center"
    >
      <div className="mb-3 flex size-11 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground">
        <PlugZap size={20} aria-hidden="true" />
      </div>
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      <p className="mt-1.5 max-w-md text-xs leading-relaxed text-muted-foreground">
        {description}
      </p>
      {endpoint && (
        <p className="mt-2 rounded-md border border-border-subtle bg-card px-2.5 py-1 font-mono text-[11px] text-muted-foreground">
          {endpoint}
        </p>
      )}
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-hover cursor-pointer"
        >
          <RefreshCw size={13} aria-hidden="true" />
          <span>Kiểm tra lại kết nối</span>
        </button>
      )}
    </div>
  );
}
