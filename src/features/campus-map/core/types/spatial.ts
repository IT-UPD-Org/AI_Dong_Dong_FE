/**
 * Canonical Spatial Contract for UAI Smart Campus Map Indoor Digital Twins.
 *
 * Single source of truth for 2D/2.5D renderers, spatial index, search,
 * pedestrian wayfinding, and event overlays (e.g. Keangnam Landmark 72 Level 04).
 *
 * Anti-fabrication guarantees:
 * - Zero unverified metric distances (metersPerUnit is strictly null when hasMetricScale is false).
 * - Zero unverified geographic bearings or per-room GPS lat/lng when hasGeographicNorth is false.
 * - Zero fabricated room capacities, floor areas (m²), fire exits, or ADA claims.
 */

export interface Point2D {
  x: number;
  y: number;
}

export interface BoundingBox2D {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface LineSegment2D {
  start: Point2D;
  end: Point2D;
}

export type VerificationStatus = 'confirmed' | 'image-derived' | 'unverified';

export type AccessStatus = 'public' | 'restricted' | 'unknown';

export type RoomCategory =
  | 'classroom'
  | 'hall'
  | 'library'
  | 'multimedia_lab'
  | 'canteen'
  | 'restroom'
  | 'elevator'
  | 'open_space'
  | 'entrance'
  | 'core'
  | 'service'
  | 'unknown'
  | 'unspecified';

export type SpatialRoomKind =
  | 'coded_room'
  | 'functional_space'
  | 'unmapped_area'
  | 'building_core';

export type SpatialZoneId = 'zone-a' | 'zone-b' | 'zone-c' | 'zone-d' | 'zone-e';

export interface DecorativeArc {
  id: string;
  /** Simplified polyline vertices lying strictly inside the parent room polygon (e.g. A07 curved seating tiers). */
  points: Point2D[];
  kind?: 'seating_tier' | 'architectural';
}

export interface SpatialBuilding {
  id: string;
  campusId: string;
  nameVi: string;
  nameEn: string;
  addressVi: string;
  addressEn: string;
  floorIds: string[];
  scopeNoteVi: string;
  scopeNoteEn: string;
  sourceRefs: string[];
  verificationStatus: VerificationStatus;
}

export interface SpatialCampus {
  id: string;
  /** Bridges case-insensitively to TIMETABLE_CAMPUS_REGISTRY.KEANGNAM ("KEANGNAM"). */
  timetableCode: string;
  shortCode: string;
  nameVi: string;
  nameEn: string;
  shortNameVi: string;
  shortNameEn: string;
  universityVi: string;
  universityEn: string;
  addressVi: string;
  addressEn: string;
  defaultBuildingId: string;
  defaultFloorId: string;
  buildings: SpatialBuilding[];
  disclaimerVi: string;
  disclaimerEn: string;
  sourceRefs: string[];
}

export interface SpatialReferenceImage {
  path: string;
  widthPx: number;
  heightPx: number;
  sourceSha256?: string;
}

export interface SpatialCoordinateSystem {
  width: number;
  height: number;
  origin: 'top-left';
  xAxis: 'right';
  yAxis: 'down';
  unit: 'canonical_planar';
  /** Canonical X = pixelToCanonicalScale * px (5.0 for 2000x1250 -> 10000x6250). */
  pixelToCanonicalScale: number;
  /** Exact linear divisor mapping canonical space (10000x6250) to 2.5D world space (200x125). */
  rendererWorldDivisor: number;
  referenceImage: SpatialReferenceImage;
  /** Explicitly null when no verified engineering metric scale bar exists. */
  metersPerUnit: number | null;
  /** Explicitly null when no geographic North arrow exists on the source plan. */
  northBearingDeg: number | null;
}

export interface SpatialFloor {
  id: string;
  campusId: string;
  buildingId: string;
  level: number;
  labelVi: string;
  labelEn: string;
  planStatus: 'simulated' | 'surveyed' | 'no_data';
  hasMetricScale: boolean;
  hasGeographicNorth: boolean;
  emergencyEgressVerified: boolean;
  accessibilityStatus: VerificationStatus;
  coordinateSystem: SpatialCoordinateSystem;
  bounds: BoundingBox2D;
  /** Closed outer floor footprint polygon in canonical coordinates. */
  polygon: Point2D[];
  defaultIngressPoiIds: string[];
  disclaimerVi: string;
  disclaimerEn: string;
  sourceRefs: string[];
  verificationStatus: VerificationStatus;
}

export interface SpatialZone {
  id: SpatialZoneId;
  campusId: string;
  floorId: string;
  code: 'A' | 'B' | 'C' | 'D' | 'E';
  nameVi: string;
  nameEn: string;
  descriptionVi?: string;
  descriptionEn?: string;
  polygon: Point2D[];
  labelPosition: Point2D;
  roomIds: string[];
  verificationStatus: VerificationStatus;
}

export interface SpatialRoom {
  id: string;
  campusId: string;
  floorId: string;
  zoneId: SpatialZoneId;
  kind: SpatialRoomKind;
  /** Official readable room code ("A01".."E01") for coded_room; null for non-coded spaces, gray blocks, and cores. */
  roomCode: string | null;
  nameVi?: string;
  nameEn?: string;
  aliases: string[];
  category: RoomCategory;
  polygon: Point2D[];
  labelPosition: Point2D;
  doorIds: string[];
  sourceRefs: string[];
  verificationStatus: VerificationStatus;
  accessStatus: AccessStatus;
  logicalGroupId?: string;
  linkedPoiId?: string;
  decorativeArcs?: DecorativeArc[];
  notes?: string;
}

export interface LogicalRoomGroup {
  id: string;
  campusId: string;
  floorId: string;
  zoneId: SpatialZoneId;
  groupCode: string;
  nameVi: string;
  nameEn: string;
  aliases: string[];
  memberRoomIds: string[];
  /** Explicitly false when physical partition mechanics (e.g. between A05-1 & A05-2) are unverified. */
  partitionMechanicsVerified: boolean;
  notes?: string;
  sourceRefs: string[];
  verificationStatus: VerificationStatus;
}

export type SpatialWallKind =
  | 'exterior'
  | 'partition'
  | 'core'
  | 'dashed_partition'
  | 'column';

export interface SpatialWall {
  id: string;
  floorId: string;
  kind: SpatialWallKind;
  start: Point2D;
  end: Point2D;
  /** Polyline vertices (2+ points) for wall segments/chains, or closed ring vertices for columns. */
  points: Point2D[];
  /** Optional closed polygon footprint for interior structural columns (e.g. in A01, A10, B02, B12, C22, E01). */
  polygon?: Point2D[];
  roomId?: string;
  thickness: number;
  /** True when pedestrian wayfinding edges must never cross this wall outside a traversable door opening. */
  blocksNavigation: boolean;
  roomIds?: string[];
  notes?: string;
  verificationStatus: VerificationStatus;
}

export type SpatialDoorKind =
  | 'single'
  | 'double'
  | 'corridor_double'
  | 'portal'
  | 'open_threshold';

export interface SpatialDoor {
  id: string;
  floorId: string;
  /** Primary room/space ID served by this door (null for pure corridor fire-door thresholds). */
  roomId: string | null;
  connectsToId?: string;
  position: Point2D;
  segment: LineSegment2D;
  width: number;
  kind: SpatialDoorKind;
  traversable: boolean;
  accessStatus: AccessStatus;
  verificationStatus: VerificationStatus;
  notes?: string;
}

export type SpatialCorridorKind =
  | 'main_corridor'
  | 'cross_corridor'
  | 'concourse'
  | 'vestibule';

export interface SpatialCorridor {
  id: string;
  floorId: string;
  nameVi: string;
  nameEn: string;
  kind: SpatialCorridorKind;
  polygon?: Point2D[];
  centerline: Point2D[];
  approxWidthUnits?: number;
  connectedZoneIds: SpatialZoneId[];
  accessStatus: AccessStatus;
  verificationStatus: VerificationStatus;
  notes?: string;
}

export type PoiCategory =
  | 'elevator'
  | 'restroom'
  | 'canteen'
  | 'multimedia_lab'
  | 'library'
  | 'open_space'
  | 'entrance'
  | 'parking_entrance'
  | 'event_checkin';

export interface PointOfInterest {
  id: string;
  campusId: string;
  floorId: string;
  zoneId: SpatialZoneId;
  nameVi: string;
  nameEn: string;
  aliases: string[];
  category: PoiCategory;
  /** True for permanent everyday campus facilities; false for event-only temporary POIs. */
  isPermanent: boolean;
  eventOverlayId?: string;
  linkedRoomId?: string;
  linkedRoomIds?: string[];
  /** Primary target anchor position on the floor plan. */
  position: Point2D;
  /** Supports single or multi-pin callouts (e.g. dual markers for Restrooms AB). */
  markerPositions: Point2D[];
  navNodeId?: string;
  isDefaultIngress?: boolean;
  sourceRefs: string[];
  verificationStatus: VerificationStatus;
  accessStatus: AccessStatus;
  notes?: string;
}

export type NavigationNodeKind =
  | 'corridor_junction'
  | 'corridor_waypoint'
  | 'door_threshold'
  | 'room_anchor'
  | 'room_threshold'
  | 'poi_anchor'
  | 'portal_ingress';

export interface NavigationNode {
  id: string;
  floorId: string;
  position: Point2D;
  kind: NavigationNodeKind;
  corridorId?: string;
  roomId?: string;
  doorId?: string;
  poiId?: string;
  labelVi?: string;
  labelEn?: string;
  verificationStatus: VerificationStatus;
  accessStatus: AccessStatus;
}

export interface NavigationEdge {
  id: string;
  floorId: string;
  fromNodeId: string;
  toNodeId: string;
  /** Dimensionless Euclidean planar cost in canonical units (NEVER meters). */
  planarCost: number;
  corridorId?: string;
  doorId?: string;
  bidirectional: boolean;
  traversableByDefault: boolean;
  verificationStatus: VerificationStatus;
  notes?: string;
}

export interface SpatialNavigationGraph {
  floorId: string;
  defaultStartNodeIds: string[];
  nodes: NavigationNode[];
  edges: NavigationEdge[];
}

export type EventRoomRole = 'plenary' | 'parallel' | 'plenary_and_parallel';

export interface EventRoomHighlight {
  roomId: string;
  roomCode: string;
  role: EventRoomRole;
  badgeVi: string;
  badgeEn: string;
}

export interface EventTemporaryZone {
  id: string;
  poiId: string;
  nameVi: string;
  nameEn: string;
  role: 'checkin';
  polygon: Point2D[];
  labelPosition: Point2D;
  /** Temporary event booths must never permanently block underlying campus corridors. */
  blocksPermanentCorridor: false;
  notes?: string;
}

export interface EventPoiAnnotation {
  poiId: string;
  subtitleVi: string;
  subtitleEn: string;
}

export interface EventOverlay {
  id: string;
  campusId: string;
  floorId: string;
  nameVi: string;
  nameEn: string;
  eventDates: string;
  /** Must be false so everyday student campus view is always the default state. */
  enabledByDefault: false;
  isPermanent: false;
  plenaryRoomIds: string[];
  parallelRoomIds: string[];
  roomHighlights: EventRoomHighlight[];
  temporaryZones: EventTemporaryZone[];
  poiAnnotations: EventPoiAnnotation[];
  sourceRefs: string[];
  verificationStatus: VerificationStatus;
}

export interface RouteResult {
  floorId: string;
  points: Point2D[];
  verificationStatus: VerificationStatus;
  instructions: string[];
  /** Omitted whenever floor.hasMetricScale is false. */
  distanceMeters?: number;
  warnings: string[];
  nodeIds?: string[];
  edgeIds?: string[];
}

export interface SpatialZonesFile {
  floorId: string;
  zones: SpatialZone[];
}

export interface SpatialRoomsFile {
  floorId: string;
  logicalGroups: LogicalRoomGroup[];
  rooms: SpatialRoom[];
}

export interface SpatialWallsFile {
  floorId: string;
  walls: SpatialWall[];
}

export interface SpatialDoorsFile {
  floorId: string;
  doors: SpatialDoor[];
}

export interface SpatialCorridorsFile {
  floorId: string;
  corridors: SpatialCorridor[];
}

export interface SpatialPoisFile {
  floorId: string;
  pois: PointOfInterest[];
}

export interface SpatialEventOverlaysFile {
  floorId: string;
  defaultActiveOverlayId: null;
  overlays: EventOverlay[];
}

export interface SpatialFloorDataset {
  campus: SpatialCampus;
  building: SpatialBuilding;
  floor: SpatialFloor;
  zones: SpatialZone[];
  logicalGroups: LogicalRoomGroup[];
  rooms: SpatialRoom[];
  walls: SpatialWall[];
  doors: SpatialDoor[];
  corridors: SpatialCorridor[];
  pois: PointOfInterest[];
  navigation: SpatialNavigationGraph;
  eventOverlays: EventOverlay[];
}
