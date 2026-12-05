import { FormEvent, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  Lock,
  Mail,
  RefreshCw,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { loadAuthMethods } from "../lib/microsoftAuth";
import { ApiError } from "../api/client";
import type { AuthMethods } from "../api/types";

/** Placeholder while /api/auth/methods loads: the shape of the login form, pulsing. */
function LoginFormSkeleton() {
  return (
    <div className="mt-6 space-y-4 animate-pulse" role="status" aria-label="Đang tải phương thức đăng nhập">
      <div className="space-y-2">
        <div className="h-3 w-28 rounded bg-muted" />
        <div className="h-11 w-full rounded-xl bg-muted/70" />
      </div>
      <div className="space-y-2">
        <div className="h-3 w-20 rounded bg-muted" />
        <div className="h-11 w-full rounded-xl bg-muted/70" />
      </div>
      <div className="h-12 w-full rounded-xl bg-brand/20" />
      <span className="sr-only">Đang tải phương thức đăng nhập...</span>
    </div>
  );
}

export function AdminLoginPage() {
  const { passwordLogin } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const stateFrom = (location.state as { from?: string } | null)?.from;
  const redirectTo: string =
    typeof stateFrom === "string" && stateFrom.startsWith("/") ? stateFrom : "/admin";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [methods, setMethods] = useState<AuthMethods | null>(null);

  useEffect(() => {
    let cancelled = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let attempt = 0;
    const load = () => {
      loadAuthMethods()
        .then((m) => {
          if (!cancelled) setMethods(m);
        })
        .catch(() => {
          if (cancelled) return;
          attempt += 1;
          retry = setTimeout(load, Math.min(1000 * 2 ** attempt, 15000));
        });
    };
    load();
    return () => {
      cancelled = true;
      if (retry) clearTimeout(retry);
    };
  }, []);

  const methodsLoading = methods === null;
  const showPasswordForm = Boolean(methods?.password);

  async function handlePasswordLogin(e: FormEvent) {
    e.preventDefault();
    if (isSubmitting) return;
    setError("");

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setError("Vui lòng nhập địa chỉ email.");
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      setError("Địa chỉ email không đúng định dạng.");
      return;
    }

    if (!password) {
      setError("Vui lòng nhập mật khẩu.");
      return;
    }

    setIsSubmitting(true);
    try {
      await passwordLogin(cleanEmail, password);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          setError("Email hoặc mật khẩu không chính xác.");
        } else if (err.status === 403) {
          setError(
            "Tài khoản đã bị vô hiệu hóa hoặc chưa được kích hoạt. Vui lòng liên hệ quản trị viên."
          );
        } else if (err.status === 404) {
          setError(
            "Phương thức đăng nhập bằng mật khẩu hiện không khả dụng trên hệ thống."
          );
        } else if (err.status === 0) {
          setError(
            "Không thể kết nối đến máy chủ. Vui lòng kiểm tra lại kết nối mạng hoặc thử lại sau."
          );
        } else {
          setError(err.message || "Đăng nhập thất bại. Vui lòng thử lại.");
        }
      } else {
        setError((err as Error).message || "Đăng nhập thất bại. Vui lòng thử lại.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="grid min-h-[calc(100dvh-var(--public-header-height)-env(safe-area-inset-top,0px)-1px)] place-items-center px-4 py-6 sm:px-6 sm:py-8">
      <div className="w-full max-w-lg">
        {/* Navigation link */}
        <div className="mb-4 sm:mb-6">
          <Link
            to="/"
            className="inline-flex min-h-11 items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft size={16} />
            Trở về trang chủ
          </Link>
        </div>

        {/* Header */}
        <p className="text-xs uppercase tracking-[.18em] text-brand-text font-semibold">
          Quản trị
        </p>
        <h1 className="mt-2 text-2xl font-bold tracking-[-.06em] sm:text-3xl md:text-4xl text-foreground">
          Đăng nhập quản trị.
        </h1>
        <p className="mt-2 text-muted-foreground text-xs sm:text-sm leading-relaxed">
          Đăng nhập bằng email và mật khẩu do quản trị viên cấp.
        </p>

        {/* Error message */}
        {error && (
          <div
            role="alert"
            className="mt-5 sm:mt-6 rounded-xl border border-rose-200 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/40 p-3 text-xs font-medium text-rose-700 dark:text-rose-300 flex items-start gap-2 animate-in fade-in duration-200"
          >
            <AlertCircle size={16} className="shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
            <span className="break-words">{error}</span>
          </div>
        )}

        {/* Login options load from the backend; until then show a placeholder of the form */}
        {methodsLoading && <LoginFormSkeleton />}

        {/* Password Login Form */}
        {showPasswordForm ? (
          <form
            onSubmit={handlePasswordLogin}
            className="mt-6"
            noValidate
          >
            <div className="space-y-4">
              {/* Email */}
              <div>
                <label
                  htmlFor="admin-login-email"
                  className="block text-xs font-semibold uppercase tracking-wider text-fg-secondary mb-2"
                >
                  Email tài khoản
                </label>
                <div className="relative">
                  <Mail
                    className="absolute left-4 top-3.5 text-muted-foreground pointer-events-none"
                    size={18}
                    aria-hidden="true"
                  />
                  <input
                    id="admin-login-email"
                    type="email"
                    autoComplete="email"
                    required
                    placeholder="ví dụ: admin@pduni.edu.vn"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError("");
                    }}
                    disabled={isSubmitting}
                    className="w-full rounded-xl border border-border bg-field pl-11 pr-4 py-3 text-sm text-foreground outline-none transition-all placeholder:text-muted-foreground focus:border-brand-bright focus:ring-1 focus:ring-brand-bright disabled:bg-muted disabled:opacity-60"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <label
                  htmlFor="admin-login-password"
                  className="block text-xs font-semibold uppercase tracking-wider text-fg-secondary mb-2"
                >
                  Mật khẩu
                </label>
                <div className="relative">
                  <Lock
                    className="absolute left-4 top-3.5 text-muted-foreground pointer-events-none"
                    size={18}
                    aria-hidden="true"
                  />
                  <input
                    id="admin-login-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    placeholder="Nhập mật khẩu"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError("");
                    }}
                    disabled={isSubmitting}
                    className="w-full rounded-xl border border-border bg-field pl-11 pr-11 py-3 text-sm text-foreground outline-none transition-all placeholder:text-muted-foreground focus:border-brand-bright focus:ring-1 focus:ring-brand-bright disabled:bg-muted disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    tabIndex={-1}
                    aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {/* Submit button */}
              <button
                type="submit"
                disabled={isSubmitting}
                className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 font-semibold text-brand-foreground transition-all hover:bg-brand-hover disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed shadow-sm text-sm sm:text-base"
              >
                {isSubmitting ? (
                  <>
                    <RefreshCw className="animate-spin" size={16} />
                    <span>Đang đăng nhập...</span>
                  </>
                ) : (
                  "Đăng nhập"
                )}
              </button>
            </div>
          </form>
        ) : methodsLoading ? null : (
          /* Backend has password login turned off (PASSWORD_LOGIN). */
          <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50/60 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200 p-4 text-xs text-emerald-900 leading-relaxed">
            <p className="font-semibold mb-1">Đăng nhập bằng mật khẩu chưa được bật</p>
            Hệ thống không cho phép đăng nhập bằng mật khẩu. Vui lòng{" "}
            <Link to="/login" className="font-semibold underline">
              đăng nhập bằng Microsoft
            </Link>
            .
          </div>
        )}

        {/* Links below form */}
        <div className="mt-6 flex flex-col gap-2.5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between border-t border-border pt-4">
          <span>
            Chưa có tài khoản?{" "}
            <Link
              to="/admin/create"
              className="font-semibold text-brand-text hover:underline"
            >
              Tạo tài khoản bằng khóa thiết lập
            </Link>
          </span>
        </div>
      </div>
    </main>
  );
}
