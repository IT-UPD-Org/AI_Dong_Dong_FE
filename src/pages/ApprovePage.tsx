import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Coins,
  HardDrive,
  LogIn,
  RefreshCw,
  Send,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import {
  type RequestStatus,
  type StorageRequest,
  type StorageRequestSize,
  type TokenRequest,
  STORAGE_REQUEST_SIZES_MB,
  requestApi,
} from "../api/approval.api";
import { ApiError } from "../api/client";
import { useAuth } from "../contexts/AuthContext";
import { LandingFooter } from "../components/layout/LandingFooter";

const MB = 1024 * 1024;
const DEFAULT_MAX_CREDITS = 1000;
type ActiveTab = "storage" | "token";

const STATUS_LABEL: Record<RequestStatus, string> = {
  pending: "Đang chờ duyệt",
  approved: "Đã duyệt",
  rejected: "Bị từ chối",
};
const STATUS_STYLE: Record<RequestStatus, string> = {
  pending: "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30",
  approved: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-500/30",
  rejected: "bg-destructive/15 text-destructive border-destructive/30",
};

function errorText(err: unknown, fallback: string): string {
  if (err instanceof ApiError || err instanceof Error) return err.message || fallback;
  return fallback;
}

function formatDate(value: string | null): string {
  return value ? new Date(value).toLocaleString("vi-VN") : "";
}

const inputClass =
  "w-full rounded-xl border border-border bg-field text-foreground placeholder:text-muted-foreground px-4 py-3 text-sm outline-none transition-all focus:border-brand-bright focus:ring-2 focus:ring-brand/20";
const labelClass = "mb-2 block text-xs font-semibold uppercase tracking-wider text-fg-secondary";

function Card({ children }: { children: React.ReactNode }) {
  return <div className="rounded-2xl sm:rounded-3xl border border-border bg-card p-4 shadow-sm sm:p-6 md:p-8">{children}</div>;
}

function Notice({ tone, children }: { tone: "error" | "success" | "info"; children: React.ReactNode }) {
  const styles = {
    error: "border-destructive/20 bg-destructive/10 text-destructive",
    success: "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300",
    info: "border-border bg-surface text-fg-secondary",
  }[tone];
  const Icon = tone === "error" ? AlertCircle : tone === "success" ? CheckCircle2 : AlertTriangle;
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`flex items-start gap-2 rounded-xl border p-3 text-sm ${styles}`}>
      <Icon size={16} className="mt-0.5 shrink-0" />
      <div>{children}</div>
    </div>
  );
}

