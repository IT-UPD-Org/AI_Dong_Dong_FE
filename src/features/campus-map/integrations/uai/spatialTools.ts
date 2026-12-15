import type {
  WayfindingNodeRef,
  WayfindingRoutePayload,
  WayfindingStep,
  WayfindingStepKind,
} from '../../../../api/types';
import { KEANGNAM_FLOOR_04_DATASET } from '../../campuses/keangnam';
import {
  buildRoomDetailViewModel,
  computeIndoorRoute,
  formatShortZoneLabel,
  getSearchEmptyStateNotice,
  listRoutableEndpoints,
  mapPoiCategoryToRoomCategory,
  REFERENCE_ROUTE_WARNING_TEXT,
  resolveCanonicalSearchEntity,
  searchSpatialDataset,
  toRouteViewModel,
  type IndoorRouteComputation,
  type IndoorRouteStep,
  type ResolvedRouteEndpoint,
  type RouteResult,
  type RouteUnavailableReasonCode,
  type SearchMemberRoomSummary,
  type SpatialFloorDataset,
  type VerificationStatus,
} from '../../core';
import { allRooms, campus as minhKhaiCampus, getRoomRef, ROOM_TYPE_META, type RoomRef } from '../../data';
import type {
  RendererMode,
  RoomDetailViewModel,
  RouteEndpointOption,
  RouteViewModel,
} from '../../keangnam-ui/types';
import { searchRooms as searchMinhKhaiRooms } from '../../maps/search';
import { buildRouteToRoom as buildMinhKhaiRouteToRoom } from '../../maps/wayfinding';
import type { ChatMapBlock } from '../../types/chatMap';
import {
  buildKeangnamMapHref,
  normalizeCampusId,
  normalizeKeangnamFloorId,
  toChatMapCampusCode,
  type CanonicalCampusId,
} from './deepLinks';

export interface CampusRoomSearchItem {
  readonly id: string;
  readonly campusId: CanonicalCampusId;
  readonly campusNameVi: string;
  readonly buildingId: string;
  readonly buildingNameVi: string;
  readonly floorId: string;
  readonly floorLevel: number;
  readonly floorLabel: string;
  readonly entityType: 'room' | 'group' | 'poi';
  readonly code: string | null;
  readonly titleVi: string;
  readonly titleEn?: string;
  readonly zoneLabel?: string;
  readonly category: string;
  readonly verificationStatus: VerificationStatus;
  readonly eventOnly: boolean;
  readonly canonicalRoomId: string | null;
  readonly linkedPoiId: string | null;
  readonly highlightedRoomIds: readonly string[];
  readonly memberRooms?: readonly SearchMemberRoomSummary[];
  readonly score: number;
  readonly href: string;
}

export interface SearchCampusRoomOptions {
  readonly eventOverlayActive?: boolean;
  readonly activeEventOverlayId?: string | null;
  readonly limit?: number;
  readonly rendererMode?: RendererMode;
}

export interface SearchCampusRoomResult {
  readonly query: string;
  readonly campusId: CanonicalCampusId | 'all';
  readonly campusAvailable: boolean;
  readonly hits: readonly CampusRoomSearchItem[];
  readonly messageVi?: string;
}

export interface GetRoomDetailsOptions {
  readonly campusId?: string;
  readonly eventOverlayActive?: boolean;
  readonly activeEventOverlayId?: string | null;
  readonly rendererMode?: RendererMode;
}

export interface RoomDetailsFoundResult {
  readonly found: true;
  readonly campusId: CanonicalCampusId;
  readonly campusNameVi: string;
  readonly buildingId: string;
  readonly buildingNameVi: string;
  readonly floorId: string;
  readonly floorLevel: number;
  readonly floorLabel: string;
  readonly entityType: 'room' | 'group' | 'poi';
  readonly id: string;
  readonly canonicalRoomId: string | null;
  readonly linkedPoiId: string | null;
  readonly code: string | null;
  readonly nameVi: string;
  readonly nameEn?: string;
  readonly zoneLabel?: string;
  readonly category: string;
  readonly verificationStatus: VerificationStatus;
  readonly accessStatus: 'public' | 'restricted' | 'unknown';
  readonly aliases: readonly string[];
  readonly notes: readonly string[];
  readonly uncertainties: readonly string[];
  readonly highlightedRoomIds: readonly string[];
  readonly memberRooms?: readonly SearchMemberRoomSummary[];
  readonly routable: boolean;
  readonly detailViewModel: RoomDetailViewModel | null;
  readonly href: string;
}

export interface RoomDetailsNotFoundResult {
  readonly found: false;
  readonly requestedId: string;
  readonly messageVi: string;
}

export type RoomDetailsToolResult = RoomDetailsFoundResult | RoomDetailsNotFoundResult;

export interface FocusMapLocationOptions {
  readonly campusId?: string;
  readonly eventOverlayActive?: boolean;
  readonly activeEventOverlayId?: string | null;
  readonly rendererMode?: RendererMode;
  readonly showRoute?: boolean;
  readonly fromId?: string;
  readonly toId?: string;
}

