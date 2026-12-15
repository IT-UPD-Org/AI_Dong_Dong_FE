import type {
  RoomOccupiedSlot,
  RoomTimeSlot,
  RoomType,
  TimetableChangedField,
  TimetableChangeType,
  TimetableEntry,
} from "./timetable.types";

export type TimetableQueryIntent =
  | "CLASS_TIMETABLE_QUERY"
  | "LECTURER_TIMETABLE_QUERY"
  | "ROOM_TIMETABLE_QUERY"
  | "ROOM_AVAILABILITY_QUERY"
  | "EXAM_SCHEDULE_QUERY"
  | "TIMETABLE_CHANGE_QUERY"
  | "MAKEUP_CLASS_QUERY"
  | "TIMETABLE_SOURCE_QUERY"
  | "NOT_TIMETABLE";

export interface TimetableSourceRef {
  source_id?: string;
  source_file: string;
  source_type?: "XLS" | "XLSX" | "PDF";
  week?: number;
  updated_at?: string;
}

/**
 * Task E — Data Trust & Source Transparency.
 * Only fields explicitly returned by Backend should be populated; FE never invents claims.
 */
export type TimetableVerificationStatus =
  | "official"
  | "pending_verification"
  | "updated"
  | "unavailable";

export interface TimetableTrustMetadata {
  /** Authoritative source document or system name, e.g. "TKB_HK2_Tuan20.xlsx" */
  data_source?: string | null;
  /** ISO timestamp or Backend-formatted last-updated value */
  last_updated?: string | null;
  /** Official verification state returned by Backend */
  verification_status?: TimetableVerificationStatus | null;
  /** Academic week / semester / date context, e.g. "Tuần 20 · HK2 2025-2026" */
  academic_context?: string | null;
}

/**
 * Compact session model accepted inside Chat-Native timetable blocks.
 * Compatible with normalized `TimetableEntry` and lightweight chat payloads from Backend.
 */
export interface TimetableSessionItem {
  id?: string;
  subject_name: string;
  subject_code?: string | null;
  date?: string | null;
  day_of_week?: number | null;
  start_time?: string | null;
  end_time?: string | null;
  start_period?: number | null;
  end_period?: number | null;
  room: string;
  room_type?: RoomType | null;
  map_room_id?: string | null;
  campus?: string | null;
  raw_class_code?: string | null;
  class_codes?: string[];
  group?: string | null;
  /** Lecturer display info — only rendered when Backend supplies permitted data. */
  lecturer_name?: string | null;
  lecturers?: TimetableEntry["lecturers"];
  raw_lecturer?: string | null;
  session_category?: TimetableEntry["session_category"];
  entry_type?: TimetableEntry["entry_type"];
  /** Optional full normalized TimetableEntry for opening the Session Detail drawer. */
  entry?: TimetableEntry;
}

export interface TimetableDailyBlockData {
  date: string;
  day_of_week?: number | null;
  campus?: string | null;
  class_code?: string | null;
  total_sessions?: number;
  sessions: Array<TimetableSessionItem | TimetableEntry>;
  /** Only render lecturer line when permitted (defaults to true if Backend returns lecturer names). */
  show_lecturer_details?: boolean;
  trust?: TimetableTrustMetadata;
}

export interface TimetableWeeklyBlockData {
  week?: number | null;
  week_start: string;
  week_end: string;
  campus?: string | null;
  class_code?: string | null;
  /** Optional ISO YYYY-MM-DD reference date for highlighting today's sessions. */
  today_date?: string | null;
  sessions: Array<TimetableSessionItem | TimetableEntry>;
  show_lecturer_details?: boolean;
  trust?: TimetableTrustMetadata;
}

export interface TimetableExamItem {
  id?: string;
  subject_name: string;
  subject_code?: string | null;
  exam_date?: string | null;
  date?: string | null;
  day_of_week?: number | null;
  start_time?: string | null;
  end_time?: string | null;
  room: string;
  campus?: string | null;
  map_room_id?: string | null;
  raw_class_code?: string | null;
  class_codes?: string[];
  exam_format?: string | null;
  duration_minutes?: number | null;
  exam_session?: string | null;
  /** Only shown if Backend returns it based on caller permissions. */
  student_count?: number | null;
  notes?: string | null;
  exam_details?: TimetableEntry["exam_details"];
  metadata?: TimetableEntry["metadata"];
  entry?: TimetableEntry;
}

export interface TimetableExamBlockData {
  week?: number | null;
  campus?: string | null;
  class_code?: string | null;
  exams: Array<TimetableExamItem | TimetableEntry>;
  trust?: TimetableTrustMetadata;
}