function StatusBadge({ status }: { status: RequestStatus }) {
  return (
    <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLE[status]}`}>
      {STATUS_LABEL[status]}
    </span>
  );
}

/** Signed out: requests are sent from a signed-in account. */
function SignInPrompt() {
  const navigate = useNavigate();
  return (
    <Card>
      <h2 className="text-xl font-bold text-foreground">Đăng nhập để gửi yêu cầu</h2>
      <p className="mt-2 text-sm text-fg-secondary">
        Bạn cần đăng nhập để gửi yêu cầu tăng token hoặc tăng dung lượng lưu trữ.
      </p>
      <button
        type="button"
        onClick={() => navigate("/login", { state: { from: "/request" } })}
        className="mt-5 inline-flex min-h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-brand-foreground hover:bg-brand-hover cursor-pointer"
      >
        <LogIn size={16} /> Đăng nhập
      </button>
    </Card>
  );
}

/** The "Yêu cầu đã gửi" list shared by the storage and token request panels. */
function SentRequestsList<
  T extends { id: string; created_at: string; status: RequestStatus; admin_note: string | null },
>({
  requests,
  renderLabel,
  wrapLabel = false,
}: {
  requests: T[];
  renderLabel: (r: T) => React.ReactNode;
  wrapLabel?: boolean;
}) {
  if (requests.length === 0) return null;
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold text-fg-secondary">Yêu cầu đã gửi</h3>
      <ul className="divide-y divide-border rounded-xl border border-border">
        {requests.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
            <span className={wrapLabel ? "min-w-0" : undefined}>
              {renderLabel(r)}
              {r.admin_note && (
                <span className={`block ${wrapLabel ? "break-words " : ""}text-xs text-muted-foreground`}>
                  Ghi chú: {r.admin_note}
                </span>
              )}
            </span>
            <StatusBadge status={r.status} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function SubmitButton({ sending, label }: { sending: boolean; label: string }) {
  return (
    <button
      type="submit"
      disabled={sending}
      className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-brand-foreground hover:bg-brand-hover disabled:opacity-60 cursor-pointer sm:w-auto"
    >
      {sending ? <RefreshCw size={16} className="animate-spin" /> : <Send size={16} />}
      {sending ? "Đang gửi..." : label}
    </button>
  );
}

/** ACTIVE: ask for more storage. */
function StorageRequestPanel({ limit, used }: { limit: number; used: number }) {
  const [requests, setRequests] = useState<StorageRequest[]>([]);
  const [size, setSize] = useState<StorageRequestSize | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);

  const mounted = useRef(true);
  const load = useCallback(() => {
    requestApi
      .listStorage()
      .then((items) => mounted.current && setRequests(items))
      .catch(() => mounted.current && setRequests([]));
  }, []);
  useEffect(() => {
    mounted.current = true;
    load();
    return () => {
      mounted.current = false;
    };
  }, [load]);

  const choices = STORAGE_REQUEST_SIZES_MB.filter((mb) => mb * MB > limit);
  const pending = requests.find((r) => r.status === "pending");

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!size) return setError("Vui lòng chọn dung lượng.");
    if (reason.trim().length < 10) return setError("Lý do cần ít nhất 10 ký tự.");
    setSending(true);
    try {
      await requestApi.createStorage(size, reason.trim());
      setSent(true);
      setReason("");
      load();
    } catch (err) {
      setError(errorText(err, "Không thể gửi yêu cầu. Vui lòng thử lại."));
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-5">
      <p className="text-sm text-fg-secondary">
        Đang dùng <strong>{(used / MB).toFixed(1)} MB</strong> / {Math.round(limit / MB)} MB.
      </p>
      {sent && <Notice tone="success">Đã gửi yêu cầu. Quản trị viên sẽ xem xét sớm.</Notice>}
      {pending ? (
        <Notice tone="info">
          Bạn đã có yêu cầu {pending.storage_mb} MB đang chờ duyệt (gửi lúc {formatDate(pending.created_at)}).
        </Notice>
      ) : choices.length === 0 ? (
        <Notice tone="info">Bạn đã có mức dung lượng cao nhất.</Notice>
      ) : (
        <form onSubmit={submit} className="space-y-5" noValidate>
          <div>
            <span className={labelClass}>Dung lượng mong muốn *</span>
            <div className="grid gap-3 sm:grid-cols-2">
              {choices.map((mb) => (
                <button
                  key={mb}
                  type="button"
                  onClick={() => setSize(mb)}
                  className={`rounded-xl border p-4 text-left cursor-pointer transition-colors ${
                    size === mb
                      ? "border-brand bg-brand-soft text-brand-text"
                      : "border-border hover:border-brand-bright text-foreground bg-card"
                  }`}
                >
                  <span className="block text-lg font-bold">{mb} MB</span>
                  <span className="text-xs text-muted-foreground">
                    {mb === 512 ? "Mở rộng tài liệu học tập" : "Nghiên cứu & đồ án tốt nghiệp"}
                  </span>
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className={labelClass} htmlFor="storage-reason">Lý do *</label>
            <textarea
              id="storage-reason"
              rows={3}
              className={inputClass}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={2000}
            />
          </div>
          {error && <Notice tone="error">{error}</Notice>}
          <SubmitButton sending={sending} label="Gửi yêu cầu" />
        </form>
      )}
      <SentRequestsList
        requests={requests}
        renderLabel={(r) => (
          <>
            {r.storage_mb} MB · <span className="text-muted-foreground">{formatDate(r.created_at)}</span>
          </>
        )}
      />
    </div>
  );
}

/** ACTIVE: ask for a higher token (credit) limit. */
function TokenRequestPanel({ maxCredits, credits }: { maxCredits: number; credits: number }) {
  const [requests, setRequests] = useState<TokenRequest[]>([]);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);

  const mounted = useRef(true);
  const load = useCallback(() => {
    requestApi
      .listToken()
      .then((items) => mounted.current && setRequests(items))
      .catch(() => mounted.current && setRequests([]));
  }, []);
  useEffect(() => {
    mounted.current = true;
    load();
    return () => {
      mounted.current = false;
    };
  }, [load]);

  const pending = requests.find((r) => r.status === "pending");

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    const value = amount.trim();
    if (!/^\d+$/.test(value)) return setError("Vui lòng nhập số token là số nguyên.");
    const wanted = Number(value);
    if (!Number.isSafeInteger(wanted) || wanted <= maxCredits)
      return setError(`Giới hạn mới phải lớn hơn giới hạn hiện tại (${maxCredits.toLocaleString("vi-VN")} token).`);
    if (reason.trim().length < 10) return setError("Lý do cần ít nhất 10 ký tự.");
    setSending(true);
    try {
      await requestApi.createToken(wanted, reason.trim());
      setSent(true);
      setAmount("");
      setReason("");
      load();
    } catch (err) {
      setError(errorText(err, "Không thể gửi yêu cầu. Vui lòng thử lại."));
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-5">
      <p className="text-sm text-fg-secondary">
        Còn <strong>{credits.toLocaleString("vi-VN")}</strong> token · giới hạn hiện tại{" "}
        <strong>{maxCredits.toLocaleString("vi-VN")}</strong> token.
      </p>
      {sent && <Notice tone="success">Đã gửi yêu cầu. Quản trị viên sẽ xem xét sớm.</Notice>}
      {pending ? (
        <Notice tone="info">
          Bạn đã có yêu cầu nâng giới hạn lên {pending.max_credits.toLocaleString("vi-VN")} token đang chờ duyệt (gửi lúc{" "}
          {formatDate(pending.created_at)}).
        </Notice>
      ) : (
        <form onSubmit={submit} className="space-y-5" noValidate>
          <div>
            <label className={labelClass} htmlFor="token-amount">Giới hạn token mong muốn *</label>
            <input
              id="token-amount"
              inputMode="numeric"
              autoComplete="off"
              className={inputClass}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              maxLength={9}
              placeholder={`Lớn hơn ${maxCredits.toLocaleString("vi-VN")}`}
            />
            <p className="mt-1.5 text-xs text-muted-foreground">
              Khi được duyệt, số token hiện có của bạn cũng tăng thêm phần chênh lệch so với giới hạn hiện tại.
            </p>
          </div>
          <div>
            <label className={labelClass} htmlFor="token-reason">Lý do *</label>
            <textarea
              id="token-reason"
              rows={3}
              className={inputClass}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={2000}
            />
          </div>
          {error && <Notice tone="error">{error}</Notice>}
          <SubmitButton sending={sending} label="Gửi yêu cầu" />
        </form>
      )}
      <SentRequestsList
        requests={requests}
        wrapLabel
        renderLabel={(r) => (
          <>
            {r.max_credits.toLocaleString("vi-VN")} token ·{" "}
            <span className="text-muted-foreground">{formatDate(r.created_at)}</span>
          </>
        )}
      />
    </div>
  );
}

const TAB_PARAM: Record<ActiveTab, string> = { token: "token_increase", storage: "storage_increase" };
function ActiveRequests() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab: ActiveTab = searchParams.get("type") === "token_increase" ? "token" : "storage";
  const select = (next: ActiveTab) => setSearchParams({ type: TAB_PARAM[next] });
  if (!user) return null;

  return (
    <Card>
      <div className="mb-6 grid grid-cols-1 gap-2 rounded-2xl bg-muted p-1.5 sm:grid-cols-2">
        {(
          [
            ["storage", "Tăng dung lượng lưu trữ", HardDrive],
            ["token", "Tăng token", Coins],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => select(key)}
            className={`flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold cursor-pointer ${
              tab === key ? "bg-card text-brand-text shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon size={16} className="shrink-0" /> <span>{label}</span>
          </button>
        ))}
      </div>
      {tab === "storage" ? (
        <StorageRequestPanel limit={user.storage_limit} used={user.storage_used} />
      ) : (
        <TokenRequestPanel maxCredits={user.max_credits ?? DEFAULT_MAX_CREDITS} credits={user.credits} />
      )}
    </Card>
  );
}

