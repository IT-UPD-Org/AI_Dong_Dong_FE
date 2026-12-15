import type {
  WayfindingCandidate,
  WayfindingNodeRef,
  WayfindingRoutePayload,
} from '../../../../api/types';
import { KEANGNAM_FLOOR_04_DATASET } from '../../campuses/keangnam';
import {
  getSearchEmptyStateNotice,
  isForbiddenZoneCOddCodeQuery,
  listRoutableEndpoints,
  NON_EXISTENT_KEANGNAM_ROOM_CODE_NOTICE_VI,
  normalizeCompactCode,
  normalizeSearchText,
  NO_LIVE_GPS_NOTICE_VI,
  type SearchMemberRoomSummary,
} from '../../core';
import type { RendererMode, RouteEndpointOption } from '../../keangnam-ui/types';
import type { ChatMapBlock } from '../../types/chatMap';
import {
  buildKeangnamMapHref,
  normalizeCampusId,
  type CanonicalCampusId,
} from './deepLinks';
import {
  focusMapLocation,
  getIndoorRoute,
  getRoomDetails,
  searchCampusRoom,
  toWayfindingRoutePayload,
  type CampusRoomSearchItem,
  type FocusMapLocationResult,
  type IndoorRouteToolResult,
  type RoomDetailsFoundResult,
} from './spatialTools';

export type UaiMapIntentType = 'locate' | 'route' | 'campus_unavailable' | 'not_found' | 'none';

export interface UaiMapIntentContext {
  readonly defaultStartId?: string;
  readonly activeCampusId?: string;
  readonly eventOverlayActive?: boolean;
  readonly activeEventOverlayId?: string | null;
  readonly rendererMode?: RendererMode;
}

export interface UaiMapIntentResult {
  readonly matched: boolean;
  readonly intent: UaiMapIntentType;
  readonly campusId: CanonicalCampusId | null;
  readonly floorId: string | null;
  readonly summaryVi: string;
  readonly targetRoomId: string | null;
  readonly targetPoiId: string | null;
  readonly targetGroupId: string | null;
  readonly highlightedRoomIds: readonly string[];
  readonly memberRooms?: readonly SearchMemberRoomSummary[];
  readonly details: RoomDetailsFoundResult | null;
  readonly searchHits: readonly CampusRoomSearchItem[];
  readonly focus: FocusMapLocationResult | null;
  readonly route: IndoorRouteToolResult | null;
  /** True when user asked for indoor directions without specifying a start point and no defaultStartId was provided. */
  readonly requiresStartSelection: boolean;
  readonly suggestedStartOptions: readonly RouteEndpointOption[];
  readonly href: string | null;
  readonly chatMapBlock: ChatMapBlock | null;
  readonly wayfindingPayload: WayfindingRoutePayload;
}

const ROUTE_CUE_PATTERNS: readonly RegExp[] = [
  /\bchi duong\b/,
  /\bduong di\b/,
  /\bdan duong\b/,
  /\bcach di\b/,
  /\blam sao (?:de )?(?:di )?(?:den|toi)\b/,
  /\bdi (?:den|toi|sang|qua)\b/,
  /\btu\s+.+\s+(?:den|toi|sang)\s+.+/,
  /\bdirections?\b/,
  /\broute to\b/,
  /\bhow to get to\b/,
  /\bnavigate to\b/,
  /\bway to\b/,
];

const LOCATE_CUE_PATTERNS: readonly RegExp[] = [
  /\bo dau\b/,
  /\bnam o dau\b/,
  /\bvi tri\b/,
  /\btim phong\b/,
  /\btim kiem\b/,
  /\bphong\s+[a-z]\d/,
  /\bhoi truong\b/,
  /\bthu vien\b/,
  /\bcang tin\b/,
  /\bcan tin\b/,
  /\bnha ve sinh\b/,
  /\bthang may\b/,
  /\bmultimedia\b/,
  /\bkhong gian mo\b/,
  /\bopen space\b/,
  /\b4mf\b/,
  /\bcheck in\b/,
  /\bban do\b/,
  /\bso do\b/,
  /\bwhere is\b/,
  /\blocate\b/,
  /\bfind\b/,
];

