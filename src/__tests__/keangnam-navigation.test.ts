import { describe, expect, it } from 'vitest';
import {
  KEANGNAM_FLOOR_04,
  KEANGNAM_FLOOR_04_DATASET,
  KEANGNAM_FLOOR_04_NAVIGATION,
  KEANGNAM_FLOOR_04_POIS,
  KEANGNAM_FLOOR_04_ROOMS,
} from '../features/campus-map/campuses/keangnam';
import {
  buildQuickFilterOptions,
  buildRoomDetailViewModel,
  buildSearchEmptyStateHint,
  buildSearchResultGroups,
  classifyRelativeTurn,
  computeIndoorRoute,
  EVENT_OVERLAY_REQUIRED_SEARCH_NOTICE_VI,
  executeSpatialSearch,
  EXPECTED_KEANGNAM_F04_ALL_CODED_ROOMS,
  extractRoomCodeCandidate,
  FORBIDDEN_ZONE_C_ODD_CODES,
  getSearchEmptyStateNotice,
  isForbiddenZoneCOddCodeQuery,
  listRoutableEndpoints,
  NON_EXISTENT_KEANGNAM_ROOM_CODE_NOTICE_VI,
  NO_LIVE_GPS_NOTICE_VI,
  normalizeCompactCode,
  normalizeSearchText,
  REFERENCE_ROUTE_WARNING_TEXT,
  resolveCanonicalSearchEntity,
  resolveNavigationEndpoint,
  sanitizeInstructionCompassText,
  searchSpatialDataset,
  toRouteViewModel,
  validateNavigationGraphSafety,
  validatePathSafety,
  type NavigationNode,
  type SpatialFloorDataset,
} from '../features/campus-map/core';
import {
  buildKeangnamMapHref,
  buildKeangnamMapSearchParams,
  focusMapLocation,
  getCampusPOIs,
  getIndoorRoute,
  getRoomDetails,
  normalizeCampusId,
  normalizeKeangnamFloorId,
  parseKeangnamMapSearchParams,
  resolveLocalWayfindingPayload,
  resolveUaiMapIntent,
  searchCampusRoom,
  toWayfindingRoutePayload,
} from '../features/campus-map/integrations/uai';

/**
 * Unicode-aware forbidden compass word detector (matches Vietnamese & English cardinal words
 * without false-matching compound proper names like "Keangnam").
 */
const FORBIDDEN_COMPASS_REGEX =
  /(?<![\p{L}\p{N}])(?:bắc|nam|đông|tây|north|south|east|west|northeast|northwest|southeast|southwest)(?![\p{L}\p{N}])/iu;

/**
 * Detects fabricated metric distances or walking-time claims in indoor instructions.
 */
const FORBIDDEN_METRIC_OR_TIME_REGEX =
  /(?:\b\d+(?:[.,]\d+)?\s*(?:m|mét|meter|meters|km|phút|giây|min|mins|sec|secs)\b|walking time|thời gian đi bộ)/iu;

const VALID_STEP_DIRECTIONS = new Set(['start', 'straight', 'left', 'right', 'arrive']);

function cloneDataset(): SpatialFloorDataset {
  return structuredClone(KEANGNAM_FLOOR_04_DATASET);
}

function assertHonestCompassAndMetricFreeInstructions(
  texts: readonly string[],
  contextLabel: string,
): void {
  for (const text of texts) {
    expect(
      FORBIDDEN_COMPASS_REGEX.test(text),
      `Compass bearing leaked in ${contextLabel}: "${text}"`,
    ).toBe(false);
    expect(
      FORBIDDEN_METRIC_OR_TIME_REGEX.test(text),
      `Fabricated metric/time text leaked in ${contextLabel}: "${text}"`,
    ).toBe(false);
  }
}

