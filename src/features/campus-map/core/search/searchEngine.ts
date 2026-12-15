import type {
  LogicalRoomGroup,
  PoiCategory,
  Point2D,
  PointOfInterest,
  RoomCategory,
  SpatialFloorDataset,
  SpatialRoom,
  SpatialZone,
  SpatialZoneId,
  VerificationStatus,
} from '../types/spatial';
import {
  extractRoomCodeCandidate,
  isForbiddenZoneCOddCodeQuery,
  normalizeCompactCode,
  normalizeSearchText,
  tokenizeSearchText,
} from './normalize';

export const NON_EXISTENT_KEANGNAM_ROOM_CODE_NOTICE_VI =
  'Mã phòng không tồn tại trên sơ đồ Tầng 4 Keangnam';

export const EVENT_OVERLAY_REQUIRED_SEARCH_NOTICE_VI =
  'Địa điểm sự kiện này chỉ hiển thị khi bật chế độ lớp sự kiện (AsiaCALL 2026).';

export interface SpatialSearchResponse {
  readonly query: string;
  readonly hits: readonly SpatialSearchHit[];
  readonly emptyStateNotice?: string;
  readonly isNonExistentRoomCode: boolean;
}

export type SearchMatchReason =
  | 'exact_code'
  | 'exact_group_code'
  | 'exact_name'
  | 'exact_alias'
  | 'prefix_code'
  | 'prefix_name'
  | 'substring'
  | 'token_match';

export type SearchEntityType = 'room' | 'group' | 'poi';

export interface SearchMemberRoomSummary {
  readonly id: string;
  readonly code: string;
  readonly titleVi: string;
  readonly titleEn?: string;
}

export interface SpatialSearchHit {
  /** Canonical selectable entity ID (e.g. "keangnam-f04-e01", "keangnam-f04-group-a05", "keangnam-f04-poi-canteen"). */
  readonly id: string;
  readonly entityType: SearchEntityType;
  readonly campusId: string;
  readonly floorId: string;
  readonly zoneId: SpatialZoneId;
  readonly zoneLabel: string;
  readonly code: string | null;
  readonly titleVi: string;
  readonly titleEn?: string;
  readonly subtitle?: string;
  readonly category: RoomCategory;
  readonly verificationStatus: VerificationStatus;
  readonly eventOnly: boolean;
  /** Canonical spatial room ID to focus (when entity is a room or room-linked POI). */
  readonly canonicalRoomId: string | null;
  /** Linked POI ID if unified with a POI (e.g. E01 <-> keangnam-f04-poi-library). */
  readonly linkedPoiId: string | null;
  /** Room IDs to highlight on the 2D/2.5D map canvas (e.g. A05 -> [A05-1, A05-2], Restrooms AB -> [w, e]). */
  readonly highlightedRoomIds: readonly string[];
  /** Distinct member rooms when entityType === 'group'. */
  readonly memberRooms?: readonly SearchMemberRoomSummary[];
  /** Primary focus anchor point in canonical floor coordinates. */
  readonly focusPoint: Point2D;
  readonly score: number;
  readonly matchReason: SearchMatchReason;
}

export interface SpatialSearchOptions {
  /** Defaults to false so event-only POIs (e.g. Check-in) stay excluded in everyday campus mode. */
  readonly eventOverlayActive?: boolean;
  /** Optional explicit overlay ID when eventOverlayActive is true. */
  readonly activeEventOverlayId?: string | null;
  /** Optional category filter. */
  readonly categories?: readonly RoomCategory[];
  /** Optional zone filter. */
  readonly zoneId?: SpatialZoneId;
  /** Maximum number of results to return (default: 20). */
  readonly limit?: number;
}

