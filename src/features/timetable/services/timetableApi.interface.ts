import type { PageResponse } from "../../../api/pagination";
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

/**
 * Unified HTTP service contract for University Timetable Management.
 * Implemented by `timetableApi` (Real FastAPI adapter).
 */
export interface TimetableApi {
  getPermissions(
    options?: TimetableRequestOptions,
  ): Promise<TimetableCapabilitiesResponse>;

  getOverview(
    filters: TimetableFilters,
    options?: TimetableRequestOptions,
  ): Promise<TimetableOverview>;

  getWeeks(
    filters?: WeekFilters,
    options?: TimetableRequestOptions,
  ): Promise<PageResponse<TimetableWeek>>;

  getWeekDetail(
    weekId: string,
    options?: TimetableRequestOptions,
  ): Promise<TimetableWeek>;

  getEntries(
    filters: TimetableFilters,
    options?: TimetableRequestOptions,
  ): Promise<PageResponse<TimetableEntry>>;

  getEntry(
    entryId: string,
    options?: TimetableRequestOptions,
  ): Promise<TimetableEntry>;

  getClassTimetable(
    classCode: string,
    filters?: TimetableFilters,
    options?: TimetableRequestOptions,
  ): Promise<ClassTimetable>;

  getAvailableClasses(
    filters?: TimetableFilters,
    options?: TimetableRequestOptions,
  ): Promise<string[]>;

  getLecturers(
    filters?: LecturerFilters,
    options?: TimetableRequestOptions,
  ): Promise<PageResponse<LecturerSummary>>;

  getLecturerTimetable(
    lecturerId: string,
    filters?: TimetableFilters,
    options?: TimetableRequestOptions,
  ): Promise<LecturerTimetable>;

  getRooms(
    filters?: RoomFilters,
    options?: TimetableRequestOptions,
  ): Promise<PageResponse<TimetableRoom>>;

  getRoomTimetable(
    roomId: string,
    filters?: TimetableFilters,
    options?: TimetableRequestOptions,
  ): Promise<{ room: TimetableRoom; entries: TimetableEntry[] }>;

  getRoomAvailability(
    filters: RoomAvailabilityFilters,
    options?: TimetableRequestOptions,
  ): Promise<RoomAvailabilityResponse>;

  getExams(
    filters?: ExamFilters,
    options?: TimetableRequestOptions,
  ): Promise<PageResponse<TimetableEntry>>;

  getExam(
    examId: string,
    options?: TimetableRequestOptions,
  ): Promise<TimetableEntry>;

  getChanges(
    filters?: TimetableChangeFilters,
    options?: TimetableRequestOptions,
  ): Promise<TimetableChangesResponse>;

  getSources(
    filters?: SourceFilters,
    options?: TimetableRequestOptions,
  ): Promise<PageResponse<TimetableSource>>;

  getSourceDetail(
    sourceId: string,
    options?: TimetableRequestOptions,
  ): Promise<TimetableSource>;

  getSyncLogs(
    filters?: SyncLogFilters,
    options?: TimetableRequestOptions,
  ): Promise<PageResponse<TimetableSyncLog>>;

  getSyncLogDetail(
    logId: string,
    options?: TimetableRequestOptions,
  ): Promise<TimetableSyncLog>;

  approveSync(
    weekId: string,
    payload: ApproveSyncRequest,
    options?: TimetableRequestOptions,
  ): Promise<ApproveSyncResponse>;

  rejectSync(
    weekId: string,
    payload: RejectSyncRequest,
    options?: TimetableRequestOptions,
  ): Promise<RejectSyncResponse>;

  getTimetableContext(
    filters: TimetableContextFilters,
    options?: TimetableRequestOptions,
  ): Promise<TimetableContextResponse>;

  queryTimetable(
    request: TimetableQueryRequest,
    options?: TimetableRequestOptions,
  ): Promise<TimetableQueryResponse>;
}
