import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "../../../api/client";

export type TimetableQueryStatus =
  | "initial_loading"
  | "refreshing"
  | "success"
  | "error"
  | "unavailable"
  | "permission_denied";

export interface UseTimetableQueryResult<T> {
  data: T | null;
  status: TimetableQueryStatus;
  isLoading: boolean;
  isRefreshing: boolean;
  error: string | null;
  isUnavailable: boolean;
  isPermissionDenied: boolean;
  refetch: () => void;
}

/**
 * Abortable async query hook handling all Backend states cleanly:
 * - Loading / Refreshing
 * - Success (data or empty)
 * - 401 / 403 -> permission_denied
 * - 404 / 501 -> unavailable (endpoint not yet implemented on Backend)
 * - 500 / network error -> error with retry
 */
export function useTimetableQuery<T>(
  queryKey: string,
  fetcher: (signal: AbortSignal) => Promise<T>,
  enabled = true,
): UseTimetableQueryResult<T> {
  const [data, setData] = useState<T | null>(null);
  const [status, setStatus] = useState<TimetableQueryStatus>(
    enabled ? "initial_loading" : "success",
  );
  const [error, setError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;
  const hasDataRef = useRef(false);

  const refetch = useCallback(() => {
    setRefreshTick((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!enabled) {
      setStatus("success");
      return;
    }

    const controller = new AbortController();
    setError(null);
    setStatus(hasDataRef.current ? "refreshing" : "initial_loading");

    fetcherRef
      .current(controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        hasDataRef.current = true;
        setData(result);
        setStatus("success");
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || (err as Error).name === "AbortError") return;
        if (err instanceof ApiError) {
          if (err.status === 401 || err.status === 403) {
            setError(err.message);
            setStatus("permission_denied");
            return;
          }
          if (err.status === 404 || err.status === 501) {
            setError(err.message);
            setStatus("unavailable");
            return;
          }
        }
        setError(
          err instanceof Error
            ? err.message
            : "Không thể tải dữ liệu thời khóa biểu. Vui lòng thử lại.",
        );
        setStatus("error");
      });

    return () => controller.abort();
  }, [queryKey, enabled, refreshTick]);

  return {
    data,
    status,
    isLoading: status === "initial_loading",
    isRefreshing: status === "refreshing",
    error,
    isUnavailable: status === "unavailable",
    isPermissionDenied: status === "permission_denied",
    refetch,
  };
}
