import type {
  EventRoleKind,
  EventSessionRole,
  QuickFilterOption,
  RoomDetailViewModel,
  RoomMemberRef,
  SearchResultGroup,
  SearchResultItem,
  SearchResultSubItem,
} from '../../keangnam-ui/types';
import type {
  EventOverlay,
  EventRoomHighlight,
  PointOfInterest,
  RoomCategory,
  SpatialFloorDataset,
  SpatialRoom,
  SpatialZone,
  SpatialZoneId,
} from '../types/spatial';
import {
  formatShortZoneLabel,
  getSearchEmptyStateNotice,
  mapPoiCategoryToRoomCategory,
  searchSpatialDataset,
  type SpatialSearchHit,
  type SpatialSearchOptions,
} from './searchEngine';

const DEFAULT_SEARCH_EMPTY_HINT_VI =
  'Kiểm tra lại mã phòng (ví dụ: A05, E01, B12A, C08) hoặc chọn một tiện ích nhanh bên dưới.';

const CATEGORY_LABELS_VI: Readonly<Record<RoomCategory, string>> = {
  classroom: 'Phòng học',
  hall: 'Hội trường / Giảng đường',
  library: 'Thư viện',
  multimedia_lab: 'Phòng Lab Đa phương tiện',
  canteen: 'Căn tin',
  restroom: 'Nhà vệ sinh',
  elevator: 'Thang máy',
  open_space: 'Không gian mở',
  entrance: 'Lối vào / Kết nối bãi xe',
  core: 'Lõi kỹ thuật / Tòa nhà',
  service: 'Khu vực kỹ thuật',
  unknown: 'Khu vực chưa xác định',
  unspecified: 'Phòng chức năng',
};

export interface BuildRoomDetailOptions {
  readonly eventOverlayActive?: boolean;
  readonly activeEventOverlayId?: string | null;
}

function getZoneMap(dataset: SpatialFloorDataset): Map<SpatialZoneId, SpatialZone> {
  const map = new Map<SpatialZoneId, SpatialZone>();
  for (const zone of dataset.zones) {
    map.set(zone.id, zone);
  }
  return map;
}

function resolveActiveOverlay(
  dataset: SpatialFloorDataset,
  options: BuildRoomDetailOptions,
): EventOverlay | undefined {
  if (!options.eventOverlayActive) return undefined;
  if (options.activeEventOverlayId) {
    return dataset.eventOverlays.find((o) => o.id === options.activeEventOverlayId);
  }
  return dataset.eventOverlays[0];
}

/**
 * Verifier MINOR-3 compliant EventRoomRole -> EventSessionRole adapter:
 * Maps `plenary_and_parallel` cleanly to `roleKind: 'plenary'` with combined
 * Plenary + Parallel label & detail text.
 */
function mapRoomHighlightToEventSessionRole(
  overlay: EventOverlay,
  highlight: EventRoomHighlight,
): EventSessionRole {
  let roleKind: EventRoleKind;
  let label: string;
  let detail: string;

  switch (highlight.role) {
    case 'plenary_and_parallel':
      roleKind = 'plenary';
      label = 'Phiên Toàn thể & Song song';
      detail = `${highlight.badgeVi} — Tổ chức cả Phiên Toàn thể (Plenary) và Phiên Song song (Parallel).`;
      break;
    case 'plenary':
      roleKind = 'plenary';
      label = 'Phiên Toàn thể';
      detail = highlight.badgeVi;
      break;
    case 'parallel':
      roleKind = 'parallel';
      label = 'Phiên Song song';
      detail = highlight.badgeVi;
      break;
  }

  return {
    eventId: overlay.id,
    eventName: overlay.nameVi,
    roleKind,
    label,
    detail,
  };
}