const KEANGNAM_HINTS: readonly string[] = [
  'keangnam',
  'landmark 72',
  'landmark72',
  'cs3',
  'co so 3',
  'co so lien nganh',
  'lien nganh',
  'yen hoa',
  '4mf',
  'asiacall',
];

const MINH_KHAI_HINTS: readonly string[] = [
  'minh khai',
  'cs2',
  'co so 2',
  'toa a',
  'toa b',
  'toa d',
  'chua hung ky',
];

const TRUNG_KINH_HINTS: readonly string[] = [
  'trung kinh',
  '171 trung kinh',
  'cs1',
  'co so 1',
  'tru so chinh',
];

/**
 * Matches Keangnam-style room/group codes such as A05, A05-1, A05 2, B12A, C08, D04, E01,
 * or non-existent C07..C25, A12, F01 — without colliding with 3-digit Minh Khai codes (A101..A607).
 */
const KEANGNAM_CODE_REGEX =
  /\b(a\s*05\s*[-.]?\s*[12]|[a-f]\s*(?:0\d|[12]\d)(?:\s*[-.]?\s*a)?)\b/i;

/** Matches Minh Khai 3-digit Building A room codes such as A402, 402, 201, 601. */
const MINH_KHAI_CODE_REGEX = /\b(?:a\s*)?([1-6]0[1-7])\b/i;

function detectExplicitCampusInQuery(normQuery: string): CanonicalCampusId | null {
  if (KEANGNAM_HINTS.some((kw) => normQuery.includes(kw))) {
    return 'keangnam';
  }
  if (MINH_KHAI_HINTS.some((kw) => normQuery.includes(kw))) {
    return 'minh-khai';
  }
  if (TRUNG_KINH_HINTS.some((kw) => normQuery.includes(kw))) {
    return 'trung-kinh';
  }
  return null;
}