export interface FocusMapLocationResult {
  readonly found: boolean;
  readonly campusId: CanonicalCampusId | null;
  readonly floorId: string | null;
  readonly targetRoomId: string | null;
  readonly targetPoiId: string | null;
  readonly targetGroupId: string | null;
  readonly highlightedRoomIds: readonly string[];
  readonly href: string | null;
  readonly chatMapBlock: ChatMapBlock | null;
  readonly label?: string;
  readonly messageVi?: string;
}

export interface CampusPoiSummary {
  readonly id: string;
  readonly campusId: CanonicalCampusId;
  readonly floorId: string;
  readonly floorLabel: string;
  readonly zoneId?: string;
  readonly zoneLabel?: string;
  readonly nameVi: string;
  readonly nameEn?: string;
  readonly category: string;
  readonly isPermanent: boolean;
  readonly eventOnly: boolean;
  readonly eventSubtitleVi?: string;
  readonly eventSubtitleEn?: string;
  readonly canonicalRoomId: string | null;
  readonly linkedRoomIds: readonly string[];
  readonly isDefaultIngress: boolean;
  readonly verificationStatus: VerificationStatus;
  readonly accessStatus: 'public' | 'restricted' | 'unknown';
  readonly href: string;
}

export interface GetCampusPoisOptions {
  readonly eventOverlayActive?: boolean;
  readonly includeEventOverlays?: boolean;
  readonly activeEventOverlayId?: string | null;
  readonly category?: string;
  readonly rendererMode?: RendererMode;
}

export interface GetCampusPoisResult {
  readonly campusId: CanonicalCampusId;
  readonly campusNameVi: string;
  readonly floorId: string | null;
  readonly available: boolean;
  readonly pois: readonly CampusPoiSummary[];
  readonly defaultIngressPoiIds: readonly string[];
  readonly messageVi?: string;
}

export interface GetIndoorRouteOptions {
  readonly campusId?: string;
  readonly eventOverlayActive?: boolean;
  readonly activeEventOverlayId?: string | null;
  readonly rendererMode?: RendererMode;
}

export interface IndoorRouteToolSuccess {
  readonly ok: true;
  readonly campusId: CanonicalCampusId;
  readonly floorId: string;
  readonly route: RouteResult;
  readonly steps: readonly IndoorRouteStep[];
  readonly routeViewModel: RouteViewModel | null;
  readonly origin: ResolvedRouteEndpoint;
  readonly destination: ResolvedRouteEndpoint;
  readonly warnings: readonly string[];
  readonly href: string;
  readonly chatMapBlock: ChatMapBlock;
  readonly rawComputation?: IndoorRouteComputation;
}

export interface IndoorRouteToolUnavailable {
  readonly ok: false;
  readonly campusId: CanonicalCampusId | null;
  readonly floorId: string | null;
  readonly reasonCode: RouteUnavailableReasonCode | 'CAMPUS_UNAVAILABLE';
  readonly messageVi: string;
  readonly suggestedStartOptions: readonly RouteEndpointOption[];
}

export type IndoorRouteToolResult = IndoorRouteToolSuccess | IndoorRouteToolUnavailable;

const MINH_KHAI_POI_TYPES = new Set([
  'library',
  'hall',
  'restroom',
  'staircase',
  'lobby',
  'it_center',
  'studio',
]);

function getKeangnamDataset(): SpatialFloorDataset {
  return KEANGNAM_FLOOR_04_DATASET;
}

function getKeangnamSuggestedStarts(
  dataset: SpatialFloorDataset,
  eventOverlayActive = false,
): RouteEndpointOption[] {
  return listRoutableEndpoints(dataset, { eventOverlayActive }).filter(
    (opt) => opt.isSuggestedStart,
  );
}

function mapMinhKhaiRoomRefToSearchItem(ref: RoomRef, score: number): CampusRoomSearchItem {
  const room = ref.room;
  const href = buildKeangnamMapHref({
    campus: 'minh-khai',
    room: room.room_id,
    isLegacyMinhKhaiLink: true,
  });

  return {
    id: room.room_id,
    campusId: 'minh-khai',
    campusNameVi: minhKhaiCampus.name,
    buildingId: ref.building.building_id,
    buildingNameVi: ref.building.name,
    floorId: ref.floor.floor_id,
    floorLevel: ref.floor.level,
    floorLabel: ref.floor.name,
    entityType: 'room',
    code: room.code,
    titleVi: room.code && !room.name.includes(room.code) ? `${room.code} – ${room.name}` : room.name,
    zoneLabel: ref.building.name,
    category: room.room_type,
    verificationStatus: ref.floor.plan_status === 'surveyed' ? 'confirmed' : 'image-derived',
    eventOnly: false,
    canonicalRoomId: room.room_id,
    linkedPoiId: null,
    highlightedRoomIds: [room.room_id],
    score,
    href,
  };
}

/**
 * UAI Tool #1: Searches rooms, logical groups, and POIs across Keangnam (native)
 * and Minh Khai (bridged). Never fabricates missing rooms or Trung Kính indoor data.
 */