describe('Keangnam Level 04 Search Engine & View-Model Adapters (core/search)', () => {
  it('normalizes Vietnamese diacritics (including đ/Đ), compact room codes, and room-code candidates', () => {
    expect(normalizeSearchText('Hội trường A05 – Tầng 4')).toBe('hoi truong a05 tang 4');
    expect(normalizeSearchText('Phòng Lab Đa phương tiện')).toBe('phong lab da phuong tien');
    expect(normalizeCompactCode('A05-1')).toBe('a051');
    expect(normalizeCompactCode('B12-A')).toBe('b12a');
    expect(extractRoomCodeCandidate('Phòng C07')).toBe('C07');
    expect(extractRoomCodeCandidate('Room C25')).toBe('C25');
    expect(extractRoomCodeCandidate('Thư viện')).toBeNull();
    expect(isForbiddenZoneCOddCodeQuery('C07')).toBe(true);
    expect(isForbiddenZoneCOddCodeQuery('Phòng C19')).toBe(true);
    expect(isForbiddenZoneCOddCodeQuery('C08')).toBe(false);
  });

  it('indexes and finds all 59 verified coded rooms (A01..E01) by code and VI/EN diacritic-insensitive aliases', () => {
    expect(EXPECTED_KEANGNAM_F04_ALL_CODED_ROOMS).toHaveLength(59);

    for (const code of EXPECTED_KEANGNAM_F04_ALL_CODED_ROOMS) {
      const variants = [
        code,
        code.toLowerCase(),
        `Phòng ${code}`,
        `Phong ${code.toLowerCase()}`,
        `Room ${code}`,
      ];

      for (const query of variants) {
        const hits = searchSpatialDataset(KEANGNAM_FLOOR_04_DATASET, query);
        expect(hits.length, `Expected search hit for "${query}"`).toBeGreaterThan(0);
        expect(hits[0].code, `Expected "${code}" as top hit for "${query}"`).toBe(code);
        expect(hits[0].entityType).toBe('room');
      }
    }
  });

  it('accurately indexes anomalous positions A11 and B12A across separator variants', () => {
    const a11Room = KEANGNAM_FLOOR_04_ROOMS.find((r) => r.roomCode === 'A11')!;
    const b12aRoom = KEANGNAM_FLOOR_04_ROOMS.find((r) => r.roomCode === 'B12A')!;
    const a10Room = KEANGNAM_FLOOR_04_ROOMS.find((r) => r.roomCode === 'A10')!;
    const b12Room = KEANGNAM_FLOOR_04_ROOMS.find((r) => r.roomCode === 'B12')!;

    const a11Hit = searchSpatialDataset(KEANGNAM_FLOOR_04_DATASET, 'A11')[0];
    expect(a11Hit.id).toBe('keangnam-f04-a11');
    expect(a11Hit.zoneId).toBe('zone-a');
    expect(a11Hit.focusPoint).toEqual(a11Room.labelPosition);
    expect(a11Hit.focusPoint.x).toBeLessThan(a10Room.labelPosition.x);

    for (const q of ['B12A', 'b12a', 'B12-A', 'b12 a', 'Phòng B12A']) {
      const hit = searchSpatialDataset(KEANGNAM_FLOOR_04_DATASET, q)[0];
      expect(hit.id).toBe('keangnam-f04-b12a');
      expect(hit.code).toBe('B12A');
      expect(hit.zoneId).toBe('zone-b');
      expect(hit.focusPoint).toEqual(b12aRoom.labelPosition);
      expect(hit.focusPoint.x).toBeGreaterThan(b12Room.labelPosition.x);
    }

    // Searching "B12" ranks B12 above B12A
    const b12Hits = searchSpatialDataset(KEANGNAM_FLOOR_04_DATASET, 'B12');
    expect(b12Hits[0].code).toBe('B12');
    expect(b12Hits.some((h) => h.code === 'B12A')).toBe(true);
  });

  it('resolves A05 / Hội trường A05 / Hall A05 to logical group keangnam-f04-group-a05 with selectable A05-1 & A05-2 sub-items', () => {
    for (const q of ['A05', 'a05', 'Hội trường A05', 'Hoi truong A05', 'Hall A05']) {
      const hits = searchSpatialDataset(KEANGNAM_FLOOR_04_DATASET, q);
      expect(hits.length).toBeGreaterThan(0);
      expect(hits[0].id).toBe('keangnam-f04-group-a05');
      expect(hits[0].entityType).toBe('group');
      expect(hits[0].highlightedRoomIds).toEqual(['keangnam-f04-a05-1', 'keangnam-f04-a05-2']);
      expect(hits[0].memberRooms?.map((m) => m.code)).toEqual(['A05-1', 'A05-2']);

      // View-model adapter groups A05 cleanly with selectable subItems and folds duplicate standalone member rows
      const groups = buildSearchResultGroups(KEANGNAM_FLOOR_04_DATASET, q);
      const groupSection = groups.find((g) => g.id === 'groups');
      expect(groupSection).toBeDefined();
      const a05Item = groupSection!.items.find((i) => i.id === 'keangnam-f04-group-a05');
      expect(a05Item).toBeDefined();
      expect(a05Item!.subItems?.map((s) => s.code)).toEqual(['A05-1', 'A05-2']);
      const roomSection = groups.find((g) => g.id === 'rooms');
      expect(roomSection?.items.some((i) => i.id === 'keangnam-f04-a05-1')).toBeFalsy();
      expect(roomSection?.items.some((i) => i.id === 'keangnam-f04-a05-2')).toBeFalsy();
    }

    // Explicitly searching A05-1 or A05-2 keeps the exact room visible at #1 (NOT hidden by group folding)
    for (const [q, expectedId] of [
      ['A05-1', 'keangnam-f04-a05-1'],
      ['a05.1', 'keangnam-f04-a05-1'],
      ['A05 2', 'keangnam-f04-a05-2'],
      ['A05-2', 'keangnam-f04-a05-2'],
    ] as const) {
      const hits = searchSpatialDataset(KEANGNAM_FLOOR_04_DATASET, q);
      expect(hits[0].id).toBe(expectedId);
      const groups = buildSearchResultGroups(KEANGNAM_FLOOR_04_DATASET, q);
      const allItemIds = groups.flatMap((g) => g.items.map((i) => i.id));
      expect(allItemIds).toContain(expectedId);
    }

    // RoomDetailViewModel for A05 group reflects unverified partition mechanics honestly
    const a05Detail = buildRoomDetailViewModel(KEANGNAM_FLOOR_04_DATASET, 'keangnam-f04-group-a05');
    expect(a05Detail).not.toBeNull();
    expect(a05Detail!.isLogicalGroup).toBe(true);
    expect(a05Detail!.memberRooms?.map((m) => m.code)).toEqual(['A05-1', 'A05-2']);
    expect(a05Detail!.routable).toBe(true);
    expect(a05Detail!.uncertainties?.some((u) => u.includes('vách ngăn'))).toBe(true);
  });

  it('rejects all non-existent Zone C odd codes (C07..C25) without fuzzy-matching and emits exact empty-state notice', () => {
    expect(FORBIDDEN_ZONE_C_ODD_CODES).toEqual([
      'C07',
      'C09',
      'C11',
      'C13',
      'C15',
      'C17',
      'C19',
      'C21',
      'C23',
      'C25',
    ]);

    for (const oddCode of FORBIDDEN_ZONE_C_ODD_CODES) {
      for (const variant of [oddCode, oddCode.toLowerCase(), `Phòng ${oddCode}`, `Room ${oddCode}`]) {
        expect(searchSpatialDataset(KEANGNAM_FLOOR_04_DATASET, variant)).toEqual([]);
        expect(buildSearchResultGroups(KEANGNAM_FLOOR_04_DATASET, variant)).toEqual([]);
        expect(getSearchEmptyStateNotice(KEANGNAM_FLOOR_04_DATASET, variant)).toBe(
          NON_EXISTENT_KEANGNAM_ROOM_CODE_NOTICE_VI,
        );
        expect(buildSearchEmptyStateHint(KEANGNAM_FLOOR_04_DATASET, variant)).toBe(
          'Mã phòng không tồn tại trên sơ đồ Tầng 4 Keangnam',
        );

        const executed = executeSpatialSearch(KEANGNAM_FLOOR_04_DATASET, variant);
        expect(executed.hits).toEqual([]);
        expect(executed.isNonExistentRoomCode).toBe(true);
        expect(executed.emptyStateNotice).toBe('Mã phòng không tồn tại trên sơ đồ Tầng 4 Keangnam');
      }
    }

    // Other non-existent codes also return empty + honest notice
    for (const invalidCode of ['A12', 'B13', 'D11', 'E09', 'F01']) {
      expect(searchSpatialDataset(KEANGNAM_FLOOR_04_DATASET, invalidCode)).toEqual([]);
      expect(getSearchEmptyStateNotice(KEANGNAM_FLOOR_04_DATASET, invalidCode)).toBe(
        NON_EXISTENT_KEANGNAM_ROOM_CODE_NOTICE_VI,
      );
    }
  });

  it('unifies E01 and Library POI into a single canonical entity without duplicates', () => {
    for (const q of ['E01', 'Thư viện', 'Thu vien', 'Library', 'Thư viện Keangnam']) {
      const hits = searchSpatialDataset(KEANGNAM_FLOOR_04_DATASET, q);
      expect(hits.length).toBeGreaterThan(0);
      expect(hits[0].id).toBe('keangnam-f04-e01');
      expect(hits[0].code).toBe('E01');
      expect(hits[0].linkedPoiId).toBe('keangnam-f04-poi-library');
      // Must never emit a separate duplicate POI hit for keangnam-f04-poi-library
      expect(hits.filter((h) => h.id === 'keangnam-f04-poi-library')).toHaveLength(0);
    }

    const canonicalFromPoi = resolveCanonicalSearchEntity(
      KEANGNAM_FLOOR_04_DATASET,
      'keangnam-f04-poi-library',
    );
    expect(canonicalFromPoi?.id).toBe('keangnam-f04-e01');

    const detailFromPoi = buildRoomDetailViewModel(
      KEANGNAM_FLOOR_04_DATASET,
      'keangnam-f04-poi-library',
    );
    expect(detailFromPoi?.id).toBe('keangnam-f04-e01');
    expect(detailFromPoi?.code).toBe('E01');
  });

  it('searches all 8 permanent POIs by default and strictly gates temporary Check-in behind eventOverlayActive', () => {
    const permanentQueries: readonly [string, string][] = [
      ['Thang máy', 'keangnam-f04-poi-elevator-c'],
      ['Elevator', 'keangnam-f04-poi-elevator-c'],
      ['Nhà vệ sinh Khu C', 'keangnam-f04-poi-restrooms-c'],
      ['WC A-B', 'keangnam-f04-poi-restrooms-ab'],
      ['Căn tin', 'keangnam-f04-poi-canteen'],
      ['Cang tin', 'keangnam-f04-poi-canteen'],
      ['Canteen', 'keangnam-f04-poi-canteen'],
      ['Multimedia Lab', 'keangnam-f04-poi-multimedia-lab'],
      ['Phong da phuong tien', 'keangnam-f04-poi-multimedia-lab'],
      ['Thư viện', 'keangnam-f04-e01'],
      ['Không gian mở', 'keangnam-f04-poi-open-space'],
      ['Open Space', 'keangnam-f04-poi-open-space'],
      ['4MF', 'keangnam-f04-poi-parking-4mf'],
      ['Bãi đỗ xe 4MF', 'keangnam-f04-poi-parking-4mf'],
    ];

    for (const [query, expectedId] of permanentQueries) {
      const hits = searchSpatialDataset(KEANGNAM_FLOOR_04_DATASET, query);
      expect(hits.some((h) => h.id === expectedId), `Expected ${expectedId} for "${query}"`).toBe(
        true,
      );
    }

    // Restrooms search returns both Zone C and Zone A-B dual-compartment restroom POIs
    const wcHits = searchSpatialDataset(KEANGNAM_FLOOR_04_DATASET, 'WC');
    expect(wcHits.map((h) => h.id)).toContain('keangnam-f04-poi-restrooms-c');
    expect(wcHits.map((h) => h.id)).toContain('keangnam-f04-poi-restrooms-ab');
    const restroomsAbHit = wcHits.find((h) => h.id === 'keangnam-f04-poi-restrooms-ab')!;
    expect(restroomsAbHit.highlightedRoomIds).toEqual([
      'keangnam-f04-space-restrooms-ab-w',
      'keangnam-f04-space-restrooms-ab-e',
    ]);

    // Default everyday mode: Check-in MUST be hidden from search, quick filters, and details
    for (const q of ['Check-in', 'checkin', 'Quầy check-in', 'AsiaCALL']) {
      expect(searchSpatialDataset(KEANGNAM_FLOOR_04_DATASET, q)).toEqual([]);
      expect(getSearchEmptyStateNotice(KEANGNAM_FLOOR_04_DATASET, q)).toBe(
        EVENT_OVERLAY_REQUIRED_SEARCH_NOTICE_VI,
      );
    }
    const defaultFilters = buildQuickFilterOptions(KEANGNAM_FLOOR_04_DATASET);
    expect(defaultFilters.some((f) => f.targetId === 'keangnam-f04-event-asiacall2026-checkin')).toBe(
      false,
    );
    expect(
      buildRoomDetailViewModel(
        KEANGNAM_FLOOR_04_DATASET,
        'keangnam-f04-event-asiacall2026-checkin',
        { eventOverlayActive: false },
      ),
    ).toBeNull();

    // Event overlay active: Check-in becomes searchable, filterable, and inspectable with event role
    const eventHits = searchSpatialDataset(KEANGNAM_FLOOR_04_DATASET, 'Check-in', {
      eventOverlayActive: true,
    });
    expect(eventHits).toHaveLength(1);
    expect(eventHits[0].id).toBe('keangnam-f04-event-asiacall2026-checkin');
    expect(eventHits[0].eventOnly).toBe(true);

    const eventFilters = buildQuickFilterOptions(KEANGNAM_FLOOR_04_DATASET, {
      eventOverlayActive: true,
    });
    expect(eventFilters.some((f) => f.targetId === 'keangnam-f04-event-asiacall2026-checkin')).toBe(
      true,
    );

    const checkinVm = buildRoomDetailViewModel(
      KEANGNAM_FLOOR_04_DATASET,
      'keangnam-f04-event-asiacall2026-checkin',
      { eventOverlayActive: true },
    );
    expect(checkinVm?.eventRole?.roleKind).toBe('checkin');

    // AsiaCALL event role adapter maps plenary_and_parallel cleanly onto A05-1, A05-2, and group A05
    const a05EventVm = buildRoomDetailViewModel(
      KEANGNAM_FLOOR_04_DATASET,
      'keangnam-f04-group-a05',
      { eventOverlayActive: true },
    );
    expect(a05EventVm?.eventRole?.roleKind).toBe('plenary');
    expect(a05EventVm?.eventRole?.label).toContain('Toàn thể & Song song');

    const canteenEventVm = buildRoomDetailViewModel(
      KEANGNAM_FLOOR_04_DATASET,
      'keangnam-f04-poi-canteen',
      { eventOverlayActive: true },
    );
    expect(canteenEventVm?.eventRole?.roleKind).toBe('catering');

    // Unmapped areas and building cores must NEVER appear in search results
    for (const forbiddenQuery of ['PS/EPS/TPS', 'Giếng thang cuốn', 'Lõi cứng', 'chưa xác định']) {
      expect(searchSpatialDataset(KEANGNAM_FLOOR_04_DATASET, forbiddenQuery)).toEqual([]);
    }
  });
});