function resolveEventRoleForRoomOrPoi(
  overlay: EventOverlay | undefined,
  roomId: string | null,
  poiId: string | null,
  memberRoomIds?: readonly string[],
): EventSessionRole | null {
  if (!overlay) return null;

  if (roomId) {
    const hl = overlay.roomHighlights.find((h) => h.roomId === roomId);
    if (hl) {
      return mapRoomHighlightToEventSessionRole(overlay, hl);
    }
  }

  if (memberRoomIds && memberRoomIds.length > 0) {
    const memberHighlights = memberRoomIds
      .map((rid) => overlay.roomHighlights.find((h) => h.roomId === rid))
      .filter((h): h is EventRoomHighlight => Boolean(h));
    if (memberHighlights.length > 0) {
      const hasCombined = memberHighlights.some((h) => h.role === 'plenary_and_parallel');
      const hasPlenary = memberHighlights.some((h) => h.role === 'plenary');
      const hasParallel = memberHighlights.some((h) => h.role === 'parallel');
      if (hasCombined || (hasPlenary && hasParallel)) {
        return mapRoomHighlightToEventSessionRole(overlay, {
          ...memberHighlights[0],
          role: 'plenary_and_parallel',
        });
      }
      return mapRoomHighlightToEventSessionRole(overlay, memberHighlights[0]);
    }
  }

  if (poiId) {
    const tempZone = overlay.temporaryZones.find((tz) => tz.poiId === poiId);
    if (tempZone) {
      return {
        eventId: overlay.id,
        eventName: overlay.nameVi,
        roleKind: 'checkin',
        label: 'Khu vực Check-in sự kiện',
        detail: tempZone.notes ?? tempZone.nameVi,
      };
    }

    const annotation = overlay.poiAnnotations.find((ann) => ann.poiId === poiId);
    if (annotation) {
      return {
        eventId: overlay.id,
        eventName: overlay.nameVi,
        roleKind: 'catering',
        label: 'Tea-break / Ăn trưa hội thảo',
        detail: annotation.subtitleVi,
      };
    }
  }

  return null;
}

function toSearchResultItem(hit: SpatialSearchHit): SearchResultItem {
  const subItems: SearchResultSubItem[] | undefined =
    hit.entityType === 'group' && hit.memberRooms && hit.memberRooms.length > 0
      ? hit.memberRooms.map((m) => ({
          id: m.id,
          code: m.code,
          label: m.titleVi,
        }))
      : undefined;

  return {
    id: hit.id,
    kind: hit.entityType,
    code: hit.code,
    titleVi: hit.titleVi,
    titleEn: hit.titleEn,
    subtitle: hit.subtitle,
    zoneLabel: hit.zoneLabel,
    category: hit.category,
    verificationStatus: hit.verificationStatus,
    eventOnly: hit.eventOnly || undefined,
    subItems,
  };
}

/**
 * Adapts domain search hits into grouped `SearchResultGroup[]` for `RoomSearchBar`.
 * When a logical group (e.g. `keangnam-f04-group-a05`) is returned with `subItems`,
 * redundant standalone member rows (`A05-1`, `A05-2`) are omitted unless specifically queried.
 */