export function searchCampusRoom(
  query: string,
  campusId?: string,
  options: SearchCampusRoomOptions = {},
): SearchCampusRoomResult {
  const trimmed = query.trim();
  const resolvedCampus = campusId ? normalizeCampusId(campusId) : null;
  const limit = Math.max(1, options.limit ?? 15);
  const eventOverlayActive = options.eventOverlayActive ?? false;
  const activeEventOverlayId = options.activeEventOverlayId ?? null;

  if (resolvedCampus === 'trung-kinh') {
    return {
      query: trimmed,
      campusId: 'trung-kinh',
      campusAvailable: false,
      hits: [],
      messageVi:
        'Cơ sở Trung Kính (171 Trung Kính) hiện chưa có dữ liệu bản đồ số nội bộ.',
    };
  }

  if (!trimmed) {
    return {
      query: '',
      campusId: resolvedCampus ?? 'all',
      campusAvailable: true,
      hits: [],
    };
  }

  const results: CampusRoomSearchItem[] = [];

  if (!resolvedCampus || resolvedCampus === 'keangnam') {
    const dataset = getKeangnamDataset();
    const hits = searchSpatialDataset(dataset, trimmed, {
      eventOverlayActive,
      activeEventOverlayId,
      limit,
    });

    for (const hit of hits) {
      const eventParam =
        hit.eventOnly && eventOverlayActive
          ? (activeEventOverlayId ?? dataset.eventOverlays[0]?.id)
          : undefined;
      const href = buildKeangnamMapHref({
        campus: 'keangnam',
        floor: dataset.floor.id,
        ...(hit.entityType === 'poi' ? { poi: hit.id } : { room: hit.id }),
        ...(options.rendererMode ? { mode: options.rendererMode } : {}),
        ...(eventParam ? { event: eventParam } : {}),
      });

      results.push({
        id: hit.id,
        campusId: 'keangnam',
        campusNameVi: dataset.campus.nameVi,
        buildingId: dataset.building.id,
        buildingNameVi: dataset.building.nameVi,
        floorId: dataset.floor.id,
        floorLevel: dataset.floor.level,
        floorLabel: dataset.floor.labelVi,
        entityType: hit.entityType,
        code: hit.code,
        titleVi: hit.titleVi,
        titleEn: hit.titleEn,
        zoneLabel: hit.zoneLabel,
        category: hit.category,
        verificationStatus: hit.verificationStatus,
        eventOnly: hit.eventOnly,
        canonicalRoomId: hit.canonicalRoomId,
        linkedPoiId: hit.linkedPoiId,
        highlightedRoomIds: hit.highlightedRoomIds,
        memberRooms: hit.memberRooms,
        score: hit.score,
        href,
      });
    }
  }

  if (!resolvedCampus || resolvedCampus === 'minh-khai') {
    const mkHits = searchMinhKhaiRooms(trimmed, limit);
    for (const mk of mkHits) {
      // Scale Minh Khai 0..100 score proportionally into 0..1000 range for fair cross-campus ranking
      results.push(mapMinhKhaiRoomRefToSearchItem(mk.ref, mk.score * 10));
    }
  }

  results.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));

  const slicedHits = results.slice(0, limit);
  const emptyMessageVi =
    slicedHits.length === 0 && (!resolvedCampus || resolvedCampus === 'keangnam')
      ? getSearchEmptyStateNotice(getKeangnamDataset(), trimmed, {
          eventOverlayActive,
          activeEventOverlayId,
        })
      : undefined;

  return {
    query: trimmed,
    campusId: resolvedCampus ?? 'all',
    campusAvailable: true,
    hits: slicedHits,
    ...(emptyMessageVi ? { messageVi: emptyMessageVi } : {}),
  };
}

/**
 * UAI Tool #2: Retrieves factual metadata and presentation view-model for a room,
 * logical group, or POI across Keangnam and Minh Khai.
 * Unifies `keangnam-f04-poi-library` cleanly to canonical room `keangnam-f04-e01`.
 */
