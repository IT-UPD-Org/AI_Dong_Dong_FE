import { ChartNoAxesCombined, Database, Inbox } from "lucide-react";
import type { DataAvailabilityStatus } from "./types";

interface AnalyticsEmptyStateProps {
  status: Exclude<DataAvailabilityStatus, "ready">;
  title?: string;
  description?: string;
  compact?: boolean;
}

export function AnalyticsEmptyState({
  status,
  title,
  description,
  compact = false,
}: AnalyticsEmptyStateProps) {
  const isUnsupported = status === "unsupported";
  const resolvedTitle =
    title ?? (isUnsupported ? "Chưa có dữ liệu từ hệ thống" : "Chưa có thông tin");
  const resolvedDescription =
    description ??
    (isUnsupported
      ? "Chỉ số này chưa được hệ thống backend cung cấp dữ liệu. Biểu đồ sẽ tự động hiển thị khi API tương ứng sẵn sàng."
      : "Dữ liệu sẽ được hiển thị khi hệ thống có thông tin học vụ tương ứng.");

  const Icon = isUnsupported ? Database : status === "empty" ? Inbox : ChartNoAxesCombined;

  return (
    <div
      role="status"
      className={`flex flex-col items-center justify-center rounded-md border border-dashed border-border/80 bg-background/40 text-center ${
        compact ? "px-4 py-6" : "px-5 py-10"
      }`}
    >
      <div className="mb-2 flex size-9 items-center justify-center rounded-lg bg-surface text-muted-foreground">
        <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
      </div>
      <p className="text-xs font-semibold text-foreground">{resolvedTitle}</p>
      <p className="mt-1 max-w-sm text-[11px] leading-relaxed text-muted-foreground">
        {resolvedDescription}
      </p>
    </div>
  );
}
