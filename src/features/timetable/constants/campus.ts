import { KEANGNAM_FLOOR_04_DATASET } from "../../campus-map/campuses/keangnam";
import { isCampusMapAvailable } from "../../campus-map/config/campusCapabilities";
import { resolveCanonicalSearchEntity } from "../../campus-map/core";
import { getRoomRef } from "../../campus-map/data";
import { buildKeangnamMapHref } from "../../campus-map/integrations/uai";
import { buildRoomMapHref } from "../../campus-map/utils/sceneView";
import type { CanonicalCampusCode, FrontendMapCampusId } from "../types/timetable.types";

export interface CampusRegistryEntry {
  /** Backend canonical campus code */
  code: CanonicalCampusCode;
  /** Campus Map identifier */
  mapCode: FrontendMapCampusId;
  /** Official display name */
  displayName: string;
  /** Short label for badges/chips */
  shortName: string;
  address: string;
  aliases: readonly string[];
}

export const TIMETABLE_CAMPUS_REGISTRY: Record<CanonicalCampusCode, CampusRegistryEntry> = {
  HUNGKY: {
    code: "HUNGKY",
    mapCode: "MINH_KHAI",
    displayName: "Cơ sở Hưng Ký",
    shortName: "Hưng Ký",
    address: "Số 4 ngõ Chùa Hưng Ký (ngõ 228 Minh Khai), Hà Nội",
    aliases: ["HUNGKY", "HUNG_KY", "MINH_KHAI", "MINHKHAI", "CS1", "Hưng Ký", "Minh Khai"],
  },
  TRUNGKINH: {
    code: "TRUNGKINH",
    mapCode: "TRUNG_KINH",
    displayName: "Cơ sở Trung Kính",
    shortName: "Trung Kính",
    address: "171 phố Trung Kính, Yên Hòa, Hà Nội",
    aliases: ["TRUNGKINH", "TRUNG_KINH", "CS2", "Trung Kính"],
  },
  KEANGNAM: {
    code: "KEANGNAM",
    mapCode: "KEANGNAM",
    displayName: "Cơ sở Keangnam",
    shortName: "Keangnam",
    address: "Tầng 4, Tòa nhà Keangnam Landmark 72 (Lô E6), Phường Yên Hòa, Hà Nội",
    aliases: ["KEANGNAM", "KEANG_NAM", "CS3", "Keangnam"],
  },
};

export const TIMETABLE_CAMPUS_LIST: readonly CampusRegistryEntry[] = [
  TIMETABLE_CAMPUS_REGISTRY.HUNGKY,
  TIMETABLE_CAMPUS_REGISTRY.TRUNGKINH,
  TIMETABLE_CAMPUS_REGISTRY.KEANGNAM,
];

function normalizeKey(value: string): string {
  return value
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .replace(/[\s-]+/g, "_")
    .toUpperCase();
}

const ALIAS_LOOKUP = new Map<string, CanonicalCampusCode>();
for (const entry of TIMETABLE_CAMPUS_LIST) {
  ALIAS_LOOKUP.set(normalizeKey(entry.code), entry.code);
  ALIAS_LOOKUP.set(normalizeKey(entry.mapCode), entry.code);
  ALIAS_LOOKUP.set(normalizeKey(entry.displayName), entry.code);
  ALIAS_LOOKUP.set(normalizeKey(entry.shortName), entry.code);
  for (const alias of entry.aliases) {
    ALIAS_LOOKUP.set(normalizeKey(alias), entry.code);
  }
}

/**
 * Resolve any Backend code, Map code, or alias (`CS1`, `MINH_KHAI`, `Hưng Ký`...)
 * to the canonical Backend campus code (`HUNGKY` | `TRUNGKINH` | `KEANGNAM`).
 */
export function resolveCanonicalCampus(input?: string | null): CanonicalCampusCode | null {
  if (!input || !input.trim()) return null;
  return ALIAS_LOOKUP.get(normalizeKey(input)) ?? null;
}

