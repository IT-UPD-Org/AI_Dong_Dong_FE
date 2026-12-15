import type {
  BoundingBox2D,
  Point2D,
  RouteResult,
  SpatialFloorDataset,
  SpatialZoneId,
} from '../../core/types/spatial';
import type { ThemeMode } from '../../keangnam-ui/types';
import type { ViewportSafeInsets } from './geometryUtils';

/**
 * Exact 11 ordered SVG layers rendered by Keangnam2DRenderer from bottom to top.
 */
export const LAYER_ORDER = [
  '1-floor-outline',
  '2-zone-polygons',
  '3-room-surfaces',
  '4-walls-columns',
  '5-doors',
  '6-corridors',
  '7-room-labels',
  '8-poi-icons',
  '9-route-layer',
  '10-selection-hover',
  '11-event-overlay',
] as const;

export type Map2DLayerName = (typeof LAYER_ORDER)[number];

/** Camera viewport state in canonical floor coordinates for 2D <-> 2.5D synchronization. */
export interface ViewportState {
  readonly center: Point2D;
  readonly zoom: number;
}

export type SemanticZoomTier = 'low' | 'medium' | 'high';

export type ComputedLabelKind = 'zone' | 'landmark' | 'room' | 'functional';

export interface ComputedLabelItem {
  readonly id: string;
  readonly kind: ComputedLabelKind;
  readonly roomId?: string;
  readonly zoneId?: SpatialZoneId;
  readonly primaryText: string;
  readonly secondaryText?: string;
  readonly x: number;
  readonly y: number;
  readonly primaryFontSize: number;
  readonly secondaryFontSize?: number;
  readonly bbox: BoundingBox2D;
  readonly priority: number;
  readonly tier: SemanticZoomTier;
  readonly isLandmark?: boolean;
}

export interface SemanticLabelLayoutOptions {
  /** Current camera zoom scale (1.0 = default fit-to-floor view). */
  readonly zoom: number;
  readonly selectedRoomId?: string | null;
  readonly highlightedRoomIds?: readonly string[];
  readonly eventOverlayActive?: boolean;
  /** Zoom strictly below this value renders low-zoom overview headers & major landmarks. Default: 0.75. */
  readonly lowZoomMax?: number;
  /** Zoom greater than or equal to this value renders high-zoom room codes + subtitles. Default: 1.55. */
  readonly highZoomMin?: number;
}

/** Optional camera focus framing options preserving backward compatibility on imperative handle methods. */
export interface FocusCameraOptions {
  /** Fractional safe insets (`0..0.45` per side) reserved for floating HUD/side panels. */
  readonly safeInsets?: ViewportSafeInsets;
  /** CSS pixel safe insets reserved for floating HUD/side panels (projected against live SVG rect). */
  readonly safeInsetsPx?: ViewportSafeInsets;
  /** Optional maximum zoom clamp override for the focus transition. */
  readonly maxZoom?: number;
}

/**
 * Imperative camera & viewport control handle exposed via ref on Keangnam2DRenderer.
 */
export interface Keangnam2DRendererHandle {
  zoomIn: (factor?: number, animate?: boolean) => void;
  zoomOut: (factor?: number, animate?: boolean) => void;
  zoomBy: (factor: number, animate?: boolean) => void;
  fitToFloor: (animate?: boolean) => void;
  resetView: (animate?: boolean) => void;
  focusRoom: (
    roomId: string,
    animate?: boolean,
    options?: FocusCameraOptions,
  ) => void;
  focusPoi: (
    poiId: string,
    animate?: boolean,
    options?: FocusCameraOptions,
  ) => void;
  focusBounds: (
    bbox: BoundingBox2D,
    paddingRatio?: number,
    animate?: boolean,
    options?: FocusCameraOptions,
  ) => void;
  focusPoint: (point: Point2D, targetZoom?: number, animate?: boolean) => void;
  getViewportState: () => ViewportState;
}

export interface Keangnam2DRendererProps {
  /** Canonical spatial floor dataset (10000 x 6250 coordinate space). */
  readonly dataset: SpatialFloorDataset;
  /** Architectural color theme mode. Defaults to 'light'. */
  readonly themeMode?: ThemeMode;
  /** Currently selected room/space ID. */
  readonly selectedRoomId?: string | null;
  /** Currently selected POI ID. */
  readonly selectedPoiId?: string | null;
  /** Optional externally controlled hovered room ID. */
  readonly hoveredRoomId?: string | null;
  /** Multi-room search or group highlights (e.g. A05 -> [A05-1, A05-2]). */
  readonly highlightedRoomIds?: readonly string[];
  /** Active pedestrian navigation path rendered in Layer 9. */
  readonly activeRoute?: RouteResult | null;
  /** Controls optional temporary event overlay (AsiaCALL 2026). Strictly false by default. */
  readonly eventOverlayActive?: boolean;
  /** Specific overlay ID to display when eventOverlayActive is true (defaults to first overlay). */
  readonly eventOverlayId?: string | null;
  /** Canonical target point to center when syncing from 2.5D or external deep link. */
  readonly focusTargetPoint?: Point2D | null;
  /** Initial camera viewport applied on mount (e.g. when switching from 2.5D to 2D). */
  readonly initialViewport?: ViewportState | null;
  /** Optional initial zoom scale when no initialViewport is provided (defaults to 1.0). */
  readonly initialZoom?: number;
  /** Optional fractional safe insets (`0..0.45`) applied when focusing rooms or route bounds. */
  readonly safeInsets?: ViewportSafeInsets;
  /** Optional CSS pixel safe insets applied when focusing rooms or route bounds. */
  readonly safeInsetsPx?: ViewportSafeInsets;
  /** Fired whenever pan or zoom updates the canonical camera state. */
  readonly onViewportChange?: (state: ViewportState) => void;
  /** Fired when user selects a room/space, or clears selection via background click / Escape. */
  readonly onSelectRoom?: (roomId: string | null) => void;
  /** Fired when user selects a POI marker, passing both poiId and optional linkedRoomId. */
  readonly onSelectPoi?: (poiId: string | null, linkedRoomId?: string | null) => void;
  /** Fired when pointer or keyboard focus hovers a room/space. */
  readonly onHoverRoom?: (roomId: string | null) => void;
  readonly className?: string;
  readonly ariaLabel?: string;
}
