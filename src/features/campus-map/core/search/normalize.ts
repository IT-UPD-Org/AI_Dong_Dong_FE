import { FORBIDDEN_ZONE_C_ODD_CODES } from '../validation/validateSpatialDataset';

/**
 * Deterministic Vietnamese & room-code text normalization helpers
 * for UAI Smart Campus Map local search.
 */

const FORBIDDEN_ZONE_C_ODD_SET: ReadonlySet<string> = new Set(
  FORBIDDEN_ZONE_C_ODD_CODES.map((code) => code.toUpperCase()),
);

/**
 * Strips Vietnamese diacritics (including đ/Đ -> d), normalizes case to lowercase,
 * replaces separators/punctuation with spaces, and collapses whitespace.
 */
export function normalizeSearchText(raw: string): string {
  return raw
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[.,/_–—()[\]{}:;!?'"-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Produces a compact separator-free alphanumeric token for room code matching:
 * "A05-1", "a05-1", "A05.1", "A05 1", "a051" -> "a051"
 * "B12A", "b12 a", "B12-A" -> "b12a"
 */
export function normalizeCompactCode(raw: string): string {
  return raw
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

/**
 * Splits normalized search text into non-empty query terms.
 */
export function tokenizeSearchText(raw: string): string[] {
  const normalized = normalizeSearchText(raw);
  return normalized ? normalized.split(' ').filter(Boolean) : [];
}

/**
 * Extracts an uppercase room-code candidate from queries like "C07", "Phòng C15",
 * "Room C25", "B12-A", or "A12" without fabricating or fuzzy-correcting missing codes.
 * Returns null for non-code text queries (e.g. "Thư viện", "Căn tin", "4MF").
 */
export function extractRoomCodeCandidate(raw: string): string | null {
  const norm = normalizeSearchText(raw);
  if (!norm) return null;

  const stripped = norm
    .replace(/^(?:phong|room|hoi truong|hall|giang duong)\s+/i, '')
    .trim();
  if (!stripped) return null;

  const compact = normalizeCompactCode(stripped);
  if (/^[a-z]\d{2}[a-z0-9]?$/.test(compact)) {
    return compact.toUpperCase();
  }
  return null;
}

/**
 * Returns true if the query targets one of the non-existent Zone C odd room codes
 * (`C07`, `C09`, `C11`, `C13`, `C15`, `C17`, `C19`, `C21`, `C23`, `C25`).
 */
export function isForbiddenZoneCOddCodeQuery(raw: string): boolean {
  const candidate = extractRoomCodeCandidate(raw);
  return candidate !== null && FORBIDDEN_ZONE_C_ODD_SET.has(candidate);
}

/**
 * Extracts a plausible room-code token shape (e.g., A05-1, A05 2, B12A, C08, E01)
 * without fabricating or fuzzy-correcting missing codes.
 */
export function looksLikeRoomCodeQuery(raw: string): boolean {
  if (extractRoomCodeCandidate(raw) !== null) return true;
  const compact = normalizeCompactCode(raw);
  return /^[a-z]\d{1,2}[a-z0-9]?$/.test(compact) || /^[a-z]\d{2}\d$/.test(compact);
}
