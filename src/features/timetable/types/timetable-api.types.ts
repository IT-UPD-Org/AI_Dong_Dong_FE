import type {
  CanonicalCampusCode,
  RoomType,
  SessionCategory,
  TimeShift,
  TimetableChangedField,
  TimetableChangeType,
  TimetableEntry,
  TimetableEntryType,
  TimetableSourceFileType,
  TimetableSyncStatus,
  TimetableViewMode,
  TimetableWeekStatus,
} from "./timetable.types";
import type {
  ChatTimetableContextData,
  TimetableChatBlock,
  TimetableQueryIntent,
  TimetableSourceRef,
} from "./timetable-chat.types";

export interface TimetableRequestOptions {
  signal?: AbortSignal;
}

export interface TimetableFilters {
  campus?: CanonicalCampusCode | string;
  academic_year?: string;
  semester?: string;
  week?: number;

  date?: string;
  date_from?: string;
  date_to?: string;

  class_code?: string;
  lecturer?: string;
  room?: string;
  room_type?: RoomType;
  department?: string;

  entry_type?: TimetableEntryType;
  session_category?: SessionCategory;
  include_exams?: boolean;

  q?: string;
  page?: number;
  limit?: number;
  sort_by?: string;
  sort_order?: "asc" | "desc";
  view?: TimetableViewMode;
}

export interface WeekFilters {
  campus?: string;
  academic_year?: string;
  semester?: string;
  status?: TimetableWeekStatus;
  page?: number;
  limit?: number;
}

export interface LecturerFilters {
  q?: string;
  campus?: string;
  academic_year?: string;
  semester?: string;
  week?: number;
  department?: string;
  page?: number;
  limit?: number;
}

export interface RoomFilters {
  q?: string;
  campus?: string;
  room_type?: RoomType;
  week?: number;
  date?: string;
  page?: number;
  limit?: number;
}

export interface RoomAvailabilityFilters {
  campus: string;
  date: string;
  room?: string;
  room_type?: RoomType;
  shift?: TimeShift;
  start_period?: number;
  end_period?: number;
  start_time?: string;
  end_time?: string;
  page?: number;
  limit?: number;
}

export interface ExamFilters {
  campus?: string;
  academic_year?: string;
  semester?: string;
  week?: number;
  date?: string;
  date_from?: string;
  date_to?: string;
  class_code?: string;
  subject?: string;
  room?: string;
  exam_format?: string;
  q?: string;
  page?: number;
  limit?: number;
}

export interface TimetableChangeFilters {
  campus?: string;
  academic_year?: string;
  semester?: string;
  week?: number;
  week_id?: string;
  from_version?: number;
  to_version?: number;
  compare_week_id?: string;
  change_type?: TimetableChangeType | "ALL";
  changed_field?: TimetableChangedField | "ALL";
  class_code?: string;
  lecturer?: string;
  room?: string;
  entry_type?: TimetableEntryType | "ALL";
  include_unchanged?: boolean;
  page?: number;
  limit?: number;
}

export interface SourceFilters {
  campus?: string;
  academic_year?: string;
  semester?: string;
  week?: number;
  file_type?: TimetableSourceFileType | "ALL";
  status?: TimetableSyncStatus | "ALL";
  q?: string;
  page?: number;
  limit?: number;
}

export interface SyncLogFilters {
  campus?: string;
  week?: number;
  status?: TimetableSyncStatus | "ALL";
  date_from?: string;
  date_to?: string;
  page?: number;
  limit?: number;
}

export interface TimetableContextFilters {
  entity_type?: "OVERVIEW" | "CLASS" | "LECTURER" | "ROOM" | "EXAM" | "CHANGE" | "SOURCE";
  entity_id?: string;
  campus?: string;
  academic_year?: string;
  semester?: string;
  week?: number;
  date?: string;
}

export interface ApproveSyncRequest {
  sync_log_id: string;
  target_version: number;
  note?: string;
}

export interface ApproveSyncResponse {
  week_id: string;
  published_version: number;
  status: TimetableSyncStatus;
  approved_by: string;
  approved_at: string;
  message?: string;
}

export interface RejectSyncRequest {
  sync_log_id: string;
  target_version: number;
  reason: string;
}

export interface RejectSyncResponse {
  week_id: string;
  target_version: number;
  status: TimetableSyncStatus;
  rejected_by: string;
  rejected_at: string;
  reason: string;
  message?: string;
}

export interface TimetableQueryRequest {
  query: string;
  conversation_id?: string;
  context?: {
    campus?: string;
    academic_year?: string;
    semester?: string;
    week?: number;
    date?: string;
  };
}

export interface TimetableQueryResponse {
  intent: TimetableQueryIntent;
  matched: boolean;
  answer: string;
  resolved_filters?: Partial<TimetableFilters>;
  entries: TimetableEntry[];
  ui_blocks: TimetableChatBlock[];
  sources: TimetableSourceRef[];
  confidence: number;
  warnings?: string[];
}

export interface TimetableContextResponse extends ChatTimetableContextData {
  campus?: string | null;
  sources?: TimetableSourceRef[];
}

export interface TimetableApiEnvelope<T> {
  success: boolean;
  data: T;
  message?: string;
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    total_pages?: number;
  };
}
