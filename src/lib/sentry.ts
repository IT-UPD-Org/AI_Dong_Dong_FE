/**
 * Lazy Sentry wrapper so `@sentry/react` (and its Session Replay bundle) is NEVER
 * downloaded or parsed unless `VITE_SENTRY_DSN` is explicitly configured.
 */

type SentryUser = { id: string; username?: string; email?: string } | null;

let sentryModulePromise: Promise<typeof import("@sentry/react")> | null = null;
let initialized = false;
let pendingUser: SentryUser | undefined = undefined;

const SENTRY_DSN = import.meta.env.VITE_SENTRY_DSN;

export function initSentryLazy(): void {
  if (!SENTRY_DSN || initialized) return;
  initialized = true;

  const start = () => {
    sentryModulePromise = import("@sentry/react");
    void sentryModulePromise.then((Sentry) => {
      Sentry.init({
        dsn: SENTRY_DSN,
        integrations: [Sentry.replayIntegration()],
        tracesSampleRate: 1.0,
        replaysOnErrorSampleRate: 1.0,
      });
      if (pendingUser !== undefined) {
        Sentry.setUser(pendingUser);
      }
    });
  };

  if (typeof window !== "undefined" && "requestIdleCallback" in window) {
    window.requestIdleCallback(start, { timeout: 2500 });
  } else {
    setTimeout(start, 0);
  }
}

export function setSentryUser(user: SentryUser): void {
  pendingUser = user;
  if (!SENTRY_DSN || !sentryModulePromise) return;
  void sentryModulePromise.then((Sentry) => {
    Sentry.setUser(user);
  });
}
