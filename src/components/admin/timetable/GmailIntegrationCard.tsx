import { FormEvent, useEffect, useState } from "react";
import { Link2, Mail, Plus, RefreshCw, Save, ShieldCheck, Unlink, X } from "lucide-react";
import { toast } from "sonner";
import { inputClass, secondaryButtonClass } from "../../../pages/admin/shared";
import type { ITimetableApi } from "../../../services/timetable/timetableApi";
import type {
  GmailConnectionStatus,
  GmailIntegrationConfig,
  TimetableApiResult,
} from "../../../services/timetable/timetableTypes";
import { GmailIntegrationSkeleton } from "./TimetableSkeleton";
import { TimetableStatusNotice, formatTimetableDateTime } from "./TimetableStatusNotice";

interface GmailIntegrationCardProps {
  loading: boolean;
  error: string | null;
  result: TimetableApiResult<GmailIntegrationConfig> | null;
  api: ITimetableApi;
  onRefresh: () => void;
}

const CONNECTION_META: Record<
  GmailConnectionStatus,
  { label: string; badgeClass: string }
> = {
  connected: {
    label: "Đã kết nối",
    badgeClass: "border-brand/30 bg-brand-soft text-brand-text",
  },
  not_connected: {
    label: "Chưa kết nối",
    badgeClass: "border-border bg-surface text-muted-foreground",
  },
  error: {
    label: "Lỗi kết nối",
    badgeClass:
      "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300",
  },
};

