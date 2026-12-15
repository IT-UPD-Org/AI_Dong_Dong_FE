export type TimetableEmptyReason =
  | "gmail_not_connected"
  | "no_email_received"
  | "no_zip_data"
  | "zip_processing"
  | "pdf_unreadable"
  | "no_term_configured"
  | "generic";

export type TimetableApiResult<T> =
  | { status: "ready"; data: T }
  | { status: "empty"; message: string; reason?: TimetableEmptyReason }
  | { status: "not_configured"; endpoint: string; message: string }
  | { status: "unavailable"; endpoint: string; message: string };

export interface TimetableStatus {
  connected: boolean;
  hasNewTimetable: boolean;
  latestWeek?: number;
  academicYear?: string;
  semester?: string;
  lastSyncedAt?: string;
}

export interface Campus {
  id: string;
  name: string;
  shortName?: string;
  address?: string;
  hasTimetable?: boolean;
  latestWeek?: number;
}

export interface CampusTimetableAvailability {
  campusId: string;
  campusName?: string;
  available: boolean;
  latestWeek?: number;
  academicYear?: string;
  semester?: string;
  message?: string;
}

export type GmailConnectionStatus = "not_connected" | "connected" | "error";

export interface TimetableOverviewData {
  currentSemester?: string;
  academicYear?: string;
  totalWeeksReceived: number;
  latestWeek?: number;
  lastGmailSyncAt?: string;
  gmailConnectionStatus: GmailConnectionStatus;
  totalProcessedPdfs: number;
  emptyReason?: TimetableEmptyReason;
}

export interface GmailIntegrationConfig {
  connectionStatus: GmailConnectionStatus;
  gmailAccount?: string;
  allowedSenders: string[];
  subjectFilter: string;
  lastSyncAt?: string;
  lastError?: string;
  hasReceivedEmail?: boolean;
}

export interface GmailConfigUpdatePayload {
  allowedSenders: string[];
  subjectFilter: string;
}

export interface GmailConnectInitResponse {
  authUrl?: string;
  message?: string;
}

export interface GmailSyncResult {
  syncedAt: string;
  newEmailsCount: number;
  queuedFilesCount: number;
  message?: string;
}

export type AcademicTermStatus = "active" | "completed" | "archived";

export interface AcademicTerm {
  id: string;
  academicYear: string;
  semester: string;
  startDate?: string;
  endDate?: string;
  totalWeeks?: number;
  status: AcademicTermStatus;
}

export interface AcademicTermPayload {
  academicYear: string;
  semester: string;
  startDate?: string;
  endDate?: string;
  totalWeeks?: number;
  status: AcademicTermStatus;
}

export type TimetableWeekStatus = "pending" | "processing" | "completed" | "failed";

export interface TimetableWeek {
  id: string;
  termId: string;
  academicYear?: string;
  semester?: string;
  weekNumber: number;
  effectiveRange?: string;
  startDate?: string;
  endDate?: string;
  status: TimetableWeekStatus;
  pdfCount: number;
  createdAt?: string;
}

export interface TimetableWeekFilter {
  academicYear?: string;
  semester?: string;
  weekNumber?: number;
  status?: TimetableWeekStatus | "all";
}

export type TimetablePdfStatus =
  | "pending"
  | "processing"
  | "completed"
  | "unreadable"
  | "failed";

export interface TimetablePdfItem {
  id: string;
  weekId: string;
  fileName: string;
  courseName?: string;
  extractedRecordCount: number | null;
  status: TimetablePdfStatus;
  receivedAt?: string;
  errorMessage?: string;
}

export type TimetableSessionShift = "morning" | "afternoon" | "evening";

export interface TimetablePeriodRule {
  id: string;
  periodNumber: number;
  label: string;
  shift: TimetableSessionShift;
  startTime: string;
  endTime: string;
  note?: string;
}

export interface TimetableRulesPayload {
  rules: TimetablePeriodRule[];
}

export interface TimetableRetentionPreview {
  termId: string;
  termLabel?: string;
  totalWeeks: number;
  keepWeeks: number[];
  medianWeek?: number;
  deleteWeeks: number[];
  filesToDelete: number;
  estimatedStorageFreed: number;
  previewToken?: string;
}

export interface TimetableRetentionConfirmResult {
  termId: string;
  deletedWeeksCount: number;
  deletedFilesCount: number;
  storageFreedBytes: number;
  completedAt: string;
}

export type TimetableQuickSubIntent =
  | "WEEK_OVERVIEW"
  | "CLASS_SCHEDULE"
  | "LECTURER_SCHEDULE"
  | "ROOM_AVAILABILITY"
  | "EXAM_SCHEDULE"
  | "MAKEUP_CLASSES";

export type QuickActionIntent =
  | {
      type: "TIMETABLE_QUERY";
      campusId: string;
      campusName?: string;
      week?: number;
      subIntent?: TimetableQuickSubIntent;
    }
  | {
      type: "PERSONAL_GRADE_QUERY";
    }
  | {
      type: "DAILY_SUGGESTION";
      prompt: string;
      suggestionId?: string;
    };
