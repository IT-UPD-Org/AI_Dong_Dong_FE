import type { ReactNode } from 'react';
import type {
  Point2D,
  SpatialFloorDataset,
  VerificationStatus,
} from '../../core';
import type { ThemeMode } from '../../keangnam-ui';

/**
 * Shared imperative viewport controller implemented identically by
 * both `Keangnam2DRenderer` (Wave 2 Agent 05) and `Keangnam25DRenderer` (Wave 2 Agent 06).
 * Owned by Coordinator (Leader) — workers must import, not modify, this contract.
 */
export interface KeangnamViewportHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  fitFloor: (animate?: boolean) => void;
  resetCamera: (animate?: boolean) => void;
  focusRoom: (roomId: string, animate?: boolean) => void;
  focusPoint: (point: Point2D, zoom?: number, animate?: boolean) => void;
  orbitLeft?: () => void;
  orbitRight?: () => void;
}

/**
 * Shared spatial & interaction props consumed identically by both
 * 2D vector and 2.5D Three.js renderers so switching modes preserves 100% of UI state.
 */
export interface KeangnamRendererSharedProps {
  readonly dataset: SpatialFloorDataset;
  readonly themeMode: ThemeMode;
  readonly selectedRoomId: string | null;
  /** Multi-room highlight list (e.g. A05 logical group members A05-1 + A05-2, or active search hits). */
  readonly highlightedRoomIds?: readonly string[];
  readonly hoveredRoomId?: string | null;
  readonly selectedPoiId?: string | null;
  readonly activeRoutePoints?: readonly Point2D[] | null;
  readonly routeOriginPoint?: Point2D | null;
  readonly routeDestinationPoint?: Point2D | null;
  readonly routeVerificationStatus?: VerificationStatus;
  readonly eventOverlayActive?: boolean;
  readonly activeEventOverlayId?: string | null;
  readonly embedded?: boolean;
  readonly interactive?: boolean;
  readonly onSelectRoom: (roomId: string | null) => void;
  readonly onHoverRoom?: (roomId: string | null) => void;
  readonly onSelectPoi?: (poiId: string) => void;
}

export interface Keangnam25DRendererProps extends KeangnamRendererSharedProps {
  /** Deterministic override for testing and graceful WebGL degradation. */
  readonly forceWebglFallback?: boolean;
  readonly onWebglSupportChange?: (supported: boolean) => void;
  readonly renderFallback2D?: () => ReactNode;
}
