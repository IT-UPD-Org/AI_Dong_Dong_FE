import { DAY_OF_WEEK_LABELS } from "../constants/timetable-status";
import type { Lecturer, TimetableEntry } from "../types/timetable.types";

/**
 * Format ISO YYYY-MM-DD date string to Vietnamese DD/MM/YYYY without timezone drift.
 */
export function formatViDate(isoDate?: string | null): string {
  if (!isoDate) return "—";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim());
  if (match) {
    return `${match[3]}/${match[2]}/${match[1]}`;
  }
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

/** Short DD/MM date for weekly grid headers. */
export function formatViShortDate(isoDate?: string | null): string {
  if (!isoDate) return "—";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim());
  if (match) {
    return `${match[3]}/${match[2]}`;
  }
  return formatViDate(isoDate);
}

/** Format ISO timestamp to Vietnamese date + time. */
export function formatViDateTime(isoTimestamp?: string | null): string {
  if (!isoTimestamp) return "Chưa có";
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) return isoTimestamp;
  return parsed.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Format day_of_week using centralized 2..8 convention (2 = Monday ... 8 = Sunday). */
export function formatDayOfWeek(dayOfWeek?: number | null, short = false): string {
  if (dayOfWeek == null) return "—";
  const meta = DAY_OF_WEEK_LABELS[dayOfWeek];
  if (!meta) return `Ngày ${dayOfWeek}`;
  return short ? meta.short : meta.full;
}

/**
 * Display official start_time – end_time returned by Backend.
 * NEVER calculates official time from period numbers.
 */
export function formatOfficialTimeRange(
  startTime?: string | null,
  endTime?: string | null,
): string {
  if (startTime && endTime) return `${startTime} – ${endTime}`;
  if (startTime) return startTime;
  if (endTime) return endTime;
  return "Chưa rõ giờ";
}

/** Display period numbers separately from official clock time. */
export function formatPeriodRange(
  startPeriod?: number | null,
  endPeriod?: number | null,
): string | null {
  if (startPeriod == null && endPeriod == null) return null;
  if (startPeriod != null && endPeriod != null) {
    return startPeriod === endPeriod
      ? `Tiết ${startPeriod}`
      : `Tiết ${startPeriod}–${endPeriod}`;
  }
  return `Tiết ${startPeriod ?? endPeriod}`;
}

export function formatLecturerName(lecturer: Lecturer): string {
  const parts: string[] = [];
  if (lecturer.title?.trim()) parts.push(lecturer.title.trim());
  parts.push(lecturer.name.trim());
  const base = parts.join(" ");
  return lecturer.group_tag?.trim() ? `${base} (${lecturer.group_tag.trim()})` : base;
}

export function formatLecturersSummary(entry: Pick<TimetableEntry, "lecturers" | "raw_lecturer">): string {
  if (entry.lecturers.length > 0) {
    return entry.lecturers.map(formatLecturerName).join(", ");
  }
  if (entry.raw_lecturer?.trim()) {
    return entry.raw_lecturer.trim();
  }
  return "Chưa cập nhật giảng viên";
}

export function formatClassCodesDisplay(entry: Pick<TimetableEntry, "raw_class_code" | "class_codes">): string {
  if (entry.raw_class_code?.trim()) return entry.raw_class_code.trim();
  if (entry.class_codes.length > 0) return entry.class_codes.join(", ");
  return "—";
}

export function truncateSha256(hash: string, prefixLen = 10, suffixLen = 6): string {
  if (!hash) return "—";
  if (hash.length <= prefixLen + suffixLen + 3) return hash;
  return `${hash.slice(0, prefixLen)}…${hash.slice(-suffixLen)}`;
}

/**
 * Determine display bucket (morning/afternoon/evening) solely from returned official time or period
 * for visual grouping in Week View without fabricating official clock ranges.
 */
export function getVisualSessionBucket(entry: Pick<TimetableEntry, "start_time" | "start_period">): "MORNING" | "AFTERNOON" | "EVENING" {
  if (entry.start_time) {
    const hour = Number.parseInt(entry.start_time.split(":")[0] ?? "", 10);
    if (!Number.isNaN(hour)) {
      if (hour < 12) return "MORNING";
      if (hour < 17) return "AFTERNOON";
      return "EVENING";
    }
  }
  if (entry.start_period != null) {
    if (entry.start_period <= 5) return "MORNING";
    if (entry.start_period <= 10) return "AFTERNOON";
    return "EVENING";
  }
  return "MORNING";
}
