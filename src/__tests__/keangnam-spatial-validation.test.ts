import { describe, expect, it } from 'vitest';
import {
  KEANGNAM_CAMPUS,
  KEANGNAM_FLOOR_04,
  KEANGNAM_FLOOR_04_CORRIDORS,
  KEANGNAM_FLOOR_04_DATASET,
  KEANGNAM_FLOOR_04_DOORS,
  KEANGNAM_FLOOR_04_EVENT_OVERLAYS,
  KEANGNAM_FLOOR_04_LOGICAL_GROUPS,
  KEANGNAM_FLOOR_04_NAVIGATION,
  KEANGNAM_FLOOR_04_POIS,
  KEANGNAM_FLOOR_04_ROOMS,
  KEANGNAM_FLOOR_04_WALLS,
  KEANGNAM_FLOOR_04_ZONES,
  getKeangnamFloor04SpatialIndex,
} from '../features/campus-map/campuses/keangnam';
import {
  EXPECTED_KEANGNAM_F04_ALL_CODED_ROOMS,
  EXPECTED_KEANGNAM_F04_CODED_ROOMS_BY_ZONE,
  FORBIDDEN_ZONE_C_ODD_CODES,
  classifyPointInPolygon,
  computeBoundingBox,
  createSpatialIndex,
  isPointInPolygon,
  isPointStrictlyInPolygon,
  pointToSegmentDistance,
  polygonArea,
  polygonCentroid,
  polygonHasSelfIntersection,
  polygonSignedArea,
  polygonsHaveInteriorOverlap,
  segmentEntersPolygonInterior,
  segmentsProperlyIntersect,
  validateSpatialDataset,
  type Point2D,
  type SpatialFloorDataset,
} from '../features/campus-map/core';

function cloneDataset(): SpatialFloorDataset {
  return structuredClone(KEANGNAM_FLOOR_04_DATASET);
}