interface IndexedEntity {
  readonly id: string;
  readonly entityType: SearchEntityType;
  readonly campusId: string;
  readonly floorId: string;
  readonly zoneId: SpatialZoneId;
  readonly zoneLabel: string;
  readonly code: string | null;
  readonly titleVi: string;
  readonly titleEn?: string;
  readonly subtitle?: string;
  readonly category: RoomCategory;
  readonly verificationStatus: VerificationStatus;
  readonly eventOnly: boolean;
  readonly eventOverlayId?: string;
  readonly canonicalRoomId: string | null;
  readonly linkedPoiId: string | null;
  readonly highlightedRoomIds: readonly string[];
  readonly memberRooms?: readonly SearchMemberRoomSummary[];
  readonly focusPoint: Point2D;
  readonly compactCode: string | null;
  readonly normalizedNames: readonly string[];
  readonly compactNames: readonly string[];
  readonly normalizedAliases: readonly string[];
  readonly compactAliases: readonly string[];
  readonly searchableText: string;
  readonly searchableTokens: readonly string[];
}

const DOMAIN_CATEGORY_SYNONYMS: Readonly<Partial<Record<RoomCategory, readonly string[]>>> = {
  library: ['thu vien', 'library', 'doc sach'],
  multimedia_lab: [
    'phong thuc hanh da phuong tien',
    'phong da phuong tien',
    'phong lab da phuong tien',
    'lab da phuong tien',
    'multimedia lab',
    'multimedia',
    'phong multimedia',
  ],
  canteen: ['cang tin', 'can tin', 'canteen', 'cafeteria', 'nha an'],
  restroom: ['nha ve sinh', 've sinh', 'wc', 'toilet', 'restroom', 'restrooms'],
  elevator: ['thang may', 'elevator', 'lift'],
  open_space: ['khong gian mo', 'open space', 'khu sinh hoat chung', 'sanh mo'],
  entrance: [
    'bai xe 4mf',
    'bai do xe 4mf',
    'nha de xe 4mf',
    'bai xe',
    'bai do xe',
    'bai gui xe',
    'loi vao 4mf',
    'loi ket noi bai xe 4mf',
    'parking',
    'car park',
    '4mf',
  ],
};

const EVENT_CHECKIN_SYNONYMS: readonly string[] = [
  'check in',
  'checkin',
  'quay check in',
  'ban check in',
  'don tiep',
];

export function mapPoiCategoryToRoomCategory(category: PoiCategory): RoomCategory {
  switch (category) {
    case 'elevator':
      return 'elevator';
    case 'restroom':
      return 'restroom';
    case 'canteen':
      return 'canteen';
    case 'multimedia_lab':
      return 'multimedia_lab';
    case 'library':
      return 'library';
    case 'open_space':
      return 'open_space';
    case 'entrance':
    case 'parking_entrance':
      return 'entrance';
    case 'event_checkin':
      return 'unspecified';
  }
}

export function formatShortZoneLabel(zone: SpatialZone | undefined, zoneId: SpatialZoneId): string {
  if (zone) {
    return `Khu ${zone.code}`;
  }
  const suffix = zoneId.replace(/^zone-/i, '').toUpperCase();
  return `Khu ${suffix}`;
}

function isSearchableRoom(room: SpatialRoom): boolean {
  if (room.kind === 'unmapped_area' || room.kind === 'building_core') {
    return false;
  }
  if (room.accessStatus === 'restricted' || room.verificationStatus === 'unverified') {
    return false;
  }
  return true;
}

function dedupeStrings(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const val of values) {
    const trimmed = val.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(trimmed);
    }
  }
  return out;
}

function buildSearchFields(
  code: string | null,
  names: readonly string[],
  aliases: readonly string[],
  zoneLabel: string,
  extraSynonyms: readonly string[],
): Pick<
  IndexedEntity,
  | 'compactCode'
  | 'normalizedNames'
  | 'compactNames'
  | 'normalizedAliases'
  | 'compactAliases'
  | 'searchableText'
  | 'searchableTokens'
