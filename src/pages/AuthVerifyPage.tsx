import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertCircle, ArrowRight, CheckCircle2, Loader2 } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { readMicrosoftCallback } from "../lib/microsoftAuth";

/**
 * Microsoft sends the browser back here (`/callback`). This page posts the code
 * to the backend, which returns the session, then continues into the app.
 */
export function AuthVerifyPage() {
  const nav = useNavigate();
  const { microsoftLogin } = useAuth();
  const [status, setStatus] = useState<"verifying" | "success" | "error">(
    "verifying",
  );
  const [errorMessage, setErrorMessage] = useState("");
  // StrictMode runs effects twice in dev; the code is single-use, so exchange it once.
  const started = useRef(false);
  const mounted = useRef(true);
  const redirectTimer = useRef<number | null>(null);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (redirectTimer.current !== null) {
        window.clearTimeout(redirectTimer.current);
        redirectTimer.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    let callback: ReturnType<typeof readMicrosoftCallback>;
    try {
      callback = readMicrosoftCallback(window.location.search);
    } catch (err) {
      setStatus("error");
      setErrorMessage((err as Error).message);
      return;
    }

    microsoftLogin(
      callback.code,
      callback.codeVerifier,
      callback.nonce,
      callback.redirectUri,
    )
      .then(() => {
        if (!mounted.current) return;
        setStatus("success");
        redirectTimer.current = window.setTimeout(
          () => nav(callback.returnTo, { replace: true }),
          800,
        );
      })
      .catch((err: Error) => {
        if (!mounted.current) return;
        setStatus("error");
        setErrorMessage(err.message || "Đăng nhập Microsoft không thành công.");
      });
  }, [microsoftLogin, nav]);

  return (
    <main className="grid min-h-[calc(100dvh-var(--public-header-height)-env(safe-area-inset-top,0px)-1px)] place-items-center px-4 py-6 sm:px-6">
      <div className="w-full max-w-md rounded-2xl sm:rounded-3xl border border-border bg-card p-6 sm:p-8 text-center shadow-sm">
        {status === "verifying" && (
          <>
            <Loader2
              className="mx-auto animate-spin text-brand-text"
              size={36}
            />
            <h1 className="mt-5 text-xl font-bold text-foreground">
              Đang xác thực...
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Vui lòng chờ trong giây lát.
            </p>
          </>
        )}

        {status === "success" && (
          <>
            <CheckCircle2 className="mx-auto text-brand-text" size={40} />
            <h1 className="mt-5 text-xl font-bold text-foreground">
              Đăng nhập thành công
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Đang chuyển hướng...
            </p>
          </>
        )}

        {status === "error" && (
          <>
            <AlertCircle
              className="mx-auto text-rose-600 dark:text-rose-400"
              size={40}
            />
            <h1 className="mt-5 text-xl font-bold text-foreground">
              Không thể đăng nhập
            </h1>
            <p className="mt-2 break-words text-sm text-rose-600 dark:text-rose-400">
              {errorMessage}
            </p>
            <Link
              to="/login"
              replace
              className="mt-6 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-foreground px-5 py-2.5 text-sm font-semibold text-background hover:bg-brand hover:text-brand-foreground transition-colors"
            >
              Thử lại <ArrowRight size={16} />
            </Link>
          </>
        )}
      </div>
    </main>
  );
}