export function getRoomDetails(
  roomId: string,
  options: GetRoomDetailsOptions = {},
): RoomDetailsToolResult {
  const trimmed = roomId.trim();
  if (!trimmed) {
    return {
      found: false,
      requestedId: roomId,
      messageVi: 'Chưa cung cấp mã hoặc định danh phòng cần tra cứu.',
    };
  }

  const preferredCampus = options.campusId ? normalizeCampusId(options.campusId) : null;
  const eventOverlayActive = options.eventOverlayActive ?? false;
  const activeEventOverlayId = options.activeEventOverlayId ?? null;

  if (preferredCampus !== 'minh-khai' && preferredCampus !== 'trung-kinh') {
    const dataset = getKeangnamDataset();
    const canonicalHit = resolveCanonicalSearchEntity(dataset, trimmed, {
      eventOverlayActive,
      activeEventOverlayId,
    });

    if (canonicalHit) {
      const detailVm = buildRoomDetailViewModel(dataset, canonicalHit.id, {
        eventOverlayActive,
        activeEventOverlayId,
      });

      const eventParam =
        canonicalHit.eventOnly && eventOverlayActive
          ? (activeEventOverlayId ?? dataset.eventOverlays[0]?.id)
          : undefined;

      const href = buildKeangnamMapHref({
        campus: 'keangnam',
        floor: dataset.floor.id,
        ...(canonicalHit.entityType === 'poi'
          ? { poi: canonicalHit.id }
          : { room: canonicalHit.id }),
        ...(options.rendererMode ? { mode: options.rendererMode } : {}),
        ...(eventParam ? { event: eventParam } : {}),
      });

      return {
        found: true,
        campusId: 'keangnam',
        campusNameVi: dataset.campus.nameVi,
        buildingId: dataset.building.id,
        buildingNameVi: dataset.building.nameVi,
        floorId: dataset.floor.id,
        floorLevel: dataset.floor.level,
        floorLabel: dataset.floor.labelVi,
        entityType: canonicalHit.entityType,
        id: canonicalHit.id,
        canonicalRoomId: canonicalHit.canonicalRoomId,
        linkedPoiId: canonicalHit.linkedPoiId,
        code: canonicalHit.code,
        nameVi: canonicalHit.titleVi,
        nameEn: canonicalHit.titleEn,
        zoneLabel: canonicalHit.zoneLabel,
        category: canonicalHit.category,
        verificationStatus: canonicalHit.verificationStatus,
        accessStatus: detailVm?.accessStatus ?? 'unknown',
        aliases: detailVm?.aliases ?? [],
        notes: detailVm?.notes ?? [],
        uncertainties: detailVm?.uncertainties ?? [],
        highlightedRoomIds: canonicalHit.highlightedRoomIds,
        memberRooms: canonicalHit.memberRooms,
        routable: detailVm?.routable ?? false,
        detailViewModel: detailVm,
        href,
      };
    }

    // Check unmapped/core room by exact ID so callers get honest non-routable details instead of hallucination
    const rawNonSearchableRoom = dataset.rooms.find((r) => r.id === trimmed);
    if (rawNonSearchableRoom) {
      const detailVm = buildRoomDetailViewModel(dataset, rawNonSearchableRoom.id, {
        eventOverlayActive,
        activeEventOverlayId,
      });
      return {
        found: true,
        campusId: 'keangnam',
        campusNameVi: dataset.campus.nameVi,
        buildingId: dataset.building.id,
        buildingNameVi: dataset.building.nameVi,
        floorId: dataset.floor.id,
        floorLevel: dataset.floor.level,
        floorLabel: dataset.floor.labelVi,
        entityType: 'room',
        id: rawNonSearchableRoom.id,
        canonicalRoomId: rawNonSearchableRoom.id,
        linkedPoiId: null,
        code: null,
        nameVi: rawNonSearchableRoom.nameVi ?? rawNonSearchableRoom.id,
        nameEn: rawNonSearchableRoom.nameEn,
        zoneLabel: detailVm?.zoneLabel,
        category: rawNonSearchableRoom.category,
        verificationStatus: rawNonSearchableRoom.verificationStatus,
        accessStatus: rawNonSearchableRoom.accessStatus,
        aliases: [],
        notes: detailVm?.notes ?? [],
        uncertainties: detailVm?.uncertainties ?? [],
        highlightedRoomIds: [],
        routable: false,
        detailViewModel: detailVm,
        href: buildKeangnamMapHref({
          campus: 'keangnam',
          floor: dataset.floor.id,
        }),
      };
    }
  }

  // Bridge to Minh Khai dataset
  if (preferredCampus !== 'keangnam' && preferredCampus !== 'trung-kinh') {
    const ref = getRoomRef(trimmed);
    if (ref) {
      const { room, floor, building } = ref;
      const meta = ROOM_TYPE_META[room.room_type];
      const href = buildKeangnamMapHref({
        campus: 'minh-khai',
        room: room.room_id,
        isLegacyMinhKhaiLink: true,
      });

      return {
        found: true,
        campusId: 'minh-khai',
        campusNameVi: minhKhaiCampus.name,
        buildingId: building.building_id,
        buildingNameVi: building.name,
        floorId: floor.floor_id,
        floorLevel: floor.level,
        floorLabel: floor.name,
        entityType: 'room',
        id: room.room_id,
        canonicalRoomId: room.room_id,
        linkedPoiId: null,
        code: room.code,
        nameVi: room.name,
        zoneLabel: building.name,
        category: meta?.label ?? room.room_type,
        verificationStatus: floor.plan_status === 'surveyed' ? 'confirmed' : 'image-derived',
        accessStatus: 'public',
        aliases: room.aliases,
        notes: [
          ...(room.unit ? [`Đơn vị quản lý: ${room.unit}`] : []),
          ...(room.note ? [room.note] : []),
        ],
        uncertainties: [],
        highlightedRoomIds: [room.room_id],
        routable: building.building_id === 'A',
        detailViewModel: null,
        href,
      };
    }
  }

  return {
    found: false,
    requestedId: trimmed,
    messageVi: `Không tìm thấy phòng hoặc địa điểm "${trimmed}" trong dữ liệu bản đồ hiện có.`,
  };
}

/**
 * UAI Tool #3: Resolves a focus action for the interactive campus map canvas,
 * deep-link href, and inline `ChatMapBlock` preview.
 */