export interface ChatRoomAvailabilityItem {
  room_id?: string;
  room_code: string;
  campus?: string | null;
  room_type?: RoomType | null;
  building?: string | null;
  capacity?: number | null;
  map_room_id?: string | null;
  is_available?: boolean;
  is_available_for_query?: boolean;
  free_slots?: RoomTimeSlot[];
  available_slots?: Array<string | RoomTimeSlot>;
  occupied_slots?: RoomOccupiedSlot[];
}

export interface TimetableRoomAvailabilityBlockData {
  date: string;
  campus?: string | null;
  rooms: ChatRoomAvailabilityItem[];
  trust?: TimetableTrustMetadata;
}

export interface ChatTimetableChangeItem {
  change_id?: string;
  change_type: TimetableChangeType;
  subject_name?: string | null;
  previous_schedule?: string | null;
  new_schedule?: string | null;
  reason?: string | null;
  effective_date?: string | null;
  verification_status?: TimetableVerificationStatus | null;
  source?: string | null;
  changed_fields?: TimetableChangedField[];
  before?: TimetableEntry | null;
  after?: TimetableEntry | null;
  human_summary?: string | null;
}

export interface TimetableChangesBlockData {
  week?: number | null;
  campus?: string | null;
  from_version?: number | null;
  to_version?: number | null;
  effective_date?: string | null;
  changes: ChatTimetableChangeItem[];
  trust?: TimetableTrustMetadata;
}

export interface ChatLecturerSchedule {
  lecturer_id?: string | null;
  title?: string | null;
  name: string;
  department?: string | null;
  /** Strictly displayed only when Backend authorizes and returns it. */
  phone?: string | null;
  can_view_contact?: boolean;
  subjects?: string[];
  classes?: string[];
  sessions: Array<TimetableSessionItem | TimetableEntry>;
}

export interface TimetableLecturerBlockData {
  lecturer: ChatLecturerSchedule;
  week?: number | null;
  campus?: string | null;
  show_contact_guidance?: boolean;
  trust?: TimetableTrustMetadata;
}

export interface TimetableSessionBlockData {
  entry: TimetableSessionItem | TimetableEntry;
  show_lecturer_details?: boolean;
  trust?: TimetableTrustMetadata;
}

/**
 * Discriminated union for Chat-Native Timetable UI Blocks returned by Backend / SSE `ui_blocks`.
 */
export type TimetableChatBlock =
  | {
      type: "timetable_daily";
      data: TimetableDailyBlockData;
      trust?: TimetableTrustMetadata;
      sources?: TimetableSourceRef[];
    }
  | {
      type: "timetable_weekly";
      data: TimetableWeeklyBlockData;
      trust?: TimetableTrustMetadata;
      sources?: TimetableSourceRef[];
    }
  | {
      type: "timetable_exam";
      data: TimetableExamBlockData;
      trust?: TimetableTrustMetadata;
      sources?: TimetableSourceRef[];
    }
  | {
      type: "timetable_room_availability";
      data: TimetableRoomAvailabilityBlockData;
      trust?: TimetableTrustMetadata;
      sources?: TimetableSourceRef[];
    }
  | {
      type: "timetable_changes";
      data: TimetableChangesBlockData;
      trust?: TimetableTrustMetadata;
      sources?: TimetableSourceRef[];
    }
  | {
      type: "timetable_lecturer";
      data: TimetableLecturerBlockData;
      trust?: TimetableTrustMetadata;
      sources?: TimetableSourceRef[];
    }
  | {
      type: "timetable_session";
      data: TimetableSessionBlockData;
      trust?: TimetableTrustMetadata;
      sources?: TimetableSourceRef[];
    };

export type TimetableChatBlockType = TimetableChatBlock["type"];

/**
 * Minimalist Context Panel data model (Task C):
 * ONLY Subjects + Rooms (+ optional active date/week label).
 */
export interface ChatContextSubjectItem {
  id: string;
  subject_name: string;
  time_range: string;
  room?: string | null;
  date?: string | null;
  entry?: TimetableEntry;
}

export interface ChatContextRoomItem {
  room_code: string;
  campus?: string | null;
  room_type?: RoomType | null;
  map_room_id?: string | null;
}

export interface ChatTimetableContextData {
  date?: string | null;
  week?: number | null;
  academic_context?: string | null;
  subjects: ChatContextSubjectItem[];
  rooms: ChatContextRoomItem[];
}
