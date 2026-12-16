import {
  computeBoundingBox,
  DEFAULT_EPSILON,
  DEFAULT_INTERIOR_OVERLAP_EPSILON,
  findPolygonSelfIntersection,
  isPointInPolygon,
  isPointStrictlyInPolygon,
  pointInBoundingBox,
  pointToSegmentDistance,
  polygonCentroid,
  polygonsHaveInteriorOverlap,
  polygonSignedArea,
  segmentEntersPolygonInterior,
  segmentProperIntersectionPoint,
} from '../geometry/polygon';
import type {
  Point2D,
  SpatialDoor,
  SpatialFloorDataset,
  SpatialRoom,
  SpatialZoneId,
} from '../types/spatial';

export const EXPECTED_KEANGNAM_F04_CODED_ROOMS_BY_ZONE: Readonly<
  Record<SpatialZoneId, readonly string[]>
> = {
  'zone-a': [
    'A01',
    'A02',
    'A03',
    'A04',
    'A05-1',
    'A05-2',
    'A06',
    'A07',
    'A08',
    'A09',
    'A10',
    'A11',
  ],
  'zone-b': [
    'B01',
    'B02',
    'B03',
    'B04',
    'B05',
    'B06',
    'B07',
    'B08',
    'B09',
    'B10',
    'B11',
    'B12',
    'B12A',
  ],
  'zone-c': [
    'C01',
    'C02',
    'C03',
    'C04',
    'C05',
    'C06',
    'C08',
    'C10',
    'C12',
    'C14',
    'C16',
    'C18',
    'C20',
    'C22',
    'C24',
    'C26',
  ],
  'zone-d': ['D10', 'D09', 'D08', 'D07', 'D06', 'D05', 'D04', 'D03', 'D02', 'D01'],
  'zone-e': ['E08', 'E07', 'E06', 'E05', 'E04', 'E03', 'E02', 'E01'],
};

export const EXPECTED_KEANGNAM_F04_ALL_CODED_ROOMS: readonly string[] = Object.values(
  EXPECTED_KEANGNAM_F04_CODED_ROOMS_BY_ZONE,
).flat();

export const FORBIDDEN_ZONE_C_ODD_CODES: readonly string[] = [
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
];

const FORBIDDEN_FABRICATED_NUMERIC_KEYS = [
  'areaSqm',
  'capacity',
  'distanceMeters',
  'lat',
  'lng',
  'latitude',
  'longitude',
  'gps',
] as const;

export interface SpatialValidationIssue {
  code: string;
  severity: 'error' | 'warning';
  entityId?: string;
  message: string;
}

export interface SpatialValidationResult {
  valid: boolean;
  errors: SpatialValidationIssue[];
  warnings: SpatialValidationIssue[];
  stats: {
    codedRoomCount: number;
    functionalSpaceCount: number;
    unmappedAreaCount: number;
    buildingCoreCount: number;
    permanentPoiCount: number;
    eventPoiCount: number;
    wallCount: number;
    doorCount: number;
    corridorCount: number;
    navNodeCount: number;
    navEdgeCount: number;
  };
}

export interface ValidateSpatialDatasetOptions {
  /** Enforces Keangnam Level 04 domain invariants (59 coded rooms, D10->D01, E08->E01, A11, A05, E01 Library, AsiaCALL overlay). Defaults to true when floor.id === "keangnam-floor-04". */
  enforceKeangnamFloor04Invariants?: boolean;
  interiorOverlapEpsilon?: number;
  labelClearanceEpsilon?: number;
}

function isNearTraversableDoor(
  point: Point2D,
  traversableDoors: readonly SpatialDoor[],
  extraTolerance = 15,
): boolean {
  for (const door of traversableDoors) {
    const allowance = Math.max(door.width * 0.5 + extraTolerance, 25);
    const segDist = pointToSegmentDistance(point, door.segment.start, door.segment.end);
    const posDist = Math.hypot(point.x - door.position.x, point.y - door.position.y);
    if (segDist <= allowance || posDist <= allowance) {
      return true;
    }
  }
  return false;
}

function auditNoFabricatedFields(
  record: object,
  entityId: string,
  pushError: (code: string, message: string, id?: string) => void,
): void {
  const dict = record as Record<string, unknown>;
  for (const key of FORBIDDEN_FABRICATED_NUMERIC_KEYS) {
    if (key in dict && dict[key] !== null && dict[key] !== undefined) {
      pushError(
        'ANTI_FABRICATION_VIOLATION',
        `Entity "${entityId}" contains forbidden unverified property "${key}".`,
        entityId,
      );
    }
  }
}