export function focusMapLocation(
  locationId: string,
  options: FocusMapLocationOptions = {},
): FocusMapLocationResult {
  const trimmed = locationId.trim();
  const emptyNotFound = (messageVi: string): FocusMapLocationResult => ({
    found: false,
    campusId: null,
    floorId: null,
    targetRoomId: null,
    targetPoiId: null,
    targetGroupId: null,
    highlightedRoomIds: [],
    href: null,
    chatMapBlock: null,
    messageVi,
  });

  if (!trimmed) {
    return emptyNotFound('Chưa có địa điểm để định vị trên bản đồ.');
  }

  const preferredCampus = options.campusId ? normalizeCampusId(options.campusId) : null;
  const eventOverlayActive = options.eventOverlayActive ?? false;
  const activeEventOverlayId = options.activeEventOverlayId ?? null;

  if (preferredCampus !== 'minh-khai' && preferredCampus !== 'trung-kinh') {
    const dataset = getKeangnamDataset();
    const hit = resolveCanonicalSearchEntity(dataset, trimmed, {
      eventOverlayActive,
      activeEventOverlayId,
    });

    if (hit) {
      const eventParam =
        hit.eventOnly && eventOverlayActive
          ? (activeEventOverlayId ?? dataset.eventOverlays[0]?.id)
          : undefined;

      const targetGroupId = hit.entityType === 'group' ? hit.id : null;
      const targetRoomId = hit.canonicalRoomId;
      const targetPoiId = hit.linkedPoiId;

      const href = buildKeangnamMapHref({
        campus: 'keangnam',
        floor: dataset.floor.id,
        ...(hit.entityType === 'poi'
          ? { poi: hit.id }
          : { room: hit.id }),
        ...(options.fromId ? { from: options.fromId } : {}),
        ...(options.toId ? { to: options.toId } : {}),
        ...(options.rendererMode ? { mode: options.rendererMode } : {}),
        ...(eventParam ? { event: eventParam } : {}),
      });

      const chatMapBlock: ChatMapBlock = {
        type: 'campus_map',
        campus_id: toChatMapCampusCode('keangnam'),
        view_mode: 'building',
        building_id: dataset.building.id,
        floor_level: dataset.floor.level,
        room_id: hit.canonicalRoomId ?? hit.id,
        ...(options.fromId ? { origin_id: options.fromId } : {}),
        show_route: Boolean(options.showRoute),
        label: `${hit.titleVi} · ${dataset.floor.labelVi}, ${dataset.campus.shortNameVi}`,
      };

      return {
        found: true,
        campusId: 'keangnam',
        floorId: dataset.floor.id,
        targetRoomId,
        targetPoiId,
        targetGroupId,
        highlightedRoomIds: [...hit.highlightedRoomIds],
        href,
        chatMapBlock,
        label: hit.titleVi,
      };
    }
  }

  // Bridge to Minh Khai
  if (preferredCampus !== 'keangnam' && preferredCampus !== 'trung-kinh') {
    const ref = getRoomRef(trimmed);
    if (ref) {
      const href = buildKeangnamMapHref({
        campus: 'minh-khai',
        room: ref.room.room_id,
        isLegacyMinhKhaiLink: true,
      });

      const chatMapBlock: ChatMapBlock = {
        type: 'campus_map',
        campus_id: toChatMapCampusCode('minh-khai'),
        view_mode: 'building',
        building_id: ref.building.building_id,
        floor_level: ref.floor.level,
        room_id: ref.room.room_id,
        show_route: options.showRoute ?? true,
        projection: 'iso',
        label: `${ref.room.code ? `${ref.room.code} – ` : ''}${ref.room.name}`,
      };

      return {
        found: true,
        campusId: 'minh-khai',
        floorId: ref.floor.floor_id,
        targetRoomId: ref.room.room_id,
        targetPoiId: null,
        targetGroupId: null,
        highlightedRoomIds: [ref.room.room_id],
        href,
        chatMapBlock,
        label: ref.room.name,
      };
    }
  }

  return emptyNotFound(
    `Không thể định vị "${trimmed}" vì địa điểm không tồn tại hoặc không thuộc khu vực công khai trên bản đồ.`,
  );
}

/**
 * UAI Tool #4: Lists campus POIs and facilities for Keangnam or Minh Khai.
 * Excludes temporary event POIs (e.g. Check-in) unless `eventOverlayActive` is true.
 */