function stripCampusAndQuestionChrome(normQuery: string): string {
  return normQuery
    .replace(/\b(?:cho minh hoi|cho em hoi|cho hoi|vui long|lam on|giup minh|giup em|hay)\b/g, ' ')
    .replace(
      /\b(?:chi duong|duong di|dan duong|cach di|lam sao de di|lam sao di|lam sao|huong dan di)\b/g,
      ' ',
    )
    .replace(/\b(?:di den|di toi|den|toi|vao|tim kiem|tim|xem vi tri|vi tri|dinh vi)\b/g, ' ')
    .replace(/\b(?:nam o dau|o dau|o tang may|o khu nao|o cho nao|where is|locate|find|directions to|route to|how to get to|way to|navigate to)\b/g, ' ')
    .replace(
      /\b(?:tai|o|thuoc)?\s*(?:toa nha\s+)?(?:co so\s+)?(?:lien nganh\s+)?(?:keangnam\s+)?(?:landmark\s*72|keangnam|cs3|co so 3|minh khai|cs2|co so 2|trung kinh|cs1|co so 1)\b/g,
      ' ',
    )
    .replace(/\b(?:tang\s*4|level\s*0?4|floor\s*0?4)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractExplicitFromToPhrases(
  normQuery: string,
): { startPhrase: string; destPhrase: string } | null {
  const viMatch = normQuery.match(/\btu\s+(.+?)\s+(?:di\s+)?(?:den|toi|sang)\s+(.+)$/);
  if (viMatch) {
    const startPhrase = stripCampusAndQuestionChrome(viMatch[1]);
    const destPhrase = stripCampusAndQuestionChrome(viMatch[2]);
    if (startPhrase && destPhrase) {
      return { startPhrase, destPhrase };
    }
  }

  const enMatch = normQuery.match(/\bfrom\s+(.+?)\s+to\s+(.+)$/);
  if (enMatch) {
    const startPhrase = stripCampusAndQuestionChrome(enMatch[1]);
    const destPhrase = stripCampusAndQuestionChrome(enMatch[2]);
    if (startPhrase && destPhrase) {
      return { startPhrase, destPhrase };
    }
  }

  return null;
}

function extractCleanEntityTarget(phrase: string): string {
  const cleaned = stripCampusAndQuestionChrome(phrase);
  if (!cleaned) return '';

  // Preserve exact room-code shapes cleanly (e.g. "phong a05" -> "a05", "phong d04" -> "d04")
  const strippedRoomPrefix = cleaned.replace(/^(?:phong|room)\s+(?=[a-z]\d)/i, '').trim();
  return strippedRoomPrefix || cleaned;
}

function createNotWayfindingPayload(): WayfindingRoutePayload {
  return {
    status: 'not_wayfinding',
    answer: '',
    start_assumed: false,
    start: null,
    destination: null,
    steps: [],
    candidates: [],
    error_code: null,
    error_message: null,
  };
}

function emptyNonMatchResult(): UaiMapIntentResult {
  return {
    matched: false,
    intent: 'none',
    campusId: null,
    floorId: null,
    summaryVi: '',
    targetRoomId: null,
    targetPoiId: null,
    targetGroupId: null,
    highlightedRoomIds: [],
    details: null,
    searchHits: [],
    focus: null,
    route: null,
    requiresStartSelection: false,
    suggestedStartOptions: [],
    href: null,
    chatMapBlock: null,
    wayfindingPayload: createNotWayfindingPayload(),
  };
}

function getKeangnamDefaultStarts(eventOverlayActive: boolean): RouteEndpointOption[] {
  return listRoutableEndpoints(KEANGNAM_FLOOR_04_DATASET, {
    eventOverlayActive,
  }).filter((opt) => opt.isSuggestedStart);
}

/**
 * Deterministic UAI Assistant map intent resolver (Section 15).
 *
 * Handles student queries such as:
 * - "Phòng A05 ở đâu?" -> Group A05 (A05-1 & A05-2) + map focus & ChatMapBlock
 * - "Thư viện ở cơ sở Landmark 72 nằm ở đâu?" -> Canonical Room E01 (Thư viện) + map focus & ChatMapBlock
 * - "Chỉ đường đến phòng D04." -> Routes from `context.defaultStartId` if supplied, OR asks for manual start
 *   selection (`requiresStartSelection: true` with valid ingress options) without fabricating live GPS!
 */
export function resolveUaiMapIntent(
  userQuery: string,
  context: UaiMapIntentContext = {},
): UaiMapIntentResult {
  const trimmed = userQuery.trim();
  if (!trimmed) return emptyNonMatchResult();

  const normQuery = normalizeSearchText(trimmed);
  if (!normQuery) return emptyNonMatchResult();

  const eventOverlayActive = context.eventOverlayActive ?? false;
  const activeEventOverlayId = context.activeEventOverlayId ?? null;
  const rendererMode = context.rendererMode;

  const isRouteIntent = ROUTE_CUE_PATTERNS.some((re) => re.test(normQuery));
  const isLocateIntent = LOCATE_CUE_PATTERNS.some((re) => re.test(normQuery));

  const explicitCampusInQuery = detectExplicitCampusInQuery(normQuery);
  const contextCampus = context.activeCampusId
    ? normalizeCampusId(context.activeCampusId)
    : null;

  const keangnamCodeMatch = normQuery.match(KEANGNAM_CODE_REGEX);
  const minhKhaiCodeMatch = normQuery.match(MINH_KHAI_CODE_REGEX);

  if (
    !isRouteIntent &&
    !isLocateIntent &&
    !explicitCampusInQuery &&
    !keangnamCodeMatch &&
    !minhKhaiCodeMatch
  ) {
    return emptyNonMatchResult();
  }

  // Handle explicit Trung Kính inquiry honestly without fabricating map data
  if (explicitCampusInQuery === 'trung-kinh') {
    const block: ChatMapBlock = {
      type: 'campus_map',
      campus_id: 'TRUNG_KINH',
      label: 'Cơ sở Trung Kính (171 Trung Kính)',
    };
    const unavailableSummary =
      'Cơ sở Trung Kính (171 phố Trung Kính, Yên Hòa, Hà Nội) hiện chưa có dữ liệu bản đồ số nội bộ.';
    return {
      matched: true,
      intent: 'campus_unavailable',
      campusId: 'trung-kinh',
      floorId: null,
      summaryVi: unavailableSummary,
      targetRoomId: null,
      targetPoiId: null,
      targetGroupId: null,
      highlightedRoomIds: [],
      details: null,
      searchHits: [],
      focus: null,
      route: null,
      requiresStartSelection: false,
      suggestedStartOptions: [],
      href: null,
      chatMapBlock: block,
      wayfindingPayload: {
        status: 'no_path',
        answer: unavailableSummary,
        start_assumed: false,
        start: null,
        destination: null,
        steps: [],
        candidates: [],
        error_code: 'CAMPUS_UNAVAILABLE',
        error_message: unavailableSummary,
      },
    };
  }

  // Resolve preferred campus deterministically
  let targetCampus: CanonicalCampusId | undefined = explicitCampusInQuery ?? undefined;
  if (!targetCampus) {
    if (keangnamCodeMatch && !minhKhaiCodeMatch) {
      targetCampus = 'keangnam';
    } else if (minhKhaiCodeMatch && !keangnamCodeMatch) {
      targetCampus = 'minh-khai';
    } else if (contextCampus && contextCampus !== 'trung-kinh') {
      targetCampus = contextCampus;
    }
  }

  // =========================================================================
  // ROUTE INTENT ("Chỉ đường đến phòng D04.", "Từ thang máy đến thư viện...")
  // =========================================================================
  if (isRouteIntent) {
    const fromTo = extractExplicitFromToPhrases(normQuery);
    const destQuery = fromTo
      ? extractCleanEntityTarget(fromTo.destPhrase)
      : extractCleanEntityTarget(normQuery);

    const destSearch = searchCampusRoom(destQuery, targetCampus, {
      eventOverlayActive,
      activeEventOverlayId,
      limit: 5,
      rendererMode,
    });

    const topDest = destSearch.hits[0];
    if (!topDest) {
      const missingCodeHint = keangnamCodeMatch
        ? normalizeCompactCode(keangnamCodeMatch[1]).toUpperCase()
        : destQuery;
      const keangnamEmptyNotice =
        targetCampus === 'keangnam' || isForbiddenZoneCOddCodeQuery(destQuery)
          ? (getSearchEmptyStateNotice(KEANGNAM_FLOOR_04_DATASET, destQuery, {
              eventOverlayActive,
              activeEventOverlayId,
            }) ??
            (keangnamCodeMatch ? NON_EXISTENT_KEANGNAM_ROOM_CODE_NOTICE_VI : undefined))
          : undefined;
      const notFoundSummary = keangnamEmptyNotice
        ? `${keangnamEmptyNotice} (${missingCodeHint || trimmed}).`
        : `Không tìm thấy phòng hoặc địa điểm "${missingCodeHint || trimmed}" trên bản đồ hiện có để tạo tuyến đường.`;
      return {
        matched: true,
        intent: 'not_found',
        campusId: targetCampus ?? null,
        floorId: targetCampus === 'keangnam' ? KEANGNAM_FLOOR_04_DATASET.floor.id : null,
        summaryVi: notFoundSummary,
        targetRoomId: null,
        targetPoiId: null,
        targetGroupId: null,
        highlightedRoomIds: [],
        details: null,
        searchHits: [],
        focus: null,
        route: null,
        requiresStartSelection: false,
        suggestedStartOptions: [],
        href: null,
        chatMapBlock: null,
        wayfindingPayload: {
          status: 'not_found',
          answer: notFoundSummary,
          start_assumed: false,
          start: null,
          destination: null,
          steps: [],
          candidates: [],
          error_code: 'NOT_FOUND',
          error_message: notFoundSummary,
        },
      };
    }

    const resolvedCampus = topDest.campusId;
    const destDetailsRes = getRoomDetails(topDest.id, {
      campusId: resolvedCampus,
      eventOverlayActive,
      activeEventOverlayId,
      rendererMode,
    });
    const destDetails = destDetailsRes.found ? destDetailsRes : null;

    // Determine explicit start point (either parsed from query "từ ..." OR context.defaultStartId)
    let resolvedStartId: string | null = null;
    if (fromTo?.startPhrase) {
      const startSearch = searchCampusRoom(
        extractCleanEntityTarget(fromTo.startPhrase),
        resolvedCampus,
        {
          eventOverlayActive,
          activeEventOverlayId,
          limit: 3,
          rendererMode,
        },
      );
      if (startSearch.hits[0]) {
        resolvedStartId = startSearch.hits[0].id;
      }
    }
    if (!resolvedStartId && context.defaultStartId?.trim()) {
      resolvedStartId = context.defaultStartId.trim();
    }

    // For Keangnam: require explicit manual start selection if none was provided (NEVER fabricate live GPS!)
    if (resolvedCampus === 'keangnam' && !resolvedStartId) {
      const suggestedStarts = getKeangnamDefaultStarts(eventOverlayActive);
      const focus = focusMapLocation(topDest.id, {
        campusId: 'keangnam',
        eventOverlayActive,
        activeEventOverlayId,
        rendererMode,
        toId: topDest.id,
        showRoute: false,
      });

      const startNames = suggestedStarts.map((s) => s.label).join(' hoặc ');
      const destLabel = topDest.code
        ? `Phòng ${topDest.code}`
        : topDest.titleVi;
      const summaryVi = `${destLabel} nằm tại ${topDest.zoneLabel ?? 'Tầng 4'}, ${topDest.floorLabel}, ${KEANGNAM_FLOOR_04_DATASET.building.nameVi} (${KEANGNAM_FLOOR_04_DATASET.campus.shortNameVi}). ${NO_LIVE_GPS_NOTICE_VI} Vui lòng chọn điểm xuất phát (ví dụ: ${startNames}) để xem hướng dẫn chi tiết.`;

      const destNodeRef: WayfindingNodeRef = {
        id: topDest.id,
        code: topDest.code,
        name: topDest.titleVi,
        area_id: topDest.buildingId,
        area_name: topDest.zoneLabel ?? topDest.buildingNameVi,
        floor_level: topDest.floorLevel,
        floor_name: topDest.floorLabel,
      };
      const startCandidates: WayfindingCandidate[] = suggestedStarts.map((opt) => ({
        id: opt.id,
        code: opt.code ?? null,
        name: opt.label,
        area_id: KEANGNAM_FLOOR_04_DATASET.building.id,
        area_name: opt.zoneLabel ?? KEANGNAM_FLOOR_04_DATASET.building.nameVi,
        floor_level: KEANGNAM_FLOOR_04_DATASET.floor.level,
        floor_name: KEANGNAM_FLOOR_04_DATASET.floor.labelVi,
      }));

      return {
        matched: true,
        intent: 'route',
        campusId: 'keangnam',
        floorId: KEANGNAM_FLOOR_04_DATASET.floor.id,
        summaryVi,
        targetRoomId: focus.targetRoomId,
        targetPoiId: focus.targetPoiId,
        targetGroupId: focus.targetGroupId,
        highlightedRoomIds: focus.highlightedRoomIds,
        memberRooms: topDest.memberRooms,
        details: destDetails,
        searchHits: destSearch.hits,
        focus,
        route: null,
        requiresStartSelection: true,
        suggestedStartOptions: suggestedStarts,
        href: focus.href,
        chatMapBlock: focus.chatMapBlock,
        wayfindingPayload: {
          status: 'ambiguous',
          answer: summaryVi,
          start_assumed: false,
          start: null,
          destination: destNodeRef,
          steps: [],
          candidates: startCandidates,
          error_code: 'START_SELECTION_REQUIRED',
          error_message: NO_LIVE_GPS_NOTICE_VI,
        },
      };
    }

    // Compute deterministic indoor route via Tool #5
    const routeResult = getIndoorRoute(
      resolvedStartId ?? 'minh-khai-building-a-entrance',
      topDest.id,
      {
        campusId: resolvedCampus,
        eventOverlayActive,
        activeEventOverlayId,
        rendererMode,
      },
    );

    const focus = focusMapLocation(topDest.id, {
      campusId: resolvedCampus,
      eventOverlayActive,
      activeEventOverlayId,
      rendererMode,
      fromId: routeResult.ok ? routeResult.origin.id : undefined,
      toId: topDest.id,
      showRoute: routeResult.ok,
    });

    const startAssumed =
      resolvedCampus === 'minh-khai' || (!fromTo?.startPhrase && Boolean(context.defaultStartId?.trim()));
    const wayfindingPayload = toWayfindingRoutePayload(routeResult, { startAssumed });

    if (!routeResult.ok) {
      return {
        matched: true,
        intent: 'route',
        campusId: resolvedCampus,
        floorId: topDest.floorId,
        summaryVi: routeResult.messageVi,
        targetRoomId: focus.targetRoomId,
        targetPoiId: focus.targetPoiId,
        targetGroupId: focus.targetGroupId,
        highlightedRoomIds: focus.highlightedRoomIds,
        memberRooms: topDest.memberRooms,
        details: destDetails,
        searchHits: destSearch.hits,
        focus,
        route: routeResult,
        requiresStartSelection: false,
        suggestedStartOptions: routeResult.suggestedStartOptions,
        href: focus.href,
        chatMapBlock: focus.chatMapBlock,
        wayfindingPayload,
      };
    }

    const summaryVi = `Tuyến tham khảo từ ${routeResult.origin.label} đến ${routeResult.destination.label} (${topDest.floorLabel}, ${topDest.campusNameVi}) gồm ${routeResult.steps.length} bước.`;

    return {
      matched: true,
      intent: 'route',
      campusId: resolvedCampus,
      floorId: routeResult.floorId,
      summaryVi,
      targetRoomId: focus.targetRoomId,
      targetPoiId: focus.targetPoiId,
      targetGroupId: focus.targetGroupId,
      highlightedRoomIds: focus.highlightedRoomIds,
      memberRooms: topDest.memberRooms,
      details: destDetails,
      searchHits: destSearch.hits,
      focus,
      route: routeResult,
      requiresStartSelection: false,
      suggestedStartOptions: [],
      href: routeResult.href,
      chatMapBlock: routeResult.chatMapBlock,
      wayfindingPayload,
    };
  }

  // =========================================================================
  // LOCATE INTENT ("Phòng A05 ở đâu?", "Thư viện ở cơ sở Landmark 72 nằm ở đâu?")
  // =========================================================================
  const locateQuery = extractCleanEntityTarget(normQuery);
  if (!locateQuery) {
    // Campus overview request (e.g. "bản đồ cơ sở Keangnam")
    if (targetCampus === 'keangnam') {
      const dataset = KEANGNAM_FLOOR_04_DATASET;
      const href = buildKeangnamMapHref({
        campus: 'keangnam',
        floor: dataset.floor.id,
        ...(rendererMode ? { mode: rendererMode } : {}),
      });
      return {
        matched: true,
        intent: 'locate',
        campusId: 'keangnam',
        floorId: dataset.floor.id,
        summaryVi: `Bản đồ số ${dataset.floor.labelVi}, ${dataset.building.nameVi} (${dataset.campus.nameVi}).`,
        targetRoomId: null,
        targetPoiId: null,
        targetGroupId: null,
        highlightedRoomIds: [],
        details: null,
        searchHits: [],
        focus: null,
        route: null,
        requiresStartSelection: false,
        suggestedStartOptions: getKeangnamDefaultStarts(eventOverlayActive),
        href,
        chatMapBlock: {
          type: 'campus_map',
          campus_id: 'KEANGNAM',
          view_mode: 'building',
          building_id: dataset.building.id,
          floor_level: dataset.floor.level,
          room_id: null,
          show_route: false,
          label: `${dataset.campus.shortNameVi} · ${dataset.floor.labelVi}`,
        },
        wayfindingPayload: createNotWayfindingPayload(),
      };
    }
    return emptyNonMatchResult();
  }

  const searchRes = searchCampusRoom(locateQuery, targetCampus, {
    eventOverlayActive,
    activeEventOverlayId,
    limit: 6,
    rendererMode,
  });

  const topHit = searchRes.hits[0];
  if (!topHit) {
    const missingLabel = keangnamCodeMatch
      ? normalizeCompactCode(keangnamCodeMatch[1]).toUpperCase()
      : locateQuery;
    const keangnamEmptyNotice =
      targetCampus === 'keangnam' || isForbiddenZoneCOddCodeQuery(locateQuery)
        ? (getSearchEmptyStateNotice(KEANGNAM_FLOOR_04_DATASET, locateQuery, {
            eventOverlayActive,
            activeEventOverlayId,
          }) ??
          (keangnamCodeMatch ? NON_EXISTENT_KEANGNAM_ROOM_CODE_NOTICE_VI : undefined))
        : undefined;
    const notFoundSummary = keangnamEmptyNotice
      ? `${keangnamEmptyNotice} (${missingLabel}).`
      : `Không tìm thấy phòng hoặc tiện ích "${missingLabel}" trong dữ liệu bản đồ hiện có.`;
    return {
      matched: true,
      intent: 'not_found',
      campusId: targetCampus ?? null,
      floorId: targetCampus === 'keangnam' ? KEANGNAM_FLOOR_04_DATASET.floor.id : null,
      summaryVi: notFoundSummary,
      targetRoomId: null,
      targetPoiId: null,
      targetGroupId: null,
      highlightedRoomIds: [],
      details: null,
      searchHits: [],
      focus: null,
      route: null,
      requiresStartSelection: false,
      suggestedStartOptions: [],
      href: null,
      chatMapBlock: null,
      wayfindingPayload: {
        status: 'not_found',
        answer: notFoundSummary,
        start_assumed: false,
        start: null,
        destination: null,
        steps: [],
        candidates: [],
        error_code: 'NOT_FOUND',
        error_message: notFoundSummary,
      },
    };
  }

  const detailsRes = getRoomDetails(topHit.id, {
    campusId: topHit.campusId,
    eventOverlayActive,
    activeEventOverlayId,
    rendererMode,
  });
  const details = detailsRes.found ? detailsRes : null;

  const focus = focusMapLocation(topHit.id, {
    campusId: topHit.campusId,
    eventOverlayActive,
    activeEventOverlayId,
    rendererMode,
    showRoute: false,
  });

  let summaryVi: string;
  if (topHit.entityType === 'group' && topHit.memberRooms && topHit.memberRooms.length > 0) {
    const memberCodes = topHit.memberRooms.map((m) => m.code).join(' và ');
    summaryVi = `${topHit.titleVi} gồm hai phòng thành phần riêng biệt là ${memberCodes}, nằm tại ${topHit.zoneLabel ?? 'Khu A'}, ${topHit.floorLabel}, ${topHit.buildingNameVi} (${topHit.campusNameVi}).`;
  } else {
    const locationParts = [topHit.zoneLabel, topHit.floorLabel, topHit.buildingNameVi]
      .filter(Boolean)
      .join(', ');
    summaryVi = `${topHit.titleVi} nằm tại ${locationParts} (${topHit.campusNameVi}).`;
  }

  const locateWayfindingPayload: WayfindingRoutePayload =
    topHit.entityType === 'group' && topHit.memberRooms && topHit.memberRooms.length > 0
      ? {
          status: 'ambiguous',
          answer: summaryVi,
          start_assumed: false,
          start: null,
          destination: {
            id: topHit.id,
            code: topHit.code,
            name: topHit.titleVi,
            area_id: topHit.buildingId,
            area_name: topHit.zoneLabel ?? topHit.buildingNameVi,
            floor_level: topHit.floorLevel,
            floor_name: topHit.floorLabel,
          },
          steps: [],
          candidates: topHit.memberRooms.map((m) => ({
            id: m.id,
            code: m.code,
            name: m.titleVi,
            area_id: topHit.buildingId,
            area_name: topHit.zoneLabel ?? topHit.buildingNameVi,
            floor_level: topHit.floorLevel,
            floor_name: topHit.floorLabel,
          })),
          error_code: null,
          error_message: null,
        }
      : createNotWayfindingPayload();

  return {
    matched: true,
    intent: 'locate',
    campusId: topHit.campusId,
    floorId: topHit.floorId,
    summaryVi,
    targetRoomId: focus.targetRoomId,
    targetPoiId: focus.targetPoiId,
    targetGroupId: focus.targetGroupId,
    highlightedRoomIds: focus.highlightedRoomIds,
    memberRooms: topHit.memberRooms,
    details,
    searchHits: searchRes.hits,
    focus,
    route: null,
    requiresStartSelection: false,
    suggestedStartOptions: [],
    href: focus.href,
    chatMapBlock: focus.chatMapBlock,
    wayfindingPayload: locateWayfindingPayload,
  };
}

/**
 * Deterministic local multi-campus `WayfindingRoutePayload` resolver for UAI chat integration
 * (`KEANGNAM`/`CS3`, `MINH_KHAI`, `TRUNG_KINH`).
 */
export function resolveLocalWayfindingPayload(
  userQuery: string,
  context: UaiMapIntentContext = {},
): WayfindingRoutePayload {
  return resolveUaiMapIntent(userQuery, context).wayfindingPayload;
}
