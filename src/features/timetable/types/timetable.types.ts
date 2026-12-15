export type CanonicalCampusCode = "HUNGKY" | "TRUNGKINH" | "KEANGNAM";
export type FrontendMapCampusId = "MINH_KHAI" | "TRUNG_KINH" | "KEANGNAM";

export type TimetableViewMode = "week" | "list";

export type TimetableEntryType = "CLASS" | "EXAM";

export type SessionCategory =
  | "REGULAR"
  | "MAKEUP"
  | "EXTERNAL_RENTAL"
  | "DEMO"
  | "EXAM";

export type RoomType =
  | "LECTURE_HALL"
  | "COMPUTER_LAB"
  | "LAB"
  | "AUDITORIUM"
  | "OTHER";

export type TimeShift = "MORNING" | "AFTERNOON" | "EVENING";

export interface Lecturer {
  lecturer_id?: string | null;
  title?: string | null;
  name: string;
  department?: string | null;
  /** Only populated when Backend supplies it and caller has can_view_lecturer_phone. */
  phone?: string | null;
  group_tag?: string | null;
}

export interface TimetableMetadata {
  source_id?: string | null;
  source_file: string;
  source_type: "XLS" | "XLSX" | "PDF";
  source_sheet?: string | null;
  source_rows?: number[];
  source_page?: number | null;
  fingerprint: string;
  confidence: number;
  warnings: string[];
}

export interface ExamDetails {
  /** Only rendered when Backend supplies it and caller has can_view_exam_student_count. */
  student_count?: number | null;
  exam_format?: string | null;
  duration_minutes?: number | null;
  exam_session?: string | null;
}

export interface TimetableEntry {
  id: string;
  entry_type: TimetableEntryType;
  session_category: SessionCategory;

  campus: CanonicalCampusCode | string;
  campus_aliases?: string[];

  academic_year: string;
  semester: string;
  week: number;

  /** ISO YYYY-MM-DD */
  date: string;
  /** 2 = Monday ... 7 = Saturday, 8 = Sunday (initial BE contract convention) */
  day_of_week: number;

  room: string;
  room_type?: RoomType | null;
  map_room_id?: string | null;

  subject_code?: string | null;
  subject_name: string;

  /** Original class code text (e.g. "7253201B03+B04") */
  raw_class_code: string;
  /** Normalized class codes returned by Backend (never split on FE) */
  class_codes: string[];

  group?: string | null;

  lecturers: Lecturer[];
  raw_lecturer?: string | null;

  department?: string | null;

  start_period?: number | null;
  end_period?: number | null;

  /** Official start/end times (HH:mm) provided by Backend */
  start_time?: string | null;
  end_time?: string | null;

  exam_details?: ExamDetails;
  metadata: TimetableMetadata;
}

export type TimetableWeekStatus = "PUBLISHED" | "WAITING_FOR_REVIEW" | "ARCHIVED";

export type TimetableSyncStatus =
  | "PENDING"
  | "PROCESSING"
  | "COMPLETED"
  | "COMPLETED_WITH_WARNINGS"
  | "FAILED"
  | "SKIPPED_NO_CHANGE"
  | "WAITING_FOR_REVIEW";

export interface TimetableOverviewStats {
  total_sessions: number;
  total_classes: number;
  total_lecturers: number;
  total_rooms_used: number;
  total_exams: number;
  makeup_sessions: number;
}

export interface TimetableLastSyncSummary {
  log_id: string;
  status: TimetableSyncStatus;
  completed_at: string | null;
  warnings_count: number;
  errors_count: number;
}

export interface TimetableOverview {
  academic_year: string;
  semester: string;
  week: number;
  week_id: string;
  week_start_date: string;
  week_end_date: string;
  campus: CanonicalCampusCode | string;
  version: number;
  stats: TimetableOverviewStats;
  last_sync: TimetableLastSyncSummary | null;
  has_data: boolean;
}

export interface TimetableWeekVersion {
  version: number;
  published_at: string | null;
  note?: string | null;
}

export interface TimetableWeek {
  week_id: string;
  academic_year: string;
  semester: string;
  week: number;
  campus: CanonicalCampusCode | string;
  start_date: string;
  end_date: string;
  active_version: number;
  available_versions: number[];
  status: TimetableWeekStatus;
  total_sessions: number;
  total_exams: number;
  updated_at: string;
  versions?: TimetableWeekVersion[];
}

export interface ClassTimetable {
  class_code: string;
  merged_with: string[];
  department?: string | null;
  campus: CanonicalCampusCode | string;
  academic_year: string;
  semester: string;
  week: number;
  week_start_date: string;
  week_end_date: string;
  total_sessions: number;
  entries: TimetableEntry[];
}