export function getCampusPOIs(
  campusId: string,
  floorId?: string,
  options: GetCampusPoisOptions = {},
): GetCampusPoisResult {
  const normalized = normalizeCampusId(campusId);
  if (!normalized || normalized === 'trung-kinh') {
    return {
      campusId: normalized ?? 'trung-kinh',
      campusNameVi: 'Cơ sở Trung Kính (171 Trung Kính)',
      floorId: floorId ?? null,
      available: false,
      pois: [],
      defaultIngressPoiIds: [],
      messageVi:
        'Cơ sở được yêu cầu hiện chưa có dữ liệu tiện ích bản đồ số nội bộ.',
    };
  }

  if (normalized === 'keangnam') {
    const dataset = getKeangnamDataset();
    const normalizedFloorId = floorId ? normalizeKeangnamFloorId(floorId) : undefined;
    if (normalizedFloorId && normalizedFloorId !== dataset.floor.id) {
      return {
        campusId: 'keangnam',
        campusNameVi: dataset.campus.nameVi,
        floorId: normalizedFloorId,
        available: false,
        pois: [],
        defaultIngressPoiIds: [],
        messageVi: `Hiện tại Cơ sở Keangnam mới có dữ liệu bản đồ cho ${dataset.floor.labelVi} (${dataset.floor.id}).`,
      };
    }

    const includeEvents = Boolean(
      options.eventOverlayActive || options.includeEventOverlays || options.activeEventOverlayId,
    );
    const activeOverlay = includeEvents
      ? options.activeEventOverlayId
        ? dataset.eventOverlays.find((o) => o.id === options.activeEventOverlayId)
        : dataset.eventOverlays[0]
      : undefined;

    const zoneMap = new Map(dataset.zones.map((z) => [z.id, z]));
    const roomMap = new Map(dataset.rooms.map((r) => [r.id, r]));
    const defaultIngressSet = new Set(dataset.floor.defaultIngressPoiIds);

    const pois: CampusPoiSummary[] = [];

    for (const poi of dataset.pois) {
      if (poi.accessStatus === 'restricted' || poi.verificationStatus === 'unverified') {
        continue;
      }
      if (!poi.isPermanent) {
        if (!includeEvents) continue;
        if (activeOverlay && poi.eventOverlayId && poi.eventOverlayId !== activeOverlay.id) {
          continue;
        }
      }
      if (options.category) {
        const mappedCat = mapPoiCategoryToRoomCategory(poi.category);
        if (poi.category !== options.category && mappedCat !== options.category) {
          continue;
        }
      }

      const linkedRoomIds = Array.from(
        new Set([
          ...(poi.linkedRoomId ? [poi.linkedRoomId] : []),
          ...(poi.linkedRoomIds ?? []),
        ]),
      );
      const primaryRoom = poi.linkedRoomId ? roomMap.get(poi.linkedRoomId) : undefined;
      const isCodedRoomLinked = Boolean(primaryRoom && primaryRoom.kind === 'coded_room');
      const annotation = activeOverlay?.poiAnnotations.find((a) => a.poiId === poi.id);

      const href = buildKeangnamMapHref({
        campus: 'keangnam',
        floor: dataset.floor.id,
        ...(isCodedRoomLinked && primaryRoom ? { room: primaryRoom.id } : { poi: poi.id }),
        ...(options.rendererMode ? { mode: options.rendererMode } : {}),
        ...(!poi.isPermanent && activeOverlay ? { event: activeOverlay.id } : {}),
      });

      pois.push({
        id: poi.id,
        campusId: 'keangnam',
        floorId: dataset.floor.id,
        floorLabel: dataset.floor.labelVi,
        zoneId: poi.zoneId,
        zoneLabel: formatShortZoneLabel(zoneMap.get(poi.zoneId), poi.zoneId),
        nameVi: poi.nameVi,
        nameEn: poi.nameEn,
        category: poi.category,
        isPermanent: poi.isPermanent,
        eventOnly: !poi.isPermanent,
        ...(annotation
          ? {
              eventSubtitleVi: annotation.subtitleVi,
              eventSubtitleEn: annotation.subtitleEn,
            }
          : {}),
        canonicalRoomId: primaryRoom?.id ?? linkedRoomIds[0] ?? null,
        linkedRoomIds,
        isDefaultIngress: Boolean(poi.isDefaultIngress || defaultIngressSet.has(poi.id)),
        verificationStatus: poi.verificationStatus,
        accessStatus: poi.accessStatus,
        href,
      });
    }

    return {
      campusId: 'keangnam',
      campusNameVi: dataset.campus.nameVi,
      floorId: dataset.floor.id,
      available: true,
      pois,
      defaultIngressPoiIds: [...dataset.floor.defaultIngressPoiIds],
    };
  }

  // Minh Khai POI bridge
  const mkPois: CampusPoiSummary[] = [];
  for (const ref of allRooms()) {
    if (!MINH_KHAI_POI_TYPES.has(ref.room.room_type)) continue;
    if (floorId && ref.floor.floor_id !== floorId) continue;
    if (options.category && ref.room.room_type !== options.category) continue;

    mkPois.push({
      id: ref.room.room_id,
      campusId: 'minh-khai',
      floorId: ref.floor.floor_id,
      floorLabel: ref.floor.name,
      zoneLabel: ref.building.name,
      nameVi: ref.room.name,
      category: ref.room.room_type,
      isPermanent: true,
      eventOnly: false,
      canonicalRoomId: ref.room.room_id,
      linkedRoomIds: [ref.room.room_id],
      isDefaultIngress: ref.room.room_type === 'lobby' && ref.floor.level === 1,
      verificationStatus: ref.floor.plan_status === 'surveyed' ? 'confirmed' : 'image-derived',
      accessStatus: 'public',
      href: buildKeangnamMapHref({
        campus: 'minh-khai',
        room: ref.room.room_id,
        isLegacyMinhKhaiLink: true,
      }),
    });
  }

  return {
    campusId: 'minh-khai',
    campusNameVi: minhKhaiCampus.name,
    floorId: floorId ?? null,
    available: true,
    pois: mkPois,
    defaultIngressPoiIds: [],
  };
}

/**
 * UAI Tool #5: Computes a deterministic indoor pedestrian route between `startId` and `destinationId`.
 * Supports Keangnam natively (A* + geometric safety post-validation + zero metric/compass fabrication)
 * and bridges Minh Khai via `maps/wayfinding.ts`.
 */
