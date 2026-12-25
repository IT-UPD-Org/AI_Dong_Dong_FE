import { useEffect, useState } from "react";
import { loadAuthMethods } from "../lib/microsoftAuth";
import type { AuthMethods } from "../api/types";

/**
 * Loads `/api/auth/methods` with retry backoff (max 15s) until it succeeds.
 * `methods` is `null` while loading. Shared by LoginPage and AdminLoginPage.
 */
export function useAuthMethods(): AuthMethods | null {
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

  return methods;
}
