import type { TimetableApi } from "./timetableApi.interface";
import { timetableApi } from "./timetableApi";

let apiOverrideForTests: TimetableApi | null = null;

/**
 * Returns the production HTTP Timetable API adapter (`timetableApi`) in both
 * development and production environments.
 *
 * Synthetic mock data has been completely removed from application runtime.
 * If a Backend endpoint is not yet implemented (HTTP 404/501), the UI renders
 * an explicit unavailable state instead of fabricating schedule data.
 */
export function getTimetableApi(): TimetableApi {
  return apiOverrideForTests ?? timetableApi;
}

/**
 * Isolated dependency-injection hook strictly for Vitest unit/component tests.
 * Never invoked by application runtime code.
 */
export function setTimetableApiOverride(override: TimetableApi | null): void {
  apiOverrideForTests = override;
}