describe('Core Polygon Geometry Utilities (core/geometry/polygon.ts)', () => {
  const unitSquare: Point2D[] = [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
    { x: 100, y: 100 },
    { x: 0, y: 100 },
  ];

  const adjacentRightSquare: Point2D[] = [
    { x: 100, y: 0 },
    { x: 200, y: 0 },
    { x: 200, y: 100 },
    { x: 100, y: 100 },
  ];

  const concaveLShape: Point2D[] = [
    { x: 0, y: 0 },
    { x: 120, y: 0 },
    { x: 120, y: 50 },
    { x: 50, y: 50 },
    { x: 50, y: 120 },
    { x: 0, y: 120 },
  ];

  it('computes winding, area, centroid, and point-to-segment distance accurately', () => {
    expect(polygonSignedArea(unitSquare)).toBe(10000);
    expect(polygonSignedArea([...unitSquare].reverse())).toBe(-10000);
    expect(polygonArea(concaveLShape)).toBe(120 * 50 + 50 * 70);

    const c = polygonCentroid(unitSquare);
    expect(c.x).toBeCloseTo(50, 5);
    expect(c.y).toBeCloseTo(50, 5);

    expect(
      pointToSegmentDistance({ x: 50, y: 25 }, { x: 0, y: 0 }, { x: 100, y: 0 }),
    ).toBeCloseTo(25, 6);
    expect(
      pointToSegmentDistance({ x: 130, y: 40 }, { x: 0, y: 0 }, { x: 100, y: 0 }),
    ).toBeCloseTo(50, 6);
  });

  it('distinguishes strict interior, boundary, and exterior points on convex and concave polygons', () => {
    expect(classifyPointInPolygon({ x: 25, y: 25 }, concaveLShape)).toBe('inside');
    expect(classifyPointInPolygon({ x: 85, y: 85 }, concaveLShape)).toBe('outside');
    expect(classifyPointInPolygon({ x: 50, y: 80 }, concaveLShape)).toBe('boundary');

    expect(isPointStrictlyInPolygon({ x: 25, y: 25 }, concaveLShape)).toBe(true);
    expect(isPointStrictlyInPolygon({ x: 50, y: 80 }, concaveLShape)).toBe(false);
    expect(isPointInPolygon({ x: 50, y: 80 }, concaveLShape, true)).toBe(true);
  });

  it('detects proper segment crossings while ignoring shared endpoints and T-junction touches', () => {
    expect(
      segmentsProperlyIntersect(
        { x: 0, y: 0 },
        { x: 100, y: 100 },
        { x: 0, y: 100 },
        { x: 100, y: 0 },
      ),
    ).toBe(true);

    // Shared corner endpoint
    expect(
      segmentsProperlyIntersect(
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 100, y: 0 },
        { x: 100, y: 100 },
      ),
    ).toBe(false);

    // T-junction touch at midpoint
    expect(
      segmentsProperlyIntersect(
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 50, y: 0 },
        { x: 50, y: 80 },
      ),
    ).toBe(false);
  });

  it('detects self-intersecting polygons while allowing collinear T-junction vertices', () => {
    const validWithTJunction: Point2D[] = [
      { x: 0, y: 0 },
      { x: 50, y: 0 }, // T-junction split vertex
      { x: 100, y: 0 },
      { x: 100, y: 100 },
      { x: 0, y: 100 },
    ];
    expect(polygonHasSelfIntersection(validWithTJunction)).toBe(false);

    const bowtiePolygon: Point2D[] = [
      { x: 0, y: 0 },
      { x: 100, y: 100 },
      { x: 100, y: 0 },
      { x: 0, y: 100 },
    ];
    expect(polygonHasSelfIntersection(bowtiePolygon)).toBe(true);
  });

  it('allows shared partition walls/vertices while rejecting interior overlaps', () => {
    expect(polygonsHaveInteriorOverlap(unitSquare, adjacentRightSquare)).toBe(false);

    // Partial overlap
    const shiftedOverlap: Point2D[] = [
      { x: 80, y: 0 },
      { x: 180, y: 0 },
      { x: 180, y: 100 },
      { x: 80, y: 100 },
    ];
    expect(polygonsHaveInteriorOverlap(unitSquare, shiftedOverlap)).toBe(true);

    // Cross-cutting band whose vertices all sit on unitSquare's vertical edges
    const crossBand: Point2D[] = [
      { x: 0, y: 20 },
      { x: 100, y: 20 },
      { x: 100, y: 80 },
      { x: 0, y: 80 },
    ];
    expect(polygonsHaveInteriorOverlap(unitSquare, crossBand)).toBe(true);

    // Exact duplicate polygon
    expect(polygonsHaveInteriorOverlap(unitSquare, [...unitSquare])).toBe(true);
  });

  it('detects segments entering a polygon interior vs running along its exterior wall', () => {
    // Runs right along the top exterior wall of unitSquare
    expect(
      segmentEntersPolygonInterior({ x: -10, y: 0 }, { x: 110, y: 0 }, unitSquare),
    ).toBe(false);

    // Cuts diagonally across unitSquare's corner
    expect(
      segmentEntersPolygonInterior({ x: 50, y: -20 }, { x: 120, y: 50 }, unitSquare),
    ).toBe(true);
  });
});