> {
  const normalizedNames = dedupeStrings(names.map(normalizeSearchText).filter(Boolean));
  const compactNames = dedupeStrings(names.map(normalizeCompactCode).filter(Boolean));
  const allAliases = [...aliases, ...extraSynonyms];
  const normalizedAliases = dedupeStrings(allAliases.map(normalizeSearchText).filter(Boolean));
  const compactAliases = dedupeStrings(allAliases.map(normalizeCompactCode).filter(Boolean));
  const compactCode = code ? normalizeCompactCode(code) : null;

  const combinedParts = [
    code ? normalizeSearchText(code) : '',
    compactCode ?? '',
    ...normalizedNames,
    ...normalizedAliases,
    normalizeSearchText(zoneLabel),
  ].filter(Boolean);

  const searchableText = combinedParts.join(' ');
  const searchableTokens = dedupeStrings(tokenizeSearchText(searchableText));

  return {
    compactCode,
    normalizedNames,
    compactNames,
    normalizedAliases,
    compactAliases,
    searchableText,
    searchableTokens,
  };
}

function computeGroupFocusPoint(members: readonly SpatialRoom[]): Point2D {
  if (members.length === 0) return { x: 0, y: 0 };
  let sx = 0;
  let sy = 0;
  for (const member of members) {
    sx += member.labelPosition.x;
    sy += member.labelPosition.y;
  }
  return { x: sx / members.length, y: sy / members.length };
}