export function GmailIntegrationCard({
  loading,
  error,
  result,
  api,
  onRefresh,
}: GmailIntegrationCardProps) {
  const config = result?.status === "ready" ? result.data : null;
  const isBackendConnected = result?.status === "ready";
  const connectionStatus: GmailConnectionStatus = config?.connectionStatus ?? "not_connected";
  const badge = CONNECTION_META[connectionStatus];

  const [allowedSenders, setAllowedSenders] = useState<string[]>([]);
  const [newSender, setNewSender] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [busyAction, setBusyAction] = useState<"connect" | "disconnect" | "sync" | "save" | null>(
    null,
  );
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  useEffect(() => {
    if (config) {
      setAllowedSenders(config.allowedSenders);
      setSubjectFilter(config.subjectFilter);
    }
  }, [config]);

  function handleAddSender() {
    const email = newSender.trim().toLowerCase();
    if (!email) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setActionMessage("Vui lòng nhập địa chỉ email người gửi hợp lệ.");
      return;
    }
    if (allowedSenders.includes(email)) {
      setNewSender("");
      return;
    }
    setAllowedSenders((prev) => [...prev, email]);
    setNewSender("");
    setActionMessage(null);
  }

  function handleRemoveSender(email: string) {
    setAllowedSenders((prev) => prev.filter((item) => item !== email));
  }

  async function handleConnect() {
    setBusyAction("connect");
    setActionMessage(null);
    try {
      const res = await api.requestGmailConnect();
      if (res.status === "ready") {
        if (res.data.authUrl && /^https?:\/\//i.test(res.data.authUrl)) {
          window.location.assign(res.data.authUrl);
          return;
        }
        setActionMessage(
          res.data.message || "Yêu cầu khởi tạo OAuth Gmail đã được gửi tới Backend.",
        );
      } else {
        setActionMessage(res.message);
      }
    } catch (err) {
      setActionMessage(
        err instanceof Error ? err.message : "Không thể khởi tạo kết nối Gmail.",
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDisconnect() {
    setBusyAction("disconnect");
    setActionMessage(null);
    try {
      const res = await api.disconnectGmail();
      if (res.status === "ready") {
        toast.success("Đã ngắt kết nối nguồn Gmail.");
        onRefresh();
      } else {
        setActionMessage(res.message);
      }
    } catch (err) {
      setActionMessage(
        err instanceof Error ? err.message : "Không thể ngắt kết nối Gmail.",
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleSyncNow() {
    setBusyAction("sync");
    setActionMessage(null);
    try {
      const res = await api.syncGmailNow();
      if (res.status === "ready") {
        toast.success(
          res.data.message ||
            `Đồng bộ hoàn tất (${res.data.newEmailsCount} email mới, ${res.data.queuedFilesCount} tệp đang chờ xử lý).`,
        );
        onRefresh();
      } else {
        setActionMessage(res.message);
      }
    } catch (err) {
      setActionMessage(
        err instanceof Error ? err.message : "Không thể đồng bộ dữ liệu Gmail.",
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleSaveFilter(e: FormEvent) {
    e.preventDefault();
    setBusyAction("save");
    setActionMessage(null);
    try {
      const res = await api.updateGmailConfig({
        allowedSenders,
        subjectFilter: subjectFilter.trim(),
      });
      if (res.status === "ready") {
        toast.success("Đã lưu cấu hình lọc email thời khóa biểu.");
        onRefresh();
      } else {
        setActionMessage(res.message);
      }
    } catch (err) {
      setActionMessage(
        err instanceof Error ? err.message : "Không thể lưu cấu hình bộ lọc Gmail.",
      );
    } finally {
      setBusyAction(null);
    }
  }

  if (loading) {
    return <GmailIntegrationSkeleton />;
  }

  if (error) {
    return (
      <section className="rounded-xl border border-border bg-card p-5">
        <h3 className="mb-3 text-sm font-semibold text-foreground">Nguồn dữ liệu Gmail</h3>
        <TimetableStatusNotice
          variant="error"
          title="Không thể tải dữ liệu, thử lại"
          description={error}
          onRetry={onRefresh}
          compact
        />
      </section>
    );
  }

  return (
    <section className="flex flex-col rounded-xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-text">
            <Mail size={17} />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-foreground">Tích hợp nguồn Gmail</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Tự động tiếp nhận tệp thời khóa biểu từ hộp thư chính thức thông qua xác thực Backend.
            </p>
          </div>
        </div>

        <span
          className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${badge.badgeClass}`}
        >
          {badge.label}
        </span>
      </div>

      {/* Account & Sync Status */}
      <div className="mt-4 grid grid-cols-1 gap-3 rounded-lg border border-border bg-surface/50 p-3.5 sm:grid-cols-2">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Tài khoản Gmail
          </p>
          <p className="mt-1 truncate text-sm font-medium text-foreground">
            {config?.gmailAccount || "Chưa kết nối nguồn dữ liệu"}
          </p>
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Đồng bộ gần nhất
          </p>
          <p className="mt-1 text-sm font-medium text-foreground">
            {formatTimetableDateTime(config?.lastSyncAt)}
          </p>
        </div>
      </div>

      {connectionStatus === "connected" && config?.hasReceivedEmail === false && (
        <div className="mt-3">
          <TimetableStatusNotice
            variant="empty"
            title="Chưa nhận được email TKB"
            description="Tài khoản Gmail đã kết nối nhưng chưa có email thời khóa biểu nào khớp bộ lọc."
            compact
          />
        </div>
      )}

      {connectionStatus === "error" && config?.lastError && (
        <p
          role="alert"
          className="mt-3 rounded-lg border border-rose-200 bg-rose-50/70 dark:border-rose-900/60 dark:bg-rose-950/30 px-3 py-2 text-xs text-rose-700 dark:text-rose-300"
        >
          {config.lastError}
        </p>
      )}

      {/* OAuth Action Buttons (no password input, no frontend token storage) */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={busyAction !== null || connectionStatus === "connected"}
          onClick={() => void handleConnect()}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-brand px-3.5 py-1.5 text-xs font-semibold text-brand-foreground hover:bg-brand-hover disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
        >
          <Link2 size={14} />
          {busyAction === "connect" ? "Đang khởi tạo..." : "Kết nối Gmail"}
        </button>

        <button
          type="button"
          disabled={busyAction !== null || connectionStatus !== "connected"}
          onClick={() => void handleDisconnect()}
          className={`${secondaryButtonClass} min-h-9 px-3 py-1.5 text-xs disabled:opacity-45 disabled:cursor-not-allowed`}
        >
          <Unlink size={14} />
          Ngắt kết nối
        </button>

        <button
          type="button"
          disabled={busyAction !== null || (!isBackendConnected && connectionStatus !== "connected")}
          onClick={() => void handleSyncNow()}
          className={`${secondaryButtonClass} min-h-9 px-3 py-1.5 text-xs disabled:opacity-45 disabled:cursor-not-allowed`}
        >
          <RefreshCw size={14} className={busyAction === "sync" ? "animate-spin" : ""} />
          {busyAction === "sync" ? "Đang đồng bộ..." : "Đồng bộ ngay"}
        </button>
      </div>

      {/* Sender Whitelist & Subject Filter */}
      <form onSubmit={handleSaveFilter} className="mt-4 space-y-3 border-t border-border pt-4">
        <div>
          <label
            htmlFor="timetable-allowed-sender"
            className="mb-1.5 block text-xs font-medium text-foreground"
          >
            Địa chỉ người gửi được phép nhận TKB
          </label>
          <div className="flex gap-2">
            <input
              id="timetable-allowed-sender"
              type="email"
              value={newSender}
              onChange={(e) => setNewSender(e.target.value)}
              placeholder="Ví dụ: phongdaotao@phuongdong.edu.vn"
              className={inputClass}
            />
            <button
              type="button"
              onClick={handleAddSender}
              className={`${secondaryButtonClass} min-h-9 shrink-0 px-3 py-1.5 text-xs`}
            >
              <Plus size={14} />
              Thêm
            </button>
          </div>
          {allowedSenders.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {allowedSenders.map((email) => (
                <span
                  key={email}
                  className="inline-flex items-center gap-1 rounded-full border border-border bg-surface px-2.5 py-1 text-xs text-foreground"
                >
                  <span className="max-w-[220px] truncate">{email}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveSender(email)}
                    aria-label={`Xóa ${email}`}
                    className="rounded-full p-0.5 text-muted-foreground hover:bg-hover hover:text-foreground cursor-pointer"
                  >
                    <X size={11} />
                  </button>
                </span>
              ))}
            </div>
          ) : (
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              Chưa khai báo địa chỉ người gửi hợp lệ.
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="timetable-subject-filter"
            className="mb-1.5 block text-xs font-medium text-foreground"
          >
            Bộ lọc tiêu đề email
          </label>
          <input
            id="timetable-subject-filter"
            type="text"
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            placeholder="Ví dụ: Thời khóa biểu tuần"
            className={inputClass}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <ShieldCheck size={13} className="text-brand-text shrink-0" />
            Xác thực OAuth được quản lý an toàn tại Backend; không lưu token tại trình duyệt.
          </span>
          <button
            type="submit"
            disabled={busyAction !== null}
            className={`${secondaryButtonClass} min-h-8 px-3 py-1 text-xs`}
          >
            <Save size={13} />
            {busyAction === "save" ? "Đang lưu..." : "Lưu bộ lọc"}
          </button>
        </div>

        {actionMessage && (
          <p
            role="status"
            className="rounded-lg border border-border bg-surface px-3 py-2 text-xs text-fg-secondary"
          >
            {actionMessage}
          </p>
        )}
      </form>
    </section>
  );
}