describe('Keangnam Level 04 Navigation Graph Safety & Deterministic A* Routing (core/navigation)', () => {
  it('validates all 248 navigation nodes and 257 edges in KEANGNAM_FLOOR_04_NAVIGATION with zero safety violations', () => {
    const report = validateNavigationGraphSafety(KEANGNAM_FLOOR_04_DATASET);
    expect(report.nodeCount).toBe(248);
    expect(report.edgeCount).toBe(257);
    expect(report.traversableEdgeCount).toBe(257);
    expect(report.violations).toEqual([]);
    expect(report.safe).toBe(true);
  });

  it('exposes canonical default ingress anchors (Elevator C and 4MF Car Park) and routable logical group A05', () => {
    expect(KEANGNAM_FLOOR_04.defaultIngressPoiIds).toEqual([
      'keangnam-f04-poi-elevator-c',
      'keangnam-f04-poi-parking-4mf',
    ]);

    const endpoints = listRoutableEndpoints(KEANGNAM_FLOOR_04_DATASET);
    const suggestedStarts = endpoints.filter((e) => e.isSuggestedStart);
    expect(suggestedStarts.map((s) => s.id)).toEqual([
      'keangnam-f04-poi-elevator-c',
      'keangnam-f04-poi-parking-4mf',
    ]);

    // Logical group A05 is selectable in RoutePanel endpoints
    expect(endpoints.some((e) => e.id === 'keangnam-f04-group-a05')).toBe(true);

    // Neither unmapped areas, building cores, nor inactive event Check-in are listed
    const endpointIds = new Set(endpoints.map((e) => e.id));
    expect(endpointIds.has('keangnam-f04-event-asiacall2026-checkin')).toBe(false);
    for (const room of KEANGNAM_FLOOR_04_ROOMS) {
      if (room.kind === 'unmapped_area' || room.kind === 'building_core') {
        expect(endpointIds.has(room.id)).toBe(false);
      }
    }

    // Both canonical POI ID and linked room ID for 4MF entrance resolve to the same anchor
    const poi4mf = resolveNavigationEndpoint(
      KEANGNAM_FLOOR_04_DATASET,
      'keangnam-f04-poi-parking-4mf',
    );
    const room4mf = resolveNavigationEndpoint(
      KEANGNAM_FLOOR_04_DATASET,
      'keangnam-f04-entrance-4mf',
    );
    expect(poi4mf.ok && room4mf.ok).toBe(true);
    if (poi4mf.ok && room4mf.ok) {
      expect(poi4mf.endpoint.candidateNodeIds).toEqual(room4mf.endpoint.candidateNodeIds);
    }
  });

  it('routes deterministically from both default ingresses to all 59 coded rooms, A05, and all permanent POIs with zero wall/core/unmapped violations, zero meters, and zero compass bearings', () => {
    const nodeById = new Map<string, NavigationNode>(
      KEANGNAM_FLOOR_04_NAVIGATION.nodes.map((n) => [n.id, n]),
    );
    const blockedRoomIds = new Set(
      KEANGNAM_FLOOR_04_ROOMS.filter(
        (r) =>
          r.kind === 'unmapped_area' ||
          r.kind === 'building_core' ||
          r.accessStatus === 'restricted' ||
          r.verificationStatus === 'unverified',
      ).map((r) => r.id),
    );

    const startIds = [
      'keangnam-f04-poi-elevator-c',
      'keangnam-f04-poi-parking-4mf',
    ];
    const targetIds = [
      ...KEANGNAM_FLOOR_04_ROOMS.filter((r) => r.kind === 'coded_room').map((r) => r.id),
      'keangnam-f04-group-a05',
      ...KEANGNAM_FLOOR_04_POIS.filter((p) => p.isPermanent).map((p) => p.id),
    ];

    for (const startId of startIds) {
      for (const targetId of targetIds) {
        const res = computeIndoorRoute(KEANGNAM_FLOOR_04_DATASET, startId, targetId);
        expect(res.ok, `Route failed for ${startId} -> ${targetId}`).toBe(true);
        if (!res.ok) continue;

        const pathNodes = (res.route.nodeIds ?? []).map((nid) => nodeById.get(nid)!);
        expect(pathNodes.length).toBeGreaterThanOrEqual(1);

        // Zero transit through forbidden nodes
        for (const node of pathNodes) {
          expect(node.accessStatus).not.toBe('restricted');
          expect(node.verificationStatus).not.toBe('unverified');
          if (node.roomId) {
            expect(blockedRoomIds.has(node.roomId)).toBe(false);
          }
        }

        // Strict geometric post-validation: zero wall crossing, zero column hit, zero classroom cutting, zero unmapped/core transit
        const allowedRoomIds = new Set<string>([
          ...res.origin.ownedRoomIds,
          ...res.destination.ownedRoomIds,
        ]);
        const safety = validatePathSafety(KEANGNAM_FLOOR_04_DATASET, pathNodes, allowedRoomIds);
        expect(
          safety.violations,
          `Safety violation on ${startId} -> ${targetId}`,
        ).toEqual([]);
        expect(safety.safe).toBe(true);

        // Anti-fabrication: NEVER emit metric distances when hasMetricScale === false
        expect(res.route.distanceMeters).toBeUndefined();
        const vm = toRouteViewModel(res, KEANGNAM_FLOOR_04_DATASET);
        expect(vm.status).toBe('available');
        expect(vm.hasVerifiedMetricScale).toBe(false);
        expect(vm.verifiedDistanceMeters).toBeNull();

        // Anti-fabrication: NEVER emit compass bearings or metric/time claims in instructions
        assertHonestCompassAndMetricFreeInstructions(
          res.route.instructions,
          `${startId} -> ${targetId}`,
        );
        assertHonestCompassAndMetricFreeInstructions(
          res.steps.map((s) => s.landmark).filter((l): l is string => Boolean(l)),
          `${startId} -> ${targetId} landmarks`,
        );

        // Step structure & relative directions only
        expect(res.steps.length).toBeGreaterThanOrEqual(1);
        for (const step of res.steps) {
          expect(VALID_STEP_DIRECTIONS.has(step.direction)).toBe(true);
        }
        if (res.steps.length === 1) {
          expect(res.steps[0].direction).toBe('arrive');
        } else {
          expect(res.steps[0].direction).toBe('start');
          expect(res.steps[res.steps.length - 1].direction).toBe('arrive');
        }

        // Image-derived routes MUST carry verificationStatus='image-derived' & REFERENCE_ROUTE_WARNING_TEXT
        if (res.usesImageDerivedSegments) {
          expect(res.route.verificationStatus).toBe('image-derived');
          expect(res.route.warnings).toContain(REFERENCE_ROUTE_WARNING_TEXT);
          expect(vm.usesImageDerivedSegments).toBe(true);
          expect(vm.warnings).toContain(REFERENCE_ROUTE_WARNING_TEXT);
        }
      }
    }
  });

  it('produces identical deterministic routes across repeated calls, optimizes multi-compartment Restrooms AB, and orders Multimedia Lab transit accurately for C26', () => {
    const run1 = computeIndoorRoute(KEANGNAM_FLOOR_04_DATASET, 'A01', 'E08');
    const run2 = computeIndoorRoute(KEANGNAM_FLOOR_04_DATASET, 'A01', 'E08');
    expect(run1.ok && run2.ok).toBe(true);
    if (run1.ok && run2.ok) {
      expect(run1.route.nodeIds).toEqual(run2.route.nodeIds);
      expect(run1.route.edgeIds).toEqual(run2.route.edgeIds);
      expect(run1.totalPlanarCost).toBe(run2.totalPlanarCost);
      expect(run1.route.instructions).toEqual(run2.route.instructions);
    }

    // Cross-zone routes across all 5 zones (A, B, C, D, E)
    const crossZonePairs: readonly [string, string][] = [
      ['A01', 'C26'],
      ['C26', 'A11'],
      ['A11', 'D10'],
      ['B12A', 'C01'],
      ['E01', 'A05'],
      ['C08', 'B02'],
    ];
    const nodeById = new Map(KEANGNAM_FLOOR_04_NAVIGATION.nodes.map((n) => [n.id, n]));
    for (const [from, to] of crossZonePairs) {
      const res = computeIndoorRoute(KEANGNAM_FLOOR_04_DATASET, from, to);
      expect(res.ok, `Expected cross-zone route ${from} -> ${to}`).toBe(true);
      if (!res.ok) continue;
      const nodes = (res.route.nodeIds ?? []).map((id) => nodeById.get(id)!);
      const allowed = new Set([...res.origin.ownedRoomIds, ...res.destination.ownedRoomIds]);
      expect(validatePathSafety(KEANGNAM_FLOOR_04_DATASET, nodes, allowed).safe).toBe(true);
      assertHonestCompassAndMetricFreeInstructions(res.route.instructions, `${from} -> ${to}`);
    }

    // Restrooms AB multi-anchor optimization: picks West compartment from Elevator C and East from 4MF
    const toAbFromElev = computeIndoorRoute(
      KEANGNAM_FLOOR_04_DATASET,
      'keangnam-f04-poi-elevator-c',
      'keangnam-f04-poi-restrooms-ab',
    );
    const toAbFrom4mf = computeIndoorRoute(
      KEANGNAM_FLOOR_04_DATASET,
      'keangnam-f04-poi-parking-4mf',
      'keangnam-f04-poi-restrooms-ab',
    );
    expect(toAbFromElev.ok && toAbFrom4mf.ok).toBe(true);
    if (toAbFromElev.ok && toAbFrom4mf.ok) {
      expect(toAbFromElev.selectedDestinationNodeId).toBe('keangnam-f04-space-restrooms-ab-w-nav-anchor');
      expect(toAbFrom4mf.selectedDestinationNodeId).toBe('keangnam-f04-space-restrooms-ab-e-nav-anchor');
    }

    // C26 arrival vs departure places Multimedia Lab step chronologically
    const intoC26 = computeIndoorRoute(KEANGNAM_FLOOR_04_DATASET, 'keangnam-f04-poi-elevator-c', 'C26');
    expect(intoC26.ok).toBe(true);
    if (intoC26.ok) {
      const mmlabIdx = intoC26.steps.findIndex((s) => s.instruction.includes('Multimedia Lab'));
      expect(mmlabIdx).toBe(intoC26.steps.length - 2); // Right before arrive!
    }

    const outOfC26 = computeIndoorRoute(KEANGNAM_FLOOR_04_DATASET, 'C26', 'E01');
    expect(outOfC26.ok).toBe(true);
    if (outOfC26.ok) {
      const mmlabIdx = outOfC26.steps.findIndex((s) => s.instruction.includes('Multimedia Lab'));
      expect(mmlabIdx).toBe(1); // Right after start departure!
    }
  });

  it('refuses routes to all 5 unmapped areas, all 9 building cores, inactive Check-in, and non-existent rooms with clean unavailable ViewModels', () => {
    const unmappedRooms = KEANGNAM_FLOOR_04_ROOMS.filter((r) => r.kind === 'unmapped_area');
    const coreRooms = KEANGNAM_FLOOR_04_ROOMS.filter((r) => r.kind === 'building_core');
    expect(unmappedRooms).toHaveLength(5);
    expect(coreRooms).toHaveLength(9);

    for (const uRoom of unmappedRooms) {
      const res = computeIndoorRoute(
        KEANGNAM_FLOOR_04_DATASET,
        'keangnam-f04-poi-elevator-c',
        uRoom.id,
      );
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.reasonCode).toBe('UNMAPPED_ENDPOINT');
        const vm = toRouteViewModel(res, KEANGNAM_FLOOR_04_DATASET);
        expect(vm.status).toBe('unavailable');
        expect(vm.unavailableReason).toBeTruthy();
        expect(vm.steps).toEqual([]);
      }
    }

    for (const cRoom of coreRooms) {
      const res = computeIndoorRoute(
        KEANGNAM_FLOOR_04_DATASET,
        'keangnam-f04-poi-elevator-c',
        cRoom.id,
      );
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.reasonCode).toBe('RESTRICTED_ENDPOINT');
        const vm = toRouteViewModel(res, KEANGNAM_FLOOR_04_DATASET);
        expect(vm.status).toBe('unavailable');
        expect(vm.unavailableReason).toBeTruthy();
      }
    }

    // Event Check-in rejected when overlay is OFF, routable when overlay is ON
    const checkinOff = computeIndoorRoute(
      KEANGNAM_FLOOR_04_DATASET,
      'keangnam-f04-poi-elevator-c',
      'keangnam-f04-event-asiacall2026-checkin',
      { eventOverlayActive: false },
    );
    expect(checkinOff.ok).toBe(false);
    if (!checkinOff.ok) {
      expect(checkinOff.reasonCode).toBe('EVENT_OVERLAY_INACTIVE');
    }

    const checkinOn = computeIndoorRoute(
      KEANGNAM_FLOOR_04_DATASET,
      'keangnam-f04-poi-elevator-c',
      'keangnam-f04-event-asiacall2026-checkin',
      { eventOverlayActive: true },
    );
    expect(checkinOn.ok).toBe(true);

    // Non-existent Zone C odd code returns ENDPOINT_NOT_FOUND + unavailable ViewModel
    const missing = computeIndoorRoute(KEANGNAM_FLOOR_04_DATASET, 'keangnam-f04-poi-elevator-c', 'C07');
    expect(missing.ok).toBe(false);
    if (!missing.ok) {
      expect(missing.reasonCode).toBe('ENDPOINT_NOT_FOUND');
      expect(toRouteViewModel(missing, KEANGNAM_FLOOR_04_DATASET).status).toBe('unavailable');
    }

    // Idle ViewModel when computation is null
    const idleVm = toRouteViewModel(null, KEANGNAM_FLOOR_04_DATASET);
    expect(idleVm.status).toBe('idle');
    expect(idleVm.hasVerifiedMetricScale).toBe(false);
    expect(idleVm.verifiedDistanceMeters).toBeNull();
  });

  it('blacklists poisoned wall-piercing edges via post-validation and detects image-derived doors', () => {
    // 1. Inject an ultra-cheap illegal edge directly piercing solid partition wall between D05 and D04
    const poisoned = cloneDataset();
    const d05Anchor = poisoned.navigation.nodes.find(
      (n) => n.roomId === 'keangnam-f04-d05' && n.kind === 'room_anchor',
    )!;
    const d04Anchor = poisoned.navigation.nodes.find(
      (n) => n.roomId === 'keangnam-f04-d04' && n.kind === 'room_anchor',
    )!;
    poisoned.navigation.edges.push({
      id: 'poisoned-wall-shortcut-d05-d04',
      floorId: 'keangnam-floor-04',
      fromNodeId: d05Anchor.id,
      toNodeId: d04Anchor.id,
      planarCost: 1,
      bidirectional: true,
      traversableByDefault: true,
      verificationStatus: 'image-derived',
    });

    const graphReport = validateNavigationGraphSafety(poisoned);
    expect(graphReport.safe).toBe(false);
    expect(
      graphReport.violations.some(
        (v) => v.entityId === 'poisoned-wall-shortcut-d05-d04' && v.kind === 'crosses_blocking_wall',
      ),
    ).toBe(true);

    // computeIndoorRoute MUST reject the cheap poisoned shortcut and route safely via the corridor!
    const safeRoute = computeIndoorRoute(poisoned, 'D05', 'D04');
    expect(safeRoute.ok).toBe(true);
    if (safeRoute.ok) {
      expect(safeRoute.route.edgeIds).not.toContain('poisoned-wall-shortcut-d05-d04');
      expect(safeRoute.totalPlanarCost).toBeGreaterThan(100);
    }

    // 2. If all nodes & edges along a route are confirmed EXCEPT one traversed image-derived door,
    //    usesImageDerivedSegments MUST still be true with REFERENCE_ROUTE_WARNING_TEXT.
    const doorCheckDataset = cloneDataset();
    for (const n of doorCheckDataset.navigation.nodes) n.verificationStatus = 'confirmed';
    for (const e of doorCheckDataset.navigation.edges) e.verificationStatus = 'confirmed';
    for (const d of doorCheckDataset.doors) d.verificationStatus = 'confirmed';
    const d04Door = doorCheckDataset.doors.find((d) => d.roomId === 'keangnam-f04-d04')!;
    d04Door.verificationStatus = 'image-derived';

    const doorRoute = computeIndoorRoute(
      doorCheckDataset,
      'keangnam-f04-poi-elevator-c',
      'keangnam-f04-d04',
    );
    expect(doorRoute.ok).toBe(true);
    if (doorRoute.ok) {
      expect(doorRoute.usesImageDerivedSegments).toBe(true);
      expect(doorRoute.route.verificationStatus).toBe('image-derived');
      expect(doorRoute.route.warnings).toContain(REFERENCE_ROUTE_WARNING_TEXT);
    }
  });

  it('classifies relative turns accurately in top-left canonical coordinates and sanitizes compass text', () => {
    // Facing +X (right): turning +Y (down) = right; turning -Y (up) = left; continuing +X = straight
    expect(classifyRelativeTurn({ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 })).toBe('right');
    expect(classifyRelativeTurn({ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: -100 })).toBe('left');
    expect(classifyRelativeTurn({ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 200, y: 0 })).toBe('straight');

    expect(sanitizeInstructionCompassText('Hành lang Bắc Khu C (phía Đông)', false)).toBe(
      'Hành lang Khu C',
    );
    expect(sanitizeInstructionCompassText('Tòa nhà Keangnam Landmark 72', false)).toBe(
      'Tòa nhà Keangnam Landmark 72',
    );
  });
});