function buildIndexedEntities(dataset: SpatialFloorDataset): IndexedEntity[] {
  const zoneMap = new Map<SpatialZoneId, SpatialZone>();
  for (const zone of dataset.zones) {
    zoneMap.set(zone.id, zone);
  }

  const roomMap = new Map<string, SpatialRoom>();
  for (const room of dataset.rooms) {
    roomMap.set(room.id, room);
  }

  const poiById = new Map<string, PointOfInterest>();
  const poiByCodedRoomId = new Map<string, PointOfInterest>();
  const coveredFunctionalSpaceIds = new Set<string>();

  for (const poi of dataset.pois) {
    poiById.set(poi.id, poi);
    const linkedIds = dedupeStrings([
      ...(poi.linkedRoomId ? [poi.linkedRoomId] : []),
      ...(poi.linkedRoomIds ?? []),
    ]);
    for (const rid of linkedIds) {
      const linkedRoom = roomMap.get(rid);
      if (!linkedRoom) continue;
      if (linkedRoom.kind === 'coded_room') {
        poiByCodedRoomId.set(linkedRoom.id, poi);
      } else if (linkedRoom.kind === 'functional_space') {
        coveredFunctionalSpaceIds.add(linkedRoom.id);
      }
    }
  }

  const entities: IndexedEntity[] = [];

  // 1. Index Logical Room Groups (e.g. Hội trường A05 -> A05-1 & A05-2)
  for (const group of dataset.logicalGroups) {
    if (group.verificationStatus === 'unverified') continue;
    const memberRooms = group.memberRoomIds
      .map((rid) => roomMap.get(rid))
      .filter((r): r is SpatialRoom => Boolean(r && isSearchableRoom(r)));
    if (memberRooms.length === 0) continue;

    const zoneLabel = formatShortZoneLabel(zoneMap.get(group.zoneId), group.zoneId);
    const memberSummaries: SearchMemberRoomSummary[] = memberRooms.map((m) => ({
      id: m.id,
      code: m.roomCode ?? m.id,
      titleVi: m.nameVi ?? `Phòng ${m.roomCode ?? m.id}`,
      titleEn: m.nameEn,
    }));

    const memberCodes = memberSummaries.map((m) => m.code);
    const groupAliases = dedupeStrings([
      group.groupCode,
      `Phòng ${group.groupCode}`,
      `Room ${group.groupCode}`,
      ...group.aliases,
    ]);

    const category: RoomCategory = memberRooms[0]?.category ?? 'hall';
    const fields = buildSearchFields(
      group.groupCode,
      [group.nameVi, group.nameEn],
      groupAliases,
      zoneLabel,
      [],
    );

    entities.push({
      id: group.id,
      entityType: 'group',
      campusId: group.campusId,
      floorId: group.floorId,
      zoneId: group.zoneId,
      zoneLabel,
      code: group.groupCode,
      titleVi: group.nameVi,
      titleEn: group.nameEn,
      subtitle: `Gồm ${memberCodes.join(' & ')} · ${zoneLabel}`,
      category,
      verificationStatus: group.verificationStatus,
      eventOnly: false,
      canonicalRoomId: null,
      linkedPoiId: null,
      highlightedRoomIds: memberRooms.map((m) => m.id),
      memberRooms: memberSummaries,
      focusPoint: computeGroupFocusPoint(memberRooms),
      ...fields,
    });
  }

  // 2. Index Coded Rooms & standalone Functional Spaces (unifying coded rooms with their linked POI, e.g. E01 <-> Library)
  for (const room of dataset.rooms) {
    if (!isSearchableRoom(room)) continue;
    if (room.kind === 'functional_space' && coveredFunctionalSpaceIds.has(room.id)) {
      // Unified under its canonical POI entry below to eliminate duplicate search results.
      continue;
    }

    const linkedPoi =
      (room.linkedPoiId ? poiById.get(room.linkedPoiId) : undefined) ??
      poiByCodedRoomId.get(room.id);

    const zoneLabel = formatShortZoneLabel(zoneMap.get(room.zoneId), room.zoneId);
    const titleVi = room.nameVi ?? (room.roomCode ? `Phòng ${room.roomCode}` : room.id);
    const titleEn = room.nameEn ?? linkedPoi?.nameEn;

    // Exclude shared logical-group code alias (e.g. "A05") from individual member aliases
    // so searching "A05" matches the LogicalRoomGroup cleanly rather than mis-ranking one member as an exact match.
    const parentGroup = room.logicalGroupId
      ? dataset.logicalGroups.find((g) => g.id === room.logicalGroupId)
      : undefined;
    const parentGroupCompactCode = parentGroup
      ? normalizeCompactCode(parentGroup.groupCode)
      : null;

    const filteredRoomAliases = room.aliases.filter((alias) => {
      if (!parentGroupCompactCode) return true;
      return normalizeCompactCode(alias) !== parentGroupCompactCode;
    });

    const mergedAliases = dedupeStrings([
      ...filteredRoomAliases,
      ...(linkedPoi ? [linkedPoi.nameVi, linkedPoi.nameEn, ...linkedPoi.aliases] : []),
    ]);

    const extraSynonyms = DOMAIN_CATEGORY_SYNONYMS[room.category] ?? [];
    const fields = buildSearchFields(
      room.roomCode,
      [titleVi, ...(titleEn ? [titleEn] : []), ...(linkedPoi ? [linkedPoi.nameVi] : [])],
      mergedAliases,
      zoneLabel,
      extraSynonyms,
    );

    entities.push({
      id: room.id,
      entityType: 'room',
      campusId: room.campusId,
      floorId: room.floorId,
      zoneId: room.zoneId,
      zoneLabel,
      code: room.roomCode,
      titleVi,
      titleEn,
      subtitle: titleEn ? `${titleEn} · ${zoneLabel}` : zoneLabel,
      category: room.category,
      verificationStatus: room.verificationStatus,
      eventOnly: false,
      canonicalRoomId: room.id,
      linkedPoiId: linkedPoi?.id ?? null,
      highlightedRoomIds: [room.id],
      focusPoint: room.labelPosition,
      ...fields,
    });
  }

  // 3. Index POIs (excluding POIs already unified onto a coded_room like keangnam-f04-poi-library -> E01)
  for (const poi of dataset.pois) {
    if (poi.accessStatus === 'restricted' || poi.verificationStatus === 'unverified') {
      continue;
    }

    const linkedRoomIds = dedupeStrings([
      ...(poi.linkedRoomId ? [poi.linkedRoomId] : []),
      ...(poi.linkedRoomIds ?? []),
    ]);

    const primaryLinkedRoom = poi.linkedRoomId ? roomMap.get(poi.linkedRoomId) : undefined;
    if (primaryLinkedRoom && primaryLinkedRoom.kind === 'coded_room') {
      // Unified under the canonical coded room (e.g. keangnam-f04-e01) — never emit duplicate entry!
      continue;
    }

    const linkedFunctionalRooms = linkedRoomIds
      .map((rid) => roomMap.get(rid))
      .filter((r): r is SpatialRoom => Boolean(r && isSearchableRoom(r)));

    const zoneLabel = formatShortZoneLabel(zoneMap.get(poi.zoneId), poi.zoneId);
    const category = mapPoiCategoryToRoomCategory(poi.category);

    const mergedAliases = dedupeStrings([
      ...poi.aliases,
      ...linkedFunctionalRooms.flatMap((r) => [
        ...(r.nameVi ? [r.nameVi] : []),
        ...(r.nameEn ? [r.nameEn] : []),
        ...r.aliases,
      ]),
    ]);

    const extraSynonyms: string[] = [];
    if (poi.category === 'event_checkin') {
      extraSynonyms.push(...EVENT_CHECKIN_SYNONYMS);
    } else {
      const catSynonyms = DOMAIN_CATEGORY_SYNONYMS[category];
      if (catSynonyms) {
        if (category === 'entrance') {
          // Only attach 4MF parking synonyms when this entrance actually mentions 4MF / car park
          const combined = normalizeSearchText(`${poi.nameVi} ${poi.nameEn} ${poi.aliases.join(' ')}`);
          if (combined.includes('4mf') || combined.includes('park') || combined.includes('xe')) {
            extraSynonyms.push(...catSynonyms);
          }
        } else {
          extraSynonyms.push(...catSynonyms);
        }
      }
    }

    const fields = buildSearchFields(
      null,
      [poi.nameVi, poi.nameEn],
      mergedAliases,
      zoneLabel,
      extraSynonyms,
    );

    const highlightedRoomIds =
      linkedFunctionalRooms.length > 0
        ? linkedFunctionalRooms.map((r) => r.id)
        : [];

    entities.push({
      id: poi.id,
      entityType: 'poi',
      campusId: poi.campusId,
      floorId: poi.floorId,
      zoneId: poi.zoneId,
      zoneLabel,
      code: null,
      titleVi: poi.nameVi,
      titleEn: poi.nameEn,
      subtitle: poi.nameEn ? `${poi.nameEn} · ${zoneLabel}` : zoneLabel,
      category,
      verificationStatus: poi.verificationStatus,
      eventOnly: !poi.isPermanent,
      eventOverlayId: poi.eventOverlayId,
      canonicalRoomId: linkedFunctionalRooms[0]?.id ?? null,
      linkedPoiId: poi.id,
      highlightedRoomIds,
      focusPoint: poi.position,
      ...fields,
    });
  }

  return entities;
}