export interface LecturerSummary {
  lecturer_id: string;
  title?: string | null;
  name: string;
  department?: string | null;
  phone?: string | null;
  campuses: string[];
  session_count: number;
  subjects: string[];
}

export interface LecturerTimetable {
  lecturer: LecturerSummary;
  week: number;
  campus?: string;
  total_sessions: number;
  entries: TimetableEntry[];
}

export interface TimetableRoom {
  room_id: string;
  room_code: string;
  campus: CanonicalCampusCode | string;
  campus_aliases?: string[];
  building?: string | null;
  floor?: number | null;
  room_type: RoomType;
  capacity?: number | null;
  map_room_id?: string | null;
  sessions_in_week: number;
}

export interface RoomTimeSlot {
  shift: TimeShift;
  start_period?: number | null;
  end_period?: number | null;
  start_time: string;
  end_time: string;
}

export interface RoomOccupiedSlot extends RoomTimeSlot {
  entry_id: string;
  entry_type: TimetableEntryType;
  subject_name: string;
  raw_class_code: string;
}

export interface RoomAvailabilityItem {
  room_id: string;
  room_code: string;
  campus: CanonicalCampusCode | string;
  room_type: RoomType;
  building?: string | null;
  map_room_id?: string | null;
  is_available_for_query: boolean;
  free_slots: RoomTimeSlot[];
  occupied_slots: RoomOccupiedSlot[];
}

export interface RoomAvailabilityResponse {
  campus: CanonicalCampusCode | string;
  date: string;
  day_of_week: number;
  rooms: RoomAvailabilityItem[];
}

export type TimetableChangeType = "ADDED" | "REMOVED" | "MODIFIED" | "UNCHANGED";

export type TimetableChangedField =
  | "room"
  | "lecturers"
  | "date"
  | "start_time"
  | "end_time"
  | "start_period"
  | "end_period"
  | "subject_name"
  | "class_codes"
  | "session_category";

export interface TimetableChangeItem {
  change_id: string;
  change_type: TimetableChangeType;
  changed_fields: TimetableChangedField[];
  entry_type: TimetableEntryType;
  before: TimetableEntry | null;
  after: TimetableEntry | null;
  human_summary?: string | null;
}

export interface TimetableChangesResponse {
  week_id: string;
  campus: CanonicalCampusCode | string;
  week: number;
  from_version: number;
  to_version: number;
  compare_week_id?: string | null;
  compared_at: string;
  summary: {
    added: number;
    removed: number;
    modified: number;
    unchanged: number;
  };
  changes: TimetableChangeItem[];
}

export type TimetableSourceFileType = "XLS" | "XLSX" | "PDF" | "ZIP" | "RAR";

export type TimetableSourceKind =
  | "SOTRUC_XLS"
  | "LICHCHITIET_PDF"
  | "GIANGDUONG_PDF"
  | "PHONGMAY_PDF"
  | "LICHTHI_PDF"
  | "ARCHIVE"
  | "OTHER";

export interface TimetableIssue {
  issue_id: string;
  severity: "ERROR" | "WARNING";
  code: string;
  message: string;
  source_file?: string;
  row_or_page?: string | number | null;
  raw_snippet?: string | null;
}

export interface TimetableSource {
  source_id: string;
  file_name: string;
  file_type: TimetableSourceFileType;
  source_kind: TimetableSourceKind;
  campus: CanonicalCampusCode | string;
  academic_year: string;
  semester: string;
  week: number;
  uploaded_at: string;
  sender: string;
  parent_archive?: string | null;
  sha256: string;
  status: Exclude<TimetableSyncStatus, "WAITING_FOR_REVIEW">;
  rows_or_pages_read: number;
  read_unit: "ROWS" | "PAGES" | "FILES";
  records_created: number;
  errors_count: number;
  warnings_count: number;
  issues?: TimetableIssue[];
}

export interface TimetableSyncLog {
  log_id: string;
  week_id: string;
  started_at: string;
  finished_at: string | null;
  source_email: {
    from: string;
    subject: string;
    received_at: string;
  };
  attachments: string[];
  campus: CanonicalCampusCode | string;
  academic_year: string;
  semester: string;
  week: number;
  target_version: number;
  status: TimetableSyncStatus;
  class_sessions_count: number;
  exam_sessions_count: number;
  errors_count: number;
  warnings_count: number;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  review_note?: string | null;
  issues?: TimetableIssue[];
}
