import { KEANGNAM_FLOOR_04_DATASET } from '../../campuses/keangnam';
import {
  normalizeCompactCode,
  normalizeSearchText,
  resolveCanonicalSearchEntity,
} from '../../core';
import { getRoomRef } from '../../data';
import type { RendererMode } from '../../keangnam-ui/types';

export type CanonicalCampusId = 'keangnam' | 'minh-khai' | 'trung-kinh';

export type ChatMapCampusCode = 'KEANGNAM' | 'MINH_KHAI' | 'TRUNG_KINH';

export interface MapDeepLinkState {
  readonly campus?: CanonicalCampusId;
  readonly floor?: string;
  readonly room?: string;
  readonly poi?: string;
  readonly from?: string;
  readonly to?: string;
  readonly mode?: RendererMode;
  readonly event?: string;
  /** True when parsed from a legacy Minh Khai link (`?room=...` without `campus=`). */
  readonly isLegacyMinhKhaiLink?: boolean;
}

export function normalizeCampusId(raw?: string | null): CanonicalCampusId | null {
  if (!raw || !raw.trim()) return null;
  const norm = normalizeSearchText(raw);
  const compact = normalizeCompactCode(raw);

  if (
    norm === 'keangnam' ||
    compact === 'keangnam' ||
    compact === 'cs3' ||
    compact === 'coso3' ||
    compact === 'landmark72' ||
    norm.includes('keangnam') ||
    norm.includes('landmark 72')
  ) {
    return 'keangnam';
  }

  if (
    norm === 'minh khai' ||
    compact === 'minhkhai' ||
    compact === 'cs2' ||
    compact === 'coso2' ||
    norm.includes('minh khai')
  ) {
    return 'minh-khai';
  }

  if (
    norm === 'trung kinh' ||
    compact === 'trungkinh' ||
    compact === 'cs1' ||
    compact === 'coso1' ||
    norm.includes('trung kinh')
  ) {
    return 'trung-kinh';
  }

  return null;
}

export function normalizeKeangnamFloorId(raw?: string | null): string | undefined {
  if (!raw || !raw.trim()) return undefined;
  const trimmed = raw.trim();
  const compact = normalizeCompactCode(trimmed);
  if (
    compact === '4' ||
    compact === '04' ||
    compact === 'f4' ||
    compact === 'f04' ||
    compact === 'floor4' ||
    compact === 'floor04' ||
    compact === 'tang4' ||
    compact === 'tang04' ||
    compact === 'level4' ||
    compact === 'level04' ||
    compact === 'keangnamfloor04' ||
    compact === 'keangnamfloor4'
  ) {
    return KEANGNAM_FLOOR_04_DATASET.floor.id;
  }
  return trimmed;
}

export function toChatMapCampusCode(campusId: CanonicalCampusId): ChatMapCampusCode {
  switch (campusId) {
    case 'keangnam':
      return 'KEANGNAM';
    case 'minh-khai':
      return 'MINH_KHAI';
    case 'trung-kinh':
      return 'TRUNG_KINH';
  }
}

function toURLSearchParams(input: URLSearchParams | string): URLSearchParams {
  if (input instanceof URLSearchParams) return input;
  const trimmed = input.trim();
  const qIndex = trimmed.indexOf('?');
  if (qIndex >= 0) {
    return new URLSearchParams(trimmed.slice(qIndex + 1));
  }
  if (trimmed.startsWith('/')) {
    return new URLSearchParams();
  }
  return new URLSearchParams(trimmed);
}

function looksLikeKeangnamIdentifier(value: string | undefined): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (/^keangnam-/i.test(trimmed)) return true;
  if (
    resolveCanonicalSearchEntity(KEANGNAM_FLOOR_04_DATASET, trimmed, {
      eventOverlayActive: true,
    })
  ) {
    return true;
  }
  return false;
}

function parseRendererMode(raw: string | null): RendererMode | undefined {
  if (!raw) return undefined;
  const normalized = raw.trim().toLowerCase();
  if (normalized === '2d' || normalized === '2.5d') {
    return normalized;
  }
  return undefined;
}