function scoreEntity(
  entity: IndexedEntity,
  normQuery: string,
  compactQuery: string,
  queryTerms: readonly string[],
): { score: number; reason: SearchMatchReason } | null {
  // 1. Exact room code / group code match (highest priority)
  if (entity.compactCode && compactQuery && entity.compactCode === compactQuery) {
    if (entity.entityType === 'group') {
      return { score: 1100, reason: 'exact_group_code' };
    }
    return { score: 1050, reason: 'exact_code' };
  }

  // 2. Exact normalized name match (Vi / En)
  if (
    entity.normalizedNames.some((n) => n === normQuery) ||
    (compactQuery.length >= 2 && entity.compactNames.some((n) => n === compactQuery))
  ) {
    const bonus = entity.entityType === 'group' ? 40 : 0;
    return { score: 960 + bonus, reason: 'exact_name' };
  }

  // 3. Exact normalized alias match
  if (
    entity.normalizedAliases.some((a) => a === normQuery) ||
    (compactQuery.length >= 2 && entity.compactAliases.some((a) => a === compactQuery))
  ) {
    const bonus = entity.entityType === 'group' ? 50 : 0;
    return { score: 920 + bonus, reason: 'exact_alias' };
  }

  // 4. Prefix match on room code (e.g. "a05" -> A05-1, A05-2; "b12" -> B12, B12A)
  if (
    entity.compactCode &&
    compactQuery.length >= 2 &&
    entity.compactCode.startsWith(compactQuery)
  ) {
    // Shorter remaining suffix ranks higher (e.g. B12 before B12A, A05-1 before longer)
    const lengthPenalty = Math.min(40, (entity.compactCode.length - compactQuery.length) * 8);
    return { score: 820 - lengthPenalty, reason: 'prefix_code' };
  }

  // 5. Prefix match on normalized name or alias
  if (
    entity.normalizedNames.some((n) => n.startsWith(normQuery)) ||
    entity.normalizedAliases.some((a) => a.startsWith(normQuery))
  ) {
    const bonus = entity.entityType === 'group' ? 20 : 0;
    return { score: 740 + bonus, reason: 'prefix_name' };
  }

  // 6. Direct phrase substring in name, alias, or compact alias
  if (
    entity.normalizedNames.some((n) => n.includes(normQuery)) ||
    entity.normalizedAliases.some((a) => a.includes(normQuery)) ||
    (compactQuery.length >= 3 && entity.compactAliases.some((a) => a.includes(compactQuery)))
  ) {
    // Guard against accidental room-code numeric confusion: if query is strictly a room-code
    // pattern like "c07" or "a12", it won't appear inside any real code/alias anyway.
    const bonus = entity.entityType === 'group' ? 15 : 0;
    return { score: 620 + bonus, reason: 'substring' };
  }

  // 7. Multi-term token match: every query token must match a token or prefix in searchableTokens
  if (queryTerms.length > 0) {
    let exactTokenCount = 0;
    const allTermsMatched = queryTerms.every((term) => {
      if (entity.searchableTokens.includes(term)) {
        exactTokenCount += 1;
        return true;
      }
      if (term.length >= 2) {
        return entity.searchableTokens.some((tok) => tok.startsWith(term));
      }
      return false;
    });

    if (allTermsMatched) {
      const ratioBonus = Math.round((exactTokenCount / queryTerms.length) * 80);
      return { score: 420 + ratioBonus, reason: 'token_match' };
    }
  }

  return null;
}