export function buildSearchResultGroups(
  dataset: SpatialFloorDataset,
  query: string,
  options: SpatialSearchOptions = {},
): SearchResultGroup[] {
  const hits = searchSpatialDataset(dataset, query, options);
  if (hits.length === 0) return [];

  // If a group matched at least as strongly as its member rooms (e.g. searching "A05", "Hội trường A05"),
  // fold redundant standalone member rows into `subItems`. When a specific member room like "A05-1"
  // outranks the parent group (e.g. exact_code match), keep the member room visible at the top!
  const hitById = new Map<string, SpatialSearchHit>();
  for (const hit of hits) {
    hitById.set(hit.id, hit);
  }

  const foldedMemberRoomIds = new Set<string>();
  for (const hit of hits) {
    if (
      hit.entityType === 'group' &&
      (hit.matchReason === 'exact_group_code' ||
        hit.matchReason === 'exact_name' ||
        hit.matchReason === 'exact_alias' ||
        hit.matchReason === 'prefix_name')
    ) {
      for (const rid of hit.highlightedRoomIds) {
        const memberHit = hitById.get(rid);
        if (
          !memberHit ||
          (memberHit.matchReason !== 'exact_code' &&
            memberHit.matchReason !== 'exact_name' &&
            memberHit.matchReason !== 'exact_alias' &&
            hit.score >= memberHit.score)
        ) {
          foldedMemberRoomIds.add(rid);
        }
      }
    }
  }

  const groupItems: SearchResultItem[] = [];
  const roomItems: SearchResultItem[] = [];
  const poiItems: SearchResultItem[] = [];
  const eventItems: SearchResultItem[] = [];

  for (const hit of hits) {
    if (hit.entityType === 'room' && foldedMemberRoomIds.has(hit.id)) {
      continue;
    }

    const item = toSearchResultItem(hit);
    if (hit.eventOnly) {
      eventItems.push(item);
    } else if (hit.entityType === 'group') {
      groupItems.push(item);
    } else if (hit.entityType === 'room') {
      roomItems.push(item);
    } else {
      poiItems.push(item);
    }
  }

  const groups: SearchResultGroup[] = [];
  if (groupItems.length > 0) {
    groups.push({
      id: 'groups',
      label: 'Cụm phòng & Hội trường',
      items: groupItems,
    });
  }
  if (roomItems.length > 0) {
    groups.push({
      id: 'rooms',
      label: 'Phòng học & Không gian có mã',
      items: roomItems,
    });
  }
  if (poiItems.length > 0) {
    groups.push({
      id: 'pois',
      label: 'Tiện ích & Lối vào',
      items: poiItems,
    });
  }
  if (eventItems.length > 0) {
    groups.push({
      id: 'event-pois',
      label: 'Tiện ích sự kiện (tạm thời)',
      items: eventItems,
    });
  }

  return groups;
}

/**
 * Returns the contextual Vietnamese empty-state hint for `RoomSearchBar` / `KeangnamMapShell`.
 * Returns `"Mã phòng không tồn tại trên sơ đồ Tầng 4 Keangnam"` when a non-existent
 * room code (including Zone C odd codes C07..C25) is queried.
 */
export function buildSearchEmptyStateHint(
  dataset: SpatialFloorDataset,
  query: string,
  options: SpatialSearchOptions = {},
): string {
  return getSearchEmptyStateNotice(dataset, query, options) ?? DEFAULT_SEARCH_EMPTY_HINT_VI;
}

/**
 * Builds curated quick-filter chips for `RoomSearchBar` derived from actual dataset entities.
 * Excludes temporary event Check-in unless `eventOverlayActive` is true.
 */
