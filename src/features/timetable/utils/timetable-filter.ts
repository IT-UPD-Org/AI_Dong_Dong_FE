import { resolveCanonicalCampus } from "../constants/campus";
import type { TimetableFilters } from "../types/timetable-api.types";
import type {
  RoomType,
  SessionCategory,
  TimetableEntryType,
  TimetableViewMode,
} from "../types/timetable.types";

export function normalizeVietnamese(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
}

function parsePositiveInt(raw: string | null): number | undefined {
  if (!raw) return undefined;
  const num = Number.parseInt(raw, 10);
  if (!Number.isFinite(num) || num < 1) return undefined;
  return num;
}

const VALID_ENTRY_TYPES = new Set<TimetableEntryType>(["CLASS", "EXAM"]);
const VALID_CATEGORIES = new Set<SessionCategory>([
  "REGULAR",
  "MAKEUP",
  "EXTERNAL_RENTAL",
  "DEMO",
  "EXAM",
]);
const VALID_ROOM_TYPES = new Set<RoomType>([
  "LECTURE_HALL",
  "COMPUTER_LAB",
  "LAB",
  "AUDITORIUM",
  "OTHER",
]);
const VALID_VIEWS = new Set<TimetableViewMode>(["week", "list"]);

/**
 * Parse TimetableFilters from URLSearchParams so refreshing or sharing URLs preserves filter state.
 */
export function parseTimetableSearchParams(searchParams: URLSearchParams): TimetableFilters {
  const filters: TimetableFilters = {};

  const campusRaw = searchParams.get("campus");
  if (campusRaw) {
    filters.campus = resolveCanonicalCampus(campusRaw) ?? campusRaw.trim().toUpperCase();
  }

  const academicYear = searchParams.get("academic_year");
  if (academicYear?.trim()) filters.academic_year = academicYear.trim();

  const semester = searchParams.get("semester");
  if (semester?.trim()) filters.semester = semester.trim();

  const week = parsePositiveInt(searchParams.get("week"));
  if (week !== undefined) filters.week = week;

  const date = searchParams.get("date");
  if (date?.trim()) filters.date = date.trim();

  const dateFrom = searchParams.get("date_from");
  if (dateFrom?.trim()) filters.date_from = dateFrom.trim();

  const dateTo = searchParams.get("date_to");
  if (dateTo?.trim()) filters.date_to = dateTo.trim();

  const classCode = searchParams.get("class_code");
  if (classCode?.trim()) filters.class_code = classCode.trim().toUpperCase();

  const lecturer = searchParams.get("lecturer");
  if (lecturer?.trim()) filters.lecturer = lecturer.trim();

  const room = searchParams.get("room");
  if (room?.trim()) filters.room = room.trim().toUpperCase();

  const roomType = searchParams.get("room_type") as RoomType | null;
  if (roomType && VALID_ROOM_TYPES.has(roomType)) {
    filters.room_type = roomType;
  }

  const department = searchParams.get("department");
  if (department?.trim()) filters.department = department.trim();

  const entryType = searchParams.get("entry_type") as TimetableEntryType | null;
  if (entryType && VALID_ENTRY_TYPES.has(entryType)) {
    filters.entry_type = entryType;
  }

  const category = searchParams.get("session_category") as SessionCategory | null;
  if (category && VALID_CATEGORIES.has(category)) {
    filters.session_category = category;
  }

  const includeExams = searchParams.get("include_exams");
  if (includeExams === "true" || includeExams === "1") {
    filters.include_exams = true;
  }

  const q = searchParams.get("q");
  if (q?.trim()) filters.q = q.trim();

  const page = parsePositiveInt(searchParams.get("page"));
  if (page !== undefined) filters.page = page;

  const limit = parsePositiveInt(searchParams.get("limit"));
  if (limit !== undefined) filters.limit = limit;

  const view = searchParams.get("view") as TimetableViewMode | null;
  if (view && VALID_VIEWS.has(view)) {
    filters.view = view;
  }

  return filters;
}

/**
 * Serialize TimetableFilters into a clean URLSearchParams instance (stable key order).
 */
export function serializeTimetableFilters(
  filters: Record<string, string | number | boolean | null | undefined>,
): URLSearchParams {
  const params = new URLSearchParams();
  const keys = Object.keys(filters).sort();

  for (const key of keys) {
    const raw = filters[key];
    if (raw === undefined || raw === null || raw === "" || raw === "ALL") continue;
    if (typeof raw === "boolean") {
      if (raw) params.set(key, "true");
      continue;
    }
    if (key === "campus" && typeof raw === "string") {
      params.set(key, resolveCanonicalCampus(raw) ?? raw.trim().toUpperCase());
      continue;
    }
    params.set(key, String(raw).trim());
  }

  return params;
}

export function buildTimetableQueryString(
  filters: Record<string, string | number | boolean | null | undefined>,
): string {
  const qs = serializeTimetableFilters(filters).toString();
  return qs ? `?${qs}` : "";
}

export function buildTimetableDeepLink(
  path: string,
  filters: Record<string, string | number | boolean | null | undefined>,
): string {
  return `${path}${buildTimetableQueryString(filters)}`;
}