const ENTITY_TYPE_TIE_ORDER: Readonly<Record<SearchEntityType, number>> = {
  group: 0,
  room: 1,
  poi: 2,
};

const indexedDatasetCache = new WeakMap<SpatialFloorDataset, readonly IndexedEntity[]>();

function getIndexedEntities(dataset: SpatialFloorDataset): readonly IndexedEntity[] {
  const cached = indexedDatasetCache.get(dataset);
  if (cached) return cached;
  const built = buildIndexedEntities(dataset);
  indexedDatasetCache.set(dataset, built);
  return built;
}

/**
 * Deterministic local smart search over a `SpatialFloorDataset`.
 *
 * Guarantees:
 * - Vietnamese diacritic-insensitive matching (including đ/Đ -> d) + English + room code separators
 * - Logical group A05 resolves as a group highlighting both A05-1 & A05-2
 * - E01 and Library POI unify to the single canonical entity `keangnam-f04-e01`
 * - Event-only POIs (e.g. Check-in) are excluded when `eventOverlayActive` is false
 * - Unmapped areas, restricted cores, and non-existent codes (C07, C09, C25, A12, F01) never return fake hits
 */
export function searchSpatialDataset(
  dataset: SpatialFloorDataset,
  query: string,
  options: SpatialSearchOptions = {},
): SpatialSearchHit[] {
  const normQuery = normalizeSearchText(query);
  const compactQuery = normalizeCompactCode(query);
  if (!normQuery && !compactQuery) return [];

  const queryTerms = tokenizeSearchText(query);
  const eventOverlayActive = options.eventOverlayActive ?? false;
  const activeOverlayId = options.activeEventOverlayId ?? null;
  const allowedCategories = options.categories ? new Set(options.categories) : null;
  const limit = Math.max(1, options.limit ?? 20);

  const entities = getIndexedEntities(dataset);
  const hits: SpatialSearchHit[] = [];

  for (const entity of entities) {
    if (entity.eventOnly) {
      if (!eventOverlayActive) continue;
      if (activeOverlayId && entity.eventOverlayId && entity.eventOverlayId !== activeOverlayId) {
        continue;
      }
    }
    if (options.zoneId && entity.zoneId !== options.zoneId) continue;
    if (allowedCategories && !allowedCategories.has(entity.category)) continue;

    const scored = scoreEntity(entity, normQuery, compactQuery, queryTerms);
    if (!scored) continue;

    hits.push({
      id: entity.id,
      entityType: entity.entityType,
      campusId: entity.campusId,
      floorId: entity.floorId,
      zoneId: entity.zoneId,
      zoneLabel: entity.zoneLabel,
      code: entity.code,
      titleVi: entity.titleVi,
      titleEn: entity.titleEn,
      subtitle: entity.subtitle,
      category: entity.category,
      verificationStatus: entity.verificationStatus,
      eventOnly: entity.eventOnly,
      canonicalRoomId: entity.canonicalRoomId,
      linkedPoiId: entity.linkedPoiId,
      highlightedRoomIds: entity.highlightedRoomIds,
      memberRooms: entity.memberRooms,
      focusPoint: entity.focusPoint,
      score: scored.score,
      matchReason: scored.reason,
    });
  }

  hits.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (ENTITY_TYPE_TIE_ORDER[a.entityType] !== ENTITY_TYPE_TIE_ORDER[b.entityType]) {
      return ENTITY_TYPE_TIE_ORDER[a.entityType] - ENTITY_TYPE_TIE_ORDER[b.entityType];
    }
    const codeA = a.code ?? a.titleVi;
    const codeB = b.code ?? b.titleVi;
    return codeA.localeCompare(codeB, 'vi');
  });

  return hits.slice(0, limit);
}

