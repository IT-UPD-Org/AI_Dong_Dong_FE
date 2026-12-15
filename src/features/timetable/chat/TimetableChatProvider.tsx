import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { RoomType, TimetableEntry } from "../types/timetable.types";
import type {
  ChatContextRoomItem,
  ChatContextSubjectItem,
  ChatLecturerSchedule,
  ChatRoomAvailabilityItem,
  ChatTimetableChangeItem,
  ChatTimetableContextData,
  TimetableChatBlock,
  TimetableExamItem,
  TimetableSessionItem,
  TimetableSourceRef,
  TimetableTrustMetadata,
  TimetableVerificationStatus,
} from "../types/timetable-chat.types";
import { formatOfficialTimeRange, formatViDate } from "../utils/timetable-format";

const VALID_VERIFICATION_STATUSES = new Set<TimetableVerificationStatus>([
  "official",
  "pending_verification",
  "updated",
  "unavailable",
]);

const VALID_CHANGE_TYPES = new Set(["ADDED", "REMOVED", "MODIFIED", "UNCHANGED"]);

const VALID_ROOM_TYPES = new Set<RoomType>([
  "LECTURE_HALL",
  "COMPUTER_LAB",
  "LAB",
  "AUDITORIUM",
  "OTHER",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asOptionalString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : undefined;
}

function asOptionalNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function parseTrustMetadata(raw: unknown): TimetableTrustMetadata | undefined {
  if (!isRecord(raw)) return undefined;
  const data_source = asOptionalString(raw.data_source);
  const last_updated = asOptionalString(raw.last_updated);
  const academic_context = asOptionalString(raw.academic_context);
  const rawStatus = asOptionalString(raw.verification_status);
  const verification_status =
    rawStatus && VALID_VERIFICATION_STATUSES.has(rawStatus as TimetableVerificationStatus)
      ? (rawStatus as TimetableVerificationStatus)
      : undefined;

  if (!data_source && !last_updated && !academic_context && !verification_status) {
    return undefined;
  }

  return {
    data_source,
    last_updated,
    academic_context,
    verification_status,
  };
}

function parseSources(raw: unknown): TimetableSourceRef[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const parsed: TimetableSourceRef[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const source_file = asOptionalString(item.source_file);
    if (!source_file) continue;
    parsed.push({
      source_id: asOptionalString(item.source_id),
      source_file,
      source_type:
        item.source_type === "XLS" || item.source_type === "XLSX" || item.source_type === "PDF"
          ? item.source_type
          : undefined,
      week: asOptionalNumber(item.week),
      updated_at: asOptionalString(item.updated_at),
    });
  }
  return parsed.length > 0 ? parsed : undefined;
}

function isValidSessionLike(raw: unknown): raw is TimetableSessionItem | TimetableEntry {
  return (
    isRecord(raw) &&
    typeof raw.subject_name === "string" &&
    raw.subject_name.trim().length > 0 &&
    typeof raw.room === "string"
  );
}

function isValidExamLike(raw: unknown): raw is TimetableExamItem | TimetableEntry {
  return (
    isRecord(raw) &&
    typeof raw.subject_name === "string" &&
    raw.subject_name.trim().length > 0 &&
    typeof raw.room === "string"
  );
}

function isValidRoomLike(raw: unknown): raw is ChatRoomAvailabilityItem {
  return (
    isRecord(raw) &&
    typeof raw.room_code === "string" &&
    raw.room_code.trim().length > 0
  );
}

function isValidChangeLike(raw: unknown): raw is ChatTimetableChangeItem {
  return (
    isRecord(raw) &&
    typeof raw.change_type === "string" &&
    VALID_CHANGE_TYPES.has(raw.change_type)
  );
}

/**
 * Runtime type guard for recognizing timetable UI block type discriminants.
 */
export function isTimetableBlockCandidate(raw: unknown): boolean {
  return isRecord(raw) && typeof raw.type === "string" && raw.type.startsWith("timetable_");
}

/**
 * Safely validates and normalizes a raw `ui_block` from Backend / SSE into a strongly typed
 * `TimetableChatBlock` discriminated union.
 *
 * Returns `null` for unknown or malformed blocks so Chat never crashes on unexpected payloads.
 */
export function parseTimetableChatBlock(raw: unknown): TimetableChatBlock | null {
  if (!isRecord(raw) || typeof raw.type !== "string" || !isRecord(raw.data)) {
    return null;
  }

  const blockTrust = parseTrustMetadata(raw.trust);
  const dataTrust = parseTrustMetadata(raw.data.trust);
  const mergedTrust = dataTrust ?? blockTrust;
  const sources = parseSources(raw.sources);

  switch (raw.type) {
    case "timetable_daily": {
      if (typeof raw.data.date !== "string" || !Array.isArray(raw.data.sessions)) {
        return null;
      }
      const sessions = raw.data.sessions.filter(isValidSessionLike);
      return {
        type: "timetable_daily",
        data: {
          date: raw.data.date,
          day_of_week: asOptionalNumber(raw.data.day_of_week),
          campus: asOptionalString(raw.data.campus),
          class_code: asOptionalString(raw.data.class_code),
          total_sessions: asOptionalNumber(raw.data.total_sessions) ?? sessions.length,
          sessions,
          show_lecturer_details:
            typeof raw.data.show_lecturer_details === "boolean"
              ? raw.data.show_lecturer_details
              : undefined,
          trust: mergedTrust,
        },
        trust: mergedTrust,
        sources,
      };
    }

    case "timetable_weekly": {
      if (
        typeof raw.data.week_start !== "string" ||
        typeof raw.data.week_end !== "string" ||
        !Array.isArray(raw.data.sessions)
      ) {
        return null;
      }
      const sessions = raw.data.sessions.filter(isValidSessionLike);
      return {
        type: "timetable_weekly",
        data: {
          week: asOptionalNumber(raw.data.week),
          week_start: raw.data.week_start,
          week_end: raw.data.week_end,
          campus: asOptionalString(raw.data.campus),
          class_code: asOptionalString(raw.data.class_code),
          today_date: asOptionalString(raw.data.today_date),
          sessions,
          show_lecturer_details:
            typeof raw.data.show_lecturer_details === "boolean"
              ? raw.data.show_lecturer_details
              : undefined,
          trust: mergedTrust,
        },
        trust: mergedTrust,
        sources,
      };
    }

    case "timetable_exam": {
      if (!Array.isArray(raw.data.exams)) {
        return null;
      }
      const exams = raw.data.exams.filter(isValidExamLike);
      return {
        type: "timetable_exam",
        data: {
          week: asOptionalNumber(raw.data.week),
          campus: asOptionalString(raw.data.campus),
          class_code: asOptionalString(raw.data.class_code),
          exams,
          trust: mergedTrust,
        },
        trust: mergedTrust,
        sources,
      };
    }

    case "timetable_room_availability": {
      if (typeof raw.data.date !== "string" || !Array.isArray(raw.data.rooms)) {
        return null;
      }
      const rooms = raw.data.rooms.filter(isValidRoomLike);
      return {
        type: "timetable_room_availability",
        data: {
          date: raw.data.date,
          campus: asOptionalString(raw.data.campus),
          rooms,
          trust: mergedTrust,
        },
        trust: mergedTrust,
        sources,
      };
    }

    case "timetable_changes": {
      if (!Array.isArray(raw.data.changes)) {
        return null;
      }
      const changes = raw.data.changes.filter(isValidChangeLike);
      return {
        type: "timetable_changes",
        data: {
          week: asOptionalNumber(raw.data.week),
          campus: asOptionalString(raw.data.campus),
          from_version: asOptionalNumber(raw.data.from_version),
          to_version: asOptionalNumber(raw.data.to_version),
          effective_date: asOptionalString(raw.data.effective_date),
          changes,
          trust: mergedTrust,
        },
        trust: mergedTrust,
        sources,
      };
    }

    case "timetable_lecturer": {
      if (!isRecord(raw.data.lecturer)) return null;
      const lec = raw.data.lecturer;
      const name = asOptionalString(lec.name);
      if (!name || !Array.isArray(lec.sessions)) return null;
      const sessions = lec.sessions.filter(isValidSessionLike);
      const lecturer: ChatLecturerSchedule = {
        lecturer_id: asOptionalString(lec.lecturer_id),
        title: asOptionalString(lec.title),
        name,
        department: asOptionalString(lec.department),
        phone: asOptionalString(lec.phone),
        can_view_contact:
          typeof lec.can_view_contact === "boolean" ? lec.can_view_contact : undefined,
        subjects: Array.isArray(lec.subjects)
          ? lec.subjects.filter((s): s is string => typeof s === "string" && s.trim().length > 0)
          : undefined,
        classes: Array.isArray(lec.classes)
          ? lec.classes.filter((c): c is string => typeof c === "string" && c.trim().length > 0)
          : undefined,
        sessions,
      };
      return {
        type: "timetable_lecturer",
        data: {
          lecturer,
          week: asOptionalNumber(raw.data.week),
          campus: asOptionalString(raw.data.campus),
          show_contact_guidance:
            typeof raw.data.show_contact_guidance === "boolean"
              ? raw.data.show_contact_guidance
              : undefined,
          trust: mergedTrust,
        },
        trust: mergedTrust,
        sources,
      };
    }

    case "timetable_session": {
      if (!isValidSessionLike(raw.data.entry)) return null;
      return {
        type: "timetable_session",
        data: {
          entry: raw.data.entry,
          show_lecturer_details:
            typeof raw.data.show_lecturer_details === "boolean"
              ? raw.data.show_lecturer_details
              : undefined,
          trust: mergedTrust,
        },
        trust: mergedTrust,
        sources,
      };
    }

    default:
      return null;
  }
}

function asFullTimetableEntry(item: TimetableSessionItem | TimetableExamItem | TimetableEntry): TimetableEntry | undefined {
  if ("entry" in item && item.entry && typeof item.entry === "object") {
    return item.entry;
  }
  if (
    "id" in item &&
    typeof item.id === "string" &&
    "entry_type" in item &&
    "academic_year" in item &&
    "metadata" in item
  ) {
    return item as TimetableEntry;
  }
  return undefined;
}

function normalizeRoomType(raw: unknown): RoomType | null {
  return typeof raw === "string" && VALID_ROOM_TYPES.has(raw as RoomType)
    ? (raw as RoomType)
    : null;
}

/**
 * Extracts minimalist Context Panel items (Subjects + Rooms + optional date/week)
 * strictly from real `timetable_*` UI blocks present in the conversation.
 */
export function extractContextFromTimetableBlocks(
  rawBlocks: readonly unknown[],
): ChatTimetableContextData {
  const subjectsMap = new Map<string, ChatContextSubjectItem>();
  const roomsMap = new Map<string, ChatContextRoomItem>();
  let date: string | null = null;
  let week: number | null = null;
  let academicContext: string | null = null;

  const pushRoom = (
    roomCode?: string | null,
    campus?: string | null,
    roomType?: RoomType | null,
    mapRoomId?: string | null,
  ) => {
    const clean = roomCode?.trim();
    if (!clean) return;
    const key = clean.toUpperCase();
    const existing = roomsMap.get(key);
    if (!existing) {
      roomsMap.set(key, {
        room_code: clean,
        campus: campus ?? null,
        room_type: normalizeRoomType(roomType),
        map_room_id: mapRoomId ?? null,
      });
    } else {
      if (!existing.room_type && roomType) existing.room_type = normalizeRoomType(roomType);
      if (!existing.campus && campus) existing.campus = campus;
      if (!existing.map_room_id && mapRoomId) existing.map_room_id = mapRoomId;
    }
  };

  const pushSession = (
    session: TimetableSessionItem | TimetableEntry,
    fallbackCampus?: string | null,
    fallbackDate?: string | null,
  ) => {
    const name = session.subject_name.trim();
    if (!name) return;
    const timeRange = formatOfficialTimeRange(session.start_time, session.end_time);
    const sessionDate = session.date ?? fallbackDate ?? null;
    const key = `${name.toLowerCase()}|${timeRange}|${session.room ?? ""}|${sessionDate ?? ""}`;
    if (!subjectsMap.has(key)) {
      subjectsMap.set(key, {
        id: session.id ?? key,
        subject_name: name,
        time_range: timeRange,
        room: session.room?.trim() || null,
        date: sessionDate,
        entry: asFullTimetableEntry(session),
      });
    }
    pushRoom(
      session.room,
      session.campus ?? fallbackCampus,
      session.room_type ?? null,
      session.map_room_id ?? null,
    );
  };

  for (const raw of rawBlocks) {
    const block = parseTimetableChatBlock(raw);
    if (!block) continue;

    const trust = block.data.trust ?? block.trust;
    if (trust?.academic_context) {
      academicContext = trust.academic_context;
    }

    switch (block.type) {
      case "timetable_daily":
        date = block.data.date;
        for (const s of block.data.sessions) {
          pushSession(s, block.data.campus, block.data.date);
        }
        break;
      case "timetable_weekly":
        if (block.data.week != null) week = block.data.week;
        if (!academicContext && block.data.week_start && block.data.week_end) {
          academicContext = `${formatViDate(block.data.week_start)} – ${formatViDate(block.data.week_end)}`;
        }
        for (const s of block.data.sessions) {
          pushSession(s, block.data.campus, null);
        }
        break;
      case "timetable_exam":
        if (block.data.week != null) week = block.data.week;
        for (const exam of block.data.exams) {
          const examDate = ("exam_date" in exam ? exam.exam_date : undefined) ?? exam.date ?? null;
          if (!date && examDate) date = examDate;
          const timeRange = formatOfficialTimeRange(exam.start_time, exam.end_time);
          const key = `exam|${exam.subject_name.toLowerCase()}|${timeRange}|${exam.room}`;
          if (!subjectsMap.has(key)) {
            subjectsMap.set(key, {
              id: exam.id ?? key,
              subject_name: exam.subject_name,
              time_range: timeRange,
              room: exam.room?.trim() || null,
              date: examDate,
              entry: asFullTimetableEntry(exam),
            });
          }
          pushRoom(exam.room, exam.campus ?? block.data.campus, null, exam.map_room_id ?? null);
        }
        break;
      case "timetable_room_availability":
        date = block.data.date;
        for (const room of block.data.rooms) {
          pushRoom(
            room.room_code,
            room.campus ?? block.data.campus,
            room.room_type ?? null,
            room.map_room_id ?? null,
          );
        }
        break;
      case "timetable_changes":
        if (block.data.week != null) week = block.data.week;
        if (block.data.effective_date) date = block.data.effective_date;
        for (const change of block.data.changes) {
          const target = change.after ?? change.before;
          if (target) {
            pushSession(target, block.data.campus, change.effective_date ?? null);
          } else if (change.subject_name?.trim()) {
            const key = `chg|${change.subject_name.toLowerCase()}`;
            if (!subjectsMap.has(key)) {
              subjectsMap.set(key, {
                id: change.change_id ?? key,
                subject_name: change.subject_name.trim(),
                time_range: change.new_schedule || change.previous_schedule || "Có thay đổi",
                date: change.effective_date ?? block.data.effective_date ?? null,
              });
            }
          }
        }
        break;
      case "timetable_lecturer":
        if (block.data.week != null) week = block.data.week;
        for (const s of block.data.lecturer.sessions) {
          pushSession(s, block.data.campus, null);
        }
        break;
      case "timetable_session":
        if (block.data.entry.date) date = block.data.entry.date;
        pushSession(block.data.entry, block.data.entry.campus, block.data.entry.date);
        break;
    }
  }

  return {
    date,
    week,
    academic_context: academicContext,
    subjects: Array.from(subjectsMap.values()),
    rooms: Array.from(roomsMap.values()),
  };
}

export interface TimetableChatContextValue {
  onSelectEntry?: (entry: TimetableEntry) => void;
  activeContext: ChatTimetableContextData;
}

const TimetableChatContext = createContext<TimetableChatContextValue>({
  activeContext: { subjects: [], rooms: [] },
});

interface TimetableChatProviderProps {
  onSelectEntry?: (entry: TimetableEntry) => void;
  activeContext?: ChatTimetableContextData;
  children: ReactNode;
}

/**
 * Provides shared callbacks and extracted timetable chat context to all Chat-Native timetable cards.
 */
export function TimetableChatProvider({
  onSelectEntry,
  activeContext,
  children,
}: TimetableChatProviderProps) {
  const value = useMemo<TimetableChatContextValue>(
    () => ({
      onSelectEntry,
      activeContext: activeContext ?? { subjects: [], rooms: [] },
    }),
    [onSelectEntry, activeContext],
  );

  return (
    <TimetableChatContext.Provider value={value}>
      {children}
    </TimetableChatContext.Provider>
  );
}

export function useTimetableChat(): TimetableChatContextValue {
  return useContext(TimetableChatContext);
}