export function ApprovePage() {
  const { user, isAuthenticated, isLoading } = useAuth();

  let body: React.ReactNode;
  if (isLoading) {
    body = (
      <Card>
        <div className="flex items-center gap-2 text-sm text-fg-secondary">
          <RefreshCw size={16} className="animate-spin" /> Đang tải...
        </div>
      </Card>
    );
  } else if (!isAuthenticated || !user) {
    body = <SignInPrompt />;
  } else if (user.state === "disable") {
    body = (
      <Card>
        <div className="flex items-center gap-2 text-destructive">
          <XCircle size={20} />
          <h2 className="text-xl font-bold text-foreground">Tài khoản đã bị khoá</h2>
        </div>
        <p className="mt-2 text-sm text-fg-secondary">Vui lòng liên hệ quản trị viên.</p>
      </Card>
    );
  } else {
    body = <ActiveRequests />;
  }

  return (
    <div className="min-h-[100dvh] bg-surface text-foreground">
      <section className="border-b border-border bg-card px-4 py-6 sm:px-6 sm:py-8 md:px-12">
        <div className="mx-auto max-w-3xl">
          <nav aria-label="Đường dẫn trang" className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Link to="/" className="hover:text-brand-text">Trang chủ</Link>
            <ChevronRight size={14} className="opacity-40" />
            <span className="font-semibold text-brand-text">Tăng token &amp; dung lượng</span>
          </nav>
          <div className="mt-4 sm:mt-5 inline-flex max-w-full flex-wrap items-center gap-2 rounded-full border border-brand/20 bg-brand-soft px-3 py-1 text-xs font-semibold text-brand-text">
            <ShieldCheck size={14} className="shrink-0" /> CỔNG TIẾP NHẬN YÊU CẦU UAI
          </div>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-4xl text-foreground">Yêu cầu tăng token &amp; dung lượng</h1>
          <p className="mt-2.5 sm:mt-3 max-w-2xl text-sm text-fg-secondary sm:text-base">
            Gửi yêu cầu tăng token hoặc tăng dung lượng lưu trữ khi sử dụng UAI.
          </p>
        </div>
      </section>
      <main className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8">{body}</main>
      <LandingFooter />
    </div>
  );
}