/** Resolve any campus input to the corresponding Frontend Map code (`MINH_KHAI` | `TRUNG_KINH` | `KEANGNAM`). */
export function resolveMapCampusCode(input?: string | null): FrontendMapCampusId | null {
  const canonical = resolveCanonicalCampus(input);
  if (!canonical) return null;
  return TIMETABLE_CAMPUS_REGISTRY[canonical].mapCode;
}

export function getCampusEntry(input?: string | null): CampusRegistryEntry | null {
  const canonical = resolveCanonicalCampus(input);
  return canonical ? TIMETABLE_CAMPUS_REGISTRY[canonical] : null;
}

export function getCampusDisplayName(input?: string | null): string {
  if (!input) return "Tất cả cơ sở";
  const entry = getCampusEntry(input);
  return entry ? entry.displayName : input;
}

export function getCampusShortName(input?: string | null): string {
  if (!input) return "Tất cả";
  const entry = getCampusEntry(input);
  return entry ? entry.shortName : input;
}

export interface RoomMapResolution {
  available: boolean;
  campusCode: CanonicalCampusCode | null;
  mapCampusId: FrontendMapCampusId | null;
  resolvedRoomId: string | null;
  href: string | null;
  reason?: string;
}

/**
 * Resolve a timetable room to a validated Campus Map link.
 * - Prefers Backend-supplied `mapRoomId`.
 * - Falls back to existing `getRoomRef()` lookup in `src/features/campus-map/data`.
 * - Never returns a broken `/map?room=...` link for unmapped campuses or unknown rooms.
 */
export function resolveTimetableRoomMapTarget(
  campus: string | null | undefined,
  roomCode?: string | null,
  mapRoomId?: string | null,
): RoomMapResolution {
  const canonical = resolveCanonicalCampus(campus);
  const mapCampusId = canonical ? TIMETABLE_CAMPUS_REGISTRY[canonical].mapCode : null;

  if (!canonical || !mapCampusId) {
    return {
      available: false,
      campusCode: null,
      mapCampusId: null,
      resolvedRoomId: null,
      href: null,
      reason: "Chưa xác định cơ sở để định vị trên bản đồ.",
    };
  }

  if (!isCampusMapAvailable(mapCampusId)) {
    return {
      available: false,
      campusCode: canonical,
      mapCampusId,
      resolvedRoomId: null,
      href: null,
      reason: `Bản đồ tương tác cho ${TIMETABLE_CAMPUS_REGISTRY[canonical].displayName} đang được cập nhật.`,
    };
  }

  const candidates: string[] = [];
  if (mapRoomId?.trim()) candidates.push(mapRoomId.trim());
  if (roomCode?.trim()) {
    const clean = roomCode.trim().toUpperCase();
    candidates.push(clean);
    // Support common computer lab shorthand e.g. PM301 -> A301 only when validated against actual map data.
    if (/^PM\d{3}$/.test(clean)) {
      candidates.push(`A${clean.slice(2)}`);
    }
  }

  if (mapCampusId === "KEANGNAM") {
    for (const candidate of candidates) {
      const entity = resolveCanonicalSearchEntity(KEANGNAM_FLOOR_04_DATASET, candidate);
      if (entity) {
        return {
          available: true,
          campusCode: canonical,
          mapCampusId,
          resolvedRoomId: entity.id,
          href: buildKeangnamMapHref({
            campus: "keangnam",
            floor: KEANGNAM_FLOOR_04_DATASET.floor.id,
            room: entity.id,
          }),
        };
      }
    }
  } else {
    for (const candidate of candidates) {
      const ref = getRoomRef(candidate);
      if (ref) {
        return {
          available: true,
          campusCode: canonical,
          mapCampusId,
          resolvedRoomId: ref.room.room_id,
          href: buildRoomMapHref(ref.room.room_id),
        };
      }
    }
  }

  return {
    available: false,
    campusCode: canonical,
    mapCampusId,
    resolvedRoomId: null,
    href: null,
    reason: roomCode
      ? `Phòng ${roomCode} chưa có tọa độ chi tiết trên sơ đồ ${TIMETABLE_CAMPUS_REGISTRY[canonical].shortName}.`
      : `Chưa có thông tin phòng để mở trên bản đồ.`,
  };
}
