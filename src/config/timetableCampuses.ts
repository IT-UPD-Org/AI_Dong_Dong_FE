import { TIMETABLE_CAMPUS_LIST } from "../features/timetable/constants/campus";
import type { Campus } from "../services/timetable/timetableTypes";

/**
 * Config adapter deriving selectable university campuses from the centralized
 * Timetable Campus Registry (`src/features/timetable/constants/campus.ts`).
 *
 * Notice `hasTimetable` is intentionally `false` here — timetable availability
 * must always be confirmed by Backend API (or Dev Mock API), never fabricated on the client.
 */
export function getConfiguredTimetableCampuses(): Campus[] {
  return TIMETABLE_CAMPUS_LIST.map((campus) => ({
    id: campus.code,
    name: campus.displayName,
    shortName: campus.shortName,
    address: campus.address,
    hasTimetable: false,
  }));
}