export function getIndoorRoute(
  startId: string,
  destinationId: string,
  options: GetIndoorRouteOptions = {},
): IndoorRouteToolResult {
  const explicitCampus = options.campusId ? normalizeCampusId(options.campusId) : null;
  const dataset = getKeangnamDataset();
  const eventOverlayActive = options.eventOverlayActive ?? false;

  if (explicitCampus === 'trung-kinh') {
    return {
      ok: false,
      campusId: 'trung-kinh',
      floorId: null,
      reasonCode: 'CAMPUS_UNAVAILABLE',
      messageVi: 'Cơ sở Trung Kính hiện chưa có dữ liệu sơ đồ dẫn đường nội bộ.',
      suggestedStartOptions: [],
    };
  }

  const destIsMinhKhaiOnly =
    explicitCampus === 'minh-khai' ||
    (!explicitCampus &&
      Boolean(getRoomRef(destinationId)) &&
      !resolveCanonicalSearchEntity(dataset, destinationId, { eventOverlayActive }) &&
      !dataset.rooms.some((r) => r.id === destinationId));

  if (destIsMinhKhaiOnly) {
    const destRef = getRoomRef(destinationId);
    if (!destRef) {
      return {
        ok: false,
        campusId: 'minh-khai',
        floorId: null,
        reasonCode: 'ENDPOINT_NOT_FOUND',
        messageVi: `Không tìm thấy phòng "${destinationId}" tại Cơ sở Minh Khai.`,
        suggestedStartOptions: [],
      };
    }

    const mkRoute = buildMinhKhaiRouteToRoom(destRef.building, destRef.floor, destRef.room);
    if (!mkRoute) {
      return {
        ok: false,
        campusId: 'minh-khai',
        floorId: destRef.floor.floor_id,
        reasonCode: 'NO_PATH',
        messageVi: `Chưa có dữ liệu dẫn đường chi tiết cho ${destRef.building.name} tại Cơ sở Minh Khai.`,
        suggestedStartOptions: [],
      };
    }

    const flatPoints = mkRoute.segments.flatMap((seg) =>
      seg.points.map(([x, y]) => ({ x, y })),
    );
    const steps: IndoorRouteStep[] = mkRoute.steps.map((instruction, idx) => ({
      id: `mk-step-${idx + 1}`,
      instruction,
      direction:
        idx === 0 ? 'start' : idx === mkRoute.steps.length - 1 ? 'arrive' : 'straight',
      position: flatPoints[Math.min(idx, Math.max(0, flatPoints.length - 1))] ?? { x: 0, y: 0 },
    }));

    const originEndpoint: ResolvedRouteEndpoint = {
      id: 'minh-khai-building-a-entrance',
      entityType: 'poi',
      canonicalRoomId: null,
      linkedPoiId: null,
      label: 'Lối vào chính Tòa A (Cơ sở Minh Khai)',
      code: null,
      zoneLabel: destRef.building.name,
      category: 'entrance',
      candidateNodeIds: [],
      ownedRoomIds: [],
      isOpenSpaceOrIngress: true,
    };

    const destEndpoint: ResolvedRouteEndpoint = {
      id: destRef.room.room_id,
      entityType: 'room',
      canonicalRoomId: destRef.room.room_id,
      linkedPoiId: null,
      label: destRef.room.name,
      code: destRef.room.code,
      zoneLabel: destRef.building.name,
      category: 'classroom',
      candidateNodeIds: [],
      ownedRoomIds: [destRef.room.room_id],
      isOpenSpaceOrIngress: false,
    };

    const warnings = [
      'Lộ trình minh họa tại Cơ sở Minh Khai xuất phát từ Lối vào chính Tòa A.',
    ];

    return {
      ok: true,
      campusId: 'minh-khai',
      floorId: destRef.floor.floor_id,
      route: {
        floorId: destRef.floor.floor_id,
        points: flatPoints,
        verificationStatus: 'image-derived',
        instructions: mkRoute.steps,
        warnings,
      },
      steps,
      routeViewModel: null,
      origin: originEndpoint,
      destination: destEndpoint,
      warnings,
      href: buildKeangnamMapHref({
        campus: 'minh-khai',
        room: destRef.room.room_id,
        isLegacyMinhKhaiLink: true,
      }),
      chatMapBlock: {
        type: 'campus_map',
        campus_id: 'MINH_KHAI',
        view_mode: 'building',
        building_id: destRef.building.building_id,
        floor_level: destRef.floor.level,
        room_id: destRef.room.room_id,
        show_route: true,
        projection: 'iso',
        label: `Chỉ đường tới ${destRef.room.code ?? destRef.room.name}`,
      },
    };
  }

  // Native Keangnam Level 04 routing
  const computed = computeIndoorRoute(dataset, startId, destinationId, {
    eventOverlayActive,
    activeEventOverlayId: options.activeEventOverlayId,
  });

  if (!computed.ok) {
    return {
      ok: false,
      campusId: 'keangnam',
      floorId: dataset.floor.id,
      reasonCode: computed.reasonCode,
      messageVi: computed.messageVi,
      suggestedStartOptions: getKeangnamSuggestedStarts(dataset, eventOverlayActive),
    };
  }

  const eventParam =
    eventOverlayActive
      ? (options.activeEventOverlayId ?? dataset.eventOverlays[0]?.id)
      : undefined;

  const href = buildKeangnamMapHref({
    campus: 'keangnam',
    floor: dataset.floor.id,
    from: computed.origin.id,
    to: computed.destination.id,
    ...(options.rendererMode ? { mode: options.rendererMode } : {}),
    ...(eventParam ? { event: eventParam } : {}),
  });

  const chatMapBlock: ChatMapBlock = {
    type: 'campus_map',
    campus_id: toChatMapCampusCode('keangnam'),
    view_mode: 'building',
    building_id: dataset.building.id,
    floor_level: dataset.floor.level,
    room_id: computed.destination.canonicalRoomId ?? computed.destination.id,
    origin_id: computed.origin.id,
    show_route: true,
    label: `Tuyến tham khảo: ${computed.origin.label} → ${computed.destination.label}`,
  };

  return {
    ok: true,
    campusId: 'keangnam',
    floorId: dataset.floor.id,
    route: computed.route,
    steps: computed.steps,
    routeViewModel: toRouteViewModel(computed, dataset),
    origin: computed.origin,
    destination: computed.destination,
    warnings: computed.route.warnings,
    href,
    chatMapBlock,
    rawComputation: computed,
  };
}