export function buildQuickFilterOptions(
  dataset: SpatialFloorDataset,
  options: { readonly eventOverlayActive?: boolean; readonly activeEventOverlayId?: string | null } = {},
): QuickFilterOption[] {
  const filters: QuickFilterOption[] = [];

  const libraryRoom = dataset.rooms.find(
    (r) => r.kind === 'coded_room' && r.category === 'library',
  );
  if (libraryRoom) {
    filters.push({
      id: 'qf-library',
      label: 'Thư viện',
      query: libraryRoom.roomCode ?? 'Thư viện',
      category: 'library',
      targetId: libraryRoom.id,
    });
  }

  const groupA05 = dataset.logicalGroups.find((g) => g.groupCode === 'A05');
  if (groupA05) {
    filters.push({
      id: 'qf-hall-a05',
      label: 'Hội trường A05',
      query: groupA05.groupCode,
      category: 'hall',
      targetId: groupA05.id,
    });
  }

  const findPermPoi = (category: PointOfInterest['category']) =>
    dataset.pois.find((p) => p.isPermanent && p.category === category);

  const multimediaPoi = findPermPoi('multimedia_lab');
  if (multimediaPoi) {
    filters.push({
      id: 'qf-multimedia-lab',
      label: 'Multimedia Lab',
      query: 'Multimedia Lab',
      category: 'multimedia_lab',
      targetId: multimediaPoi.id,
    });
  }

  const canteenPoi = findPermPoi('canteen');
  if (canteenPoi) {
    filters.push({
      id: 'qf-canteen',
      label: 'Căn tin',
      query: 'Căn tin',
      category: 'canteen',
      targetId: canteenPoi.id,
    });
  }

  const hasRestrooms = dataset.pois.some((p) => p.isPermanent && p.category === 'restroom');
  if (hasRestrooms) {
    filters.push({
      id: 'qf-restrooms',
      label: 'Nhà vệ sinh',
      query: 'Nhà vệ sinh',
      category: 'restroom',
    });
  }

  const elevatorPoi = findPermPoi('elevator');
  if (elevatorPoi) {
    filters.push({
      id: 'qf-elevator',
      label: 'Thang máy',
      query: 'Thang máy',
      category: 'elevator',
      targetId: elevatorPoi.id,
    });
  }

  const openSpacePoi = findPermPoi('open_space');
  if (openSpacePoi) {
    filters.push({
      id: 'qf-open-space',
      label: 'Không gian mở',
      query: 'Không gian mở',
      category: 'open_space',
      targetId: openSpacePoi.id,
    });
  }

  const entrancePoi = findPermPoi('entrance') ?? findPermPoi('parking_entrance');
  if (entrancePoi) {
    filters.push({
      id: 'qf-parking-4mf',
      label: 'Bãi xe 4MF',
      query: '4MF',
      category: 'entrance',
      targetId: entrancePoi.id,
    });
  }

  if (options.eventOverlayActive) {
    const checkinPoi = dataset.pois.find(
      (p) =>
        !p.isPermanent &&
        p.category === 'event_checkin' &&
        (!options.activeEventOverlayId || p.eventOverlayId === options.activeEventOverlayId),
    );
    if (checkinPoi) {
      filters.push({
        id: 'qf-event-checkin',
        label: 'Check-in sự kiện',
        query: 'Check-in',
        category: 'unspecified',
        targetId: checkinPoi.id,
      });
    }
  }

  return filters;
}

function hasWalkableNavNode(dataset: SpatialFloorDataset, roomIds: readonly string[], poiNavNodeId?: string): boolean {
  const walkableNodes = new Set<string>();
  for (const edge of dataset.navigation.edges) {
    if (edge.traversableByDefault && edge.verificationStatus !== 'unverified') {
      walkableNodes.add(edge.fromNodeId);
      walkableNodes.add(edge.toNodeId);
    }
  }

  if (poiNavNodeId && walkableNodes.has(poiNavNodeId)) {
    const node = dataset.navigation.nodes.find((n) => n.id === poiNavNodeId);
    if (node && node.accessStatus !== 'restricted' && node.verificationStatus !== 'unverified') {
      return true;
    }
  }

  const roomIdSet = new Set(roomIds);
  return dataset.navigation.nodes.some(
    (n) =>
      n.roomId !== undefined &&
      roomIdSet.has(n.roomId) &&
      n.accessStatus !== 'restricted' &&
      n.verificationStatus !== 'unverified' &&
      walkableNodes.has(n.id),
  );
}

/**
 * Builds a pure, anti-fabrication `RoomDetailViewModel` for any room ID, logical group ID,
 * or POI ID in the dataset (unifying `keangnam-f04-poi-library` -> `keangnam-f04-e01`).
 */
