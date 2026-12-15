import { apiClient } from "../../../api/client";
import type { PageResponse } from "../../../api/pagination";
import { buildTimetableQueryString } from "../utils/timetable-filter";
import {
  normalizeTimetablePage,
  unwrapTimetablePayload,
} from "../utils/timetable-validation";
import type {
  ApproveSyncRequest,
  ApproveSyncResponse,
  ExamFilters,
  LecturerFilters,
  RejectSyncRequest,
  RejectSyncResponse,
  RoomAvailabilityFilters,
  RoomFilters,
  SourceFilters,
  SyncLogFilters,
  TimetableApiEnvelope,
  TimetableChangeFilters,
  TimetableContextFilters,
  TimetableContextResponse,
  TimetableFilters,
  TimetableQueryRequest,
  TimetableQueryResponse,
  TimetableRequestOptions,
  WeekFilters,
} from "../types/timetable-api.types";
import type { TimetableCapabilitiesResponse } from "../types/timetable-permissions.types";
import type {
  ClassTimetable,
  LecturerSummary,
  LecturerTimetable,
  RoomAvailabilityResponse,
  TimetableChangesResponse,
  TimetableEntry,
  TimetableOverview,
  TimetableRoom,
  TimetableSource,
  TimetableSyncLog,
  TimetableWeek,
} from "../types/timetable.types";
import type { TimetableApi } from "./timetableApi.interface";

/**
 * Proposed Backend API endpoint map (see `docs/requirements/timetable-backend-requirements.md`).
 * Uses the existing UAI `apiClient` (`src/api/client.ts`) — no second HTTP client.
 * Defaults to raw FastAPI + `PageResponse<T>` while normalizing optional `{ success, data, meta }` envelopes.
 */
export const TIMETABLE_API_ENDPOINTS = {
  permissions: "/api/timetable/permissions",
  overview: "/api/timetable/overview",
  weeks: "/api/timetable/weeks",
  weekDetail: (weekId: string) => `/api/timetable/weeks/${encodeURIComponent(weekId)}`,
  weekDiff: (weekId: string) => `/api/timetable/weeks/${encodeURIComponent(weekId)}/diff`,
  entries: "/api/timetable/entries",
  entryDetail: (entryId: string) => `/api/timetable/entries/${encodeURIComponent(entryId)}`,
  classes: "/api/timetable/classes",
  classTimetable: (classCode: string) =>
    `/api/timetable/classes/${encodeURIComponent(classCode)}`,
  lecturers: "/api/timetable/lecturers",
  lecturerTimetable: (lecturerId: string) =>
    `/api/timetable/lecturers/${encodeURIComponent(lecturerId)}`,
  rooms: "/api/timetable/rooms",
  roomDetail: (roomId: string) => `/api/timetable/rooms/${encodeURIComponent(roomId)}`,
  roomAvailability: "/api/timetable/rooms/availability",
  exams: "/api/timetable/exams",
  examDetail: (examId: string) => `/api/timetable/exams/${encodeURIComponent(examId)}`,
  changes: "/api/timetable/changes",
  sources: "/api/timetable/sources",
  sourceDetail: (sourceId: string) => `/api/timetable/sources/${encodeURIComponent(sourceId)}`,
  syncLogs: "/api/timetable/sync-logs",
  syncLogDetail: (logId: string) => `/api/timetable/sync-logs/${encodeURIComponent(logId)}`,
  approveSync: (weekId: string) =>
    `/api/timetable/sync/${encodeURIComponent(weekId)}/approve`,
  rejectSync: (weekId: string) =>
    `/api/timetable/sync/${encodeURIComponent(weekId)}/reject`,
  context: "/api/timetable/context",
  query: "/api/timetable/query",
} as const;

async function getJson<T>(
  endpoint: string,
  options?: TimetableRequestOptions,
): Promise<T> {
  const raw = await apiClient<T | TimetableApiEnvelope<T>>(endpoint, {
    method: "GET",
    signal: options?.signal,
  });
  return unwrapTimetablePayload(raw);
}

async function getPage<T>(
  endpoint: string,
  options?: TimetableRequestOptions,
): Promise<PageResponse<T>> {
  const raw = await apiClient<unknown>(endpoint, {
    method: "GET",
    signal: options?.signal,
  });
  return normalizeTimetablePage<T>(raw);
}

async function postJson<T>(
  endpoint: string,
  body: unknown,
  options?: TimetableRequestOptions,
): Promise<T> {
  const raw = await apiClient<T | TimetableApiEnvelope<T>>(endpoint, {
    method: "POST",
    body: JSON.stringify(body),
    signal: options?.signal,
  });
  return unwrapTimetablePayload(raw);
}