/**
 * Computes an honest Vietnamese empty-state notice when a search query returns zero hits.
 * For non-existent room codes on Keangnam Floor 04 (including Zone C odd codes C07..C25),
 * returns `"Mã phòng không tồn tại trên sơ đồ Tầng 4 Keangnam"` rather than fuzzy-matching.
 */
export function getSearchEmptyStateNotice(
  dataset: SpatialFloorDataset,
  query: string,
  options: SpatialSearchOptions = {},
): string | undefined {
  const trimmed = query.trim();
  if (!trimmed) return undefined;

  const hits = searchSpatialDataset(dataset, trimmed, options);
  if (hits.length > 0) return undefined;

  if (!options.eventOverlayActive) {
    const eventHits = searchSpatialDataset(dataset, trimmed, {
      ...options,
      eventOverlayActive: true,
    });
    if (eventHits.length > 0) {
      return EVENT_OVERLAY_REQUIRED_SEARCH_NOTICE_VI;
    }
  }

  if (isForbiddenZoneCOddCodeQuery(trimmed) || extractRoomCodeCandidate(trimmed) !== null) {
    if (dataset.floor.id === 'keangnam-floor-04') {
      return NON_EXISTENT_KEANGNAM_ROOM_CODE_NOTICE_VI;
    }
    return `Mã phòng không tồn tại trên sơ đồ ${dataset.floor.labelVi}.`;
  }

  return undefined;
}

/**
 * Executes local smart search and includes a structured empty-state notice when no entity matches.
 */
export function executeSpatialSearch(
  dataset: SpatialFloorDataset,
  query: string,
  options: SpatialSearchOptions = {},
): SpatialSearchResponse {
  const trimmed = query.trim();
  const hits = searchSpatialDataset(dataset, trimmed, options);
  if (hits.length > 0 || !trimmed) {
    return {
      query: trimmed,
      hits,
      isNonExistentRoomCode: false,
    };
  }

  const isNonExistentRoomCode =
    isForbiddenZoneCOddCodeQuery(trimmed) || extractRoomCodeCandidate(trimmed) !== null;
  const emptyStateNotice = getSearchEmptyStateNotice(dataset, trimmed, options);

  return {
    query: trimmed,
    hits,
    ...(emptyStateNotice ? { emptyStateNotice } : {}),
    isNonExistentRoomCode,
  };
}