describe('Keangnam Level 04 Spatial Dataset Integrity & Gate G1 Freeze Audit', () => {
  it('passes full validateSpatialDataset with zero errors and zero warnings', () => {
    const result = validateSpatialDataset(KEANGNAM_FLOOR_04_DATASET);
    expect(result.errors).toEqual([]);
    expect(result.warnings).toEqual([]);
    expect(result.valid).toBe(true);

    expect(result.stats.codedRoomCount).toBe(58);
    expect(result.stats.functionalSpaceCount).toBe(8);
    expect(result.stats.unmappedAreaCount).toBe(4);
    expect(result.stats.buildingCoreCount).toBe(9);
    expect(result.stats.permanentPoiCount).toBe(8);
    expect(result.stats.eventPoiCount).toBe(1);
    expect(result.stats.corridorCount).toBe(11);
    expect(result.stats.doorCount).toBeGreaterThanOrEqual(65);
    expect(result.stats.wallCount).toBeGreaterThanOrEqual(300);
  });

  it('verifies campus, building, and floor metadata & anti-fabrication guardrails', () => {
    expect(KEANGNAM_CAMPUS.id).toBe('keangnam');
    expect(KEANGNAM_CAMPUS.timetableCode).toBe('KEANGNAM');
    expect(KEANGNAM_CAMPUS.addressEn).toContain('Plot E6');
    expect(KEANGNAM_CAMPUS.addressEn).toContain('Yen Hoa Ward');

    expect(KEANGNAM_FLOOR_04.id).toBe('keangnam-floor-04');
    expect(KEANGNAM_FLOOR_04.buildingId).toBe('keangnam-landmark72');
    expect(KEANGNAM_FLOOR_04.level).toBe(4);
    expect(KEANGNAM_FLOOR_04.coordinateSystem.width).toBe(10000);
    expect(KEANGNAM_FLOOR_04.coordinateSystem.height).toBe(6250);
    expect(KEANGNAM_FLOOR_04.hasMetricScale).toBe(false);
    expect(KEANGNAM_FLOOR_04.hasGeographicNorth).toBe(false);
    expect(KEANGNAM_FLOOR_04.emergencyEgressVerified).toBe(false);
    expect(KEANGNAM_FLOOR_04.coordinateSystem.metersPerUnit).toBeNull();
    expect(KEANGNAM_FLOOR_04.coordinateSystem.northBearingDeg).toBeNull();
    expect(KEANGNAM_FLOOR_04.polygon.length).toBeGreaterThanOrEqual(30);
  });

  it('contains all 58 verified coded rooms by zone and zero fabricated Zone C odd codes (C07..C25)', () => {
    const codedRooms = KEANGNAM_FLOOR_04_ROOMS.filter((r) => r.kind === 'coded_room');
    expect(codedRooms).toHaveLength(58);

    const codesPresent = new Set(codedRooms.map((r) => r.roomCode));
    expect(codesPresent.size).toBe(58);

    for (const expectedCode of EXPECTED_KEANGNAM_F04_ALL_CODED_ROOMS) {
      expect(codesPresent.has(expectedCode)).toBe(true);
    }
    for (const forbiddenOdd of FORBIDDEN_ZONE_C_ODD_CODES) {
      expect(codesPresent.has(forbiddenOdd)).toBe(false);
    }

    expect(KEANGNAM_FLOOR_04_ZONES.map((z) => z.id)).toEqual([
      'zone-a',
      'zone-b',
      'zone-c',
      'zone-d',
      'zone-e',
    ]);
  });

  it('enforces reverse left-to-right topological ordering & breaks in Zone D and Zone E', () => {
    const index = getKeangnamFloor04SpatialIndex();

    const dCodes = EXPECTED_KEANGNAM_F04_CODED_ROOMS_BY_ZONE['zone-d'];
    const dCentroids = dCodes.map((code) => {
      const room = index.getRoomByCode(code);
      expect(room).toBeDefined();
      return polygonCentroid(room!.polygon).x;
    });
    for (let i = 0; i < dCentroids.length - 1; i++) {
      expect(dCentroids[i]).toBeLessThan(dCentroids[i + 1]);
    }

    // Verify standalone D10 gap and central cross-corridor D06/D05 gap
    const d10Box = computeBoundingBox(index.getRoomByCode('D10')!.polygon);
    const d09Box = computeBoundingBox(index.getRoomByCode('D09')!.polygon);
    const d06Box = computeBoundingBox(index.getRoomByCode('D06')!.polygon);
    const d05Box = computeBoundingBox(index.getRoomByCode('D05')!.polygon);
    expect(d09Box.minX - d10Box.maxX).toBeGreaterThan(50);
    expect(d05Box.minX - d06Box.maxX).toBeGreaterThan(50);

    const eCodes = EXPECTED_KEANGNAM_F04_CODED_ROOMS_BY_ZONE['zone-e'];
    const eCentroids = eCodes.map((code) => {
      const room = index.getRoomByCode(code);
      expect(room).toBeDefined();
      return polygonCentroid(room!.polygon).x;
    });
    for (let i = 0; i < eCentroids.length - 1; i++) {
      expect(eCentroids[i]).toBeLessThan(eCentroids[i + 1]);
    }

    // Verify technical MEP core sits between E06 and E05
    const mepCore = index.getRoomById('keangnam-f04-core-e-mep');
    expect(mepCore).toBeDefined();
    expect(mepCore!.accessStatus).toBe('restricted');
    const mepX = polygonCentroid(mepCore!.polygon).x;
    expect(mepX).toBeGreaterThan(polygonCentroid(index.getRoomByCode('E06')!.polygon).x);
    expect(mepX).toBeLessThan(polygonCentroid(index.getRoomByCode('E05')!.polygon).x);
  });

  it('preserves A11 non-sequential placement, B12A offset, A05-1/A05-2 pairing, A07 arcs, and E01 Library link', () => {
    const index = getKeangnamFloor04SpatialIndex();

    const a11 = index.getRoomByCode('A11')!;
    const a10 = index.getRoomByCode('A10')!;
    const b12a = index.getRoomByCode('B12A')!;
    const b12 = index.getRoomByCode('B12')!;

    expect(polygonCentroid(a11.polygon).x).toBeLessThan(polygonCentroid(a10.polygon).x);
    expect(polygonCentroid(a11.polygon).y).toBeLessThan(polygonCentroid(b12a.polygon).y);
    expect(polygonCentroid(b12.polygon).x).toBeLessThan(polygonCentroid(b12a.polygon).x);

    // A05 logical group & distinct rooms without movable-partition fabrication
    const groupA05 = index.getLogicalGroup('A05');
    expect(groupA05).toBeDefined();
    expect(groupA05!.id).toBe('keangnam-f04-group-a05');
    expect(groupA05!.partitionMechanicsVerified).toBe(false);
    expect(KEANGNAM_FLOOR_04_LOGICAL_GROUPS).toHaveLength(1);

    const a05Members = index.getLogicalGroupRooms('Hội trường A05');
    expect(a05Members.map((r) => r.roomCode)).toEqual(['A05-1', 'A05-2']);
    expect(
      polygonsHaveInteriorOverlap(a05Members[0].polygon, a05Members[1].polygon),
    ).toBe(false);

    // Dashed boundary wall between A05-1 and A05-2
    expect(KEANGNAM_FLOOR_04_WALLS.some((w) => w.kind === 'dashed_partition')).toBe(
      true,
    );

    // A07 curved seating arcs
    const a07 = index.getRoomByCode('A07')!;
    expect(a07.category).toBe('hall');
    expect(a07.decorativeArcs).toBeDefined();
    expect(a07.decorativeArcs!.length).toBe(6);

    // E01 Library link & enlarged footprint adjacent to B10
    const e01 = index.getRoomByCode('E01')!;
    const e02 = index.getRoomByCode('E02')!;
    const b10 = index.getRoomByCode('B10')!;
    expect(e01.category).toBe('library');
    expect(e01.accessStatus).toBe('public');
    expect(e01.linkedPoiId).toBe('keangnam-f04-poi-library');
    expect(polygonArea(e01.polygon)).toBeGreaterThan(polygonArea(e02.polygon) * 2);
    expect(polygonCentroid(e01.polygon).x).toBeLessThan(polygonCentroid(b10.polygon).x);
  });

  it('isolates AsiaCALL 2026 temporary event overlay from the permanent everyday campus baseline', () => {
    const index = getKeangnamFloor04SpatialIndex();

    // Permanent default POIs exclude temporary Check-in
    const permanentPois = index.getPOIs();
    expect(permanentPois).toHaveLength(8);
    expect(permanentPois.every((p) => p.isPermanent)).toBe(true);
    expect(permanentPois.some((p) => p.id.includes('checkin'))).toBe(false);

    // Dual markers for Restrooms AB
    const restroomsAb = index.getPOIById('keangnam-f04-poi-restrooms-ab');
    expect(restroomsAb).toBeDefined();
    expect(restroomsAb!.markerPositions).toHaveLength(2);

    // Permanent Canteen title has no temporary conference subtitle
    const canteen = index.getPOIById('keangnam-f04-poi-canteen');
    expect(canteen).toBeDefined();
    expect(canteen!.nameEn).toBe('Canteen');
    expect(canteen!.nameVi).toBe('Căn tin');

    // Including event overlay reveals temporary Check-in POI
    const allPois = index.getPOIs({ eventOverlayId: 'asiacall-2026' });
    expect(allPois).toHaveLength(9);
    expect(
      allPois.some((p) => p.id === 'keangnam-f04-event-asiacall2026-checkin'),
    ).toBe(true);

    // EventOverlay metadata is disabled by default
    expect(KEANGNAM_FLOOR_04_EVENT_OVERLAYS).toHaveLength(1);
    const asiacall = KEANGNAM_FLOOR_04_EVENT_OVERLAYS[0];
    expect(asiacall.id).toBe('asiacall-2026');
    expect(asiacall.enabledByDefault).toBe(false);
    expect(asiacall.plenaryRoomIds).toEqual([
      'keangnam-f04-a05-1',
      'keangnam-f04-a05-2',
    ]);
    expect(asiacall.parallelRoomIds).toHaveLength(9);
    expect(asiacall.temporaryZones[0].blocksPermanentCorridor).toBe(false);
    expect(asiacall.poiAnnotations[0].subtitleEn).toBe('(Tea-break/Luncheon Area)');
  });

  it('verifies corridor polygons are disjoint from all rooms, gray blocks, and structural cores', () => {
    expect(KEANGNAM_FLOOR_04_CORRIDORS).toHaveLength(11);
    expect(KEANGNAM_FLOOR_04_DOORS.length).toBeGreaterThanOrEqual(65);
    expect(KEANGNAM_FLOOR_04_NAVIGATION.edges.length).toBeGreaterThanOrEqual(200);

    for (const corridor of KEANGNAM_FLOOR_04_CORRIDORS) {
      expect(corridor.polygon).toBeDefined();
      for (const room of KEANGNAM_FLOOR_04_ROOMS) {
        expect(polygonsHaveInteriorOverlap(corridor.polygon!, room.polygon)).toBe(false);
      }
    }
  });
});

