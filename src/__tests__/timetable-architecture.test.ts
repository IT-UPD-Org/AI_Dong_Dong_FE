import { beforeEach, describe, expect, it } from "vitest";
import {
  getCampusDisplayName,
  resolveCanonicalCampus,
  resolveMapCampusCode,
  resolveTimetableRoomMapTarget,
} from "../features/timetable/constants/campus";
import {
  extractContextFromTimetableBlocks,
  parseTimetableChatBlock,
} from "../features/timetable/chat/TimetableChatProvider";
import {
  parseTimetableSearchParams,
  serializeTimetableFilters,
} from "../features/timetable/utils/timetable-filter";
import {
  formatDayOfWeek,
  formatOfficialTimeRange,
  formatPeriodRange,
} from "../features/timetable/utils/timetable-format";
import {
  normalizeTimetablePage,
  unwrapTimetablePayload,
  validateDateRange,
  validateRejectReason,
} from "../features/timetable/utils/timetable-validation";
import {
  getTimetableApi,
  setTimetableApiOverride,
} from "../features/timetable/services/timetableService";
import { timetableApi } from "../features/timetable/services/timetableApi";

beforeEach(() => {
  setTimetableApiOverride(null);
});

describe("Timetable Campus Registry & Alias Resolution", () => {
  it("normalizes canonical codes, map codes, and CS aliases consistently", () => {
    expect(resolveCanonicalCampus("HUNGKY")).toBe("HUNGKY");
    expect(resolveCanonicalCampus("MINH_KHAI")).toBe("HUNGKY");
    expect(resolveCanonicalCampus("CS1")).toBe("HUNGKY");
    expect(resolveCanonicalCampus("Hưng Ký")).toBe("HUNGKY");

    expect(resolveCanonicalCampus("TRUNGKINH")).toBe("TRUNGKINH");
    expect(resolveCanonicalCampus("TRUNG_KINH")).toBe("TRUNGKINH");
    expect(resolveCanonicalCampus("CS2")).toBe("TRUNGKINH");

    expect(resolveCanonicalCampus("KEANGNAM")).toBe("KEANGNAM");
    expect(resolveCanonicalCampus("CS3")).toBe("KEANGNAM");

    expect(resolveMapCampusCode("HUNGKY")).toBe("MINH_KHAI");
    expect(resolveMapCampusCode("TRUNGKINH")).toBe("TRUNG_KINH");
    expect(resolveMapCampusCode("KEANGNAM")).toBe("KEANGNAM");
    expect(getCampusDisplayName("CS1")).toBe("Cơ sở Hưng Ký");
  });

  it("prefers Backend map_room_id, falls back to getRoomRef(), and returns safe fallback for unmapped rooms/campuses", () => {
    const explicit = resolveTimetableRoomMapTarget("HUNGKY", "A301", "25");
    expect(explicit.available).toBe(true);
    expect(explicit.mapCampusId).toBe("MINH_KHAI");
    expect(explicit.href).toBe("/map?room=25");

    const fallbackCode = resolveTimetableRoomMapTarget("CS1", "A204", null);
    expect(fallbackCode.available).toBe(true);
    expect(fallbackCode.resolvedRoomId).toBe("16");
    expect(fallbackCode.href).toBe("/map?room=16");

    const unmappedRoom = resolveTimetableRoomMapTarget("HUNGKY", "B205", null);
    expect(unmappedRoom.available).toBe(false);
    expect(unmappedRoom.href).toBeNull();
    expect(unmappedRoom.reason).toContain("B205");

    const trungKinh = resolveTimetableRoomMapTarget("TRUNGKINH", "TK-301", null);
    expect(trungKinh.available).toBe(false);
    expect(trungKinh.href).toBeNull();

    const keangnam = resolveTimetableRoomMapTarget("KEANGNAM", "KN-401", null);
    expect(keangnam.available).toBe(false);
    expect(keangnam.href).toBeNull();
  });
});

