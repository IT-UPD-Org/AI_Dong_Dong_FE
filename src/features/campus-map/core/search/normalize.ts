/**
 * Deterministic Vietnamese & room-code text normalization helpers
 * for UAI Smart Campus Map local search.
 */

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
 * Extracts a plausible room-code token shape (e.g., A05-1, A05 2, B12A, C08, E01)
 * without fabricating or fuzzy-correcting missing codes.
 */
export function looksLikeRoomCodeQuery(raw: string): boolean {
  const compact = normalizeCompactCode(raw);
  return /^[a-z]\d{1,2}[a-z0-9]?$/.test(compact) || /^[a-z]\d{2}\d$/.test(compact);
}
