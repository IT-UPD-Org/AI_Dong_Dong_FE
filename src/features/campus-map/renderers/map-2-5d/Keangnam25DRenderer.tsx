import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import { Calendar, MapPin } from 'lucide-react';
import { computeBoundingBox } from '../../core/geometry/polygon';
import type { BoundingBox2D, PoiCategory, RoomCategory } from '../../core/types/spatial';
import { getCategoryIcon } from '../../keangnam-ui/categoryIcons';
import { getKeangnamThemeTokens } from '../../keangnam-ui/tokens';
import {
  applyPoseToOrthographicCamera,
  clampElevationRad,
  clampTargetToFloorBounds,
  clampZoom,
  computeBaseHalfHeight,
  computeDefaultFloorPose,
  computeFocusBoundsPose,
  DEFAULT_CAMERA_AZIMUTH_DEG,
  DEFAULT_CAMERA_ELEVATION_DEG,
  degToRad,
  easeOutCubic,
  poseToViewportState,
  screenDeltaToGroundPan,
  screenPointToGroundXZ,
  type CameraPose,
} from './cameraController';
import {
  applyVisualStateToSceneData,
  buildExtrudedFloorSceneData,
  canonicalToWorld,
  createCanonicalToWorldTransform,
  disposeSceneResources,
  updateRouteOnSceneData,
} from './extrudeFloorGeometry';
import { computeProjectedOverlays } from './labelProjection';
import type {
  DisposalStats,
  ExtrudedFloorSceneData,
  Keangnam25DRendererHandle,
  Keangnam25DRendererProps,
  ProjectedOverlayResult,
  ViewportState25D,
} from './types';
import { detectWebGLSupport } from './webglDetect';

interface CameraTween {
  readonly startTime: number;
  readonly durationMs: number;
  readonly from: CameraPose;
  readonly to: CameraPose;
}

interface LightRig {
  readonly ambient: THREE.AmbientLight;
  readonly hemisphere: THREE.HemisphereLight;
  readonly keyDirectional: THREE.DirectionalLight;
  readonly rimDirectional: THREE.DirectionalLight;
}

const CAMERA_TWEEN_DURATION_MS = 420;
const ORBIT_STEP_RAD = Math.PI / 6; // 30° per toolbar/keyboard orbit step
const CLICK_DRAG_THRESHOLD_PX = 6;

const EMPTY_DISPOSAL_STATS: DisposalStats = {
  geometriesDisposed: 0,
  materialsDisposed: 0,
  texturesDisposed: 0,
  rendererDisposed: false,
  listenersRemoved: 0,
};

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function poiCategoryToRoomCategory(category: PoiCategory): RoomCategory {
  switch (category) {
    case 'parking_entrance':
      return 'entrance';
    case 'event_checkin':
      return 'unspecified';
    default:
      return category;
  }
}

function applyLightTheme(
  lights: LightRig,
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  themeMode: 'light' | 'dark',
): void {
  // Transparent WebGL canvas so the bright architectural studio radial backdrop shows cleanly behind the floorplate
  scene.background = null;
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.NeutralToneMapping;

  if (themeMode === 'dark') {
    renderer.toneMappingExposure = 1.16;
    lights.ambient.color.set('#e2e8f0');
    lights.ambient.intensity = 1.45;
    lights.hemisphere.color.set('#93c5fd');
    lights.hemisphere.groundColor.set('#1e293b');
    lights.hemisphere.intensity = 1.0;
    lights.keyDirectional.color.set('#f8fafc');
    lights.keyDirectional.intensity = 1.25;
    lights.rimDirectional.color.set('#60a5fa');
    lights.rimDirectional.intensity = 0.55;
  } else {
    renderer.toneMappingExposure = 1.05;
    lights.ambient.color.set('#ffffff');
    lights.ambient.intensity = 1.38;
    lights.hemisphere.color.set('#ffffff');
    lights.hemisphere.groundColor.set('#dbe4f0');
    lights.hemisphere.intensity = 0.96;
    lights.keyDirectional.color.set('#fffcf5');
    lights.keyDirectional.intensity = 0.92;
    lights.rimDirectional.color.set('#e0f2fe');
    lights.rimDirectional.intensity = 0.4;
  }
}

export const Keangnam25DRenderer = forwardRef<
  Keangnam25DRendererHandle,
  Keangnam25DRendererProps