describe("Timetable Query Params, Formatting, Validation & Pure Real API Adapter", () => {
  it("always resolves getTimetableApi() to the real API adapter with no mock fallback", () => {
    expect(getTimetableApi()).toBe(timetableApi);
  });

  it("serializes and parses URL query parameters with campus alias normalization", () => {
    const params = serializeTimetableFilters({
      campus: "MINH_KHAI",
      academic_year: "2026-2027",
      semester: "HK1",
      week: 20,
      class_code: "7254801B01",
      entry_type: "CLASS",
      view: "list",
    });

    expect(params.get("campus")).toBe("HUNGKY");
    expect(params.get("week")).toBe("20");
    expect(params.get("class_code")).toBe("7254801B01");

    const parsed = parseTimetableSearchParams(params);
    expect(parsed.campus).toBe("HUNGKY");
    expect(parsed.academic_year).toBe("2026-2027");
    expect(parsed.semester).toBe("HK1");
    expect(parsed.week).toBe(20);
    expect(parsed.class_code).toBe("7254801B01");
    expect(parsed.view).toBe("list");
  });

  it("formats Backend times, periods, and 2..8 day_of_week without recalculating official clock times", () => {
    expect(formatOfficialTimeRange("17:45", "20:15")).toBe("17:45 – 20:15");
    expect(formatOfficialTimeRange(null, null)).toBe("Chưa rõ giờ");
    expect(formatPeriodRange(11, 13)).toBe("Tiết 11–13");
    expect(formatPeriodRange(null, null)).toBeNull();
    expect(formatDayOfWeek(2)).toBe("Thứ 2");
    expect(formatDayOfWeek(8)).toBe("Chủ nhật");
  });

  it("validates date ranges and rejection reasons accurately", () => {
    expect(validateDateRange("2026-12-14", "2026-12-20")).toBeNull();
    expect(validateDateRange("2026-12-20", "2026-12-14")).toContain("không được lớn hơn");
    expect(validateRejectReason("abc")).toContain("tối thiểu 5 ký tự");
    expect(validateRejectReason("Thiếu dữ liệu ca tối ngày thứ 6")).toBeNull();
  });

  it("normalizes both raw FastAPI responses and optional { success, data, meta } envelopes", () => {
    expect(unwrapTimetablePayload({ week: 20 })).toEqual({ week: 20 });
    expect(unwrapTimetablePayload({ success: true, data: { week: 20 } })).toEqual({ week: 20 });

    expect(normalizeTimetablePage<{ id: string }>({ items: [{ id: "1" }], total: 9 })).toEqual({
      items: [{ id: "1" }],
      total: 9,
    });
    expect(
      normalizeTimetablePage<{ id: string }>({
        success: true,
        data: [{ id: "2" }],
        meta: { total: 42 },
      }),
    ).toEqual({
      items: [{ id: "2" }],
      total: 42,
    });
  });
});

describe("Chat-Native Timetable Block Parser & Context Extractor", () => {
  it("parses valid timetable_* blocks and safely rejects malformed or unknown blocks without throwing", () => {
    expect(parseTimetableChatBlock(null)).toBeNull();
    expect(parseTimetableChatBlock("invalid")).toBeNull();
    expect(parseTimetableChatBlock({ type: "timetable_daily", data: null })).toBeNull();
    expect(
      parseTimetableChatBlock({ type: "timetable_daily", data: { date: "2026-12-15", sessions: "bad" } }),
    ).toBeNull();
    expect(parseTimetableChatBlock({ type: "timetable_future_v9", data: {} })).toBeNull();

    const parsed = parseTimetableChatBlock({
      type: "timetable_daily",
      data: {
        date: "2026-12-15",
        campus: "HUNGKY",
        sessions: [
          {
            id: "s1",
            subject_name: "Cơ sở dữ liệu",
            start_time: "07:30",
            end_time: "09:30",
            room: "A201",
            room_type: "COMPUTER_LAB",
          },
          { invalid: true },
        ],
        trust: {
          verification_status: "official",
          data_source: "TKB_HK1_Tuan20.xlsx",
        },
      },
    });

    expect(parsed?.type).toBe("timetable_daily");
    if (parsed?.type === "timetable_daily") {
      expect(parsed.data.sessions).toHaveLength(1);
      expect(parsed.data.trust?.verification_status).toBe("official");
    }
  });

  it("extracts deduplicated Subjects and Rooms for the simplified Context Panel", () => {
    const context = extractContextFromTimetableBlocks([
      {
        type: "timetable_daily",
        data: {
          date: "2026-12-15",
          campus: "HUNGKY",
          sessions: [
            {
              id: "s1",
              subject_name: "Cơ sở dữ liệu",
              start_time: "07:30",
              end_time: "09:30",
              room: "A201",
              room_type: "COMPUTER_LAB",
            },
            {
              id: "s2",
              subject_name: "Trí tuệ nhân tạo",
              start_time: "13:30",
              end_time: "15:30",
              room: "A202",
              room_type: "LECTURE_HALL",
            },
          ],
        },
      },
      {
        type: "timetable_room_availability",
        data: {
          date: "2026-12-15",
          campus: "HUNGKY",
          rooms: [
            { room_code: "A201", room_type: "COMPUTER_LAB", is_available: true },
            { room_code: "A301", room_type: "COMPUTER_LAB", is_available: true },
          ],
        },
      },
      { type: "malformed_block", data: 123 },
    ]);

    expect(context.date).toBe("2026-12-15");
    expect(context.subjects).toHaveLength(2);
    expect(context.subjects[0].subject_name).toBe("Cơ sở dữ liệu");
    expect(context.subjects[0].time_range).toBe("07:30 – 09:30");
    // A201 is deduplicated across daily + room availability blocks
    expect(context.rooms.map((r) => r.room_code)).toEqual(["A201", "A202", "A301"]);
  });
});
