import { useCallback, useEffect, useState } from "react";
import { ApiError } from "../../../api/client";
import { getTimetableApi } from "../services/timetableService";
import {
  EMPTY_TIMETABLE_PERMISSIONS,
  type TimetableCapabilitiesResponse,
  type TimetablePermissionKey,
  type TimetablePermissions,
} from "../types/timetable-permissions.types";

export interface UseTimetablePermissionsResult {
  permissions: TimetablePermissions;
  capabilities: TimetableCapabilitiesResponse | null;
  loading: boolean;
  error: string | null;
  unavailable: boolean;
  permissionDenied: boolean;
  hasPermission: (key: TimetablePermissionKey) => boolean;
  retry: () => void;
}

/**
 * Fetches backend-authoritative timetable permissions via `GET /api/timetable/permissions`.
 * - 404 / 501 → `unavailable: true` (honest backend-not-ready state, never fake permissions).
 * - 401 / 403 → `permissionDenied: true`.
 * - 500 / network error → `error` with retry.
 */
export function useTimetablePermissions(): UseTimetablePermissionsResult {
  const [capabilities, setCapabilities] = useState<TimetableCapabilitiesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [tick, setTick] = useState(0);

  const retry = useCallback(() => {
    setTick((n) => n + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setUnavailable(false);
    setPermissionDenied(false);

    getTimetableApi()
      .getPermissions({ signal: controller.signal })
      .then((res) => {
        if (controller.signal.aborted) return;
        setCapabilities(res);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || (err as Error).name === "AbortError") return;
        setCapabilities(null);
        if (err instanceof ApiError) {
          if (err.status === 404 || err.status === 501) {
            setUnavailable(true);
            return;
          }
          if (err.status === 401 || err.status === 403) {
            setPermissionDenied(true);
            setError(err.message);
            return;
          }
          setError(err.message);
        } else if (err instanceof Error) {
          setError(err.message);
        } else {
          setError("Không thể tải thông tin phân quyền thời khóa biểu.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [tick]);

  const permissions = capabilities?.permissions ?? EMPTY_TIMETABLE_PERMISSIONS;

  const hasPermission = useCallback(
    (key: TimetablePermissionKey) => Boolean(permissions[key]),
    [permissions],
  );

  return {
    permissions,
    capabilities,
    loading,
    error,
    unavailable,
    permissionDenied,
    hasPermission,
    retry,
  };
}
