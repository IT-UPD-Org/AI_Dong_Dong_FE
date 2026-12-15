import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import type { TimetableFilters } from "../types/timetable-api.types";
import {
  parseTimetableSearchParams,
  serializeTimetableFilters,
} from "../utils/timetable-filter";

export interface UseTimetableFiltersOptions {
  defaultCampus?: string;
  defaultWeek?: number;
  defaultAcademicYear?: string;
  defaultSemester?: string;
}

/**
 * URL-synchronized timetable filter state.
 * Defaults remain undefined unless present in URL or explicitly provided so Backend
 * serves the authoritative current academic year, semester, and week.
 */
export function useTimetableFilters(options: UseTimetableFiltersOptions = {}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawQueryKey = searchParams.toString();

  const filters = useMemo<TimetableFilters>(() => {
    const parsed = parseTimetableSearchParams(new URLSearchParams(rawQueryKey));
    return {
      campus: parsed.campus ?? options.defaultCampus,
      academic_year: parsed.academic_year ?? options.defaultAcademicYear,
      semester: parsed.semester ?? options.defaultSemester,
      week: parsed.week ?? options.defaultWeek,
      date: parsed.date,
      date_from: parsed.date_from,
      date_to: parsed.date_to,
      class_code: parsed.class_code,
      lecturer: parsed.lecturer,
      room: parsed.room,
      room_type: parsed.room_type,
      department: parsed.department,
      entry_type: parsed.entry_type,
      session_category: parsed.session_category,
      include_exams: parsed.include_exams,
      q: parsed.q,
      page: parsed.page,
      limit: parsed.limit,
      view: parsed.view,
    };
  }, [
    rawQueryKey,
    options.defaultCampus,
    options.defaultWeek,
    options.defaultAcademicYear,
    options.defaultSemester,
  ]);

  const setFilters = useCallback(
    (patch: Partial<TimetableFilters>, replace = true) => {
      setSearchParams(
        (prev) => {
          const current = parseTimetableSearchParams(prev);
          const merged: Record<string, string | number | boolean | null | undefined> = {
            ...current,
            ...patch,
          };
          if (!("page" in patch)) {
            delete merged.page;
          }
          return serializeTimetableFilters(merged);
        },
        { replace },
      );
    },
    [setSearchParams],
  );

  const resetFilters = useCallback(() => {
    setSearchParams(new URLSearchParams(), { replace: true });
  }, [setSearchParams]);

  return {
    filters,
    rawQueryKey,
    setFilters,
    resetFilters,
  };
}