export function buildRoomDetailViewModel(
  dataset: SpatialFloorDataset,
  entityId: string,
  options: BuildRoomDetailOptions = {},
): RoomDetailViewModel | null {
  const trimmed = entityId.trim();
  if (!trimmed) return null;

  const zoneMap = getZoneMap(dataset);
  const overlay = resolveActiveOverlay(dataset, options);
  const floorLabel = `${dataset.floor.labelVi} · ${dataset.building.nameVi}`;

  // 1. Check LogicalRoomGroup first (e.g. keangnam-f04-group-a05)
  const group = dataset.logicalGroups.find((g) => g.id === trimmed);
  if (group) {
    const members: SpatialRoom[] = group.memberRoomIds
      .map((rid) => dataset.rooms.find((r) => r.id === rid))
      .filter((r): r is SpatialRoom => Boolean(r));
    const memberRefs: RoomMemberRef[] = members.map((m) => ({
      id: m.id,
      code: m.roomCode ?? m.id,
      label: m.nameVi ?? `Phòng ${m.roomCode ?? m.id}`,
    }));

    const category: RoomCategory = members[0]?.category ?? 'hall';
    const notes: string[] = [];
    if (group.notes) notes.push(group.notes);

    const uncertainties: string[] = [];
    if (!group.partitionMechanicsVerified) {
      uncertainties.push(
        'Cơ cấu vách ngăn giữa các phòng thành phần (A05-1 và A05-2) chưa được xác minh thực địa.',
      );
    }

    return {
      id: group.id,
      code: group.groupCode,
      titleVi: group.nameVi,
      titleEn: group.nameEn,
      zoneLabel: formatShortZoneLabel(zoneMap.get(group.zoneId), group.zoneId),
      floorLabel,
      category,
      categoryLabel: CATEGORY_LABELS_VI[category],
      verificationStatus: group.verificationStatus,
      accessStatus: members[0]?.accessStatus ?? 'unknown',
      aliases: group.aliases,
      notes: notes.length > 0 ? notes : undefined,
      uncertainties: uncertainties.length > 0 ? uncertainties : undefined,
      isLogicalGroup: true,
      memberRooms: memberRefs,
      eventRole: resolveEventRoleForRoomOrPoi(overlay, null, null, group.memberRoomIds),
      routable: hasWalkableNavNode(dataset, group.memberRoomIds),
    };
  }

  // 2. Check POI (if linked to a coded_room like Library -> E01, redirect to canonical coded_room!)
  const poi = dataset.pois.find((p) => p.id === trimmed);
  if (poi) {
    if (!poi.isPermanent && !options.eventOverlayActive) {
      return null;
    }

    const linkedPrimaryRoom = poi.linkedRoomId
      ? dataset.rooms.find((r) => r.id === poi.linkedRoomId)
      : undefined;

    if (linkedPrimaryRoom && linkedPrimaryRoom.kind === 'coded_room') {
      return buildRoomDetailViewModel(dataset, linkedPrimaryRoom.id, options);
    }

    const linkedRoomIds = [
      ...(poi.linkedRoomId ? [poi.linkedRoomId] : []),
      ...(poi.linkedRoomIds ?? []),
    ];
    const category = mapPoiCategoryToRoomCategory(poi.category);
    const notes: string[] = [];
    if (poi.notes) notes.push(poi.notes);
    if (!poi.isPermanent) {
      notes.push('Vị trí tạm thời chỉ hiển thị trong chế độ lớp sự kiện.');
    }

    const uncertainties: string[] = [];
    if (poi.verificationStatus === 'image-derived') {
      uncertainties.push('Vị trí được số hóa từ sơ đồ gốc, cần đối chiếu biển chỉ dẫn thực địa.');
    }
    if (!dataset.floor.hasMetricScale) {
      uncertainties.push('Sơ đồ chưa có tỷ lệ mét kỹ thuật và chưa xác minh lối đi tiếp cận xe lăn.');
    }

    return {
      id: poi.id,
      code: null,
      titleVi: poi.nameVi,
      titleEn: poi.nameEn,
      zoneLabel: formatShortZoneLabel(zoneMap.get(poi.zoneId), poi.zoneId),
      floorLabel,
      category,
      categoryLabel: CATEGORY_LABELS_VI[category],
      verificationStatus: poi.verificationStatus,
      accessStatus: poi.accessStatus,
      aliases: poi.aliases,
      notes: notes.length > 0 ? notes : undefined,
      uncertainties: uncertainties.length > 0 ? uncertainties : undefined,
      isLogicalGroup: false,
      eventRole: resolveEventRoleForRoomOrPoi(overlay, poi.linkedRoomId ?? null, poi.id),
      routable: hasWalkableNavNode(dataset, linkedRoomIds, poi.navNodeId),
    };
  }

  // 3. Check SpatialRoom (coded_room, functional_space, unmapped_area, building_core)
  const room = dataset.rooms.find((r) => r.id === trimmed);
  if (!room) return null;

  const linkedPoi = room.linkedPoiId
    ? dataset.pois.find((p) => p.id === room.linkedPoiId)
    : undefined;
  const parentGroup = room.logicalGroupId
    ? dataset.logicalGroups.find((g) => g.id === room.logicalGroupId)
    : undefined;

  const notes: string[] = [];
  if (room.notes) notes.push(room.notes);

  const uncertainties: string[] = [];
  if (room.kind === 'unmapped_area') {
    uncertainties.push('Khu vực chưa có mã phòng xác minh trên sơ đồ gốc; không hỗ trợ dẫn đường vào bên trong.');
  } else if (room.kind === 'building_core' || room.accessStatus === 'restricted') {
    uncertainties.push('Lõi cứng / khu vực kỹ thuật hạn chế tiếp cận; không hỗ trợ dẫn đường đi xuyên qua.');
  } else {
    if (room.verificationStatus === 'image-derived') {
      uncertainties.push('Vị trí và cửa phòng được trích xuất từ sơ đồ mặt bằng gốc, cần đối chiếu thực địa.');
    }
    if (parentGroup && !parentGroup.partitionMechanicsVerified) {
      uncertainties.push(
        `Thuộc cụm ${parentGroup.nameVi}; cơ cấu vách ngăn giữa các khoang chưa được xác minh thực địa.`,
      );
    }
  }

  const memberRefs: RoomMemberRef[] | undefined = parentGroup
    ? parentGroup.memberRoomIds
        .map((rid) => dataset.rooms.find((r) => r.id === rid))
        .filter((r): r is SpatialRoom => Boolean(r))
        .map((m) => ({
          id: m.id,
          code: m.roomCode ?? m.id,
          label: m.nameVi ?? `Phòng ${m.roomCode ?? m.id}`,
        }))
    : undefined;

  const isRoutable =
    room.kind !== 'unmapped_area' &&
    room.kind !== 'building_core' &&
    room.accessStatus !== 'restricted' &&
    room.verificationStatus !== 'unverified' &&
    !(room.kind !== 'coded_room' && room.accessStatus === 'unknown') &&
    hasWalkableNavNode(dataset, [room.id], linkedPoi?.navNodeId);

  return {
    id: room.id,
    code: room.roomCode,
    titleVi: room.nameVi ?? (room.roomCode ? `Phòng ${room.roomCode}` : room.id),
    titleEn: room.nameEn,
    zoneLabel: formatShortZoneLabel(zoneMap.get(room.zoneId), room.zoneId),
    floorLabel,
    category: room.category,
    categoryLabel: CATEGORY_LABELS_VI[room.category],
    verificationStatus: room.verificationStatus,
    accessStatus: room.accessStatus,
    aliases: room.aliases.length > 0 ? room.aliases : undefined,
    notes: notes.length > 0 ? notes : undefined,
    uncertainties: uncertainties.length > 0 ? uncertainties : undefined,
    isLogicalGroup: false,
    memberRooms: memberRefs,
    eventRole: resolveEventRoleForRoomOrPoi(overlay, room.id, linkedPoi?.id ?? null),
    routable: isRoutable,
  };
}

export { buildRoomDetailViewModel as toRoomDetailViewModel };
