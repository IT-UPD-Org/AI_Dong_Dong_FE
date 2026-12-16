export type ThemeMode = 'light' | 'dark';

export type RendererMode = '2d' | '2.5d';

export type MapUiStatus = 'ready' | 'loading' | 'missing-data' | 'error';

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

export type CampusAvailabilityStatus = 'active' | 'available' | 'coming-soon';

export interface CampusOption {
  readonly id: string;
  readonly name: string;
  readonly shortName: string;
  readonly address?: string;
  readonly status: CampusAvailabilityStatus;
  readonly badgeText?: string;
}

export interface FloorOption {
  readonly id: string;
  readonly level: number;
  readonly label: string;
  readonly shortLabel?: string;
  readonly buildingName: string;
  readonly scopeIndicator?: string;
  readonly available?: boolean;
}

export type EventRoleKind = 'plenary' | 'parallel' | 'checkin' | 'catering' | 'info';

export interface EventSessionRole {
  readonly eventId: string;
  readonly eventName: string;
  readonly roleKind: EventRoleKind;
  readonly label: string;
  readonly detail?: string;
}

export interface RoomMemberRef {
  readonly id: string;
  readonly code: string;
  readonly label: string;
}

/**
 * Pure presentation view-model for a selected room, functional space, logical room group, or POI.
 * Intentionally excludes fabricated quantitative metrics (areaSqm, capacity) and raw geometry.
 */
export interface RoomDetailViewModel {
  readonly id: string;
  readonly code: string | null;
  readonly titleVi: string;
  readonly titleEn?: string;
  readonly zoneLabel: string;
  readonly floorLabel: string;
  readonly category: RoomCategory;
  readonly categoryLabel: string;
  readonly verificationStatus: VerificationStatus;
  readonly accessStatus: AccessStatus;
  readonly aliases?: readonly string[];
  readonly notes?: readonly string[];
  readonly uncertainties?: readonly string[];
  readonly isLogicalGroup?: boolean;
  readonly memberRooms?: readonly RoomMemberRef[];
  readonly eventRole?: EventSessionRole | null;
  readonly routable?: boolean;
}

export interface SearchResultSubItem {
  readonly id: string;
  readonly code: string;
  readonly label: string;
}

export interface SearchResultItem {
  readonly id: string;
  readonly kind: 'room' | 'group' | 'poi';
  readonly code?: string | null;
  readonly titleVi: string;
  readonly titleEn?: string;
  readonly subtitle?: string;
  readonly zoneLabel?: string;
  readonly category: RoomCategory;
  readonly verificationStatus?: VerificationStatus;
  readonly eventOnly?: boolean;
  readonly subItems?: readonly SearchResultSubItem[];
}

export interface SearchResultGroup {
  readonly id: string;
  readonly label: string;
  readonly items: readonly SearchResultItem[];
}

export interface QuickFilterOption {
  readonly id: string;
  readonly label: string;
  readonly query: string;
  readonly category: RoomCategory;
  readonly targetId?: string;
}

export interface RouteEndpointOption {
  readonly id: string;
  readonly label: string;
  readonly code?: string | null;
  readonly zoneLabel?: string;
  readonly category?: RoomCategory;
  readonly isSuggestedStart?: boolean;
}

export type RouteStepDirection = 'start' | 'straight' | 'left' | 'right' | 'arrive';

export interface RouteStepViewModel {
  readonly id: string;
  readonly instruction: string;
  readonly landmark?: string;
  readonly direction?: RouteStepDirection;
}

export interface RouteViewModel {
  readonly status: 'idle' | 'available' | 'unavailable';
  readonly origin?: RouteEndpointOption | null;
  readonly destination?: RouteEndpointOption | null;
  readonly verificationStatus?: VerificationStatus;
  readonly usesImageDerivedSegments?: boolean;
  readonly steps: readonly RouteStepViewModel[];
  readonly warnings?: readonly string[];
  readonly unavailableReason?: string;
  /**
   * Metric distance may ONLY be rendered when both `hasVerifiedMetricScale === true`
   * and `verifiedDistanceMeters` is a positive finite number.
   */
  readonly hasVerifiedMetricScale?: boolean;
  readonly verifiedDistanceMeters?: number | null;
}

export interface EventLegendItem {
  readonly id: string;
  readonly label: string;
  readonly roleKind: 'plenary' | 'parallel' | 'checkin';
}

export interface EventOverlayMetadata {
  readonly id: string;
  readonly label: string;
  readonly shortLabel?: string;
  readonly description?: string;
  readonly legendItems?: readonly EventLegendItem[];
}

export type LegendSwatchKind =
  | 'room'
  | 'library'
  | 'hall'
  | 'multimedia'
  | 'canteen'
  | 'restroom'
  | 'elevator'
  | 'open_space'
  | 'entrance'
  | 'core'
  | 'route'
  | 'event-plenary'
  | 'event-parallel'
  | 'event-checkin';

export interface LegendItem {
  readonly id: string;
  readonly label: string;
  readonly swatch: LegendSwatchKind;
  readonly group: 'spaces' | 'amenities' | 'non-routable' | 'navigation' | 'event';
}

export interface MapStateError {
  readonly title?: string;
  readonly message: string;
  readonly code?: string;
}