function cleanParam(raw: string | null): string | undefined {
  const trimmed = raw?.trim();
  return trimmed ? trimmed : undefined;
}

/**
 * Parses deep-link query parameters for Keangnam Level 04 and legacy Minh Khai `/map?room=...` links.
 * Supports: `?campus=keangnam&floor=keangnam-floor-04&room=...&poi=...&from=...&to=...&mode=2d|2.5d&event=asiacall-2026`
 */
export function parseKeangnamMapSearchParams(
  input: URLSearchParams | string,
): MapDeepLinkState {
  const params = toURLSearchParams(input);

  const explicitCampus = normalizeCampusId(params.get('campus'));
  const floor = cleanParam(params.get('floor'));
  const room = cleanParam(params.get('room'));
  const poi = cleanParam(params.get('poi'));
  const from = cleanParam(params.get('from'));
  const to = cleanParam(params.get('to'));
  const mode = parseRendererMode(params.get('mode'));
  const event = cleanParam(params.get('event'));

  let campus: CanonicalCampusId | undefined = explicitCampus ?? undefined;
  let isLegacyMinhKhaiLink = false;

  if (!campus) {
    const hasKeangnamSignal =
      Boolean(event) ||
      Boolean(poi && looksLikeKeangnamIdentifier(poi)) ||
      looksLikeKeangnamIdentifier(floor) ||
      looksLikeKeangnamIdentifier(room) ||
      looksLikeKeangnamIdentifier(from) ||
      looksLikeKeangnamIdentifier(to);

    if (hasKeangnamSignal) {
      campus = 'keangnam';
    } else if (room && getRoomRef(room)) {
      campus = 'minh-khai';
      isLegacyMinhKhaiLink = true;
    }
  }

  const normalizedFloor =
    campus === 'keangnam' ? normalizeKeangnamFloorId(floor) : floor;

  const resolvedFloor =
    normalizedFloor ??
    (campus === 'keangnam' && (room || poi || from || to || event)
      ? KEANGNAM_FLOOR_04_DATASET.floor.id
      : undefined);

  return {
    ...(campus ? { campus } : {}),
    ...(resolvedFloor ? { floor: resolvedFloor } : {}),
    ...(room ? { room } : {}),
    ...(poi ? { poi } : {}),
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
    ...(mode ? { mode } : {}),
    ...(event ? { event } : {}),
    ...(isLegacyMinhKhaiLink ? { isLegacyMinhKhaiLink: true } : {}),
  };
}

/**
 * Serializes `MapDeepLinkState` into canonical `URLSearchParams`.
 * Preserves legacy Minh Khai `?room=...` shape when `isLegacyMinhKhaiLink` is true.
 */
export function buildKeangnamMapSearchParams(state: MapDeepLinkState): URLSearchParams {
  const params = new URLSearchParams();

  if (state.isLegacyMinhKhaiLink && state.room && !state.floor && !state.poi && !state.from && !state.to) {
    params.set('room', state.room);
    return params;
  }

  if (state.campus) {
    params.set('campus', state.campus);
  }
  if (state.floor) {
    params.set('floor', state.floor);
  } else if (state.campus === 'keangnam') {
    params.set('floor', KEANGNAM_FLOOR_04_DATASET.floor.id);
  }
  if (state.room) {
    params.set('room', state.room);
  }
  if (state.poi) {
    params.set('poi', state.poi);
  }
  if (state.from) {
    params.set('from', state.from);
  }
  if (state.to) {
    params.set('to', state.to);
  }
  if (state.mode) {
    params.set('mode', state.mode);
  }
  if (state.event) {
    params.set('event', state.event);
  }

  return params;
}

/**
 * Builds an application route URL (default `/map?...`) for deep-linking into the campus map.
 */
export function buildKeangnamMapHref(
  state: MapDeepLinkState,
  basePath = '/map',
): string {
  const params = buildKeangnamMapSearchParams(state);
  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

export { parseKeangnamMapSearchParams as parseKeangnamMapDeepLink };
