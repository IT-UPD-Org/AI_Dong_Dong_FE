import type { PageResponse } from "../../../api/pagination";
import type { TimetableApiEnvelope } from "../types/timetable-api.types";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(value?: string | null): boolean {
  if (!value || !ISO_DATE_RE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

export function validateDateRange(dateFrom?: string, dateTo?: string): string | null {
  if (dateFrom && !isValidIsoDate(dateFrom)) {
    return "Ngày bắt đầu không đúng định dạng YYYY-MM-DD.";
  }
  if (dateTo && !isValidIsoDate(dateTo)) {
    return "Ngày kết thúc không đúng định dạng YYYY-MM-DD.";
  }
  if (dateFrom && dateTo && dateFrom > dateTo) {
    return "Ngày bắt đầu không được lớn hơn ngày kết thúc.";
  }
  return null;
}

export function validateRejectReason(reason: string): string | null {
  const trimmed = reason.trim();
  if (trimmed.length < 5) {
    return "Vui lòng nhập lý do từ chối tối thiểu 5 ký tự.";
  }
  if (trimmed.length > 500) {
    return "Lý do từ chối không được vượt quá 500 ký tự.";
  }
  return null;
}

function isApiEnvelope<T>(payload: unknown): payload is TimetableApiEnvelope<T> {
  return (
    typeof payload === "object" &&
    payload !== null &&
    "success" in payload &&
    typeof (payload as { success: unknown }).success === "boolean" &&
    "data" in payload
  );
}

/**
 * Normalize either direct FastAPI payloads (current UAI convention)
 * or `{ success, data, meta }` envelopes inside the API adapter layer.
 */
export function unwrapTimetablePayload<T>(payload: T | TimetableApiEnvelope<T>): T {
  if (isApiEnvelope<T>(payload)) {
    return payload.data;
  }
  return payload;
}

/**
 * Normalize paginated list responses across:
 * - FastAPI `PageResponse<T>` (`{ items, total }`)
 * - Envelope `{ success, data: T[], meta: { total } }`
 * - Envelope `{ success, data: { items, total } }`
 * - Raw `T[]`
 */
export function normalizeTimetablePage<T>(payload: unknown): PageResponse<T> {
  if (Array.isArray(payload)) {
    return { items: payload as T[], total: payload.length };
  }

  if (isApiEnvelope<unknown>(payload)) {
    const inner = payload.data;
    if (Array.isArray(inner)) {
      return {
        items: inner as T[],
        total: payload.meta?.total ?? inner.length,
      };
    }
    if (inner && typeof inner === "object" && "items" in inner && Array.isArray((inner as { items: unknown }).items)) {
      const page = inner as PageResponse<T>;
      return {
        items: page.items,
        total: page.total ?? payload.meta?.total ?? page.items.length,
      };
    }
  }

  if (payload && typeof payload === "object" && "items" in payload && Array.isArray((payload as { items: unknown }).items)) {
    const page = payload as PageResponse<T>;
    return {
      items: page.items,
      total: typeof page.total === "number" ? page.total : page.items.length,
    };
  }

  return { items: [], total: 0 };
}