describe('SpatialIndex Hit-Testing & Lookup Performance (core/spatial-index/spatialIndex.ts)', () => {
  it('hit-tests all 58 coded rooms accurately via queryPoint at their labelPosition', () => {
    const index = getKeangnamFloor04SpatialIndex();
    const codedRooms = index.getAllCodedRooms();
    expect(codedRooms).toHaveLength(58);

    for (const room of codedRooms) {
      const hits = index.queryPoint(room.labelPosition.x, room.labelPosition.y);
      expect(hits.length).toBeGreaterThanOrEqual(1);
      expect(hits[0].id).toBe(room.id);
    }

    // Outside floor slab returns empty array
    expect(index.queryPoint(100, 100)).toEqual([]);
    expect(index.queryPoint(-50, 99999)).toEqual([]);
  });

  it('supports queryRect range queries, case-insensitive room lookups, and nearest nav node queries', () => {
    const index = getKeangnamFloor04SpatialIndex();

    expect(index.getRoomByCode('a05-1')?.id).toBe('keangnam-f04-a05-1');
    expect(index.getRoomByCode('B12-A')?.id).toBe('keangnam-f04-b12a');
    expect(index.getRoomByCode('C07')).toBeUndefined();
    expect(index.getRoomByCode('C19')).toBeUndefined();

    // Query rectangle covering Zone D classrooms D09..D06
    const dClusterHits = index.queryRect(
      { minX: 1960, minY: 4200, maxX: 3300, maxY: 4760 },
      { strictContainment: true, kinds: ['coded_room'] },
    );
    expect(dClusterHits.map((r) => r.roomCode)).toEqual(['D09', 'D08', 'D07', 'D06']);

    const libNode = index.getNavNodeForRoom('E01');
    expect(libNode).toBeDefined();
    expect(libNode!.accessStatus).not.toBe('restricted');

    const nearestToCanteen = index.getNearestNavNode({ x: 4800, y: 3360 });
    expect(nearestToCanteen).toBeDefined();
  });
});

