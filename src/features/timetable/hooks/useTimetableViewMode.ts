import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { TimetableViewMode } from "../types/timetable.types";

const VIEW_MODE_STORAGE_KEY = "uai_timetable_view_mode";

function readStoredViewMode(): TimetableViewMode {
  try {
    const val = localStorage.getItem(VIEW_MODE_STORAGE_KEY);
    if (val === "week" || val === "list") return val;
  } catch {
    // ignore storage errors
  }
  return "week";
}

/**
 * Persists user preference between Week View and List View in both localStorage and URL `?view=`.
 */
export function useTimetableViewMode(defaultMode?: TimetableViewMode) {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlView = searchParams.get("view");

  const [viewMode, setViewModeState] = useState<TimetableViewMode>(() => {
    if (urlView === "week" || urlView === "list") return urlView;
    return defaultMode ?? readStoredViewMode();
  });

  useEffect(() => {
    if (urlView === "week" || urlView === "list") {
      setViewModeState(urlView);
    }
  }, [urlView]);

  const setViewMode = useCallback(
    (next: TimetableViewMode) => {
      setViewModeState(next);
      try {
        localStorage.setItem(VIEW_MODE_STORAGE_KEY, next);
      } catch {
        // ignore
      }
      setSearchParams(
        (prev) => {
          const updated = new URLSearchParams(prev);
          updated.set("view", next);
          return updated;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  return { viewMode, setViewMode };
}
