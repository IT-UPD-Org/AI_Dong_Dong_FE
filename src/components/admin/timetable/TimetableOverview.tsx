import { CalendarRange, CheckCircle2, FileText, Mail, RefreshCw, XCircle } from "lucide-react";
import type {
  GmailConnectionStatus,
  TimetableApiResult,
  TimetableOverviewData,
} from "../../../services/timetable/timetableTypes";
import { TimetableOverviewSkeleton } from "./TimetableSkeleton";
import { TimetableStatusNotice, formatTimetableDateTime } from "./TimetableStatusNotice";

interface TimetableOverviewProps {
  loading: boolean;
  error: string | null;
  result: TimetableApiResult<TimetableOverviewData> | null;
  onRetry: () => void;
}

const GMAIL_STATUS_LABELS: Record<
  GmailConnectionStatus,
  { label: string; className: string }
> = {
  connected: {
    label: "Đã kết nối",
    className:
      "border-brand/30 bg-brand-soft text-brand-text",
  },
  not_connected: {
    label: "Chưa kết nối",
    className: "border-border bg-surface text-muted-foreground",
  },
  error: {
    label: "Lỗi kết nối",
    className:
      "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300",
  },
};

export function TimetableOverview({
  loading,
  error,
  result,
  onRetry,
}: TimetableOverviewProps) {
  if (loading) {
    return <TimetableOverviewSkeleton />;
  }

  if (error) {
    return (
      <TimetableStatusNotice
        variant="error"
        title="Không thể tải dữ liệu, thử lại"
        description={error}
        onRetry={onRetry}
      />
    );
  }

  if (!result || result.status !== "ready") {
    const isNotConfigured =
      result?.status === "not_configured" || result?.status === "unavailable";
    return (
      <section className="rounded-xl border border-border bg-card p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-foreground">Tổng quan thời khóa biểu</h3>
            <p className="text-xs text-muted-foreground">
              Theo dõi học kỳ hiện hành, tiến độ nhận tuần học và đồng bộ tệp PDF từ Gmail.
            </p>
          </div>
          {isNotConfigured && (
            <span className="inline-flex items-center rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
              Chức năng chưa được kết nối
            </span>
          )}
        </div>
        <TimetableStatusNotice
          variant={isNotConfigured ? "not_configured" : "empty"}
          title="Chưa có dữ liệu thời khóa biểu."
          description={
            isNotConfigured
              ? "Các chỉ số học kỳ, tuần học, trạng thái Gmail và số file PDF đã xử lý sẽ tự động hiển thị khi Backend được kết nối."
              : "Kết nối Gmail và thiết lập học kỳ để bắt đầu đồng bộ dữ liệu thời khóa biểu toàn trường."
          }
          compact
        />
      </section>
    );
  }

  const data = result.data;
  const gmailBadge = GMAIL_STATUS_LABELS[data.gmailConnectionStatus];

  return (
    <section aria-label="Tổng quan thời khóa biểu" className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>Học kỳ & Năm học</span>
            <CalendarRange size={15} className="text-brand-text" />
          </div>
          <p className="mt-2 text-base font-semibold text-foreground">
            {data.currentSemester || "Chưa thiết lập học kỳ"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Năm học: {data.academicYear || "—"}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>Tuần đã nhận</span>
            <CheckCircle2 size={15} className="text-brand-text" />
          </div>
          <p className="mt-2 text-base font-semibold text-foreground">
            {data.totalWeeksReceived} tuần
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Tuần mới nhất: {data.latestWeek !== undefined ? `Tuần ${String(data.latestWeek).padStart(2, "0")}` : "Chưa có"}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>Tệp PDF đã xử lý</span>
            <FileText size={15} className="text-brand-text" />
          </div>
          <p className="mt-2 text-base font-semibold text-foreground">
            {data.totalProcessedPdfs} tệp
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Đồng bộ gần nhất: {formatTimetableDateTime(data.lastGmailSyncAt)}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>Kết nối Gmail</span>
            {data.gmailConnectionStatus === "error" ? (
              <XCircle size={15} className="text-rose-600 dark:text-rose-400" />
            ) : (
              <Mail size={15} className="text-brand-text" />
            )}
          </div>
          <div className="mt-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${gmailBadge.className}`}
            >
              {gmailBadge.label}
            </span>
          </div>
          <p className="mt-1.5 flex items-center gap-1 text-xs text-muted-foreground">
            <RefreshCw size={11} />
            <span>{formatTimetableDateTime(data.lastGmailSyncAt)}</span>
          </p>
        </div>
      </div>
    </section>
  );
}