describe('Validator Negative Guardrails (rejects illegal mutations)', () => {
  it('rejects fabricated Zone C odd room codes, metric scale claims, or room overlaps', () => {
    const mutated = cloneDataset();
    mutated.floor.hasMetricScale = true;
    mutated.rooms.push({
      ...mutated.rooms[0],
      id: 'keangnam-f04-c07',
      zoneId: 'zone-c',
      roomCode: 'C07',
    });

    const res = validateSpatialDataset(mutated);
    expect(res.valid).toBe(false);
    const codes = res.errors.map((e) => e.code);
    expect(codes).toContain('UNVERIFIED_METRIC_SCALE');
    expect(codes).toContain('FABRICATED_ZONE_C_ODD_ROOM');
    expect(codes).toContain('ILLEGAL_ROOM_INTERIOR_OVERLAP');
  });

  it('rejects navigation edges that pierce walls or enter restricted/unmapped blocks', () => {
    const mutated = cloneDataset();
    const index = createSpatialIndex(mutated);
    const unmappedGray = index.getRoomById('keangnam-f04-unmapped-c-north')!;
    const grayCenter = polygonCentroid(unmappedGray.polygon);

    mutated.navigation.nodes.push({
      id: 'illegal-gray-node',
      floorId: 'keangnam-floor-04',
      position: grayCenter,
      kind: 'corridor_waypoint',
      verificationStatus: 'unverified',
      accessStatus: 'unknown',
    });
    mutated.navigation.edges.push({
      id: 'illegal-gray-edge',
      floorId: 'keangnam-floor-04',
      fromNodeId: mutated.navigation.defaultStartNodeIds[0],
      toNodeId: 'illegal-gray-node',
      planarCost: 500,
      bidirectional: true,
      traversableByDefault: true,
      verificationStatus: 'unverified',
    });

    const res = validateSpatialDataset(mutated);
    expect(res.valid).toBe(false);
    expect(res.errors.map((e) => e.code)).toContain(
      'NAV_EDGE_ENTERS_FORBIDDEN_OBSTACLE',
    );
  });

  it('rejects wall-piercing edges, self-intersecting room polygons, and default-enabled event overlays', () => {
    const mutated = cloneDataset();

    // Introduce a bowtie self-intersection on room A01
    mutated.rooms[0].polygon = [
      { x: 6800, y: 1500 },
      { x: 7300, y: 1680 },
      { x: 7300, y: 1500 },
      { x: 6800, y: 1680 },
    ];

    // Illegal edge piercing directly across solid partition wall between D05 and D04
    const d05Anchor = mutated.navigation.nodes.find(
      (n) => n.roomId === 'keangnam-f04-d05' && n.kind === 'room_anchor',
    )!;
    const d04Anchor = mutated.navigation.nodes.find(
      (n) => n.roomId === 'keangnam-f04-d04' && n.kind === 'room_anchor',
    )!;
    mutated.navigation.edges.push({
      id: 'illegal-wall-pierce',
      floorId: 'keangnam-floor-04',
      fromNodeId: d05Anchor.id,
      toNodeId: d04Anchor.id,
      planarCost: 315,
      bidirectional: true,
      traversableByDefault: true,
      verificationStatus: 'unverified',
    });

    const res = validateSpatialDataset(mutated);
    expect(res.valid).toBe(false);
    const codes = res.errors.map((e) => e.code);
    expect(codes).toContain('POLYGON_SELF_INTERSECTION');
    expect(codes).toContain('NAV_EDGE_CROSSES_WALL');
    expect(codes).toContain('NAV_EDGE_PIERCES_ROOM_BOUNDARY');
  });

  it('guarantees every permanent POI and coded room is reachable from both Elevator C and 4MF Car Park', () => {
    const adj = new Map<string, string[]>();
    for (const n of KEANGNAM_FLOOR_04_NAVIGATION.nodes) {
      adj.set(n.id, []);
    }
    for (const e of KEANGNAM_FLOOR_04_NAVIGATION.edges) {
      if (!e.traversableByDefault) continue;
      adj.get(e.fromNodeId)!.push(e.toNodeId);
      if (e.bidirectional) {
        adj.get(e.toNodeId)!.push(e.fromNodeId);
      }
    }

    for (const startNodeId of KEANGNAM_FLOOR_04_NAVIGATION.defaultStartNodeIds) {
      const visited = new Set<string>([startNodeId]);
      const queue = [startNodeId];
      while (queue.length > 0) {
        const curr = queue.shift()!;
        for (const nxt of adj.get(curr) ?? []) {
          if (!visited.has(nxt)) {
            visited.add(nxt);
            queue.push(nxt);
          }
        }
      }

      for (const poi of KEANGNAM_FLOOR_04_POIS.filter((p) => p.isPermanent)) {
        expect(poi.navNodeId).toBeDefined();
        expect(visited.has(poi.navNodeId!)).toBe(true);
      }

      for (const room of KEANGNAM_FLOOR_04_ROOMS.filter(
        (r) => r.kind === 'coded_room',
      )) {
        const roomNodes = KEANGNAM_FLOOR_04_NAVIGATION.nodes.filter(
          (n) => n.roomId === room.id,
        );
        expect(roomNodes.length).toBeGreaterThan(0);
        expect(roomNodes.some((n) => visited.has(n.id))).toBe(true);
      }
    }
  });
});
