import type { AnalysisPeriod, AnalysisPeriodType } from "../types/academic-analytics";

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function toLocalDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function parseLocalDateKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0);
}

/** Returns Monday 00:00 of the ISO week containing `date` (Mon..Sun). */
export function getWeekStartMonday(date: Date): Date {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = copy.getDay(); // 0 = Sun, 1 = Mon, ...
  const diffToMonday = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diffToMonday);
  return copy;
}

export function addDays(date: Date, days: number): Date {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  copy.setDate(copy.getDate() + days);
  return copy;
}

export function buildDayPeriod(dateKey: string): AnalysisPeriod {
  return {
    type: "day",
    start_date: dateKey,
    end_date: dateKey,
  };
}

export function buildWeekPeriodFromDate(date: Date): AnalysisPeriod {
  const monday = getWeekStartMonday(date);
  const sunday = addDays(monday, 6);
  return {
    type: "week",
    start_date: toLocalDateKey(monday),
    end_date: toLocalDateKey(sunday),
  };
}

export function buildMonthPeriod(year: number, monthIndex0: number): AnalysisPeriod {
  const firstDay = new Date(year, monthIndex0, 1);
  const lastDay = new Date(year, monthIndex0 + 1, 0);
  return {
    type: "month",
    start_date: toLocalDateKey(firstDay),
    end_date: toLocalDateKey(lastDay),
  };
}

export function getDefaultWeekPeriod(referenceDate: Date = new Date()): AnalysisPeriod {
  return buildWeekPeriodFromDate(referenceDate);
}

export function buildPeriodForType(
  type: AnalysisPeriodType,
  referenceDate: Date = new Date(),
): AnalysisPeriod {
  if (type === "day") return buildDayPeriod(toLocalDateKey(referenceDate));
  if (type === "month") {
    return buildMonthPeriod(referenceDate.getFullYear(), referenceDate.getMonth());
  }
  return buildWeekPeriodFromDate(referenceDate);
}

export function shiftPeriod(period: AnalysisPeriod, delta: -1 | 1): AnalysisPeriod {
  const start = parseLocalDateKey(period.start_date);
  if (period.type === "day") {
    return buildDayPeriod(toLocalDateKey(addDays(start, delta)));
  }
  if (period.type === "week") {
    return buildWeekPeriodFromDate(addDays(start, delta * 7));
  }
  const shiftedMonth = new Date(start.getFullYear(), start.getMonth() + delta, 1);
  return buildMonthPeriod(shiftedMonth.getFullYear(), shiftedMonth.getMonth());
}

export function formatDateVi(dateKey: string): string {
  const [y, m, d] = dateKey.split("-");
  if (!y || !m || !d) return dateKey;
  return `${d}/${m}/${y}`;
}

export function formatPeriodRangeVi(period: AnalysisPeriod): string {
  if (period.start_date === period.end_date) {
    return formatDateVi(period.start_date);
  }
  return `${formatDateVi(period.start_date)} – ${formatDateVi(period.end_date)}`;
}

export function formatDateTimeVi(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())} · ${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${date.getFullYear()}`;
}

/**
 * Checks whether an ISO timestamp falls inclusively inside `[start_date, end_date]`
 * using local calendar dates.
 */
export function isTimestampInPeriod(
  isoTimestamp: string,
  period: AnalysisPeriod,
): boolean {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return false;
  const key = toLocalDateKey(date);
  return key >= period.start_date && key <= period.end_date;
}

/** Converts a YYYY-MM-DD key to YYYY-MM value for `<input type="month">`. */
export function toMonthInputValue(dateKey: string): string {
  return dateKey.slice(0, 7);
}