describe('URL Deep-Links, Multi-Campus UAI Spatial Tools, ChatMapBlock & WayfindingRoutePayload (integrations/uai)', () => {
  it('parses and builds Keangnam deep links (?campus=keangnam&floor=4&room=...&mode=...) while preserving Minh Khai ?room=A402 compatibility', () => {
    expect(normalizeCampusId('KEANGNAM')).toBe('keangnam');
    expect(normalizeCampusId('CS3')).toBe('keangnam');
    expect(normalizeCampusId('Landmark 72')).toBe('keangnam');
    expect(normalizeCampusId('MINH_KHAI')).toBe('minh-khai');
    expect(normalizeCampusId('TRUNG_KINH')).toBe('trung-kinh');
    expect(normalizeKeangnamFloorId('4')).toBe('keangnam-floor-04');
    expect(normalizeKeangnamFloorId('keangnam-floor-04')).toBe('keangnam-floor-04');
    expect(normalizeKeangnamFloorId('5')).toBe('5');

    // Short numeric floor=4 normalizes cleanly to canonical keangnam-floor-04
    const parsedKgn = parseKeangnamMapSearchParams(
      '/map?campus=keangnam&floor=4&room=A05&mode=2.5d',
    );
    expect(parsedKgn).toEqual({
      campus: 'keangnam',
      floor: 'keangnam-floor-04',
      room: 'A05',
      mode: '2.5d',
    });

    // Full route + event deep link round-trips
    const builtHref = buildKeangnamMapHref({
      campus: 'keangnam',
      floor: 'keangnam-floor-04',
      from: 'keangnam-f04-poi-elevator-c',
      to: 'keangnam-f04-d04',
      mode: '2d',
      event: 'asiacall-2026',
    });
    expect(builtHref).toContain('campus=keangnam');
    expect(builtHref).toContain('floor=keangnam-floor-04');
    expect(builtHref).toContain('from=keangnam-f04-poi-elevator-c');
    expect(builtHref).toContain('to=keangnam-f04-d04');
    expect(builtHref).toContain('mode=2d');
    expect(builtHref).toContain('event=asiacall-2026');
    expect(parseKeangnamMapSearchParams(builtHref)).toEqual({
      campus: 'keangnam',
      floor: 'keangnam-floor-04',
      from: 'keangnam-f04-poi-elevator-c',
      to: 'keangnam-f04-d04',
      mode: '2d',
      event: 'asiacall-2026',
    });

    // Unmapped floor=5 is NEVER fabricated as floor-04
    const parsedFloor5 = parseKeangnamMapSearchParams('?campus=keangnam&floor=5');
    expect(parsedFloor5.floor).toBe('5');

    // Legacy Minh Khai ?room=A402 link preserves full backwards compatibility
    const parsedMk = parseKeangnamMapSearchParams('?room=A402');
    expect(parsedMk).toEqual({
      campus: 'minh-khai',
      room: 'A402',
      isLegacyMinhKhaiLink: true,
    });
    expect(buildKeangnamMapSearchParams(parsedMk).toString()).toBe('room=A402');
    expect(buildKeangnamMapHref(parsedMk)).toBe('/map?room=A402');
  });

  it('supports multi-campus UAI spatial tools across KEANGNAM/CS3, MINH_KHAI, and TRUNG_KINH without fabrication', () => {
    // 1. KEANGNAM / CS3 search, details, focus, POIs, and route
    const kgnSearch = searchCampusRoom('Thư viện', 'CS3');
    expect(kgnSearch.campusId).toBe('keangnam');
    expect(kgnSearch.campusAvailable).toBe(true);
    expect(kgnSearch.hits[0].id).toBe('keangnam-f04-e01');

    // Non-existent Zone C odd code in searchCampusRoom returns exact notice
    const c15Search = searchCampusRoom('C15', 'keangnam');
    expect(c15Search.hits).toEqual([]);
    expect(c15Search.messageVi).toBe(NON_EXISTENT_KEANGNAM_ROOM_CODE_NOTICE_VI);

    // getCampusPOIs defaults to 8 permanent POIs, accepts floor='4', and exposes 9 with event overlay
    const permPois = getCampusPOIs('KEANGNAM', '4');
    expect(permPois.available).toBe(true);
    expect(permPois.pois).toHaveLength(8);
    expect(permPois.defaultIngressPoiIds).toEqual([
      'keangnam-f04-poi-elevator-c',
      'keangnam-f04-poi-parking-4mf',
    ]);
    const eventPois = getCampusPOIs('KEANGNAM', 'keangnam-floor-04', {
      eventOverlayActive: true,
    });
    expect(eventPois.pois).toHaveLength(9);
    expect(eventPois.pois.some((p) => p.id === 'keangnam-f04-event-asiacall2026-checkin')).toBe(
      true,
    );
    expect(getCampusPOIs('KEANGNAM', '5').available).toBe(false);

    // getRoomDetails & focusMapLocation for A05 logical group
    const a05Details = getRoomDetails('A05', { campusId: 'keangnam' });
    expect(a05Details.found).toBe(true);
    if (a05Details.found) {
      expect(a05Details.id).toBe('keangnam-f04-group-a05');
      expect(a05Details.highlightedRoomIds).toEqual(['keangnam-f04-a05-1', 'keangnam-f04-a05-2']);
    }
    const a05Focus = focusMapLocation('A05', { campusId: 'keangnam' });
    expect(a05Focus.found).toBe(true);
    expect(a05Focus.targetGroupId).toBe('keangnam-f04-group-a05');
    expect(a05Focus.chatMapBlock?.campus_id).toBe('KEANGNAM');

    // getIndoorRoute + toWayfindingRoutePayload for Keangnam
    const kgnRoute = getIndoorRoute('keangnam-f04-poi-elevator-c', 'D04', {
      campusId: 'keangnam',
    });
    expect(kgnRoute.ok).toBe(true);
    if (kgnRoute.ok) {
      expect(kgnRoute.chatMapBlock.campus_id).toBe('KEANGNAM');
      expect(kgnRoute.chatMapBlock.show_route).toBe(true);
      expect(kgnRoute.route.distanceMeters).toBeUndefined();
      expect(kgnRoute.warnings).toContain(REFERENCE_ROUTE_WARNING_TEXT);

      const wfPayload = toWayfindingRoutePayload(kgnRoute, { startAssumed: false });
      expect(wfPayload.status).toBe('ok');
      expect(wfPayload.start_assumed).toBe(false);
      expect(wfPayload.start?.id).toBe('keangnam-f04-poi-elevator-c');
      expect(wfPayload.destination?.id).toBe('keangnam-f04-d04');
      expect(wfPayload.steps.length).toBeGreaterThanOrEqual(2);
      expect(wfPayload.steps[0].kind).toBe('start');
      expect(wfPayload.steps[wfPayload.steps.length - 1].kind).toBe('arrive');
      expect(wfPayload.answer).toContain(REFERENCE_ROUTE_WARNING_TEXT);
      assertHonestCompassAndMetricFreeInstructions(
        [wfPayload.answer, ...wfPayload.steps.map((s) => s.instruction)],
        'Keangnam WayfindingRoutePayload',
      );
    }

    // 2. MINH_KHAI bridge
    const mkSearch = searchCampusRoom('A402', 'MINH_KHAI');
    expect(mkSearch.campusId).toBe('minh-khai');
    expect(mkSearch.hits[0].code).toBe('A402');
    expect(mkSearch.hits[0].href).toBe(`/map?room=${mkSearch.hits[0].id}`);
    expect(parseKeangnamMapSearchParams(mkSearch.hits[0].href)).toEqual({
      campus: 'minh-khai',
      room: mkSearch.hits[0].id,
      isLegacyMinhKhaiLink: true,
    });

    const mkRoute = getIndoorRoute('minh-khai-building-a-entrance', 'A402', {
      campusId: 'MINH_KHAI',
    });
    expect(mkRoute.ok).toBe(true);
    if (mkRoute.ok) {
      expect(mkRoute.chatMapBlock.campus_id).toBe('MINH_KHAI');
      const mkWf = toWayfindingRoutePayload(mkRoute);
      expect(mkWf.status).toBe('ok');
      expect(mkWf.destination?.code).toBe('A402');
    }

    // 3. TRUNG_KINH honest unavailable handling (zero fabricated rooms/routes)
    const tkSearch = searchCampusRoom('A101', 'TRUNG_KINH');
    expect(tkSearch.campusAvailable).toBe(false);
    expect(tkSearch.hits).toEqual([]);
    expect(getCampusPOIs('TRUNG_KINH').available).toBe(false);
    const tkRoute = getIndoorRoute('a', 'b', { campusId: 'TRUNG_KINH' });
    expect(tkRoute.ok).toBe(false);
    const tkWf = toWayfindingRoutePayload(tkRoute);
    expect(tkWf.status).toBe('no_path');
    expect(tkWf.error_code).toBe('CAMPUS_UNAVAILABLE');
  });

  it('resolves natural-language UAI intents across Keangnam, Minh Khai, Trung Kính, and non-map questions', () => {
    // 1. "Phòng A05 ở đâu?" -> Group A05 + both sub-rooms + ChatMapBlock + ambiguous sub-room candidates
    const a05Intent = resolveUaiMapIntent('Phòng A05 ở đâu?');
    expect(a05Intent.matched).toBe(true);
    expect(a05Intent.intent).toBe('locate');
    expect(a05Intent.campusId).toBe('keangnam');
    expect(a05Intent.targetGroupId).toBe('keangnam-f04-group-a05');
    expect(a05Intent.highlightedRoomIds).toEqual(['keangnam-f04-a05-1', 'keangnam-f04-a05-2']);
    expect(a05Intent.chatMapBlock?.campus_id).toBe('KEANGNAM');
    expect(a05Intent.wayfindingPayload.status).toBe('ambiguous');
    expect(a05Intent.wayfindingPayload.candidates.map((c) => c.code)).toEqual(['A05-1', 'A05-2']);

    // 2. "Thư viện ở cơ sở Landmark 72 nằm ở đâu?" -> Canonical Room E01
    const libIntent = resolveUaiMapIntent('Thư viện ở cơ sở Landmark 72 nằm ở đâu?');
    expect(libIntent.matched).toBe(true);
    expect(libIntent.campusId).toBe('keangnam');
    expect(libIntent.targetRoomId).toBe('keangnam-f04-e01');
    expect(libIntent.targetPoiId).toBe('keangnam-f04-poi-library');
    expect(libIntent.chatMapBlock?.room_id).toBe('keangnam-f04-e01');

    // 3. "Chỉ đường đến phòng D04." without default start -> asks manual start (NEVER fabricates live GPS!)
    const noStartRoute = resolveUaiMapIntent('Chỉ đường đến phòng D04.');
    expect(noStartRoute.matched).toBe(true);
    expect(noStartRoute.intent).toBe('route');
    expect(noStartRoute.campusId).toBe('keangnam');
    expect(noStartRoute.requiresStartSelection).toBe(true);
    expect(noStartRoute.suggestedStartOptions.map((s) => s.id)).toEqual([
      'keangnam-f04-poi-elevator-c',
      'keangnam-f04-poi-parking-4mf',
    ]);
    expect(noStartRoute.summaryVi).toContain(NO_LIVE_GPS_NOTICE_VI);
    expect(noStartRoute.wayfindingPayload.status).toBe('ambiguous');
    expect(noStartRoute.wayfindingPayload.error_code).toBe('START_SELECTION_REQUIRED');

    // 4. "Chỉ đường từ thang máy đến phòng D04" -> computes full deterministic route & WayfindingRoutePayload
    const explicitRoute = resolveUaiMapIntent('Chỉ đường từ thang máy đến phòng D04');
    expect(explicitRoute.matched).toBe(true);
    expect(explicitRoute.intent).toBe('route');
    expect(explicitRoute.requiresStartSelection).toBe(false);
    expect(explicitRoute.route?.ok).toBe(true);
    expect(explicitRoute.chatMapBlock?.show_route).toBe(true);
    expect(explicitRoute.wayfindingPayload.status).toBe('ok');
    expect(explicitRoute.wayfindingPayload.start_assumed).toBe(false);
    assertHonestCompassAndMetricFreeInstructions(
      explicitRoute.wayfindingPayload.steps.map((s) => s.instruction),
      'Intent explicit route',
    );

    // 5. Non-existent Zone C odd room returns honest Keangnam empty notice
    const missingOdd = resolveUaiMapIntent('Phòng C07 ở đâu?');
    expect(missingOdd.matched).toBe(true);
    expect(missingOdd.intent).toBe('not_found');
    expect(missingOdd.summaryVi).toContain(NON_EXISTENT_KEANGNAM_ROOM_CODE_NOTICE_VI);
    expect(missingOdd.wayfindingPayload.status).toBe('not_found');

    // 6. Minh Khai 3-digit room code A402 resolves cleanly to MINH_KHAI even if activeCampusId is 'keangnam'
    const mkIntent = resolveUaiMapIntent('Chỉ đường đến phòng A402', {
      activeCampusId: 'keangnam',
    });
    expect(mkIntent.matched).toBe(true);
    expect(mkIntent.campusId).toBe('minh-khai');
    expect(mkIntent.chatMapBlock?.campus_id).toBe('MINH_KHAI');
    expect(mkIntent.wayfindingPayload.status).toBe('ok');
    expect(mkIntent.wayfindingPayload.destination?.code).toBe('A402');

    // 7. Trung Kính honest unavailable notice
    const tkIntent = resolveUaiMapIntent('Bản đồ cơ sở Trung Kính ở đâu?');
    expect(tkIntent.matched).toBe(true);
    expect(tkIntent.intent).toBe('campus_unavailable');
    expect(tkIntent.campusId).toBe('trung-kinh');
    expect(tkIntent.chatMapBlock?.campus_id).toBe('TRUNG_KINH');
    expect(tkIntent.wayfindingPayload.status).toBe('no_path');

    // 8. Non-map question returns not_wayfinding cleanly
    const nonMapPayload = resolveLocalWayfindingPayload('Giải thích thuật toán BFS là gì?');
    expect(nonMapPayload.status).toBe('not_wayfinding');
  });
});
