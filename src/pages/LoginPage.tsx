import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { AlertCircle, ArrowLeft, ArrowUpRight, RefreshCw } from "lucide-react";
import { loadAuthMethods, startMicrosoftLogin } from "../lib/microsoftAuth";
import type { AuthMethods } from "../api/types";

/** Placeholder while /api/auth/methods loads: the shape of the login form, pulsing. */
function LoginFormSkeleton() {
  return (
    <div
      className="mt-6 space-y-4 animate-pulse"
      role="status"
      aria-label="Đang tải phương thức đăng nhập"
    >
      <div className="h-12 w-full rounded-xl bg-muted" />
      <span className="sr-only">Đang tải phương thức đăng nhập...</span>
    </div>
  );
}

export function LoginPage() {
  const location = useLocation();

  const stateFrom = (location.state as { from?: string } | null)?.from;
  const redirectTo: string =
    typeof stateFrom === "string" && stateFrom.startsWith("/")
      ? stateFrom
      : "/chat";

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
  const microsoftReady = Boolean(methods?.microsoft);

  async function handleMicrosoftLogin() {
    if (isSubmitting) return;
    setError("");
    setIsSubmitting(true);
    try {
      await startMicrosoftLogin(redirectTo);
    } catch (err) {
      setError(
        (err as Error).message || "Không thể bắt đầu đăng nhập Microsoft.",
      );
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
          Tài khoản nhà trường
        </p>
        <h1 className="mt-2 text-2xl font-bold tracking-[-.06em] sm:text-3xl md:text-4xl text-foreground">
          Đăng nhập vào IT UPD GenAI.
        </h1>
        <p className="mt-2 text-muted-foreground text-xs sm:text-sm leading-relaxed">
          Sử dụng tài khoản Microsoft của trường (@pduni.edu.vn cho sinh viên,
          @phuongdong.edu.vn cho giảng viên).
        </p>

        {/* Error message */}
        {error && (
          <div
            role="alert"
            className="mt-5 sm:mt-6 rounded-xl border border-rose-200 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/40 p-3 text-xs font-medium text-rose-700 dark:text-rose-300 flex items-start gap-2 animate-in fade-in duration-200"
          >
            <AlertCircle
              size={16}
              className="shrink-0 mt-0.5 text-rose-600 dark:text-rose-400"
            />
            <span className="break-words">{error}</span>
          </div>
        )}

        {/* Login options load from the backend; until then show a placeholder of the form */}
        {methodsLoading && <LoginFormSkeleton />}

        {/* Microsoft OAuth Login button */}
        {microsoftReady && (
          <button
            type="button"
            onClick={handleMicrosoftLogin}
            disabled={isSubmitting}
            className="mt-6 flex min-h-12 w-full items-center justify-center gap-3 rounded-xl bg-foreground px-4 py-3 font-semibold text-background transition-all hover:bg-brand hover:text-brand-foreground hover:shadow-md disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed text-sm sm:text-base"
          >
            {isSubmitting ? (
              <RefreshCw className="animate-spin" size={16} />
            ) : (
              <svg
                width="18"
                height="18"
                viewBox="0 0 21 21"
                aria-hidden="true"
              >
                <rect x="1" y="1" width="9" height="9" fill="#f25022" />
                <rect x="11" y="1" width="9" height="9" fill="#7fba00" />
                <rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
                <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
              </svg>
            )}
            <span>Đăng nhập bằng Microsoft</span>
            <ArrowUpRight size={16} />
          </button>
        )}

        {!methodsLoading && !microsoftReady && (
          <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50/60 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200 p-4 text-xs text-amber-900 leading-relaxed">
            Đăng nhập Microsoft chưa được cấu hình trên hệ thống.
          </div>
        )}

        {/* Links below form */}
        <div className="mt-6 flex flex-col gap-2.5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between border-t border-border pt-4">
          <span>
            Chưa có tài khoản?{" "}
            <Link
              to="/request"
              className="font-semibold text-brand-text hover:underline"
            >
              Cấp phép tài khoản
            </Link>
          </span>
        </div>
      </div>
    </main>
  );
}