export interface ToWayfindingPayloadOptions {
  readonly startAssumed?: boolean;
}

function mapStepDirectionToWayfindingKind(
  direction: IndoorRouteStep['direction'],
  instruction: string,
): WayfindingStepKind {
  if (direction === 'start') return 'start';
  if (direction === 'arrive') return 'arrive';
  if (/cầu thang|stair/i.test(instruction)) return 'stair';
  return 'corridor';
}

function endpointToWayfindingNodeRef(
  endpoint: ResolvedRouteEndpoint,
  campusId: CanonicalCampusId,
  floorLevel: number,
  floorName: string,
): WayfindingNodeRef {
  const defaultAreaName =
    campusId === 'keangnam'
      ? KEANGNAM_FLOOR_04_DATASET.building.nameVi
      : minhKhaiCampus.name;

  return {
    id: endpoint.id,
    code: endpoint.code,
    name: endpoint.label,
    area_id: endpoint.zoneId ?? campusId,
    area_name: endpoint.zoneLabel ?? defaultAreaName,
    floor_level: floorLevel,
    floor_name: floorName,
  };
}

/**
 * Converts a deterministic `IndoorRouteToolResult` (Keangnam or Minh Khai) into
 * the standard `WayfindingRoutePayload` contract consumed by `WayfindingStepsCard`
 * and UAI chat messages, strictly preserving zero metric distances and zero compass bearings.
 */
export function toWayfindingRoutePayload(
  result: IndoorRouteToolResult,
  options: ToWayfindingPayloadOptions = {},
): WayfindingRoutePayload {
  if (!result.ok) {
    return {
      status: result.reasonCode === 'ENDPOINT_NOT_FOUND' ? 'not_found' : 'no_path',
      answer: result.messageVi,
      start_assumed: false,
      start: null,
      destination: null,
      steps: [],
      candidates: [],
      error_code: result.reasonCode,
      error_message: result.messageVi,
    };
  }

  const floorLevel =
    result.campusId === 'keangnam'
      ? KEANGNAM_FLOOR_04_DATASET.floor.level
      : (result.chatMapBlock.floor_level ?? 1);
  const floorName =
    result.campusId === 'keangnam'
      ? KEANGNAM_FLOOR_04_DATASET.floor.labelVi
      : `Tầng ${floorLevel}`;

  const startRef = endpointToWayfindingNodeRef(
    result.origin,
    result.campusId,
    floorLevel,
    floorName,
  );
  const destRef = endpointToWayfindingNodeRef(
    result.destination,
    result.campusId,
    floorLevel,
    floorName,
  );

  const steps: WayfindingStep[] = result.steps.map((step, idx) => ({
    step_index: idx + 1,
    kind: mapStepDirectionToWayfindingKind(step.direction, step.instruction),
    area_id:
      idx === 0
        ? startRef.area_id
        : idx === result.steps.length - 1
          ? destRef.area_id
          : (step.corridorId ?? destRef.area_id),
    area_name:
      idx === 0
        ? startRef.area_name
        : destRef.area_name,
    floor_level: floorLevel,
    floor_name: floorName,
    node_id:
      idx === 0
        ? result.origin.id
        : idx === result.steps.length - 1
          ? result.destination.id
          : step.id,
    label: step.landmark ?? (idx === 0 ? startRef.name : idx === result.steps.length - 1 ? destRef.name : 'Hành lang'),
    instruction: step.instruction,
  }));

  const usesImageDerived =
    result.route.verificationStatus === 'image-derived' ||
    Boolean(result.routeViewModel?.usesImageDerivedSegments);

  const warningSuffix =
    result.campusId === 'keangnam' && usesImageDerived
      ? ` (${REFERENCE_ROUTE_WARNING_TEXT}).`
      : '.';

  const answer = `Lộ trình từ ${startRef.name} đến ${destRef.name} (${floorName}) gồm ${steps.length} bước${warningSuffix}`;

  return {
    status: 'ok',
    answer,
    start_assumed: options.startAssumed ?? (result.campusId === 'minh-khai'),
    start: startRef,
    destination: destRef,
    steps,
    candidates: [],
    error_code: null,
    error_message: null,
  };
}
