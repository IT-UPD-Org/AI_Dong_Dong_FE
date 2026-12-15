import type {
  RoomType,
  SessionCategory,
  TimeShift,
  TimetableChangedField,
  TimetableChangeType,
  TimetableEntryType,
  TimetableSourceKind,
  TimetableSyncStatus,
} from "../types/timetable.types";

/**
 * Centralized day_of_week mapping matching initial BE contract:
 * 2 = Monday ... 7 = Saturday, 8 = Sunday.
 */
export const DAY_OF_WEEK_LABELS: Record<number, { full: string; short: string }> = {
  2: { full: "Thứ 2", short: "T2" },
  3: { full: "Thứ 3", short: "T3" },
  4: { full: "Thứ 4", short: "T4" },
  5: { full: "Thứ 5", short: "T5" },
  6: { full: "Thứ 6", short: "T6" },
  7: { full: "Thứ 7", short: "T7" },
  8: { full: "Chủ nhật", short: "CN" },
};

export const WEEK_DAY_NUMBERS = [2, 3, 4, 5, 6, 7, 8] as const;

export const ENTRY_TYPE_META: Record<
  TimetableEntryType,
  { label: string; badgeClass: string }
> = {
  CLASS: {
    label: "Lịch học",
    badgeClass: "border-brand/25 bg-brand-soft text-brand-text",
  },
  EXAM: {
    label: "Lịch thi",
    badgeClass:
      "border-rose-300/80 bg-rose-50 text-rose-700 dark:border-rose-800/80 dark:bg-rose-950/40 dark:text-rose-300",
  },
};

export const SESSION_CATEGORY_META: Record<
  SessionCategory,
  { label: string; badgeClass: string; cardAccentClass: string }
> = {
  REGULAR: {
    label: "Chính khóa",
    badgeClass: "border-brand/25 bg-brand-soft/80 text-brand-text",
    cardAccentClass: "border-l-brand bg-card",
  },
  MAKEUP: {
    label: "Học bù",
    badgeClass:
      "border-amber-300/80 bg-amber-50 text-amber-800 dark:border-amber-800/80 dark:bg-amber-950/40 dark:text-amber-300",
    cardAccentClass: "border-l-amber-500 bg-amber-50/35 dark:bg-amber-950/15",
  },
  EXTERNAL_RENTAL: {
    label: "Thuê phòng",
    badgeClass:
      "border-border bg-muted text-fg-secondary",
    cardAccentClass: "border-l-muted-foreground bg-surface/60",
  },
  DEMO: {
    label: "Dự giờ / Hội thảo",
    badgeClass:
      "border-sky-300/80 bg-sky-50 text-sky-700 dark:border-sky-800/80 dark:bg-sky-950/40 dark:text-sky-300",
    cardAccentClass: "border-l-sky-500 bg-sky-50/30 dark:bg-sky-950/15",
  },
  EXAM: {
    label: "Lịch thi",
    badgeClass:
      "border-rose-300/80 bg-rose-50 text-rose-700 dark:border-rose-800/80 dark:bg-rose-950/40 dark:text-rose-300",
    cardAccentClass: "border-l-rose-500 bg-rose-50/35 dark:bg-rose-950/15",
  },
};

export const ROOM_TYPE_META: Record<RoomType, { label: string; shortLabel: string }> = {
  LECTURE_HALL: { label: "Phòng học lý thuyết", shortLabel: "Lý thuyết" },
  COMPUTER_LAB: { label: "Phòng máy tính", shortLabel: "Phòng máy" },
  LAB: { label: "Phòng thí nghiệm", shortLabel: "Thí nghiệm" },
  AUDITORIUM: { label: "Hội trường", shortLabel: "Hội trường" },
  OTHER: { label: "Phòng chức năng", shortLabel: "Khác" },
};

export const SHIFT_META: Record<TimeShift, { label: string; hint: string }> = {
  MORNING: { label: "Ca sáng", hint: "Buổi sáng" },
  AFTERNOON: { label: "Ca chiều", hint: "Buổi chiều" },
  EVENING: { label: "Ca tối", hint: "Buổi tối" },
};

export const CHANGE_TYPE_META: Record<
  TimetableChangeType,
  { label: string; badgeClass: string }
> = {
  ADDED: {
    label: "Thêm mới",
    badgeClass:
      "border-emerald-300/80 bg-emerald-50 text-emerald-800 dark:border-emerald-800/80 dark:bg-emerald-950/40 dark:text-emerald-300",
  },
  REMOVED: {
    label: "Đã hủy / Xóa",
    badgeClass:
      "border-rose-300/80 bg-rose-50 text-rose-700 dark:border-rose-800/80 dark:bg-rose-950/40 dark:text-rose-300",
  },
  MODIFIED: {
    label: "Thay đổi",
    badgeClass:
      "border-amber-300/80 bg-amber-50 text-amber-800 dark:border-amber-800/80 dark:bg-amber-950/40 dark:text-amber-300",
  },
  UNCHANGED: {
    label: "Không đổi",
    badgeClass: "border-border bg-surface text-muted-foreground",
  },
};

export const CHANGED_FIELD_LABELS: Record<TimetableChangedField, string> = {
  room: "Phòng học",
  lecturers: "Giảng viên",
  date: "Ngày học",
  start_time: "Giờ bắt đầu",
  end_time: "Giờ kết thúc",
  start_period: "Tiết bắt đầu",
  end_period: "Tiết kết thúc",
  subject_name: "Môn học",
  class_codes: "Mã lớp",
  session_category: "Loại buổi",
};

export const SYNC_STATUS_META: Record<
  TimetableSyncStatus,
  { label: string; badgeClass: string }
> = {
  PENDING: {
    label: "Đang chờ",
    badgeClass: "border-border bg-surface text-muted-foreground",
  },
  PROCESSING: {
    label: "Đang xử lý",
    badgeClass:
      "border-sky-300/80 bg-sky-50 text-sky-700 dark:border-sky-800/80 dark:bg-sky-950/40 dark:text-sky-300",
  },
  COMPLETED: {
    label: "Hoàn thành",
    badgeClass: "border-brand/30 bg-brand-soft text-brand-text",
  },
  COMPLETED_WITH_WARNINGS: {
    label: "Hoàn thành (có cảnh báo)",
    badgeClass:
      "border-amber-300/80 bg-amber-50 text-amber-800 dark:border-amber-800/80 dark:bg-amber-950/40 dark:text-amber-300",
  },
  FAILED: {
    label: "Thất bại",
    badgeClass:
      "border-rose-300/80 bg-rose-50 text-rose-700 dark:border-rose-800/80 dark:bg-rose-950/40 dark:text-rose-300",
  },
  SKIPPED_NO_CHANGE: {
    label: "Bỏ qua (không đổi)",
    badgeClass: "border-border bg-muted text-fg-secondary",
  },
  WAITING_FOR_REVIEW: {
    label: "Chờ phê duyệt",
    badgeClass:
      "border-violet-300/80 bg-violet-50 text-violet-800 dark:border-violet-800/80 dark:bg-violet-950/40 dark:text-violet-300",
  },
};

export const SOURCE_KIND_LABELS: Record<TimetableSourceKind, string> = {
  SOTRUC_XLS: "Sổ trực (Excel)",
  LICHCHITIET_PDF: "Lịch chi tiết (PDF)",
  GIANGDUONG_PDF: "Lịch giảng đường (PDF)",
  PHONGMAY_PDF: "Lịch phòng máy (PDF)",
  LICHTHI_PDF: "Lịch thi (PDF)",
  ARCHIVE: "Gói nén nguồn",
  OTHER: "Tệp khác",
};