/**
 * Resolves a single canonical room, logical group, or POI by exact ID, room code, or group code.
 * Unifies `keangnam-f04-poi-library` cleanly to canonical room `keangnam-f04-e01`.
 * Always prioritizes exact ID / exact code matches over name/alias matches.
 */
export function resolveCanonicalSearchEntity(
  dataset: SpatialFloorDataset,
  idOrCode: string,
  options: Pick<SpatialSearchOptions, 'eventOverlayActive' | 'activeEventOverlayId'> = {},
): SpatialSearchHit | undefined {
  const trimmed = idOrCode.trim();
  if (!trimmed) return undefined;

  const eventOverlayActive = options.eventOverlayActive ?? false;
  const activeOverlayId = options.activeEventOverlayId ?? null;
  const compact = normalizeCompactCode(trimmed);
  const norm = normalizeSearchText(trimmed);

  const entities = getIndexedEntities(dataset);
  let fallbackNameOrAliasMatch: IndexedEntity | undefined;

  const toHit = (
    entity: IndexedEntity,
    matchesId: boolean,
    matchesExactCode: boolean,
  ): SpatialSearchHit => ({
    id: entity.id,
    entityType: entity.entityType,
    campusId: entity.campusId,
    floorId: entity.floorId,
    zoneId: entity.zoneId,
    zoneLabel: entity.zoneLabel,
    code: entity.code,
    titleVi: entity.titleVi,
    titleEn: entity.titleEn,
    subtitle: entity.subtitle,
    category: entity.category,
    verificationStatus: entity.verificationStatus,
    eventOnly: entity.eventOnly,
    canonicalRoomId: entity.canonicalRoomId,
    linkedPoiId: entity.linkedPoiId,
    highlightedRoomIds: entity.highlightedRoomIds,
    memberRooms: entity.memberRooms,
    focusPoint: entity.focusPoint,
    score: matchesId || matchesExactCode ? 1100 : 950,
    matchReason:
      entity.entityType === 'group' && matchesExactCode
        ? 'exact_group_code'
        : matchesExactCode
          ? 'exact_code'
          : 'exact_alias',
  });

  for (const entity of entities) {
    if (entity.eventOnly) {
      if (!eventOverlayActive) continue;
      if (activeOverlayId && entity.eventOverlayId && entity.eventOverlayId !== activeOverlayId) {
        continue;
      }
    }

    const matchesId =
      entity.id === trimmed ||
      entity.canonicalRoomId === trimmed ||
      entity.linkedPoiId === trimmed ||
      (entity.entityType === 'poi' && entity.highlightedRoomIds.includes(trimmed));

    const matchesExactCode = Boolean(entity.compactCode && entity.compactCode === compact);
    if (matchesId || matchesExactCode) {
      return toHit(entity, matchesId, matchesExactCode);
    }

    if (
      !fallbackNameOrAliasMatch &&
      (entity.normalizedNames.includes(norm) || entity.normalizedAliases.includes(norm))
    ) {
      fallbackNameOrAliasMatch = entity;
    }
  }

  return fallbackNameOrAliasMatch
    ? toHit(fallbackNameOrAliasMatch, false, false)
    : undefined;
}

/**
 * Helper to look up a logical group by ID or code from a dataset.
 */
export function findLogicalGroup(
  dataset: SpatialFloorDataset,
  idOrCode: string,
): LogicalRoomGroup | undefined {
  const trimmed = idOrCode.trim();
  if (!trimmed) return undefined;
  const compact = normalizeCompactCode(trimmed);
  const norm = normalizeSearchText(trimmed);
  return dataset.logicalGroups.find(
    (g) =>
      g.id === trimmed ||
      normalizeCompactCode(g.groupCode) === compact ||
      normalizeSearchText(g.nameVi) === norm ||
      normalizeSearchText(g.nameEn) === norm ||
      g.aliases.some((a) => normalizeSearchText(a) === norm || normalizeCompactCode(a) === compact),
  );
}