export function validateSpatialDataset(
  dataset: SpatialFloorDataset,
  options: ValidateSpatialDatasetOptions = {},
): SpatialValidationResult {
  const errors: SpatialValidationIssue[] = [];
  const warnings: SpatialValidationIssue[] = [];

  const overlapEps = options.interiorOverlapEpsilon ?? DEFAULT_INTERIOR_OVERLAP_EPSILON;
  const labelEps = options.labelClearanceEpsilon ?? 0.5;
  const enforceKeangnam =
    options.enforceKeangnamFloor04Invariants ?? dataset.floor.id === 'keangnam-floor-04';

  const pushError = (code: string, message: string, entityId?: string) => {
    errors.push({ code, severity: 'error', entityId, message });
  };

  const pushWarning = (code: string, message: string, entityId?: string) => {
    warnings.push({ code, severity: 'warning', entityId, message });
  };

  // 1. Global ID uniqueness registry
  const seenIds = new Map<string, string>();
  const registerId = (id: string, collectionName: string) => {
    if (!id || !id.trim()) {
      pushError('EMPTY_ID', `Empty ID found in collection "${collectionName}".`);
      return;
    }
    const existing = seenIds.get(id);
    if (existing) {
      pushError(
        'DUPLICATE_ID',
        `Duplicate ID "${id}" across "${existing}" and "${collectionName}".`,
        id,
      );
    } else {
      seenIds.set(id, collectionName);
    }
  };

  registerId(dataset.campus.id, 'campus');
  for (const b of dataset.campus.buildings) {
    registerId(b.id, 'campus.buildings');
  }
  registerId(dataset.floor.id, 'floor');

  // 2. Anti-fabrication & coordinate system checks
  auditNoFabricatedFields(dataset.campus, dataset.campus.id, pushError);
  auditNoFabricatedFields(dataset.floor, dataset.floor.id, pushError);

  if (dataset.floor.hasMetricScale) {
    pushError(
      'UNVERIFIED_METRIC_SCALE',
      `Floor "${dataset.floor.id}" must have hasMetricScale === false without certified CAD scale.`,
      dataset.floor.id,
    );
  }
  if (dataset.floor.coordinateSystem.metersPerUnit !== null) {
    pushError(
      'UNVERIFIED_METERS_PER_UNIT',
      `Floor "${dataset.floor.id}" must keep coordinateSystem.metersPerUnit === null.`,
      dataset.floor.id,
    );
  }
  if (dataset.floor.hasGeographicNorth) {
    pushError(
      'UNVERIFIED_GEOGRAPHIC_NORTH',
      `Floor "${dataset.floor.id}" must have hasGeographicNorth === false without a verified North arrow.`,
      dataset.floor.id,
    );
  }
  if (dataset.floor.coordinateSystem.northBearingDeg !== null) {
    pushError(
      'UNVERIFIED_NORTH_BEARING',
      `Floor "${dataset.floor.id}" must keep coordinateSystem.northBearingDeg === null.`,
      dataset.floor.id,
    );
  }
  if (dataset.floor.emergencyEgressVerified) {
    pushError(
      'UNVERIFIED_EMERGENCY_EGRESS',
      `Floor "${dataset.floor.id}" must have emergencyEgressVerified === false.`,
      dataset.floor.id,
    );
  }

  const canvasBox = {
    minX: 0,
    minY: 0,
    maxX: dataset.floor.coordinateSystem.width,
    maxY: dataset.floor.coordinateSystem.height,
  };

  const validatePolygonGeometry = (
    poly: readonly Point2D[],
    entityId: string,
    label: string,
    requirePositiveWinding = true,
  ) => {
    const selfIssue = findPolygonSelfIntersection(poly, DEFAULT_EPSILON);
    if (selfIssue) {
      pushError(
        'POLYGON_SELF_INTERSECTION',
        `${label} "${entityId}" has invalid polygon (${selfIssue.reason}): ${selfIssue.message}`,
        entityId,
      );
      return;
    }
    for (let i = 0; i < poly.length; i++) {
      if (!pointInBoundingBox(poly[i], canvasBox, DEFAULT_EPSILON)) {
        pushError(
          'VERTEX_OUT_OF_CANVAS',
          `${label} "${entityId}" vertex [${i}] (${poly[i].x}, ${poly[i].y}) exceeds canonical canvas (${canvasBox.maxX}x${canvasBox.maxY}).`,
          entityId,
        );
      }
    }
    if (requirePositiveWinding && polygonSignedArea(poly) <= 0) {
      pushWarning(
        'POLYGON_NEGATIVE_WINDING',
        `${label} "${entityId}" has negative signed area in canonical top-left coordinates.`,
        entityId,
      );
    }
  };

  // Validate floor outer footprint
  validatePolygonGeometry(dataset.floor.polygon, dataset.floor.id, 'Floor footprint');
  if (enforceKeangnam && dataset.floor.polygon.length < 24) {
    pushError(
      'FLOOR_OUTLINE_SIMPLIFIED',
      `Floor "${dataset.floor.id}" outer footprint has only ${dataset.floor.polygon.length} vertices; expected full architectural perimeter (>= 24 vertices).`,
      dataset.floor.id,
    );
  }

  // 3. Register & validate zones
  const zoneMap = new Map<string, (typeof dataset.zones)[number]>();
  for (const zone of dataset.zones) {
    registerId(zone.id, 'zones');
    zoneMap.set(zone.id, zone);
    if (zone.floorId !== dataset.floor.id) {
      pushError(
        'INVALID_FLOOR_REF',
        `Zone "${zone.id}" references unknown floorId "${zone.floorId}".`,
        zone.id,
      );
    }
    validatePolygonGeometry(zone.polygon, zone.id, 'Zone');
  }

  // 4. Register doors, walls, corridors, logicalGroups, rooms, POIs, navigation
  const doorMap = new Map<string, SpatialDoor>();
  for (const door of dataset.doors) {
    registerId(door.id, 'doors');
    doorMap.set(door.id, door);
    if (door.floorId !== dataset.floor.id) {
      pushError(
        'INVALID_FLOOR_REF',
        `Door "${door.id}" references unknown floorId "${door.floorId}".`,
        door.id,
      );
    }
    if (door.width <= 0 || !Number.isFinite(door.width)) {
      pushError('INVALID_DOOR_WIDTH', `Door "${door.id}" has invalid width ${door.width}.`, door.id);
    }
  }

  for (const wall of dataset.walls) {
    registerId(wall.id, 'walls');
    if (wall.floorId !== dataset.floor.id) {
      pushError(
        'INVALID_FLOOR_REF',
        `Wall "${wall.id}" references unknown floorId "${wall.floorId}".`,
        wall.id,
      );
    }
    if (wall.points.length < 2) {
      pushError(
        'INVALID_WALL_POINTS',
        `Wall "${wall.id}" has fewer than 2 points.`,
        wall.id,
      );
    }
    if (wall.polygon) {
      validatePolygonGeometry(wall.polygon, wall.id, 'Wall column');
    }
  }

  const corridorMap = new Map<string, (typeof dataset.corridors)[number]>();
  for (const corridor of dataset.corridors) {
    registerId(corridor.id, 'corridors');
    corridorMap.set(corridor.id, corridor);
    if (corridor.centerline.length < 2) {
      pushError(
        'INVALID_CORRIDOR_CENTERLINE',
        `Corridor "${corridor.id}" centerline has fewer than 2 points.`,
        corridor.id,
      );
    }
    if (corridor.polygon) {
      validatePolygonGeometry(corridor.polygon, corridor.id, 'Corridor');
    }
  }

  const groupMap = new Map<string, (typeof dataset.logicalGroups)[number]>();
  for (const group of dataset.logicalGroups) {
    registerId(group.id, 'logicalGroups');
    groupMap.set(group.id, group);
  }

  const roomMap = new Map<string, SpatialRoom>();
  const codedRoomByCode = new Map<string, SpatialRoom>();
  for (const room of dataset.rooms) {
    registerId(room.id, 'rooms');
    roomMap.set(room.id, room);
    auditNoFabricatedFields(room, room.id, pushError);

    if (room.campusId !== dataset.campus.id) {
      pushError(
        'INVALID_CAMPUS_REF',
        `Room "${room.id}" has campusId "${room.campusId}" (expected "${dataset.campus.id}").`,
        room.id,
      );
    }
    if (room.floorId !== dataset.floor.id) {
      pushError(
        'INVALID_FLOOR_REF',
        `Room "${room.id}" has floorId "${room.floorId}" (expected "${dataset.floor.id}").`,
        room.id,
      );
    }
    if (!zoneMap.has(room.zoneId)) {
      pushError(
        'INVALID_ZONE_REF',
        `Room "${room.id}" references unknown zoneId "${room.zoneId}".`,
        room.id,
      );
    }

    validatePolygonGeometry(room.polygon, room.id, `Room (${room.kind})`);

    // Ensure every room vertex lies inside or on the outer floor footprint (with 2.0 unit tolerance)
    for (let i = 0; i < room.polygon.length; i++) {
      if (!isPointInPolygon(room.polygon[i], dataset.floor.polygon, true, 2.0)) {
        pushError(
          'ROOM_OUTSIDE_FLOOR_FOOTPRINT',
          `Room "${room.id}" vertex [${i}] (${room.polygon[i].x}, ${room.polygon[i].y}) falls outside floor footprint.`,
          room.id,
        );
        break;
      }
    }

    // Label containment check: coded rooms and functional spaces MUST have labelPosition strictly inside polygon
    if (room.kind === 'coded_room' || room.kind === 'functional_space') {
      if (!isPointStrictlyInPolygon(room.labelPosition, room.polygon, labelEps)) {
        pushError(
          'LABEL_OUTSIDE_ROOM_POLYGON',
          `Room "${room.id}" labelPosition (${room.labelPosition.x}, ${room.labelPosition.y}) is not strictly inside its polygon.`,
          room.id,
        );
      }
    } else if (!isPointInPolygon(room.labelPosition, room.polygon, true, 1.0)) {
      pushError(
        'LABEL_OUTSIDE_ROOM_POLYGON',
        `Enclosure "${room.id}" labelPosition (${room.labelPosition.x}, ${room.labelPosition.y}) is outside its polygon.`,
        room.id,
      );
    }

    if (room.kind === 'coded_room') {
      if (!room.roomCode || !room.roomCode.trim()) {
        pushError(
          'MISSING_ROOM_CODE',
          `Coded room "${room.id}" is missing roomCode.`,
          room.id,
        );
      } else {
        const upperCode = room.roomCode.toUpperCase();
        if (codedRoomByCode.has(upperCode)) {
          pushError(
            'DUPLICATE_ROOM_CODE',
            `Duplicate coded roomCode "${upperCode}" on "${room.id}".`,
            room.id,
          );
        } else {
          codedRoomByCode.set(upperCode, room);
        }
      }
    } else if (room.roomCode !== null) {
      pushError(
        'UNEXPECTED_ROOM_CODE',
        `Non-coded entity "${room.id}" (kind="${room.kind}") must have roomCode === null, got "${room.roomCode}".`,
        room.id,
      );
    }

    for (const doorId of room.doorIds) {
      if (!doorMap.has(doorId)) {
        pushError(
          'INVALID_DOOR_REF',
          `Room "${room.id}" references non-existent doorId "${doorId}".`,
          room.id,
        );
      }
    }

    if (room.logicalGroupId) {
      const grp = groupMap.get(room.logicalGroupId);
      if (!grp) {
        pushError(
          'INVALID_LOGICAL_GROUP_REF',
          `Room "${room.id}" references unknown logicalGroupId "${room.logicalGroupId}".`,
          room.id,
        );
      } else if (!grp.memberRoomIds.includes(room.id)) {
        pushError(
          'INCONSISTENT_LOGICAL_GROUP_MEMBERSHIP',
          `Room "${room.id}" claims logicalGroupId "${grp.id}" which does not list "${room.id}" in memberRoomIds.`,
          room.id,
        );
      }
    }

    if (room.decorativeArcs) {
      for (const arc of room.decorativeArcs) {
        if (arc.points.length < 2) {
          pushError(
            'INVALID_DECORATIVE_ARC',
            `Decorative arc "${arc.id}" in "${room.id}" has fewer than 2 points.`,
            room.id,
          );
        }
        for (const pt of arc.points) {
          if (!isPointInPolygon(pt, room.polygon, true, 1.5)) {
            pushError(
              'DECORATIVE_ARC_OUTSIDE_ROOM',
              `Decorative arc "${arc.id}" point (${pt.x}, ${pt.y}) lies outside room "${room.id}".`,
              room.id,
            );
            break;
          }
        }
      }
    }
  }

  // Validate logical group member references
  for (const group of dataset.logicalGroups) {
    if (group.memberRoomIds.length < 2) {
      pushError(
        'INVALID_LOGICAL_GROUP_SIZE',
        `Logical group "${group.id}" must contain at least 2 member rooms.`,
        group.id,
      );
    }
    for (const memberId of group.memberRoomIds) {
      if (!roomMap.has(memberId)) {
        pushError(
          'INVALID_GROUP_MEMBER_REF',
          `Logical group "${group.id}" references unknown memberRoomId "${memberId}".`,
          group.id,
        );
      }
    }
  }

  // Validate zone.roomIds references
  for (const zone of dataset.zones) {
    for (const rid of zone.roomIds) {
      const room = roomMap.get(rid);
      if (!room) {
        pushError(
          'INVALID_ZONE_ROOM_REF',
          `Zone "${zone.id}" lists unknown roomId "${rid}".`,
          zone.id,
        );
      } else if (room.zoneId !== zone.id) {
        pushError(
          'MISMATCHED_ZONE_ROOM_REF',
          `Zone "${zone.id}" lists room "${rid}" whose zoneId is "${room.zoneId}".`,
          zone.id,
        );
      }
    }
  }

  // Validate door references
  for (const door of dataset.doors) {
    if (door.roomId !== null && !roomMap.has(door.roomId)) {
      pushError(
        'INVALID_DOOR_ROOM_REF',
        `Door "${door.id}" references unknown roomId "${door.roomId}".`,
        door.id,
      );
    }
    if (
      door.connectsToId &&
      !roomMap.has(door.connectsToId) &&
      !corridorMap.has(door.connectsToId)
    ) {
      pushError(
        'INVALID_DOOR_CONNECTS_REF',
        `Door "${door.id}" references unknown connectsToId "${door.connectsToId}".`,
        door.id,
      );
    }
  }

  // 5. Pairwise illegal interior overlap check across all rooms/spaces/unmapped/cores
  for (let i = 0; i < dataset.rooms.length; i++) {
    const rA = dataset.rooms[i];
    for (let j = i + 1; j < dataset.rooms.length; j++) {
      const rB = dataset.rooms[j];
      if (polygonsHaveInteriorOverlap(rA.polygon, rB.polygon, overlapEps)) {
        pushError(
          'ILLEGAL_ROOM_INTERIOR_OVERLAP',
          `Polygons "${rA.id}" (${rA.kind}) and "${rB.id}" (${rB.kind}) have overlapping interiors (> ${overlapEps} units).`,
          rA.id,
        );
      }
    }
  }

  // 6. Register & validate POIs and navigation graph
  const navNodeMap = new Map<string, (typeof dataset.navigation.nodes)[number]>();
  for (const node of dataset.navigation.nodes) {
    registerId(node.id, 'navigation.nodes');
    navNodeMap.set(node.id, node);
    if (node.roomId && !roomMap.has(node.roomId)) {
      pushError(
        'INVALID_NAV_NODE_ROOM_REF',
        `NavigationNode "${node.id}" references unknown roomId "${node.roomId}".`,
        node.id,
      );
    }
    if (node.doorId && !doorMap.has(node.doorId)) {
      pushError(
        'INVALID_NAV_NODE_DOOR_REF',
        `NavigationNode "${node.id}" references unknown doorId "${node.doorId}".`,
        node.id,
      );
    }
    if (node.corridorId && !corridorMap.has(node.corridorId)) {
      pushError(
        'INVALID_NAV_NODE_CORRIDOR_REF',
        `NavigationNode "${node.id}" references unknown corridorId "${node.corridorId}".`,
        node.id,
      );
    }
  }

  const poiMap = new Map<string, (typeof dataset.pois)[number]>();
  for (const poi of dataset.pois) {
    registerId(poi.id, 'pois');
    poiMap.set(poi.id, poi);
    auditNoFabricatedFields(poi, poi.id, pushError);

    if (!zoneMap.has(poi.zoneId)) {
      pushError(
        'INVALID_POI_ZONE_REF',
        `POI "${poi.id}" references unknown zoneId "${poi.zoneId}".`,
        poi.id,
      );
    }
    if (poi.markerPositions.length === 0) {
      pushError(
        'EMPTY_POI_MARKERS',
        `POI "${poi.id}" must specify at least 1 markerPosition.`,
        poi.id,
      );
    }
    if (poi.linkedRoomId && !roomMap.has(poi.linkedRoomId)) {
      pushError(
        'INVALID_POI_LINKED_ROOM',
        `POI "${poi.id}" references unknown linkedRoomId "${poi.linkedRoomId}".`,
        poi.id,
      );
    }
    if (poi.linkedRoomIds) {
      for (const rid of poi.linkedRoomIds) {
        if (!roomMap.has(rid)) {
          pushError(
            'INVALID_POI_LINKED_ROOM',
            `POI "${poi.id}" references unknown linkedRoomIds entry "${rid}".`,
            poi.id,
          );
        }
      }
    }
    if (poi.navNodeId && !navNodeMap.has(poi.navNodeId)) {
      pushError(
        'INVALID_POI_NAV_NODE_REF',
        `POI "${poi.id}" references unknown navNodeId "${poi.navNodeId}".`,
        poi.id,
      );
    }
  }

  // Validate room.linkedPoiId & node.poiId now that poiMap is populated
  for (const room of dataset.rooms) {
    if (room.linkedPoiId && !poiMap.has(room.linkedPoiId)) {
      pushError(
        'INVALID_ROOM_LINKED_POI',
        `Room "${room.id}" references unknown linkedPoiId "${room.linkedPoiId}".`,
        room.id,
      );
    }
  }
  for (const node of dataset.navigation.nodes) {
    if (node.poiId && !poiMap.has(node.poiId)) {
      pushError(
        'INVALID_NAV_NODE_POI_REF',
        `NavigationNode "${node.id}" references unknown poiId "${node.poiId}".`,
        node.id,
      );
    }
  }
  for (const poiId of dataset.floor.defaultIngressPoiIds) {
    if (!poiMap.has(poiId)) {
      pushError(
        'INVALID_DEFAULT_INGRESS_POI',
        `Floor defaultIngressPoiIds references unknown POI "${poiId}".`,
        dataset.floor.id,
      );
    }
  }

  // 7. Validate Event Overlays
  const overlayMap = new Map<string, (typeof dataset.eventOverlays)[number]>();
  for (const overlay of dataset.eventOverlays) {
    registerId(overlay.id, 'eventOverlays');
    overlayMap.set(overlay.id, overlay);
    if (overlay.enabledByDefault !== false) {
      pushError(
        'EVENT_OVERLAY_ENABLED_BY_DEFAULT',
        `EventOverlay "${overlay.id}" must have enabledByDefault === false so everyday campus view is primary.`,
        overlay.id,
      );
    }
    for (const rid of overlay.plenaryRoomIds) {
      if (!roomMap.has(rid)) {
        pushError(
          'INVALID_EVENT_PLENARY_ROOM',
          `EventOverlay "${overlay.id}" plenaryRoomIds references unknown room "${rid}".`,
          overlay.id,
        );
      }
    }
    for (const rid of overlay.parallelRoomIds) {
      if (!roomMap.has(rid)) {
        pushError(
          'INVALID_EVENT_PARALLEL_ROOM',
          `EventOverlay "${overlay.id}" parallelRoomIds references unknown room "${rid}".`,
          overlay.id,
        );
      }
    }
    for (const hl of overlay.roomHighlights) {
      if (!roomMap.has(hl.roomId)) {
        pushError(
          'INVALID_EVENT_HIGHLIGHT_ROOM',
          `EventOverlay "${overlay.id}" roomHighlights references unknown room "${hl.roomId}".`,
          overlay.id,
        );
      }
    }
    for (const tz of overlay.temporaryZones) {
      registerId(tz.id, 'eventOverlays.temporaryZones');
      validatePolygonGeometry(tz.polygon, tz.id, 'Event temporary zone');
      if (!poiMap.has(tz.poiId)) {
        pushError(
          'INVALID_EVENT_TEMP_ZONE_POI',
          `EventTemporaryZone "${tz.id}" references unknown poiId "${tz.poiId}".`,
          tz.id,
        );
      }
    }
    for (const ann of overlay.poiAnnotations) {
      if (!poiMap.has(ann.poiId)) {
        pushError(
          'INVALID_EVENT_POI_ANNOTATION',
          `EventOverlay "${overlay.id}" poiAnnotations references unknown poiId "${ann.poiId}".`,
          overlay.id,
        );
      }
    }
  }

  // 8. Validate Navigation Graph Edges, Wall Crossings & Forbidden Obstacles
  const traversableDoors = dataset.doors.filter((d) => d.traversable);
  const hardObstacleRooms = dataset.rooms.filter(
    (r) =>
      r.kind === 'unmapped_area' ||
      r.kind === 'building_core' ||
      r.accessStatus === 'restricted' ||
      r.verificationStatus === 'unverified',
  );
  const codedRooms = dataset.rooms.filter((r) => r.kind === 'coded_room');
  const blockingWalls = dataset.walls.filter((w) => w.blocksNavigation);

  for (const startId of dataset.navigation.defaultStartNodeIds) {
    if (!navNodeMap.has(startId)) {
      pushError(
        'INVALID_DEFAULT_START_NODE',
        `Navigation graph defaultStartNodeIds references unknown node "${startId}".`,
      );
    }
  }

  for (const edge of dataset.navigation.edges) {
    registerId(edge.id, 'navigation.edges');
    auditNoFabricatedFields(edge, edge.id, pushError);

    const fromNode = navNodeMap.get(edge.fromNodeId);
    const toNode = navNodeMap.get(edge.toNodeId);
    if (!fromNode || !toNode) {
      pushError(
        'INVALID_NAV_EDGE_NODES',
        `NavigationEdge "${edge.id}" references missing endpoints (${edge.fromNodeId} -> ${edge.toNodeId}).`,
        edge.id,
      );
      continue;
    }
    if (edge.fromNodeId === edge.toNodeId) {
      pushError(
        'SELF_LOOP_NAV_EDGE',
        `NavigationEdge "${edge.id}" connects node "${edge.fromNodeId}" to itself.`,
        edge.id,
      );
      continue;
    }
    const isCollocatedTransfer =
      Math.hypot(
        toNode.position.x - fromNode.position.x,
        toNode.position.y - fromNode.position.y,
      ) <= DEFAULT_EPSILON;
    if (
      !Number.isFinite(edge.planarCost) ||
      edge.planarCost < 0 ||
      (edge.planarCost === 0 && !isCollocatedTransfer)
    ) {
      pushError(
        'INVALID_NAV_EDGE_COST',
        `NavigationEdge "${edge.id}" has invalid planarCost ${edge.planarCost}.`,
        edge.id,
      );
    }
    if (edge.doorId && !doorMap.has(edge.doorId)) {
      pushError(
        'INVALID_NAV_EDGE_DOOR_REF',
        `NavigationEdge "${edge.id}" references unknown doorId "${edge.doorId}".`,
        edge.id,
      );
    }
    if (edge.corridorId && !corridorMap.has(edge.corridorId)) {
      pushError(
        'INVALID_NAV_EDGE_CORRIDOR_REF',
        `NavigationEdge "${edge.id}" references unknown corridorId "${edge.corridorId}".`,
        edge.id,
      );
    }

    if (!edge.traversableByDefault) continue;

    if (fromNode.accessStatus === 'restricted' || toNode.accessStatus === 'restricted') {
      pushError(
        'NAV_EDGE_USES_RESTRICTED_NODE',
        `Traversable NavigationEdge "${edge.id}" connects to a restricted node.`,
        edge.id,
      );
    }

    const pA = fromNode.position;
    const pB = toNode.position;

    // 8a. Must never enter any unmapped gray block, building core, or restricted/unverified enclosure
    for (const obs of hardObstacleRooms) {
      if (segmentEntersPolygonInterior(pA, pB, obs.polygon, overlapEps)) {
        pushError(
          'NAV_EDGE_ENTERS_FORBIDDEN_OBSTACLE',
          `Traversable NavigationEdge "${edge.id}" (${fromNode.id} -> ${toNode.id}) enters forbidden ${obs.kind} "${obs.id}".`,
          edge.id,
        );
      }
    }

    // 8b. Must never shortcut through unrelated coded rooms
    for (const cRoom of codedRooms) {
      const boundToThisRoom =
        fromNode.roomId === cRoom.id || toNode.roomId === cRoom.id;
      if (!boundToThisRoom && segmentEntersPolygonInterior(pA, pB, cRoom.polygon, overlapEps)) {
        pushError(
          'NAV_EDGE_CROSSES_CLASSROOM',
          `Traversable NavigationEdge "${edge.id}" (${fromNode.id} -> ${toNode.id}) shortcuts through coded room "${cRoom.id}".`,
          edge.id,
        );
      }
    }

    // 8c. Must never cross blocking wall segments outside a traversable door opening
    for (const wall of blockingWalls) {
      for (let i = 0; i < wall.points.length - 1; i++) {
        const w1 = wall.points[i];
        const w2 = wall.points[i + 1];
        const hit = segmentProperIntersectionPoint(pA, pB, w1, w2, 0.25);
        if (hit && !isNearTraversableDoor(hit, traversableDoors)) {
          pushError(
            'NAV_EDGE_CROSSES_WALL',
            `Traversable NavigationEdge "${edge.id}" crosses blocking wall "${wall.id}" at (${hit.x.toFixed(1)}, ${hit.y.toFixed(1)}) outside any traversable door.`,
            edge.id,
          );
        }
      }
      if (wall.polygon && segmentEntersPolygonInterior(pA, pB, wall.polygon, overlapEps)) {
        pushError(
          'NAV_EDGE_CROSSES_COLUMN',
          `Traversable NavigationEdge "${edge.id}" passes through structural column "${wall.id}".`,
          edge.id,
        );
      }
    }

    // 8d. Must never cross any room polygon boundary edge outside a traversable door opening
    for (const room of dataset.rooms) {
      const poly = room.polygon;
      for (let i = 0; i < poly.length; i++) {
        const r1 = poly[i];
        const r2 = poly[(i + 1) % poly.length];
        const hit = segmentProperIntersectionPoint(pA, pB, r1, r2, 0.25);
        if (hit && !isNearTraversableDoor(hit, traversableDoors)) {
          pushError(
            'NAV_EDGE_PIERCES_ROOM_BOUNDARY',
            `Traversable NavigationEdge "${edge.id}" pierces boundary of "${room.id}" at (${hit.x.toFixed(1)}, ${hit.y.toFixed(1)}) without a traversable door.`,
            edge.id,
          );
        }
      }
    }
  }

  // 9. Keangnam Level 04 Domain-Specific Architectural & Topological Invariants
  if (enforceKeangnam) {
    // 9a. Exact 59 coded rooms & zero fabricated odd C07..C25 codes
    if (codedRooms.length !== 59) {
      pushError(
        'KEANGNAM_CODED_ROOM_COUNT',
        `Expected exactly 59 coded rooms on Keangnam Floor 04, found ${codedRooms.length}.`,
      );
    }

    for (const forbiddenCode of FORBIDDEN_ZONE_C_ODD_CODES) {
      if (codedRoomByCode.has(forbiddenCode)) {
        pushError(
          'FABRICATED_ZONE_C_ODD_ROOM',
          `Forbidden fabricated Zone C odd room code "${forbiddenCode}" exists in dataset.`,
        );
      }
    }

    for (const [zoneId, expectedCodes] of Object.entries(
      EXPECTED_KEANGNAM_F04_CODED_ROOMS_BY_ZONE,
    ) as [SpatialZoneId, readonly string[]][]) {
      for (const code of expectedCodes) {
        const found = codedRoomByCode.get(code);
        if (!found) {
          pushError(
            'MISSING_EXPECTED_CODED_ROOM',
            `Missing mandatory coded room "${code}" (expected in "${zoneId}").`,
          );
        } else if (found.zoneId !== zoneId) {
          pushError(
            'WRONG_ROOM_ZONE',
            `Room "${code}" is assigned to "${found.zoneId}" instead of "${zoneId}".`,
            found.id,
          );
        }
      }
    }

    // 9b. Zone D reverse left-to-right centroid X order: D10 -> D09 -> ... -> D01 + corridor gaps
    const zoneDSequence = EXPECTED_KEANGNAM_F04_CODED_ROOMS_BY_ZONE['zone-d'];
    for (let i = 0; i < zoneDSequence.length - 1; i++) {
      const leftCode = zoneDSequence[i];
      const rightCode = zoneDSequence[i + 1];
      const leftRoom = codedRoomByCode.get(leftCode);
      const rightRoom = codedRoomByCode.get(rightCode);
      if (leftRoom && rightRoom) {
        const cxLeft = polygonCentroid(leftRoom.polygon).x;
        const cxRight = polygonCentroid(rightRoom.polygon).x;
        if (!(cxLeft < cxRight)) {
          pushError(
            'ZONE_D_ORDER_VIOLATION',
            `Zone D left-to-right reverse order violated: centroid X(${leftCode})=${cxLeft.toFixed(1)} must be < X(${rightCode})=${cxRight.toFixed(1)}.`,
            leftRoom.id,
          );
        }
      }
    }

    const d10 = codedRoomByCode.get('D10');
    const d09 = codedRoomByCode.get('D09');
    if (d10 && d09) {
      const gapD10D09 =
        computeBoundingBox(d09.polygon).minX - computeBoundingBox(d10.polygon).maxX;
      if (gapD10D09 <= 20) {
        pushError(
          'ZONE_D10_CORRIDOR_GAP_MISSING',
          `Expected vertical corridor gap between standalone D10 and D09 (> 20 units), got ${gapD10D09.toFixed(1)}.`,
          d10.id,
        );
      }
    }

    const d06 = codedRoomByCode.get('D06');
    const d05 = codedRoomByCode.get('D05');
    if (d06 && d05) {
      const gapD06D05 =
        computeBoundingBox(d05.polygon).minX - computeBoundingBox(d06.polygon).maxX;
      if (gapD06D05 <= 20) {
        pushError(
          'ZONE_D_CENTRAL_GAP_MISSING',
          `Expected central cross-corridor gap between D06 and D05 (> 20 units), got ${gapD06D05.toFixed(1)}.`,
          d06.id,
        );
      }
    }

    // 9c. Zone E reverse left-to-right centroid X order: E08 -> E07 -> ... -> E01 + MEP gap
    const zoneESequence = EXPECTED_KEANGNAM_F04_CODED_ROOMS_BY_ZONE['zone-e'];
    for (let i = 0; i < zoneESequence.length - 1; i++) {
      const leftCode = zoneESequence[i];
      const rightCode = zoneESequence[i + 1];
      const leftRoom = codedRoomByCode.get(leftCode);
      const rightRoom = codedRoomByCode.get(rightCode);
      if (leftRoom && rightRoom) {
        const cxLeft = polygonCentroid(leftRoom.polygon).x;
        const cxRight = polygonCentroid(rightRoom.polygon).x;
        if (!(cxLeft < cxRight)) {
          pushError(
            'ZONE_E_ORDER_VIOLATION',
            `Zone E left-to-right reverse order violated: centroid X(${leftCode})=${cxLeft.toFixed(1)} must be < X(${rightCode})=${cxRight.toFixed(1)}.`,
            leftRoom.id,
          );
        }
      }
    }

    const e06 = codedRoomByCode.get('E06');
    const e05 = codedRoomByCode.get('E05');
    if (e06 && e05) {
      const gapE06E05 =
        computeBoundingBox(e05.polygon).minX - computeBoundingBox(e06.polygon).maxX;
      if (gapE06E05 <= 100) {
        pushError(
          'ZONE_E_MEP_GAP_MISSING',
          `Expected technical MEP cluster gap between E06 and E05 (> 100 units), got ${gapE06E05.toFixed(1)}.`,
          e06.id,
        );
      }
    }

    // 9d. Non-sequential A11 west of A10 & north of B12A; B12A east of B12
    const a11 = codedRoomByCode.get('A11');
    const a10 = codedRoomByCode.get('A10');
    const b12a = codedRoomByCode.get('B12A');
    const b12 = codedRoomByCode.get('B12');
    if (a11 && a10) {
      const cA11 = polygonCentroid(a11.polygon);
      const cA10 = polygonCentroid(a10.polygon);
      if (!(cA11.x < cA10.x)) {
        pushError(
          'A11_NOT_WEST_OF_A10',
          `A11 must sit west of A10: X(A11)=${cA11.x.toFixed(1)} vs X(A10)=${cA10.x.toFixed(1)}.`,
          a11.id,
        );
      }
    }
    if (a11 && b12a) {
      const cA11 = polygonCentroid(a11.polygon);
      const cB12A = polygonCentroid(b12a.polygon);
      if (!(cA11.y < cB12A.y)) {
        pushError(
          'A11_NOT_NORTH_OF_B12A',
          `A11 must sit north of (above) B12A: Y(A11)=${cA11.y.toFixed(1)} vs Y(B12A)=${cB12A.y.toFixed(1)}.`,
          a11.id,
        );
      }
    }
    if (b12 && b12a) {
      const cB12 = polygonCentroid(b12.polygon);
      const cB12A = polygonCentroid(b12a.polygon);
      if (!(cB12.x < cB12A.x)) {
        pushError(
          'B12A_NOT_EAST_OF_B12',
          `B12A must sit east of B12: X(B12)=${cB12.x.toFixed(1)} vs X(B12A)=${cB12A.x.toFixed(1)}.`,
          b12a.id,
        );
      }
    }

    // 9e. A05-1 and A05-2 distinct entities grouped under keangnam-f04-group-a05
    const a05_1 = codedRoomByCode.get('A05-1');
    const a05_2 = codedRoomByCode.get('A05-2');
    const groupA05 = groupMap.get('keangnam-f04-group-a05');
    if (!groupA05) {
      pushError(
        'MISSING_GROUP_A05',
        'Missing mandatory LogicalRoomGroup "keangnam-f04-group-a05".',
      );
    } else {
      if (groupA05.groupCode !== 'A05') {
        pushError(
          'INVALID_GROUP_A05_CODE',
          `Group "keangnam-f04-group-a05" must have groupCode === "A05".`,
          groupA05.id,
        );
      }
      if (groupA05.partitionMechanicsVerified !== false) {
        pushError(
          'FABRICATED_A05_PARTITION',
          `Group "keangnam-f04-group-a05" must have partitionMechanicsVerified === false.`,
          groupA05.id,
        );
      }
      if (
        !a05_1 ||
        !a05_2 ||
        a05_1.id === a05_2.id ||
        a05_1.logicalGroupId !== 'keangnam-f04-group-a05' ||
        a05_2.logicalGroupId !== 'keangnam-f04-group-a05'
      ) {
        pushError(
          'INVALID_A05_PAIR',
          'A05-1 and A05-2 must be separate entities both linked to logicalGroupId "keangnam-f04-group-a05".',
        );
      }
    }

    // 9f. E01 linked to keangnam-f04-poi-library and adjacent west of B10
    const e01 = codedRoomByCode.get('E01');
    const b10 = codedRoomByCode.get('B10');
    const poiLibrary = poiMap.get('keangnam-f04-poi-library');
    if (!e01 || !poiLibrary) {
      pushError(
        'MISSING_LIBRARY_LINK',
        'Room E01 and POI "keangnam-f04-poi-library" must both exist.',
      );
    } else {
      if (
        e01.category !== 'library' ||
        e01.linkedPoiId !== 'keangnam-f04-poi-library' ||
        poiLibrary.linkedRoomId !== e01.id ||
        !poiLibrary.isPermanent
      ) {
        pushError(
          'BROKEN_LIBRARY_LINK',
          'E01 must have category="library" and bidirectional link with permanent POI "keangnam-f04-poi-library".',
          e01.id,
        );
      }
    }
    if (e01 && b10) {
      if (!(polygonCentroid(e01.polygon).x < polygonCentroid(b10.polygon).x)) {
        pushError(
          'E01_B10_TOPOLOGY',
          'E01 (Library) must sit immediately west of B10.',
          e01.id,
        );
      }
    }

    // 9g. A07 curved seating arcs present
    const a07 = codedRoomByCode.get('A07');
    if (a07 && (!a07.decorativeArcs || a07.decorativeArcs.length < 4)) {
      pushError(
        'MISSING_A07_SEATING_ARCS',
        'Room A07 must preserve curved seating arc symbols in decorativeArcs.',
        a07.id,
      );
    }

    // 9h. Permanent POIs vs Event Check-in separation & Restrooms AB dual markers
    const permanentPois = dataset.pois.filter((p) => p.isPermanent);
    const eventPois = dataset.pois.filter((p) => !p.isPermanent);
    if (permanentPois.length !== 8) {
      pushError(
        'KEANGNAM_PERMANENT_POI_COUNT',
        `Expected 8 permanent campus POIs on Keangnam Floor 04, found ${permanentPois.length}.`,
      );
    }
    if (permanentPois.some((p) => p.category === 'event_checkin' || /check-?in/i.test(p.nameEn))) {
      pushError(
        'CHECKIN_IN_PERMANENT_POIS',
        'Temporary event Check-in POI must have isPermanent === false and be excluded from permanent campus baseline.',
      );
    }
    if (eventPois.length < 1) {
      pushError(
        'MISSING_EVENT_CHECKIN_POI',
        'Expected temporary AsiaCALL Check-in POI with isPermanent === false.',
      );
    }

    const restroomsAb = poiMap.get('keangnam-f04-poi-restrooms-ab');
    if (!restroomsAb || restroomsAb.markerPositions.length !== 2) {
      pushError(
        'RESTROOMS_AB_DUAL_MARKERS_REQUIRED',
        'POI "keangnam-f04-poi-restrooms-ab" must carry exactly 2 markerPositions for its dual core compartments.',
      );
    }

    const canteenPoi = poiMap.get('keangnam-f04-poi-canteen');
    if (
      canteenPoi &&
      (/tea-?break|luncheon/i.test(canteenPoi.nameEn) ||
        /tea-?break|luncheon/i.test(canteenPoi.nameVi))
    ) {
      pushError(
        'CANTEEN_EVENT_SUBTITLE_LEAK',
        'Permanent Canteen POI title must not hardcode "(Tea-break/Luncheon Area)"; store it in EventOverlay.poiAnnotations.',
        canteenPoi.id,
      );
    }

    const asiacallOverlay = overlayMap.get('asiacall-2026');
    if (!asiacallOverlay) {
      pushError(
        'MISSING_ASIACALL_OVERLAY',
        'Missing mandatory EventOverlay "asiacall-2026".',
      );
    } else {
      const expectedPlenary = ['keangnam-f04-a05-1', 'keangnam-f04-a05-2'];
      const expectedParallel = [
        'keangnam-f04-a02',
        'keangnam-f04-a03',
        'keangnam-f04-a04',
        'keangnam-f04-a05-1',
        'keangnam-f04-a05-2',
        'keangnam-f04-a06',
        'keangnam-f04-a07',
        'keangnam-f04-a08',
        'keangnam-f04-a11',
      ];
      for (const pid of expectedPlenary) {
        if (!asiacallOverlay.plenaryRoomIds.includes(pid)) {
          pushError(
            'ASIACALL_MISSING_PLENARY_ROOM',
            `asiacall-2026 plenaryRoomIds is missing "${pid}".`,
            asiacallOverlay.id,
          );
        }
      }
      for (const pid of expectedParallel) {
        if (!asiacallOverlay.parallelRoomIds.includes(pid)) {
          pushError(
            'ASIACALL_MISSING_PARALLEL_ROOM',
            `asiacall-2026 parallelRoomIds is missing "${pid}".`,
            asiacallOverlay.id,
          );
        }
      }
    }

    // 9i. Navigation graph connectivity from default ingress nodes
    if (dataset.navigation.defaultStartNodeIds.length > 0) {
      const adj = new Map<string, string[]>();
      for (const node of dataset.navigation.nodes) {
        adj.set(node.id, []);
      }
      for (const edge of dataset.navigation.edges) {
        if (!edge.traversableByDefault) continue;
        adj.get(edge.fromNodeId)?.push(edge.toNodeId);
        if (edge.bidirectional) {
          adj.get(edge.toNodeId)?.push(edge.fromNodeId);
        }
      }
      const visited = new Set<string>();
      const queue: string[] = [];
      for (const startId of dataset.navigation.defaultStartNodeIds) {
        if (navNodeMap.has(startId)) {
          visited.add(startId);
          queue.push(startId);
        }
      }
      while (queue.length > 0) {
        const curr = queue.shift();
        if (!curr) break;
        for (const nxt of adj.get(curr) ?? []) {
          if (!visited.has(nxt)) {
            visited.add(nxt);
            queue.push(nxt);
          }
        }
      }
      for (const cRoom of codedRooms) {
        const roomNodes = dataset.navigation.nodes.filter((n) => n.roomId === cRoom.id);
        if (roomNodes.length > 0 && !roomNodes.some((n) => visited.has(n.id))) {
          pushError(
            'UNREACHABLE_CODED_ROOM',
            `Coded room "${cRoom.id}" (${cRoom.roomCode}) threshold node is unreachable from default ingress nodes.`,
            cRoom.id,
          );
        }
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    stats: {
      codedRoomCount: dataset.rooms.filter((r) => r.kind === 'coded_room').length,
      functionalSpaceCount: dataset.rooms.filter((r) => r.kind === 'functional_space').length,
      unmappedAreaCount: dataset.rooms.filter((r) => r.kind === 'unmapped_area').length,
      buildingCoreCount: dataset.rooms.filter((r) => r.kind === 'building_core').length,
      permanentPoiCount: dataset.pois.filter((p) => p.isPermanent).length,
      eventPoiCount: dataset.pois.filter((p) => !p.isPermanent).length,
      wallCount: dataset.walls.length,
      doorCount: dataset.doors.length,
      corridorCount: dataset.corridors.length,
      navNodeCount: dataset.navigation.nodes.length,
      navEdgeCount: dataset.navigation.edges.length,
    },
  };
}