export const timetableApi: TimetableApi = {
  getPermissions(options) {
    return getJson<TimetableCapabilitiesResponse>(
      TIMETABLE_API_ENDPOINTS.permissions,
      options,
    );
  },

  getOverview(filters, options) {
    const qs = buildTimetableQueryString({
      campus: filters.campus,
      academic_year: filters.academic_year,
      semester: filters.semester,
      week: filters.week,
    });
    return getJson<TimetableOverview>(`${TIMETABLE_API_ENDPOINTS.overview}${qs}`, options);
  },

  getWeeks(filters = {}, options) {
    const qs = buildTimetableQueryString({
      campus: filters.campus,
      academic_year: filters.academic_year,
      semester: filters.semester,
      status: filters.status,
      page: filters.page,
      limit: filters.limit,
    });
    return getPage<TimetableWeek>(`${TIMETABLE_API_ENDPOINTS.weeks}${qs}`, options);
  },

  getWeekDetail(weekId, options) {
    return getJson<TimetableWeek>(TIMETABLE_API_ENDPOINTS.weekDetail(weekId), options);
  },

  getEntries(filters, options) {
    const qs = buildTimetableQueryString({
      campus: filters.campus,
      academic_year: filters.academic_year,
      semester: filters.semester,
      week: filters.week,
      date: filters.date,
      date_from: filters.date_from,
      date_to: filters.date_to,
      class_code: filters.class_code,
      lecturer: filters.lecturer,
      room: filters.room,
      room_type: filters.room_type,
      department: filters.department,
      entry_type: filters.entry_type ?? "CLASS",
      session_category: filters.session_category,
      q: filters.q,
      page: filters.page,
      limit: filters.limit,
      sort_by: filters.sort_by,
      sort_order: filters.sort_order,
    });
    return getPage<TimetableEntry>(`${TIMETABLE_API_ENDPOINTS.entries}${qs}`, options);
  },

  getEntry(entryId, options) {
    return getJson<TimetableEntry>(TIMETABLE_API_ENDPOINTS.entryDetail(entryId), options);
  },

  getClassTimetable(classCode, filters = {}, options) {
    const qs = buildTimetableQueryString({
      campus: filters.campus,
      academic_year: filters.academic_year,
      semester: filters.semester,
      week: filters.week,
      date: filters.date,
      date_from: filters.date_from,
      date_to: filters.date_to,
      session_category: filters.session_category,
      include_exams: filters.include_exams,
    });
    return getJson<ClassTimetable>(
      `${TIMETABLE_API_ENDPOINTS.classTimetable(classCode)}${qs}`,
      options,
    );
  },

  async getAvailableClasses(filters = {}, options) {
    const qs = buildTimetableQueryString({
      campus: filters.campus,
      academic_year: filters.academic_year,
      semester: filters.semester,
      week: filters.week,
      q: filters.q,
    });
    const raw = await apiClient<unknown>(`${TIMETABLE_API_ENDPOINTS.classes}${qs}`, {
      method: "GET",
      signal: options?.signal,
    });
    const page = normalizeTimetablePage<string | { class_code: string }>(raw);
    return page.items.map((item) => (typeof item === "string" ? item : item.class_code));
  },

  getLecturers(filters: LecturerFilters = {}, options) {
    const qs = buildTimetableQueryString({
      q: filters.q,
      campus: filters.campus,
      academic_year: filters.academic_year,
      semester: filters.semester,
      week: filters.week,
      department: filters.department,
      page: filters.page,
      limit: filters.limit,
    });
    return getPage<LecturerSummary>(`${TIMETABLE_API_ENDPOINTS.lecturers}${qs}`, options);
  },

  getLecturerTimetable(lecturerId, filters = {}, options) {
    const qs = buildTimetableQueryString({
      campus: filters.campus,
      academic_year: filters.academic_year,
      semester: filters.semester,
      week: filters.week,
      date: filters.date,
      date_from: filters.date_from,
      date_to: filters.date_to,
    });
    return getJson<LecturerTimetable>(
      `${TIMETABLE_API_ENDPOINTS.lecturerTimetable(lecturerId)}${qs}`,
      options,
    );
  },

  getRooms(filters: RoomFilters = {}, options) {
    const qs = buildTimetableQueryString({
      q: filters.q,
      campus: filters.campus,
      room_type: filters.room_type,
      week: filters.week,
      date: filters.date,
      page: filters.page,
      limit: filters.limit,
    });
    return getPage<TimetableRoom>(`${TIMETABLE_API_ENDPOINTS.rooms}${qs}`, options);
  },

  getRoomTimetable(roomId, filters = {}, options) {
    const qs = buildTimetableQueryString({
      campus: filters.campus,
      academic_year: filters.academic_year,
      semester: filters.semester,
      week: filters.week,
      date: filters.date,
      date_from: filters.date_from,
      date_to: filters.date_to,
      include_exams: true,
    });
    return getJson<{ room: TimetableRoom; entries: TimetableEntry[] }>(
      `${TIMETABLE_API_ENDPOINTS.roomDetail(roomId)}${qs}`,
      options,
    );
  },

  getRoomAvailability(filters: RoomAvailabilityFilters, options) {
    const qs = buildTimetableQueryString({
      campus: filters.campus,
      date: filters.date,
      room: filters.room,
      room_type: filters.room_type,
      shift: filters.shift,
      start_period: filters.start_period,
      end_period: filters.end_period,
      start_time: filters.start_time,
      end_time: filters.end_time,
      page: filters.page,
      limit: filters.limit,
    });
    return getJson<RoomAvailabilityResponse>(
      `${TIMETABLE_API_ENDPOINTS.roomAvailability}${qs}`,
      options,
    );
  },

  getExams(filters: ExamFilters = {}, options) {
    const qs = buildTimetableQueryString({
      campus: filters.campus,
      academic_year: filters.academic_year,
      semester: filters.semester,
      week: filters.week,
      date: filters.date,
      date_from: filters.date_from,
      date_to: filters.date_to,
      class_code: filters.class_code,
      subject: filters.subject,
      room: filters.room,
      exam_format: filters.exam_format,
      q: filters.q,
      page: filters.page,
      limit: filters.limit,
    });
    return getPage<TimetableEntry>(`${TIMETABLE_API_ENDPOINTS.exams}${qs}`, options);
  },

  getExam(examId, options) {
    return getJson<TimetableEntry>(TIMETABLE_API_ENDPOINTS.examDetail(examId), options);
  },

  getChanges(filters: TimetableChangeFilters = {}, options) {
    if (filters.week_id && (filters.from_version || filters.compare_week_id)) {
      const qs = buildTimetableQueryString({
        base_version: filters.from_version,
        target_version: filters.to_version,
        compare_week_id: filters.compare_week_id,
        class_code: filters.class_code,
        lecturer: filters.lecturer,
        room: filters.room,
        entry_type: filters.entry_type,
        change_type: filters.change_type,
        changed_field: filters.changed_field,
        include_unchanged: filters.include_unchanged,
      });
      return getJson<TimetableChangesResponse>(
        `${TIMETABLE_API_ENDPOINTS.weekDiff(filters.week_id)}${qs}`,
        options,
      );
    }

    const qs = buildTimetableQueryString({
      campus: filters.campus,
      academic_year: filters.academic_year,
      semester: filters.semester,
      week: filters.week,
      from_version: filters.from_version,
      to_version: filters.to_version,
      change_type: filters.change_type,
      changed_field: filters.changed_field,
      class_code: filters.class_code,
      lecturer: filters.lecturer,
      room: filters.room,
      entry_type: filters.entry_type,
      include_unchanged: filters.include_unchanged,
      page: filters.page,
      limit: filters.limit,
    });
    return getJson<TimetableChangesResponse>(`${TIMETABLE_API_ENDPOINTS.changes}${qs}`, options);
  },

  getSources(filters: SourceFilters = {}, options) {
    const qs = buildTimetableQueryString({
      campus: filters.campus,
      academic_year: filters.academic_year,
      semester: filters.semester,
      week: filters.week,
      file_type: filters.file_type,
      status: filters.status,
      q: filters.q,
      page: filters.page,
      limit: filters.limit,
    });
    return getPage<TimetableSource>(`${TIMETABLE_API_ENDPOINTS.sources}${qs}`, options);
  },

  getSourceDetail(sourceId, options) {
    return getJson<TimetableSource>(TIMETABLE_API_ENDPOINTS.sourceDetail(sourceId), options);
  },

  getSyncLogs(filters: SyncLogFilters = {}, options) {
    const qs = buildTimetableQueryString({
      campus: filters.campus,
      week: filters.week,
      status: filters.status,
      date_from: filters.date_from,
      date_to: filters.date_to,
      page: filters.page,
      limit: filters.limit,
    });
    return getPage<TimetableSyncLog>(`${TIMETABLE_API_ENDPOINTS.syncLogs}${qs}`, options);
  },

  getSyncLogDetail(logId, options) {
    return getJson<TimetableSyncLog>(TIMETABLE_API_ENDPOINTS.syncLogDetail(logId), options);
  },

  approveSync(weekId, payload: ApproveSyncRequest, options) {
    return postJson<ApproveSyncResponse>(
      TIMETABLE_API_ENDPOINTS.approveSync(weekId),
      payload,
      options,
    );
  },

  rejectSync(weekId, payload: RejectSyncRequest, options) {
    return postJson<RejectSyncResponse>(
      TIMETABLE_API_ENDPOINTS.rejectSync(weekId),
      payload,
      options,
    );
  },

  getTimetableContext(filters: TimetableContextFilters, options) {
    const qs = buildTimetableQueryString({
      entity_type: filters.entity_type,
      entity_id: filters.entity_id,
      campus: filters.campus,
      academic_year: filters.academic_year,
      semester: filters.semester,
      week: filters.week,
      date: filters.date,
    });
    return getJson<TimetableContextResponse>(`${TIMETABLE_API_ENDPOINTS.context}${qs}`, options);
  },

  queryTimetable(request: TimetableQueryRequest, options) {
    return postJson<TimetableQueryResponse>(TIMETABLE_API_ENDPOINTS.query, request, options);
  },
};
