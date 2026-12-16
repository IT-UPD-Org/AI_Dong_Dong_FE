import type * as THREE from 'three';
import type {
  BoundingBox2D,
  PoiCategory,
  Point2D,
  RouteResult,
  SpatialFloorDataset,
  SpatialRoom,
  SpatialRoomKind,
  SpatialZoneId,
} from '../../core/types/spatial';
import type { ThemeMode } from '../../keangnam-ui/types';

/**
 * Linear deterministic mapping from canonical floor space (top-left, +X right, +Y down)
 * into Three.js world XZ plane (+X east/right, +Z south/down, +Y elevation up).
 */
export interface CanonicalToWorldTransform {
  readonly centerX: number;
  readonly centerY: number;
  readonly divisor: number;
  readonly worldBounds: {
    readonly minX: number;
    readonly maxX: number;
    readonly minZ: number;
    readonly maxZ: number;
    readonly width: number;
    readonly depth: number;
  };
}

export interface WorldPoint3D {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface ViewportState25D {
  readonly center: Point2D;
  readonly zoom: number;
  readonly azimuthDeg: number;
  readonly elevationDeg: number;
}

export interface DisposalStats {
  readonly geometriesDisposed: number;
  readonly materialsDisposed: number;
  readonly texturesDisposed: number;
  readonly rendererDisposed: boolean;
  readonly listenersRemoved: number;
}

export interface RoomMeshRecord {
  readonly room: SpatialRoom;
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  readonly outline: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  readonly baseY: number;
  readonly height: number;
  readonly topY: number;
  readonly decorativeArcGroup: THREE.Group | null;
}

export interface EventTemporaryZoneMeshRecord {
  readonly id: string;
  readonly poiId: string;
  readonly overlayId: string;
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  readonly outline: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
}

export interface ExtrudedSceneMetrics {
  readonly hasFloorSlab: boolean;
  readonly corridorCount: number;
  readonly totalRoomCount: number;
  readonly roomCountsByKind: Readonly<Record<SpatialRoomKind, number>>;
  readonly decorativeArcCount: number;
  readonly wallCountsByKind: {
    readonly exterior: number;
    readonly partition: number;
    readonly core: number;
    readonly dashed_partition: number;
    readonly column: number;
  };
  readonly doorThresholdCount: number;
  readonly eventTemporaryZoneCount: number;
  readonly activeRouteSegmentCount: number;
}

export interface ExtrudedWallMeshBundle {
  readonly exterior: THREE.Mesh | null;
  readonly partition: THREE.Mesh | null;
  readonly core: THREE.Mesh | null;
  readonly column: THREE.Mesh | null;
  readonly dashedPartition: THREE.Group | null;
}

export interface ExtrudedFloorSceneData {
  readonly dataset: SpatialFloorDataset;
  readonly transform: CanonicalToWorldTransform;
  readonly rootGroup: THREE.Group;
  readonly floorSlabMesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  readonly floorOutline: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  readonly corridorsMesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | null;
  readonly roomMeshes: Map<string, RoomMeshRecord>;
  readonly raycastTargets: THREE.Mesh[];
  readonly wallMeshes: ExtrudedWallMeshBundle;
  readonly doorThresholdsMesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | null;
  readonly eventOverlayGroup: THREE.Group;
  readonly eventTemporaryZones: EventTemporaryZoneMeshRecord[];
  readonly routeGroup: THREE.Group;
  readonly materials: {
    readonly floorSlab: THREE.MeshStandardMaterial;
    readonly floorOutline: THREE.LineBasicMaterial;
    readonly corridor: THREE.MeshStandardMaterial;
    readonly wallTop: THREE.MeshStandardMaterial;
    readonly wallSide: THREE.MeshStandardMaterial;
    readonly wallExteriorTop: THREE.MeshStandardMaterial;
    readonly wallExteriorSide: THREE.MeshStandardMaterial;
    readonly coreWallTop: THREE.MeshStandardMaterial;
    readonly coreWallSide: THREE.MeshStandardMaterial;
    readonly columnTop: THREE.MeshStandardMaterial;
    readonly columnSide: THREE.MeshStandardMaterial;
    readonly dashedLine: THREE.LineDashedMaterial;
    readonly dashedCurb: THREE.MeshStandardMaterial;
    readonly doorThreshold: THREE.MeshStandardMaterial;
    readonly decorativeArc: THREE.LineBasicMaterial;
    readonly wallEdges: THREE.LineBasicMaterial;
    readonly dropShadow: THREE.MeshBasicMaterial;
  };
  metrics: ExtrudedSceneMetrics;
}

export interface SceneVisualState {
  readonly themeMode: ThemeMode;
  readonly selectedRoomId: string | null;
  readonly hoveredRoomId: string | null;
  readonly highlightedRoomIds: readonly string[];
  readonly eventOverlayActive: boolean;
  readonly activeEventOverlayId?: string | null;
}

export interface ProjectedRoomLabel {
  readonly id: string;
  readonly roomId: string;
  readonly text: string;
  readonly subtitle: string | null;
  readonly screenX: number;
  readonly screenY: number;
  readonly priority: number;
  readonly isSelected: boolean;
  readonly isHighlighted: boolean;
  readonly isHovered: boolean;
  readonly isLandmark: boolean;
  readonly eventRole: 'plenary' | 'parallel' | null;
}

export interface ProjectedPoiMarker {
  readonly id: string;
  readonly poiId: string;
  readonly markerIndex: number;
  readonly label: string;
  readonly subtitle: string | null;
  readonly category: PoiCategory;
  readonly linkedRoomId: string | null;
  readonly isEventOnly: boolean;
  readonly isSelected: boolean;
  readonly screenX: number;
  readonly screenY: number;
}

export interface ProjectedZoneLabel {
  readonly id: SpatialZoneId;
  readonly label: string;
  readonly screenX: number;
  readonly screenY: number;
}

export interface ProjectedOverlayResult {
  readonly rooms: ProjectedRoomLabel[];
  readonly pois: ProjectedPoiMarker[];
  readonly zones: ProjectedZoneLabel[];
}

export interface Keangnam25DRendererProps {
  readonly dataset: SpatialFloorDataset;
  readonly themeMode?: ThemeMode;
  readonly selectedRoomId?: string | null;
  readonly selectedPoiId?: string | null;
  readonly highlightedRoomIds?: readonly string[];
  readonly hoveredRoomId?: string | null;
  readonly activeRoute?: RouteResult | null;
  readonly eventOverlayActive?: boolean;
  readonly activeEventOverlayId?: string | null;
  readonly focusTargetPoint?: Point2D | null;
  readonly initialViewport?: {
    readonly center?: Point2D;
    readonly zoom?: number;
  } | null;
  readonly className?: string;
  readonly onSelectRoom?: (roomId: string | null) => void;
  readonly onSelectPoi?: (poiId: string) => void;
  readonly onHoverRoom?: (roomId: string | null) => void;
  readonly onViewportChange?: (state: ViewportState25D) => void;
  readonly onWebGLUnavailable?: (reason: string) => void;
}

export interface Keangnam25DRendererHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  fitToFloor: () => void;
  resetView: () => void;
  rotateBy: (deltaRad: number) => void;
  orbitLeft: () => void;
  orbitRight: () => void;
  focusRoom: (roomId: string) => void;
  focusPoi: (poiId: string) => void;
  focusBounds: (bbox: BoundingBox2D) => void;
  getCameraState: () => ViewportState25D;
  getDisposalStats: () => DisposalStats;
}