>(function Keangnam25DRenderer(
  {
    dataset,
    themeMode = 'light',
    selectedRoomId = null,
    selectedPoiId = null,
    highlightedRoomIds = [],
    hoveredRoomId: controlledHoveredRoomId = null,
    activeRoute = null,
    eventOverlayActive = false,
    activeEventOverlayId = null,
    focusTargetPoint = null,
    initialViewport = null,
    className = '',
    onSelectRoom,
    onSelectPoi,
    onHoverRoom,
    onViewportChange,
    onWebGLUnavailable,
  },
  ref,
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);

  const [webglError, setWebglError] = useState<string | null>(null);
  const [internalHoveredRoomId, setInternalHoveredRoomId] = useState<string | null>(null);
  const [cursorStyle, setCursorStyle] = useState<'grab' | 'grabbing' | 'pointer'>('grab');
  const [overlays, setOverlays] = useState<ProjectedOverlayResult>({
    rooms: [],
    pois: [],
    zones: [],
  });

  const effectiveHoveredRoomId = controlledHoveredRoomId ?? internalHoveredRoomId;
  const tokens = useMemo(() => getKeangnamThemeTokens(themeMode), [themeMode]);

  // Mutable Three.js engine refs (kept out of React state to prevent 60fps reconciliation churn)
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.OrthographicCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const lightsRef = useRef<LightRig | null>(null);
  const sceneDataRef = useRef<ExtrudedFloorSceneData | null>(null);
  const disposalStatsRef = useRef<DisposalStats>(EMPTY_DISPOSAL_STATS);

  const viewportSizeRef = useRef<{ width: number; height: number }>({
    width: 960,
    height: 640,
  });
  const baseHalfHeightRef = useRef<number>(60);
  const poseRef = useRef<CameraPose>(computeDefaultFloorPose());
  const tweenRef = useRef<CameraTween | null>(null);
  const dirtyRef = useRef<boolean>(true);
  const rafIdRef = useRef<number>(0);
  const lastFocusedRoomIdRef = useRef<string | null>(
    initialViewport ? selectedRoomId : null,
  );
  const lastFocusedPointKeyRef = useRef<string | null>(null);

  // Latest props ref for callbacks inside native DOM / rAF listeners
  const latestPropsRef = useRef({
    dataset,
    themeMode,
    selectedRoomId,
    selectedPoiId,
    highlightedRoomIds,
    effectiveHoveredRoomId,
    eventOverlayActive,
    activeEventOverlayId,
    onSelectRoom,
    onSelectPoi,
    onHoverRoom,
    onViewportChange,
    onWebGLUnavailable,
  });
  latestPropsRef.current = {
    dataset,
    themeMode,
    selectedRoomId,
    selectedPoiId,
    highlightedRoomIds,
    effectiveHoveredRoomId,
    eventOverlayActive,
    activeEventOverlayId,
    onSelectRoom,
    onSelectPoi,
    onHoverRoom,
    onViewportChange,
    onWebGLUnavailable,
  };

  const syncProjectedOverlays = useCallback(() => {
    const camera = cameraRef.current;
    const sceneData = sceneDataRef.current;
    if (!camera || !sceneData) return;

    const { width, height } = viewportSizeRef.current;
    const lp = latestPropsRef.current;
    const next = computeProjectedOverlays({
      dataset: lp.dataset,
      transform: sceneData.transform,
      camera,
      viewportWidth: width,
      viewportHeight: height,
      zoom: poseRef.current.zoom,
      selectedRoomId: lp.selectedRoomId,
      selectedPoiId: lp.selectedPoiId,
      hoveredRoomId: lp.effectiveHoveredRoomId,
      highlightedRoomIds: lp.highlightedRoomIds,
      eventOverlayActive: lp.eventOverlayActive,
      activeEventOverlayId: lp.activeEventOverlayId,
    });
    setOverlays(next);
  }, []);

  const notifyViewportChange = useCallback(() => {
    const sceneData = sceneDataRef.current;
    const cb = latestPropsRef.current.onViewportChange;
    if (!sceneData || !cb) return;
    cb(poseToViewportState(poseRef.current, sceneData.transform));
  }, []);

  const scheduleRenderRef = useRef<() => void>(() => undefined);

  const renderFrame = useCallback(
    (now: number) => {
      rafIdRef.current = 0;
      const renderer = rendererRef.current;
      const scene = sceneRef.current;
      const camera = cameraRef.current;
      if (!renderer || !scene || !camera) return;

      let poseMoved = false;
      const activeTween = tweenRef.current;
      if (activeTween) {
        const elapsed = now - activeTween.startTime;
        const progress =
          activeTween.durationMs <= 0
            ? 1
            : Math.min(1, Math.max(0, elapsed / activeTween.durationMs));
        const eased = easeOutCubic(progress);

        poseRef.current = {
          targetX:
            activeTween.from.targetX +
            (activeTween.to.targetX - activeTween.from.targetX) * eased,
          targetZ:
            activeTween.from.targetZ +
            (activeTween.to.targetZ - activeTween.from.targetZ) * eased,
          zoom:
            activeTween.from.zoom +
            (activeTween.to.zoom - activeTween.from.zoom) * eased,
          azimuthRad:
            activeTween.from.azimuthRad +
            (activeTween.to.azimuthRad - activeTween.from.azimuthRad) * eased,
          elevationRad: clampElevationRad(
            activeTween.from.elevationRad +
              (activeTween.to.elevationRad - activeTween.from.elevationRad) * eased,
          ),
        };
        dirtyRef.current = true;
        poseMoved = true;

        if (progress >= 1) {
          tweenRef.current = null;
          notifyViewportChange();
        }
      }

      if (dirtyRef.current) {
        const { width, height } = viewportSizeRef.current;
        applyPoseToOrthographicCamera(
          camera,
          poseRef.current,
          baseHalfHeightRef.current,
          width,
          height,
        );
        renderer.render(scene, camera);
        dirtyRef.current = false;
        syncProjectedOverlays();
      }

      if (tweenRef.current || poseMoved) {
        if (tweenRef.current) {
          scheduleRenderRef.current();
        }
      }
    },
    [notifyViewportChange, syncProjectedOverlays],
  );

  const scheduleRender = useCallback(() => {
    dirtyRef.current = true;
    if (typeof window === 'undefined' || rafIdRef.current !== 0) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    rafIdRef.current = window.requestAnimationFrame(renderFrame);
  }, [renderFrame]);

  scheduleRenderRef.current = scheduleRender;

  const animateToPose = useCallback(
    (targetPose: CameraPose, instant = false) => {
      const clampedElev = clampElevationRad(targetPose.elevationRad);
      const clampedZoom = clampZoom(targetPose.zoom);
      const transform =
        sceneDataRef.current?.transform ??
        createCanonicalToWorldTransform(latestPropsRef.current.dataset.floor);
      const clampedTarget = clampTargetToFloorBounds(
        targetPose.targetX,
        targetPose.targetZ,
        transform,
      );

      const finalPose: CameraPose = {
        targetX: clampedTarget.targetX,
        targetZ: clampedTarget.targetZ,
        zoom: clampedZoom,
        azimuthRad: targetPose.azimuthRad,
        elevationRad: clampedElev,
      };

      const durationMs =
        instant || prefersReducedMotion() ? 0 : CAMERA_TWEEN_DURATION_MS;

      if (durationMs === 0 || !rendererRef.current) {
        tweenRef.current = null;
        poseRef.current = finalPose;
        if (rendererRef.current) {
          scheduleRender();
        }
        notifyViewportChange();
        return;
      }

      tweenRef.current = {
        startTime: performance.now(),
        durationMs,
        from: { ...poseRef.current },
        to: finalPose,
      };
      scheduleRender();
    },
    [notifyViewportChange, scheduleRender],
  );

  const fitToFloor = useCallback(() => {
    const defaultPose = computeDefaultFloorPose();
    animateToPose({
      targetX: defaultPose.targetX,
      targetZ: defaultPose.targetZ,
      zoom: 1,
      azimuthRad: poseRef.current.azimuthRad,
      elevationRad: poseRef.current.elevationRad,
    });
  }, [animateToPose]);

  const resetView = useCallback(() => {
    animateToPose(computeDefaultFloorPose());
  }, [animateToPose]);

  const rotateBy = useCallback(
    (deltaRad: number) => {
      const base = tweenRef.current?.to ?? poseRef.current;
      animateToPose({
        ...base,
        azimuthRad: base.azimuthRad + deltaRad,
      });
    },
    [animateToPose],
  );

  const zoomByFactor = useCallback(
    (factor: number) => {
      const base = tweenRef.current?.to ?? poseRef.current;
      animateToPose({
        ...base,
        zoom: clampZoom(base.zoom * factor),
      });
    },
    [animateToPose],
  );

  const focusBounds = useCallback(
    (bbox: BoundingBox2D) => {
      const transform =
        sceneDataRef.current?.transform ??
        createCanonicalToWorldTransform(latestPropsRef.current.dataset.floor);
      const { width, height } = viewportSizeRef.current;
      const base = tweenRef.current?.to ?? poseRef.current;
      const targetPose = computeFocusBoundsPose(
        bbox,
        transform,
        baseHalfHeightRef.current,
        width,
        height,
        base.azimuthRad,
        base.elevationRad,
      );
      animateToPose(targetPose);
    },
    [animateToPose],
  );

  const focusRoom = useCallback(
    (roomId: string) => {
      const room = latestPropsRef.current.dataset.rooms.find((r) => r.id === roomId);
      if (!room) return;
      focusBounds(computeBoundingBox(room.polygon));
    },
    [focusBounds],
  );

  const focusPoi = useCallback(
    (poiId: string) => {
      const ds = latestPropsRef.current.dataset;
      const poi = ds.pois.find((p) => p.id === poiId);
      if (!poi) return;
      if (poi.linkedRoomId) {
        const linked = ds.rooms.find((r) => r.id === poi.linkedRoomId);
        if (linked) {
          focusBounds(computeBoundingBox(linked.polygon));
          return;
        }
      }
      const pad = 280;
      focusBounds({
        minX: poi.position.x - pad,
        minY: poi.position.y - pad,
        maxX: poi.position.x + pad,
        maxY: poi.position.y + pad,
      });
    },
    [focusBounds],
  );

  useImperativeHandle(
    ref,
    () => ({
      zoomIn: () => zoomByFactor(1.32),
      zoomOut: () => zoomByFactor(1 / 1.32),
      fitToFloor,
      resetView,
      rotateBy,
      orbitLeft: () => rotateBy(-ORBIT_STEP_RAD),
      orbitRight: () => rotateBy(ORBIT_STEP_RAD),
      focusRoom,
      focusPoi,
      focusBounds,
      getCameraState: (): ViewportState25D => {
        const transform =
          sceneDataRef.current?.transform ??
          createCanonicalToWorldTransform(latestPropsRef.current.dataset.floor);
        return poseToViewportState(poseRef.current, transform);
      },
      getDisposalStats: (): DisposalStats => ({ ...disposalStatsRef.current }),
    }),
    [
      fitToFloor,
      focusBounds,
      focusPoi,
      focusRoom,
      resetView,
      rotateBy,
      zoomByFactor,
    ],
  );

  // Initialize Three.js WebGLRenderer, scene graph, lighting, ResizeObserver, and pointer/touch controls
  useEffect(() => {
    const host = canvasHostRef.current;
    const container = containerRef.current;
    if (!host || !container) return;

    const support = detectWebGLSupport();
    if (!support.supported) {
      const reason =
        support.reason ?? 'WebGL is unavailable in this browser environment.';
      setWebglError(reason);
      latestPropsRef.current.onWebGLUnavailable?.(reason);
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
        stencil: false,
        depth: true,
      });
    } catch (err: unknown) {
      const reason =
        err instanceof Error
          ? `Failed to initialize WebGL renderer: ${err.message}`
          : 'Failed to initialize WebGL renderer.';
      setWebglError(reason);
      latestPropsRef.current.onWebGLUnavailable?.(reason);
      return;
    }

    setWebglError(null);
    disposalStatsRef.current = EMPTY_DISPOSAL_STATS;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    renderer.domElement.setAttribute('data-testid', 'keangnam-25d-canvas');

    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const initRect = container.getBoundingClientRect();
    const initW = Math.max(initRect.width || 960, 1);
    const initH = Math.max(initRect.height || 640, 1);
    viewportSizeRef.current = { width: initW, height: initH };
    renderer.setSize(initW, initH, false);

    // Bright architectural studio lighting rig calibrated for modern PBR Three.js + soft 2K directional shadows
    const ambient = new THREE.AmbientLight('#ffffff', 1.38);
    const hemisphere = new THREE.HemisphereLight('#ffffff', '#dbe4f0', 0.96);
    const keyDirectional = new THREE.DirectionalLight('#fffcf5', 0.92);
    keyDirectional.position.set(70, 135, 85);
    keyDirectional.castShadow = true;
    keyDirectional.shadow.mapSize.set(2048, 2048);
    keyDirectional.shadow.camera.near = 40;
    keyDirectional.shadow.camera.far = 260;
    keyDirectional.shadow.camera.left = -84;
    keyDirectional.shadow.camera.right = 84;
    keyDirectional.shadow.camera.top = 68;
    keyDirectional.shadow.camera.bottom = -68;
    keyDirectional.shadow.bias = -0.0003;
    keyDirectional.shadow.normalBias = 0.025;

    const rimDirectional = new THREE.DirectionalLight('#e0f2fe', 0.4);
    rimDirectional.position.set(-80, 90, -65);

    scene.add(ambient, hemisphere, keyDirectional, rimDirectional);
    const lights: LightRig = {
      ambient,
      hemisphere,
      keyDirectional,
      rimDirectional,
    };

    const lp = latestPropsRef.current;
    applyLightTheme(lights, scene, renderer, lp.themeMode);

    // Deterministic extruded 2.5D scene built 100% from SpatialFloorDataset
    const sceneData = buildExtrudedFloorSceneData(dataset, lp.themeMode, {
      activeRoute,
      eventOverlayActive: lp.eventOverlayActive,
      activeEventOverlayId: lp.activeEventOverlayId,
      selectedRoomId: lp.selectedRoomId,
      hoveredRoomId: lp.effectiveHoveredRoomId,
      highlightedRoomIds: lp.highlightedRoomIds,
    });
    scene.add(sceneData.rootGroup);

    // Compute initial camera pose (preserving 2D viewport center/zoom when provided)
    const defaultPose = computeDefaultFloorPose();
    if (initialViewport?.center) {
      const worldCenter = canonicalToWorld(
        initialViewport.center,
        sceneData.transform,
        0,
      );
      const clamped = clampTargetToFloorBounds(
        worldCenter.x,
        worldCenter.z,
        sceneData.transform,
      );
      defaultPose.targetX = clamped.targetX;
      defaultPose.targetZ = clamped.targetZ;
    }
    if (
      typeof initialViewport?.zoom === 'number' &&
      Number.isFinite(initialViewport.zoom)
    ) {
      defaultPose.zoom = clampZoom(initialViewport.zoom);
    }

    poseRef.current = defaultPose;
    baseHalfHeightRef.current = computeBaseHalfHeight(
      sceneData.transform,
      initW,
      initH,
      degToRad(DEFAULT_CAMERA_AZIMUTH_DEG),
      degToRad(DEFAULT_CAMERA_ELEVATION_DEG),
    );

    const camera = new THREE.OrthographicCamera(-60, 60, 40, -40, -600, 1200);
    applyPoseToOrthographicCamera(
      camera,
      poseRef.current,
      baseHalfHeightRef.current,
      initW,
      initH,
    );

    sceneRef.current = scene;
    cameraRef.current = camera;
    rendererRef.current = renderer;
    lightsRef.current = lights;
    sceneDataRef.current = sceneData;

    // Render initial frame immediately
    renderer.render(scene, camera);
    dirtyRef.current = false;
    syncProjectedOverlays();

    // Event listeners tracking for guaranteed cleanup count
    let listenersRemovedCount = 0;
    const cleanups: Array<() => void> = [];
    const bindListener = <K extends keyof HTMLElementEventMap>(
      el: HTMLElement | Window | Document,
      event: K | string,
      handler: EventListener,
      options?: AddEventListenerOptions,
    ): void => {
      el.addEventListener(event, handler, options);
      cleanups.push(() => {
        el.removeEventListener(event, handler, options);
        listenersRemovedCount += 1;
      });
    };

    const domEl = renderer.domElement;
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    const pickSceneTarget = (
      clientX: number,
      clientY: number,
    ): { roomId: string | null; poiId: string | null } => {
      const rect = domEl.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) {
        return { roomId: null, poiId: null };
      }
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);

      // Check visible event temporary Check-in zone first when event overlay is active
      if (latestPropsRef.current.eventOverlayActive) {
        const visibleEventMeshes = sceneData.eventTemporaryZones
          .filter((z) => z.mesh.visible)
          .map((z) => z.mesh);
        if (visibleEventMeshes.length > 0) {
          const eventHits = raycaster.intersectObjects(visibleEventMeshes, false);
          if (eventHits.length > 0) {
            const poiId = eventHits[0].object.userData.poiId as string | undefined;
            if (poiId) return { roomId: null, poiId };
          }
        }
      }

      const hits = raycaster.intersectObjects(sceneData.raycastTargets, false);
      if (hits.length > 0) {
        const hitRoomId = hits[0].object.userData.roomId as string | undefined;
        return { roomId: hitRoomId ?? null, poiId: null };
      }
      return { roomId: null, poiId: null };
    };

    // Multi-pointer tracking (pan, right/shift orbit, 2-finger pinch + twist + pan)
    interface PointerSample {
      x: number;
      y: number;
    }
    const activePointers = new Map<number, PointerSample>();
    const internalHoveredRoomIdRef = { current: null as string | null };
    let dragMode: 'none' | 'pan' | 'orbit' | 'pinch' = 'none';
    let downStartX = 0;
    let downStartY = 0;
    let movedDistancePx = 0;
    let lastSingleX = 0;
    let lastSingleY = 0;
    let prevPinchDist = 0;
    let prevPinchAngle = 0;
    let prevPinchCenterX = 0;
    let prevPinchCenterY = 0;

    const getTwoPointers = (): [PointerSample, PointerSample] | null => {
      const iter = activePointers.values();
      const first = iter.next().value;
      const second = iter.next().value;
      if (!first || !second) return null;
      return [first, second];
    };

    const handlePointerDown: EventListener = (rawEvent) => {
      const e = rawEvent as PointerEvent;
      if (e.button === 0 || e.button === 1 || e.button === 2) {
        tweenRef.current = null;
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (typeof domEl.setPointerCapture === 'function') {
          try {
            domEl.setPointerCapture(e.pointerId);
          } catch {
            // Ignore in synthetic test environments
          }
        }

        if (activePointers.size === 1) {
          downStartX = e.clientX;
          downStartY = e.clientY;
          lastSingleX = e.clientX;
          lastSingleY = e.clientY;
          movedDistancePx = 0;
          const isOrbitGesture = e.button === 2 || e.button === 1 || e.shiftKey;
          dragMode = isOrbitGesture ? 'orbit' : 'pan';
          setCursorStyle('grabbing');
        } else if (activePointers.size >= 2) {
          const pair = getTwoPointers();
          if (pair) {
            const [p1, p2] = pair;
            prevPinchDist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
            prevPinchAngle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
            prevPinchCenterX = (p1.x + p2.x) * 0.5;
            prevPinchCenterY = (p1.y + p2.y) * 0.5;
            dragMode = 'pinch';
            movedDistancePx = CLICK_DRAG_THRESHOLD_PX + 1;
          }
        }
      }
    };

    const handlePointerMove: EventListener = (rawEvent) => {
      const e = rawEvent as PointerEvent;
      if (activePointers.has(e.pointerId)) {
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      if (dragMode === 'pinch' && activePointers.size >= 2) {
        const pair = getTwoPointers();
        if (!pair) return;
        const [p1, p2] = pair;
        const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
        const cx = (p1.x + p2.x) * 0.5;
        const cy = (p1.y + p2.y) * 0.5;

        if (prevPinchDist > 10 && dist > 10) {
          const scale = dist / prevPinchDist;
          poseRef.current.zoom = clampZoom(poseRef.current.zoom * scale);
        }

        let deltaAngle = angle - prevPinchAngle;
        if (deltaAngle > Math.PI) deltaAngle -= Math.PI * 2;
        if (deltaAngle < -Math.PI) deltaAngle += Math.PI * 2;
        poseRef.current.azimuthRad -= deltaAngle;

        const { deltaX, deltaZ } = screenDeltaToGroundPan(
          cx - prevPinchCenterX,
          cy - prevPinchCenterY,
          poseRef.current,
          baseHalfHeightRef.current,
          viewportSizeRef.current.width,
          viewportSizeRef.current.height,
        );
        const clamped = clampTargetToFloorBounds(
          poseRef.current.targetX + deltaX,
          poseRef.current.targetZ + deltaZ,
          sceneData.transform,
        );
        poseRef.current.targetX = clamped.targetX;
        poseRef.current.targetZ = clamped.targetZ;

        prevPinchDist = dist;
        prevPinchAngle = angle;
        prevPinchCenterX = cx;
        prevPinchCenterY = cy;
        scheduleRender();
        return;
      }

      if (dragMode === 'pan' || dragMode === 'orbit') {
        const dx = e.clientX - lastSingleX;
        const dy = e.clientY - lastSingleY;
        lastSingleX = e.clientX;
        lastSingleY = e.clientY;
        movedDistancePx = Math.max(
          movedDistancePx,
          Math.hypot(e.clientX - downStartX, e.clientY - downStartY),
        );

        if (dragMode === 'orbit') {
          poseRef.current.azimuthRad -= dx * 0.0065;
          poseRef.current.elevationRad = clampElevationRad(
            poseRef.current.elevationRad + dy * 0.0045,
          );
        } else {
          const { deltaX, deltaZ } = screenDeltaToGroundPan(
            dx,
            dy,
            poseRef.current,
            baseHalfHeightRef.current,
            viewportSizeRef.current.width,
            viewportSizeRef.current.height,
          );
          const clamped = clampTargetToFloorBounds(
            poseRef.current.targetX + deltaX,
            poseRef.current.targetZ + deltaZ,
            sceneData.transform,
          );
          poseRef.current.targetX = clamped.targetX;
          poseRef.current.targetZ = clamped.targetZ;
        }
        scheduleRender();
        return;
      }

      // Hover raycasting when idle
      const picked = pickSceneTarget(e.clientX, e.clientY);
      const nextHover = picked.roomId;
      if (nextHover !== internalHoveredRoomIdRef.current) {
        internalHoveredRoomIdRef.current = nextHover;
        setInternalHoveredRoomId(nextHover);
        latestPropsRef.current.onHoverRoom?.(nextHover);
      }
      setCursorStyle(picked.roomId || picked.poiId ? 'pointer' : 'grab');
    };

    const handlePointerUpOrCancel: EventListener = (rawEvent) => {
      const e = rawEvent as PointerEvent;
      const wasActive = activePointers.has(e.pointerId);
      activePointers.delete(e.pointerId);

      if (
        wasActive &&
        e.type === 'pointerup' &&
        activePointers.size === 0 &&
        movedDistancePx < CLICK_DRAG_THRESHOLD_PX &&
        e.button === 0
      ) {
        const picked = pickSceneTarget(e.clientX, e.clientY);
        if (picked.poiId) {
          latestPropsRef.current.onSelectPoi?.(picked.poiId);
        } else {
          latestPropsRef.current.onSelectRoom?.(picked.roomId);
        }
      } else if (wasActive && movedDistancePx >= CLICK_DRAG_THRESHOLD_PX) {
        notifyViewportChange();
      }

      if (activePointers.size === 0) {
        dragMode = 'none';
        setCursorStyle('grab');
      } else if (activePointers.size === 1) {
        const remaining = activePointers.values().next().value;
        if (remaining) {
          lastSingleX = remaining.x;
          lastSingleY = remaining.y;
          dragMode = 'pan';
        }
      }
    };

    const handlePointerLeave: EventListener = () => {
      if (dragMode === 'none' && internalHoveredRoomIdRef.current !== null) {
        internalHoveredRoomIdRef.current = null;
        setInternalHoveredRoomId(null);
        latestPropsRef.current.onHoverRoom?.(null);
      }
    };

    const handleWheel: EventListener = (rawEvent) => {
      const e = rawEvent as WheelEvent;
      e.preventDefault();
      tweenRef.current = null;

      const rect = domEl.getBoundingClientRect();
      const before = screenPointToGroundXZ(e.clientX, e.clientY, rect, camera);

      const zoomFactor = Math.exp(-e.deltaY * 0.0014);
      const nextZoom = clampZoom(poseRef.current.zoom * zoomFactor);
      if (Math.abs(nextZoom - poseRef.current.zoom) < 1e-4) return;

      poseRef.current.zoom = nextZoom;
      applyPoseToOrthographicCamera(
        camera,
        poseRef.current,
        baseHalfHeightRef.current,
        viewportSizeRef.current.width,
        viewportSizeRef.current.height,
      );

      // Anchor world ground point beneath the mouse cursor during zoom
      if (before) {
        const after = screenPointToGroundXZ(e.clientX, e.clientY, rect, camera);
        if (after) {
          const clamped = clampTargetToFloorBounds(
            poseRef.current.targetX + (before.x - after.x),
            poseRef.current.targetZ + (before.z - after.z),
            sceneData.transform,
          );
          poseRef.current.targetX = clamped.targetX;
          poseRef.current.targetZ = clamped.targetZ;
        }
      }

      scheduleRender();
      notifyViewportChange();
    };

    const handleContextMenu: EventListener = (e) => {
      e.preventDefault();
    };

    const handleContextLost: EventListener = (e) => {
      e.preventDefault();
      if (rafIdRef.current) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = 0;
      }
      const msg = 'WebGL context was lost. Falling back cleanly.';
      setWebglError(msg);
      latestPropsRef.current.onWebGLUnavailable?.(msg);
    };

    const handleContextRestored: EventListener = () => {
      setWebglError(null);
      scheduleRender();
    };

    const handleVisibilityChange: EventListener = () => {
      if (!document.hidden && dirtyRef.current) {
        scheduleRender();
      }
    };

    bindListener(domEl, 'pointerdown', handlePointerDown);
    bindListener(domEl, 'pointermove', handlePointerMove);
    bindListener(domEl, 'pointerup', handlePointerUpOrCancel);
    bindListener(domEl, 'pointercancel', handlePointerUpOrCancel);
    bindListener(domEl, 'pointerleave', handlePointerLeave);
    bindListener(domEl, 'wheel', handleWheel, { passive: false });
    bindListener(domEl, 'contextmenu', handleContextMenu);
    bindListener(domEl, 'webglcontextlost', handleContextLost);
    bindListener(domEl, 'webglcontextrestored', handleContextRestored);
    bindListener(document, 'visibilitychange', handleVisibilityChange);

    // ResizeObserver keeps projection sharp & aspect-locked on viewport resize
    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        const w = Math.max(Math.round(entry.contentRect.width), 1);
        const h = Math.max(Math.round(entry.contentRect.height), 1);
        if (
          w === viewportSizeRef.current.width &&
          h === viewportSizeRef.current.height
        ) {
          return;
        }
        viewportSizeRef.current = { width: w, height: h };
        baseHalfHeightRef.current = computeBaseHalfHeight(
          sceneData.transform,
          w,
          h,
          degToRad(DEFAULT_CAMERA_AZIMUTH_DEG),
          degToRad(DEFAULT_CAMERA_ELEVATION_DEG),
        );
        renderer.setSize(w, h, false);
        scheduleRender();
      });
      resizeObserver.observe(container);
    }

    return () => {
      if (rafIdRef.current) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = 0;
      }
      tweenRef.current = null;
      resizeObserver?.disconnect();
      for (const cleanup of cleanups) {
        cleanup();
      }

      const stats = disposeSceneResources(
        scene,
        renderer,
        listenersRemovedCount,
      );
      disposalStatsRef.current = stats;

      if (domEl.parentNode === host) {
        host.removeChild(domEl);
      }

      sceneRef.current = null;
      cameraRef.current = null;
      rendererRef.current = null;
      lightsRef.current = null;
      sceneDataRef.current = null;
    };
    // Rebuild Three.js scene strictly when dataset identity changes; theme/selection/route update in-place.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataset]);

  // Update theme, selection, hover, group highlight & event overlay IN-PLACE (zero geometry rebuild)
  useEffect(() => {
    const sceneData = sceneDataRef.current;
    const scene = sceneRef.current;
    const renderer = rendererRef.current;
    const lights = lightsRef.current;
    if (!sceneData || !scene || !renderer || !lights) return;

    applyLightTheme(lights, scene, renderer, themeMode);
    applyVisualStateToSceneData(sceneData, {
      themeMode,
      selectedRoomId,
      hoveredRoomId: effectiveHoveredRoomId,
      highlightedRoomIds,
      eventOverlayActive,
      activeEventOverlayId,
    });
    scheduleRender();
  }, [
    themeMode,
    selectedRoomId,
    selectedPoiId,
    effectiveHoveredRoomId,
    highlightedRoomIds,
    eventOverlayActive,
    activeEventOverlayId,
    scheduleRender,
  ]);

  // Update 3D navigation route dynamically (disposing prior route geometries cleanly)
  useEffect(() => {
    const sceneData = sceneDataRef.current;
    if (!sceneData) return;
    updateRouteOnSceneData(sceneData, activeRoute, getKeangnamThemeTokens(themeMode));
    scheduleRender();
  }, [activeRoute, themeMode, scheduleRender]);

  // Smooth cubic-eased focus transition whenever selectedRoomId changes externally
  useEffect(() => {
    if (selectedRoomId && selectedRoomId !== lastFocusedRoomIdRef.current) {
      lastFocusedRoomIdRef.current = selectedRoomId;
      focusRoom(selectedRoomId);
    } else if (!selectedRoomId) {
      lastFocusedRoomIdRef.current = null;
    }
  }, [selectedRoomId, focusRoom]);

  // Smooth pan transition when focusTargetPoint prop changes
  useEffect(() => {
    if (!focusTargetPoint) {
      lastFocusedPointKeyRef.current = null;
      return;
    }
    const key = `${focusTargetPoint.x.toFixed(1)},${focusTargetPoint.y.toFixed(1)}`;
    if (key === lastFocusedPointKeyRef.current) return;
    lastFocusedPointKeyRef.current = key;

    const transform =
      sceneDataRef.current?.transform ??
      createCanonicalToWorldTransform(dataset.floor);
    const worldPt = canonicalToWorld(focusTargetPoint, transform, 0);
    const base = tweenRef.current?.to ?? poseRef.current;
    animateToPose({
      ...base,
      targetX: worldPt.x,
      targetZ: worldPt.z,
      zoom: Math.max(base.zoom, 1.8),
    });
  }, [focusTargetPoint, dataset.floor, animateToPose]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      const panStepPx = 70;
      const base = tweenRef.current?.to ?? poseRef.current;
      const transform =
        sceneDataRef.current?.transform ??
        createCanonicalToWorldTransform(dataset.floor);

      switch (e.key) {
        case '+':
        case '=':
          e.preventDefault();
          zoomByFactor(1.25);
          break;
        case '-':
        case '_':
          e.preventDefault();
          zoomByFactor(1 / 1.25);
          break;
        case '0':
        case 'Home':
          e.preventDefault();
          fitToFloor();
          break;
        case 'r':
        case 'R':
          e.preventDefault();
          resetView();
          break;
        case 'q':
        case 'Q':
        case '[':
          e.preventDefault();
          rotateBy(-ORBIT_STEP_RAD);
          break;
        case 'e':
        case 'E':
        case ']':
          e.preventDefault();
          rotateBy(ORBIT_STEP_RAD);
          break;
        case 'Escape':
          e.preventDefault();
          onSelectRoom?.(null);
          break;
        case 'ArrowLeft':
        case 'ArrowRight':
        case 'ArrowUp':
        case 'ArrowDown': {
          e.preventDefault();
          const dx =
            e.key === 'ArrowLeft'
              ? panStepPx
              : e.key === 'ArrowRight'
                ? -panStepPx
                : 0;
          const dy =
            e.key === 'ArrowUp'
              ? panStepPx
              : e.key === 'ArrowDown'
                ? -panStepPx
                : 0;
          const { deltaX, deltaZ } = screenDeltaToGroundPan(
            dx,
            dy,
            base,
            baseHalfHeightRef.current,
            viewportSizeRef.current.width,
            viewportSizeRef.current.height,
          );
          const clamped = clampTargetToFloorBounds(
            base.targetX + deltaX,
            base.targetZ + deltaZ,
            transform,
          );
          animateToPose({
            ...base,
            targetX: clamped.targetX,
            targetZ: clamped.targetZ,
          });
          break;
        }
        default:
          break;
      }
    },
    [
      animateToPose,
      dataset.floor,
      fitToFloor,
      onSelectRoom,
      resetView,
      rotateBy,
      zoomByFactor,
    ],
  );

  if (webglError) {
    return (
      <div
        ref={containerRef}
        data-testid="keangnam-25d-fallback"
        role="status"
        aria-live="polite"
        className={`relative flex h-full w-full items-center justify-center p-6 ${className}`}
        style={{
          backgroundColor: tokens.map.background,
          color: tokens.text.secondary,
        }}
      >
        <div
          className="max-w-md rounded-2xl border px-5 py-4 text-center shadow-sm"
          style={{
            backgroundColor: tokens.surface.panel,
            borderColor: tokens.surface.border,
          }}
        >
          <p
            className="text-sm font-semibold"
            style={{ color: tokens.text.primary }}
          >
            Chế độ phối cảnh 2.5D tạm thời không khả dụng
          </p>
          <p className="mt-1.5 text-xs leading-relaxed" style={{ color: tokens.text.muted }}>
            Trình duyệt hoặc thiết bị hiện không hỗ trợ WebGL ({webglError}). Vui lòng sử dụng chế độ sơ đồ vector 2D.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      role="application"
      aria-label={`Bản đồ 2.5D ${dataset.campus.shortNameVi} - ${dataset.floor.labelVi}. Kéo chuột trái để di chuyển, kéo chuột phải hoặc Shift+kéo để xoay, cuộn để thu phóng.`}
      data-testid="keangnam-25d-renderer"
      data-theme={themeMode}
      onKeyDown={handleKeyDown}
      className={`relative h-full w-full select-none overflow-hidden outline-none ${className}`}
      style={{
        backgroundColor: tokens.map.background,
        backgroundImage:
          themeMode === 'dark'
            ? 'radial-gradient(ellipse at 50% 44%, #152238 0%, #0b1120 100%)'
            : 'radial-gradient(ellipse at 50% 42%, #ffffff 0%, #eef2f6 100%)',
        cursor: cursorStyle,
      }}
    >
      {/* Dedicated WebGL canvas mount node */}
      <div
        ref={canvasHostRef}
        className="absolute inset-0 h-full w-full"
      />

      {/* Projected HTML Billboard Overlay: Zone Headers, Room Labels, & Clickable POI Markers */}
      <div
        data-testid="keangnam-25d-overlay"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        {/* Zone Watermark Headers */}
        {overlays.zones.map((zone) => (
          <div
            key={zone.id}
            data-testid={`zone-label-25d-${zone.id}`}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border px-2 py-0.5 text-[10px] font-semibold tracking-wide uppercase"
            style={{
              left: `${zone.screenX}px`,
              top: `${zone.screenY}px`,
              backgroundColor:
                themeMode === 'dark'
                  ? 'rgba(19, 28, 46, 0.82)'
                  : 'rgba(255, 255, 255, 0.86)',
              borderColor: tokens.surface.borderStrong,
              color: tokens.text.muted,
            }}
          >
            {zone.label}
          </div>
        ))}

        {/* Room & Space Labels (collision-culled, refined frosted architectural chips) */}
        {overlays.rooms.map((label) => {
          const isAccent = label.isSelected || label.isHighlighted;
          const badgeBg = label.isSelected
            ? tokens.map.roomSelectedStroke
            : label.eventRole === 'plenary'
              ? tokens.eventOverlay.plenaryFill
              : label.eventRole === 'parallel'
                ? tokens.eventOverlay.parallelFill
                : label.isHighlighted
                  ? tokens.brand.soft
                  : themeMode === 'dark'
                    ? 'rgba(19, 28, 46, 0.84)'
                    : 'rgba(255, 255, 255, 0.84)';

          const badgeBorder = label.isSelected
            ? tokens.map.roomSelectedFill
            : label.eventRole === 'plenary'
              ? tokens.eventOverlay.plenaryStroke
              : label.eventRole === 'parallel'
                ? tokens.eventOverlay.parallelStroke
                : label.isHighlighted
                  ? tokens.brand.primary
                  : themeMode === 'dark'
                    ? 'rgba(148, 163, 184, 0.28)'
                    : 'rgba(148, 163, 184, 0.34)';

          const textColor = label.isSelected
            ? '#FFFFFF'
            : label.eventRole === 'plenary'
              ? tokens.eventOverlay.plenaryStroke
              : label.eventRole === 'parallel'
                ? tokens.eventOverlay.parallelStroke
                : label.isHighlighted
                  ? tokens.brand.softText
                  : tokens.map.labelPrimary;

          return (
            <div
              key={label.id}
              data-testid={`room-label-25d-${label.roomId}`}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-md border px-1.5 py-[1px] text-center leading-tight backdrop-blur-[2px]"
              style={{
                left: `${label.screenX}px`,
                top: `${label.screenY}px`,
                backgroundColor: badgeBg,
                borderColor: badgeBorder,
                color: textColor,
                boxShadow:
                  themeMode === 'dark'
                    ? '0 1px 3px rgba(0, 0, 0, 0.35)'
                    : '0 1px 2px rgba(15, 23, 42, 0.08)',
                zIndex: label.isSelected ? 30 : isAccent ? 20 : 10,
              }}
            >
              <div className="kgn-tabular text-[10.5px] font-semibold tracking-tight">
                {label.text}
              </div>
              {label.subtitle && (
                <div
                  className="text-[9px] font-medium opacity-85"
                  style={{
                    color: label.isSelected ? '#ECFDF5' : tokens.map.labelMuted,
                  }}
                >
                  {label.subtitle}
                </div>
              )}
            </div>
          );
        })}

        {/* Clickable Architectural POI Pins (category-tinted circular badges matching 2D visual hierarchy) */}
        {overlays.pois.map((poi) => {
          const roomCat = poiCategoryToRoomCategory(poi.category);
          const catAccent = tokens.categories[roomCat]?.dot ?? tokens.brand.primary;
          const IconComponent =
            poi.category === 'event_checkin'
              ? Calendar
              : getCategoryIcon(roomCat) ?? MapPin;

          const pinBg = poi.isEventOnly
            ? tokens.eventOverlay.checkinFill
            : poi.isSelected
              ? tokens.brand.primary
              : tokens.map.poiMarkerBg;

          const pinBorder = poi.isEventOnly
            ? tokens.eventOverlay.checkinStroke
            : poi.isSelected
              ? tokens.brand.deep
              : catAccent;

          const pinColor = poi.isEventOnly
            ? tokens.eventOverlay.badgeText
            : poi.isSelected
              ? '#FFFFFF'
              : catAccent;

          return (
            <button
              key={poi.id}
              type="button"
              data-testid={`poi-pin-25d-${poi.poiId}-${poi.markerIndex}`}
              aria-label={poi.subtitle ? `${poi.label} ${poi.subtitle}` : poi.label}
              title={poi.subtitle ? `${poi.label} ${poi.subtitle}` : poi.label}
              onClick={(e) => {
                e.stopPropagation();
                onSelectPoi?.(poi.poiId);
                if (poi.linkedRoomId) {
                  onSelectRoom?.(poi.linkedRoomId);
                }
              }}
              className="pointer-events-auto absolute flex -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center gap-1 rounded-full border-[1.5px] shadow-sm transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2"
              style={{
                left: `${poi.screenX}px`,
                top: `${poi.screenY}px`,
                backgroundColor: pinBg,
                borderColor: pinBorder,
                color: pinColor,
                padding: poi.isEventOnly ? '3px 8px' : '4.5px',
                zIndex: poi.isSelected ? 35 : poi.isEventOnly ? 28 : 18,
              }}
            >
              <IconComponent className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
              {poi.isEventOnly && (
                <span className="whitespace-nowrap text-[10px] font-semibold">
                  Check-in
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
});

export default Keangnam25DRenderer;
