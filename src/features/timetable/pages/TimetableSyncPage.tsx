import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Mail,
  Paperclip,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../../components/ui/dialog";
import { getCampusShortName } from "../constants/campus";
import { useTimetableOutlet } from "../components/layout/TimetableLayout";
import { RefreshingBadge, SyncStatusBadge } from "../components/shared/DataStatusBadge";
import { EmptyState } from "../components/shared/EmptyState";
import { EndpointUnavailable } from "../components/shared/EndpointUnavailable";
import { ErrorState } from "../components/shared/ErrorState";
import { LoadingState } from "../components/shared/LoadingState";
import { PermissionDenied } from "../components/shared/PermissionDenied";
import { useTimetableQuery } from "../hooks/useTimetableQuery";
import { TIMETABLE_API_ENDPOINTS } from "../services/timetableApi";
import { getTimetableApi } from "../services/timetableService";
import type { TimetableSyncLog, TimetableSyncStatus } from "../types/timetable.types";
import { formatViDateTime } from "../utils/timetable-format";
import { validateRejectReason } from "../utils/timetable-validation";

export function TimetableSyncPage() {
  const { permissions, filters } = useTimetableOutlet();
  const [statusFilter, setStatusFilter] = useState<"ALL" | TimetableSyncStatus>("ALL");

  const [approveTarget, setApproveTarget] = useState<TimetableSyncLog | null>(null);
  const [approveNote, setApproveNote] = useState("");
  const [rejectTarget, setRejectTarget] = useState<TimetableSyncLog | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectValidationError, setRejectValidationError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const queryKey = JSON.stringify({
    campus: filters.campus,
    week: filters.week,
    status: statusFilter,
  });

  const syncQuery = useTimetableQuery(
    `sync-logs:${queryKey}`,
    (signal) =>
      getTimetableApi().getSyncLogs(
        {
          campus: filters.campus,
          week: filters.week,
          status: statusFilter,
        },
        { signal },
      ),
    permissions.can_view_sync_logs,
  );

  if (!permissions.can_view_sync_logs || syncQuery.isPermissionDenied) {
    return (
      <PermissionDenied
        title="Yêu cầu quyền theo dõi đồng bộ"
        description="Chỉ tài khoản có quyền can_view_sync_logs mới được phép theo dõi lịch sử đồng bộ thời khóa biểu."
      />
    );
  }

  const logs = syncQuery.data?.items ?? [];

  async function handleConfirmApprove() {
    if (!approveTarget || submitting) return;
    setSubmitting(true);
    try {
      const res = await getTimetableApi().approveSync(approveTarget.week_id, {
        sync_log_id: approveTarget.log_id,
        target_version: approveTarget.target_version,
        note: approveNote.trim() || undefined,
      });
      toast.success(res.message ?? `Đã phê duyệt phiên bản v${res.published_version}.`);
      setApproveTarget(null);
      setApproveNote("");
      syncQuery.refetch();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Không thể phê duyệt phiên đồng bộ.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmReject() {
    if (!rejectTarget || submitting) return;
    const validationErr = validateRejectReason(rejectReason);
    if (validationErr) {
      setRejectValidationError(validationErr);
      return;
    }
    setRejectValidationError(null);
    setSubmitting(true);
    try {
      const res = await getTimetableApi().rejectSync(rejectTarget.week_id, {
        sync_log_id: rejectTarget.log_id,
        target_version: rejectTarget.target_version,
        reason: rejectReason.trim(),
      });
      toast.info(res.message ?? "Đã từ chối bản đồng bộ.");
      setRejectTarget(null);
      setRejectReason("");
      syncQuery.refetch();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Không thể từ chối phiên đồng bộ.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Top Filter & Status Bar */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Lọc theo trạng thái đồng bộ"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "ALL" | TimetableSyncStatus)}
            className="min-h-9 rounded-lg border border-border bg-field px-3 py-1.5 text-xs text-foreground outline-none cursor-pointer"
          >
            <option value="ALL">Tất cả trạng thái</option>
            <option value="WAITING_FOR_REVIEW">Chờ phê duyệt</option>
            <option value="COMPLETED">Hoàn thành</option>
            <option value="COMPLETED_WITH_WARNINGS">Hoàn thành (có cảnh báo)</option>
            <option value="PROCESSING">Đang xử lý</option>
            <option value="PENDING">Đang chờ</option>
            <option value="SKIPPED_NO_CHANGE">Bỏ qua (không đổi)</option>
            <option value="FAILED">Thất bại</option>
          </select>

          <button
            type="button"
            onClick={syncQuery.refetch}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-fg-secondary hover:bg-hover hover:text-foreground cursor-pointer"
          >
            <RefreshCw size={13} aria-hidden="true" />
            <span>Làm mới</span>
          </button>

          <RefreshingBadge visible={syncQuery.isRefreshing} />
        </div>

        <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <ShieldCheck size={14} className="text-brand-text" aria-hidden="true" />
          <span>
            {permissions.can_approve_sync
              ? "Tài khoản có quyền phê duyệt / từ chối phát hành"
              : "Chế độ chỉ xem nhật ký đồng bộ"}
          </span>
        </span>
      </section>

      {/* Logs List */}
      {syncQuery.isLoading ? (
        <LoadingState variant="list" />
      ) : syncQuery.isUnavailable ? (
        <EndpointUnavailable
          endpoint={TIMETABLE_API_ENDPOINTS.syncLogs}
          onRetry={syncQuery.refetch}
        />
      ) : syncQuery.error ? (
        <ErrorState message={syncQuery.error} onRetry={syncQuery.refetch} />
      ) : logs.length === 0 ? (
        <EmptyState
          title="Chưa có nhật ký đồng bộ phù hợp"
          description="Thử bỏ lọc trạng thái hoặc chọn tuần học khác."
        />
      ) : (
        <div className="space-y-3">
          {logs.map((log) => {
            const canReviewThis =
              permissions.can_approve_sync && log.status === "WAITING_FOR_REVIEW";

            return (
              <article
                key={log.log_id}
                data-testid={`sync-log-card-${log.log_id}`}
                className="space-y-3 rounded-xl border border-border bg-card p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <SyncStatusBadge status={log.status} />
                      <span className="font-mono text-xs font-semibold text-foreground">
                        {getCampusShortName(log.campus)} · Tuần {log.week} · v{log.target_version}
                      </span>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        #{log.log_id}
                      </span>
                    </div>
                    <div className="flex items-start gap-1.5 text-xs text-foreground">
                      <Mail size={13} className="mt-0.5 shrink-0 text-brand-text" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="font-semibold">{log.source_email.subject}</p>
                        <p className="text-[11px] text-muted-foreground">
                          Từ: {log.source_email.from} · Bắt đầu:{" "}
                          {formatViDateTime(log.started_at)}
                          {log.finished_at
                            ? ` · Kết thúc: ${formatViDateTime(log.finished_at)}`
                            : ""}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Approve / Reject buttons strictly gated by can_approve_sync */}
                  {canReviewThis && (
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setApproveNote("");
                          setApproveTarget(log);
                        }}
                        className="inline-flex min-h-8 items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-brand-foreground hover:bg-brand-hover cursor-pointer"
                      >
                        <CheckCircle2 size={13} aria-hidden="true" />
                        <span>Duyệt phát hành</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRejectReason("");
                          setRejectValidationError(null);
                          setRejectTarget(log);
                        }}
                        className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300"
                      >
                        <XCircle size={13} aria-hidden="true" />
                        <span>Từ chối</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Metrics & Attachments */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-border-subtle pt-2.5 text-xs text-fg-secondary">
                  <span>
                    Buổi học: <strong className="font-mono text-foreground">{log.class_sessions_count}</strong>
                  </span>
                  <span>
                    Ca thi: <strong className="font-mono text-foreground">{log.exam_sessions_count}</strong>
                  </span>
                  <span className={log.errors_count > 0 ? "font-semibold text-rose-600 dark:text-rose-400" : ""}>
                    Lỗi: <strong className="font-mono">{log.errors_count}</strong>
                  </span>
                  <span className={log.warnings_count > 0 ? "font-semibold text-amber-700 dark:text-amber-300" : ""}>
                    Cảnh báo: <strong className="font-mono">{log.warnings_count}</strong>
                  </span>
                  {log.attachments.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1">
                      <Paperclip size={12} className="text-muted-foreground" aria-hidden="true" />
                      {log.attachments.map((file) => (
                        <span
                          key={file}
                          className="rounded bg-surface px-1.5 py-0.5 font-mono text-[10px] text-fg-secondary border border-border-subtle"
                        >
                          {file}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Issues preview */}
                {log.issues && log.issues.length > 0 && (
                  <div className="rounded-lg border border-amber-300/60 bg-amber-50/50 p-2.5 text-[11px] text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/25 dark:text-amber-200 space-y-1">
                    {log.issues.map((issue) => (
                      <div key={issue.issue_id} className="flex items-start gap-1.5">
                        <AlertTriangle size={12} className="mt-0.5 shrink-0" aria-hidden="true" />
                        <span>
                          <strong className="font-mono">{issue.code}:</strong> {issue.message}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Reviewer info */}
                {(log.reviewed_by || log.review_note) && (
                  <p className="text-[11px] text-muted-foreground">
                    {log.reviewed_by && (
                      <>
                        Người duyệt: <strong className="text-foreground">{log.reviewed_by}</strong>
                        {log.reviewed_at ? ` (${formatViDateTime(log.reviewed_at)})` : ""}
                        {log.review_note ? " · " : ""}
                      </>
                    )}
                    {log.review_note}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Approve Confirmation Dialog */}
      <Dialog open={Boolean(approveTarget)} onOpenChange={(open) => !open && setApproveTarget(null)}>
        <DialogContent className="sm:max-w-md border border-border bg-card text-foreground p-5">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-foreground">
              Xác nhận phê duyệt phát hành
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {approveTarget &&
                `Phát hành Thời khóa biểu Tuần ${approveTarget.week} (${getCampusShortName(approveTarget.campus)}) phiên bản v${approveTarget.target_version}.`}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-1.5">
            <label htmlFor="sync-approve-note" className="block text-xs font-medium text-foreground">
              Ghi chú phê duyệt (không bắt buộc)
            </label>
            <textarea
              id="sync-approve-note"
              rows={3}
              value={approveNote}
              onChange={(e) => setApproveNote(e.target.value)}
              placeholder="Ví dụ: Đã rà soát cảnh báo thiếu giảng viên và xác nhận hợp lệ..."
              className="w-full rounded-lg border border-border bg-field p-2.5 text-xs text-foreground outline-none focus:border-brand"
            />
          </div>

          <DialogFooter className="mt-2 gap-2">
            <button
              type="button"
              onClick={() => setApproveTarget(null)}
              disabled={submitting}
              className="min-h-9 rounded-lg border border-border bg-surface px-4 py-1.5 text-xs font-medium text-foreground hover:bg-hover cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={() => void handleConfirmApprove()}
              disabled={submitting}
              className="min-h-9 rounded-lg bg-brand px-4 py-1.5 text-xs font-semibold text-brand-foreground hover:bg-brand-hover disabled:opacity-50 cursor-pointer"
            >
              {submitting ? "Đang xử lý..." : "Xác nhận duyệt"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject Confirmation Dialog (requires reason >= 5 chars) */}
      <Dialog open={Boolean(rejectTarget)} onOpenChange={(open) => !open && setRejectTarget(null)}>
        <DialogContent className="sm:max-w-md border border-border bg-card text-foreground p-5">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-foreground">
              Từ chối phiên bản đồng bộ
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Phiên bản hiện hành sẽ được giữ nguyên. Vui lòng ghi rõ lý do từ chối.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-1.5">
            <label htmlFor="sync-reject-reason" className="block text-xs font-medium text-foreground">
              Lý do từ chối <span className="text-destructive">*</span>
            </label>
            <textarea
              id="sync-reject-reason"
              rows={3}
              value={rejectReason}
              onChange={(e) => {
                setRejectReason(e.target.value);
                if (rejectValidationError) setRejectValidationError(null);
              }}
              placeholder="Nhập lý do từ chối (tối thiểu 5 ký tự)..."
              className="w-full rounded-lg border border-border bg-field p-2.5 text-xs text-foreground outline-none focus:border-brand"
            />
            {rejectValidationError && (
              <p role="alert" className="text-[11px] font-medium text-destructive">
                {rejectValidationError}
              </p>
            )}
          </div>

          <DialogFooter className="mt-2 gap-2">
            <button
              type="button"
              onClick={() => setRejectTarget(null)}
              disabled={submitting}
              className="min-h-9 rounded-lg border border-border bg-surface px-4 py-1.5 text-xs font-medium text-foreground hover:bg-hover cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={() => void handleConfirmReject()}
              disabled={submitting}
              className="min-h-9 rounded-lg bg-destructive px-4 py-1.5 text-xs font-semibold text-destructive-foreground hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              {submitting ? "Đang xử lý..." : "Xác nhận từ chối"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
