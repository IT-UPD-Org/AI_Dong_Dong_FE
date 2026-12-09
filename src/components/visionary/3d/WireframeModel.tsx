import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import type * as THREE from "three";
import { Maximize2, Move3d } from "lucide-react";
import { useTheme } from "next-themes";
import { useLanguage } from "../../../contexts/LanguageContext";
import {
  acquireSharedWebGL,
  disposeObjectTree,
  ensureRenderLoop,
  isWebGLSupported,
  markSlotDirty,
  registerWebGLSlot,
  unregisterWebGLSlot,
  type ManagedWebGLSlot,
  type ThreeModule,
} from "./sharedWebGLManager";
import {
  attachFuturisticLighting,
  createAmbientEnvironment,
  createWhiteGreenObject,
  getFuturisticPalette,
  type FuturisticPalette,
  type InteractiveEntry,
  type InteractiveSubObjectMeta,
} from "./sceneHelpers";
import {
  Interactive3DModal,
  type ModelDetailContent,
} from "./Interactive3DModal";
import "./interactive3d.css";

export type MonochromePalette = FuturisticPalette;

export type CanvasInteractionMode = "rotate" | "move";

export interface CanvasInteractionState {
  userRotX: number;
  userRotY: number;
  panX: number;
  panY: number;
  zoom: number;
  elapsed: number;
}

export interface WireframeSceneProps {
  className?: string;
  surfaceTone?: "dark" | "auto";
  caption?: string;
  expandable?: boolean;
}

export interface SceneBuildContext {
  THREE: ThreeModule;
  scene: THREE.Scene;
  /** Primary interactive container rotated/panned by user drag gestures. */
  stageRoot: THREE.Group;
  camera: THREE.PerspectiveCamera;
  palette: FuturisticPalette;
  isMobile: boolean;
  dotTexture: THREE.CanvasTexture;
  glowTexture: THREE.CanvasTexture;
  lineMat: (color: number, opacity: number) => THREE.LineBasicMaterial;
  greenEdgeMat: (opacity?: number, bright?: boolean) => THREE.LineBasicMaterial;
  dotMat: (color: number, size: number, opacity?: number) => THREE.PointsMaterial;
  glowDotMat: (color: number, size: number, opacity?: number) => THREE.PointsMaterial;
  posGeo: (positions: Float32Array | number[]) => THREE.BufferGeometry;
  createSolidGreenEdges: (
    geometry: THREE.BufferGeometry,
    options?: {
      opacity?: number;
      edgeColor?: number;
      edgeOpacity?: number;
      edgeThreshold?: number;
      wireframeMode?: boolean;
      emissiveBoost?: number;
    },
  ) => ReturnType<typeof createWhiteGreenObject>;
  registerInteractive: (
    object: THREE.Object3D,
    meta: InteractiveSubObjectMeta,
    options?: { draggable?: boolean },
  ) => void;
}

export interface SceneUpdateState {
  /** Smoothly accumulated continuous loop time in seconds (never resets). */
  elapsed: number;
  /** Normalized pointer X (-1..1), smoothly lerped to 0 on leave. */
  pointerX: number;
  /** Normalized pointer Y (-1..1), smoothly lerped to 0 on leave. */
  pointerY: number;
  /** Currently hovered sub-object id (if any). */
  hoveredId: string | null;
  /** Currently selected sub-object id (if any). */
  selectedId: string | null;
}

export type SceneBuilder = (
  ctx: SceneBuildContext,
) => (state: SceneUpdateState) => void;

interface WireframeModelProps {
  buildScene: SceneBuilder;
  label: string;
  caption?: string;
  /** Kept for compatibility; all futuristic 3D stages render on high-contrast black. */
  surfaceTone?: "dark" | "auto";
  cameraPosition?: [number, number, number];
  fov?: number;
  className?: string;
  detail?: ModelDetailContent;
  expandable?: boolean;
}

const DEFAULT_CAMERA_POSITION: [number, number, number] = [0, 0, 5.2];
const DRAG_THRESHOLD_PX = 6;
const STATE_STORAGE_PREFIX = "uai_3d_state_";

function readPersistedState(storageKey?: string): CanvasInteractionState {
  const fallback: CanvasInteractionState = {
    userRotX: 0,
    userRotY: 0,
    panX: 0,
    panY: 0,
    zoom: 1,
    elapsed: 0,
  };
  if (!storageKey) return fallback;
  try {
    const raw = sessionStorage.getItem(`${STATE_STORAGE_PREFIX}${storageKey}`);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<CanvasInteractionState>;
    return {
      userRotX: typeof parsed.userRotX === "number" ? parsed.userRotX : 0,
      userRotY: typeof parsed.userRotY === "number" ? parsed.userRotY : 0,
      panX: typeof parsed.panX === "number" ? parsed.panX : 0,
      panY: typeof parsed.panY === "number" ? parsed.panY : 0,
      zoom: typeof parsed.zoom === "number" ? parsed.zoom : 1,
      elapsed: 0,
    };
  } catch {
    return fallback;
  }
}

function writePersistedState(storageKey: string | undefined, state: CanvasInteractionState): void {
  if (!storageKey) return;
  try {
    sessionStorage.setItem(
      `${STATE_STORAGE_PREFIX}${storageKey}`,
      JSON.stringify({
        userRotX: +state.userRotX.toFixed(3),
        userRotY: +state.userRotY.toFixed(3),
        panX: +state.panX.toFixed(3),
        panY: +state.panY.toFixed(3),
        zoom: +state.zoom.toFixed(2),
      }),
    );
  } catch {
    // ignore storage quota errors
  }
}

/** High-contrast Light / Dark Scientific Studio SVG fallback when WebGL is unavailable. */
function FuturisticFallbackSvg({ isDark }: { isDark: boolean }) {
  const accent = isDark ? "#34d399" : "#008f5a";
  const outerFill = isDark ? "rgba(255,255,255,0.08)" : "rgba(255,255,255,0.72)";
  const innerFill = isDark ? "rgba(244,250,246,0.92)" : "#ffffff";
  const shadeFill = isDark ? "rgba(0,168,107,0.22)" : "rgba(115,123,115,0.14)";
  const shadowFill = isDark ? "rgba(0,168,107,0.2)" : "rgba(32,40,32,0.10)";
  return (
    <svg
      viewBox="0 0 240 240"
      className="size-full max-h-[205px] max-w-[205px]"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="uai-fallback-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={accent} stopOpacity={isDark ? "0.24" : "0.16"} />
          <stop offset="100%" stopColor={accent} stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="120" cy="212" rx="68" ry="12" fill={shadowFill} />
      <circle cx="120" cy="116" r="90" fill="url(#uai-fallback-glow)" />
      <polygon
        points="120,24 202,72 202,164 120,210 38,164 38,72"
        fill={outerFill}
        stroke={accent}
        strokeWidth="1.4"
      />
      <polygon
        points="120,54 174,86 174,150 120,182 66,150 66,86"
        fill={innerFill}
        stroke={accent}
        strokeWidth="1.5"
      />
      <polygon
        points="120,118 174,86 174,150 120,182"
        fill={shadeFill}
      />
      <line x1="120" y1="24" x2="120" y2="210" stroke={accent} strokeOpacity="0.45" strokeWidth="1" />
      <line x1="38" y1="72" x2="202" y2="164" stroke={accent} strokeOpacity="0.45" strokeWidth="1" />
      <line x1="202" y1="72" x2="38" y2="164" stroke={accent} strokeOpacity="0.45" strokeWidth="1" />
      {[
        [120, 24],
        [202, 72],
        [202, 164],
        [120, 210],
        [38, 164],
        [38, 72],
        [120, 118],
      ].map(([cx, cy], idx) => (
        <circle key={idx} cx={cx} cy={cy} r="3.4" fill="#ffffff" stroke={accent} strokeWidth="1.4" />
      ))}
    </svg>
  );
}

interface ThreeStageSurfaceProps {
  buildScene: SceneBuilder;
  cameraPosition: [number, number, number];
  fov: number;
  isDark: boolean;
  priority: "inline" | "modal";
  mode: CanvasInteractionMode;
  zoomScale: number;
  focusScale: number;
  resetToken: number;
  selectedSubId: string | null;
  pausedByModal?: boolean;
  initialState: CanvasInteractionState;
  onStateChange: (next: CanvasInteractionState) => void;
  onHoverSubChange?: (meta: InteractiveSubObjectMeta | null) => void;
  onClickCanvas?: (hit: InteractiveSubObjectMeta | null) => void;
  onCatalogReady?: (items: InteractiveSubObjectMeta[]) => void;
  storageKey?: string;
}

function ThreeStageSurface({
  buildScene,
  cameraPosition,
  fov,
  isDark,
  priority,
  mode,
  zoomScale,
  focusScale,
  resetToken,
  selectedSubId,
  pausedByModal = false,
  initialState,
  onStateChange,
  onHoverSubChange,
  onClickCanvas,
  onCatalogReady,
  storageKey,
}: ThreeStageSurfaceProps) {
  const slotId = useId();
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [hasEnteredViewport, setHasEnteredViewport] = useState(priority === "modal");
  const [webglFailed, setWebglFailed] = useState(() => !isWebGLSupported());
  const [isDragging, setIsDragging] = useState(false);
  const [hoveredMeta, setHoveredMeta] = useState<InteractiveSubObjectMeta | null>(null);

  const isVisibleRef = useRef(priority === "modal");
  const slotRef = useRef<ManagedWebGLSlot | null>(null);
  const threeRef = useRef<ThreeModule | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const stageRootRef = useRef<THREE.Group | null>(null);
  const interactiveEntriesRef = useRef<InteractiveEntry[]>([]);
  const raycasterRef = useRef<THREE.Raycaster | null>(null);

  const modeRef = useRef(mode);
  modeRef.current = mode;
  const zoomTargetRef = useRef(zoomScale);
  zoomTargetRef.current = zoomScale;
  const focusScaleTargetRef = useRef(focusScale);
  focusScaleTargetRef.current = focusScale;
  const selectedSubIdRef = useRef(selectedSubId);
  selectedSubIdRef.current = selectedSubId;
  const onStateChangeRef = useRef(onStateChange);
  onStateChangeRef.current = onStateChange;
  const onHoverSubChangeRef = useRef(onHoverSubChange);
  onHoverSubChangeRef.current = onHoverSubChange;
  const onClickCanvasRef = useRef(onClickCanvas);
  onClickCanvasRef.current = onClickCanvas;
  const onCatalogReadyRef = useRef(onCatalogReady);
  onCatalogReadyRef.current = onCatalogReady;

  // Live motion & interaction state stored in refs to avoid React re-renders per frame
  const stateRef = useRef<CanvasInteractionState>({ ...initialState });
  const velocityRef = useRef({ rotX: 0, rotY: 0 });
  const pointerTargetRef = useRef({ x: 0, y: 0, hover: 0 });
  const pointerSmoothRef = useRef({ x: 0, y: 0, hover: 0 });
  const hoveredIdRef = useRef<string | null>(null);
  const currentZoomRef = useRef(zoomScale);
  const currentFocusScaleRef = useRef(focusScale);

  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    moved: boolean;
    activeMode: CanvasInteractionMode;
    draggedEntry: InteractiveEntry | null;
  } | null>(null);

  const [camX, camY, camZ] = cameraPosition;

  // Sync external initialState updates (e.g. when returning from expanded modal)
  useEffect(() => {
    stateRef.current = { ...initialState };
    markSlotDirty(slotId);
  }, [initialState, slotId]);

  // Reset rotation/pan/sub-object positions when user clicks Reset View
  useEffect(() => {
    if (resetToken === 0) return;
    stateRef.current = {
      ...stateRef.current,
      userRotX: 0,
      userRotY: 0,
      panX: 0,
      panY: 0,
      zoom: 1,
    };
    velocityRef.current = { rotX: 0, rotY: 0 };
    for (const entry of interactiveEntriesRef.current) {
      entry.object.position.copy(entry.basePosition);
    }
    onStateChangeRef.current({ ...stateRef.current });
    writePersistedState(storageKey, stateRef.current);
    markSlotDirty(slotId);
  }, [resetToken, slotId, storageKey]);

  // Trigger render when zoom/selection/focus changes
  useEffect(() => {
    markSlotDirty(slotId);
  }, [zoomScale, focusScale, selectedSubId, slotId]);

  // Sync visibility pause when modal takes focus
  useEffect(() => {
    if (slotRef.current) {
      slotRef.current.isVisible = isVisibleRef.current && !pausedByModal;
      ensureRenderLoop();
    }
  }, [pausedByModal]);

  // IntersectionObserver for lazy mounting and pausing off-screen canvases
  useEffect(() => {
    if (priority === "modal") {
      setHasEnteredViewport(true);
      isVisibleRef.current = true;
      return;
    }
    const el = wrapperRef.current;
    if (!el) return;

    if (typeof IntersectionObserver === "undefined") {
      setHasEnteredViewport(true);
      isVisibleRef.current = true;
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        isVisibleRef.current = entry.isIntersecting;
        if (entry.isIntersecting) {
          setHasEnteredViewport(true);
        }
        if (slotRef.current) {
          slotRef.current.isVisible = entry.isIntersecting && !pausedByModal;
          if (entry.isIntersecting) {
            slotRef.current.dirty = true;
            ensureRenderLoop();
          }
        }
      },
      { rootMargin: "180px 0px", threshold: 0.01 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [priority, pausedByModal]);

  // Mount scene onto the single shared WebGL engine on viewport entry
  useEffect(() => {
    if (!hasEnteredViewport || webglFailed) return;
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    if (!wrapper || !canvas) return;

    let cancelled = false;
    let resizeObserver: ResizeObserver | null = null;
    let sceneRefLocal: THREE.Scene | null = null;

    void acquireSharedWebGL()
      .then((engine) => {
        if (cancelled) return;
        if (!engine) {
          setWebglFailed(true);
          return;
        }

        const { THREE, dotTexture, glowTexture } = engine;
        threeRef.current = THREE;
        raycasterRef.current = new THREE.Raycaster();

        const isMobile = window.innerWidth < 768;
        const reducedMotion =
          window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
        const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.75);

        const width = Math.max(1, wrapper.clientWidth || 320);
        const height = Math.max(1, wrapper.clientHeight || 240);

        const scene = new THREE.Scene();
        sceneRefLocal = scene;

        const camera = new THREE.PerspectiveCamera(fov, width / height, 0.1, 100);
        camera.position.set(camX, camY, camZ);
        camera.lookAt(0, 0, 0);
        cameraRef.current = camera;

        const palette = getFuturisticPalette(isDark);
        const { accentLight } = attachFuturisticLighting(THREE, scene, isDark);
        const updateAmbient = createAmbientEnvironment(THREE, scene, glowTexture, isMobile, isDark);

        const stageRoot = new THREE.Group();
        scene.add(stageRoot);
        stageRootRef.current = stageRoot;

        const entries: InteractiveEntry[] = [];
        interactiveEntriesRef.current = entries;

        const registerInteractive = (
          object: THREE.Object3D,
          meta: InteractiveSubObjectMeta,
          options: { draggable?: boolean } = {},
        ) => {
          const edgeMaterials: THREE.LineBasicMaterial[] = [];
          const solidMaterials: THREE.MeshStandardMaterial[] = [];
          object.traverse((child) => {
            const anyChild = child as THREE.Mesh | THREE.LineSegments;
            const mat = anyChild.material;
            if (mat && "isLineBasicMaterial" in mat && mat.isLineBasicMaterial) {
              edgeMaterials.push(mat as THREE.LineBasicMaterial);
            } else if (mat && "isMeshStandardMaterial" in mat && mat.isMeshStandardMaterial) {
              solidMaterials.push(mat as THREE.MeshStandardMaterial);
            }
          });
          entries.push({
            object,
            meta,
            baseScale: object.scale.clone(),
            basePosition: object.position.clone(),
            edgeMaterials,
            solidMaterials,
            draggable: options.draggable ?? true,
          });
        };

        const updateScene = buildScene({
          THREE,
          scene,
          stageRoot,
          camera,
          palette,
          isMobile,
          dotTexture,
          glowTexture,
          lineMat: (color, opacity) =>
            new THREE.LineBasicMaterial({ color, transparent: true, opacity }),
          greenEdgeMat: (opacity = 0.9, bright = false) =>
            new THREE.LineBasicMaterial({
              color: bright ? palette.accentGlow : palette.accent,
              transparent: true,
              opacity,
            }),
          dotMat: (color, size, opacity = 1) =>
            new THREE.PointsMaterial({
              color,
              size,
              map: dotTexture,
              transparent: true,
              opacity,
              alphaTest: 0.15,
              depthWrite: false,
            }),
          glowDotMat: (color, size, opacity = 0.95) =>
            new THREE.PointsMaterial({
              color,
              size,
              map: glowTexture,
              transparent: true,
              opacity,
              depthWrite: false,
            }),
          posGeo: (positions) => {
            const geo = new THREE.BufferGeometry();
            const attr =
              positions instanceof Float32Array
                ? new THREE.BufferAttribute(positions, 3)
                : new THREE.Float32BufferAttribute(positions, 3);
            geo.setAttribute("position", attr);
            return geo;
          },
          createSolidGreenEdges: (geometry, options) =>
            createWhiteGreenObject(THREE, geometry, { ...options, isDark }),
          registerInteractive,
        });

        onCatalogReadyRef.current?.(entries.map((e) => e.meta));

        const baseCamVec = new THREE.Vector3(camX, camY, camZ);
        const slot: ManagedWebGLSlot = {
          id: slotId,
          targetCanvas: canvas,
          scene,
          camera,
          width,
          height,
          dpr,
          isVisible: isVisibleRef.current && !pausedByModal,
          priority,
          dirty: true,
          continuous: !reducedMotion,
          onFrame: (rawDelta: number) => {
            const target = pointerTargetRef.current;
            const smooth = pointerSmoothRef.current;
            const lerpAlpha = Math.min(1, rawDelta * 6);
            smooth.x += (target.x - smooth.x) * lerpAlpha;
            smooth.y += (target.y - smooth.y) * lerpAlpha;
            smooth.hover += (target.hover - smooth.hover) * lerpAlpha;

            // Smooth rotational inertia after drag release
            if (!dragRef.current) {
              const damping = Math.exp(-rawDelta * 5.2);
              velocityRef.current.rotX *= damping;
              velocityRef.current.rotY *= damping;
              if (
                Math.abs(velocityRef.current.rotX) > 0.0001 ||
                Math.abs(velocityRef.current.rotY) > 0.0001
              ) {
                stateRef.current.userRotX = Math.max(
                  -1.25,
                  Math.min(1.25, stateRef.current.userRotX + velocityRef.current.rotX * rawDelta),
                );
                stateRef.current.userRotY += velocityRef.current.rotY * rawDelta;
              }
            }

            const motionScale = reducedMotion
              ? 0
              : isMobile
                ? 0.78
                : 1 + smooth.hover * 0.28;
            stateRef.current.elapsed += rawDelta * motionScale;

            // Smooth zoom & modal focus scale
            currentZoomRef.current +=
              (zoomTargetRef.current - currentZoomRef.current) * Math.min(1, rawDelta * 8);
            currentFocusScaleRef.current +=
              (focusScaleTargetRef.current - currentFocusScaleRef.current) *
              Math.min(1, rawDelta * 7.5);

            camera.position
              .copy(baseCamVec)
              .multiplyScalar(1 / Math.max(0.5, currentZoomRef.current));
            camera.lookAt(0, 0, 0);

            // Orbit subtle emerald point light for living highlights across white facets
            const t = stateRef.current.elapsed;
            accentLight.position.set(
              Math.cos(t * 0.55) * 3.1,
              1.4 + Math.sin(t * 0.7) * 0.8,
              Math.sin(t * 0.55) * 3.1,
            );
            accentLight.intensity = 2.1 + smooth.hover * 0.75 + Math.sin(t * 1.4) * 0.25;

            // Apply user drag rotation & pan smoothly on stageRoot
            stageRoot.rotation.x = stateRef.current.userRotX + smooth.y * 0.09;
            stageRoot.rotation.y = stateRef.current.userRotY + smooth.x * 0.14;
            stageRoot.position.x = stateRef.current.panX;
            stageRoot.position.y = stateRef.current.panY;
            stageRoot.scale.setScalar(currentFocusScaleRef.current);

            // Animate hover/selection scale & emerald edge emphasis on interactive sub-objects
            const activeHover = hoveredIdRef.current;
            const activeSelected = selectedSubIdRef.current;
            for (let i = 0; i < entries.length; i++) {
              const entry = entries[i];
              const isSelected = entry.meta.id === activeSelected;
              const isHovered = entry.meta.id === activeHover;
              const targetScaleMul = isSelected ? 1.14 : isHovered ? 1.07 : 1.0;

              entry.object.scale.x +=
                (entry.baseScale.x * targetScaleMul - entry.object.scale.x) *
                Math.min(1, rawDelta * 10);
              entry.object.scale.y +=
                (entry.baseScale.y * targetScaleMul - entry.object.scale.y) *
                Math.min(1, rawDelta * 10);
              entry.object.scale.z +=
                (entry.baseScale.z * targetScaleMul - entry.object.scale.z) *
                Math.min(1, rawDelta * 10);

              for (const eMat of entry.edgeMaterials) {
                eMat.opacity = isSelected ? 1.0 : isHovered ? 0.98 : 0.88;
              }
              for (const sMat of entry.solidMaterials) {
                sMat.emissiveIntensity = isDark
                  ? isSelected
                    ? 0.36
                    : isHovered
                      ? 0.24
                      : 0.14
                  : isSelected
                    ? 0.2
                    : isHovered
                      ? 0.11
                      : 0.04;
              }
            }

            updateAmbient(t, smooth.x, smooth.y);
            updateScene({
              elapsed: t,
              pointerX: smooth.x,
              pointerY: smooth.y,
              hoveredId: activeHover,
              selectedId: activeSelected,
            });
          },
        };

        slotRef.current = slot;
        registerWebGLSlot(slot);

        if (typeof ResizeObserver !== "undefined") {
          resizeObserver = new ResizeObserver((obsEntries) => {
            const rect = obsEntries[0]?.contentRect;
            if (!rect || !slotRef.current) return;
            slotRef.current.width = Math.max(1, Math.floor(rect.width));
            slotRef.current.height = Math.max(1, Math.floor(rect.height));
            slotRef.current.dirty = true;
            ensureRenderLoop();
          });
          resizeObserver.observe(wrapper);
        }
      })
      .catch(() => {
        if (!cancelled) setWebglFailed(true);
      });

    return () => {
      cancelled = true;
      resizeObserver?.disconnect();
      unregisterWebGLSlot(slotId);
      slotRef.current = null;
      interactiveEntriesRef.current = [];
      if (sceneRefLocal) {
        disposeObjectTree(sceneRefLocal);
      }
    };
  }, [hasEnteredViewport, webglFailed, buildScene, fov, camX, camY, camZ, isDark, priority, slotId]);

  const hitTestSubObject = useCallback(
    (clientX: number, clientY: number): InteractiveEntry | null => {
      const wrapper = wrapperRef.current;
      const camera = cameraRef.current;
      const raycaster = raycasterRef.current;
      const THREE = threeRef.current;
      const entries = interactiveEntriesRef.current;
      if (!wrapper || !camera || !raycaster || !THREE || entries.length === 0) return null;

      const rect = wrapper.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      const ndc = new THREE.Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -(((clientY - rect.top) / rect.height) * 2 - 1),
      );
      raycaster.setFromCamera(ndc, camera);
      const roots = entries.map((e) => e.object);
      const hits = raycaster.intersectObjects(roots, true);
      if (hits.length === 0) return null;

      let node: THREE.Object3D | null = hits[0].object;
      while (node) {
        const match = entries.find((e) => e.object === node);
        if (match) return match;
        node = node.parent;
      }
      return null;
    },
    [],
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!e.isPrimary || (e.button !== 0 && e.button !== 2)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const activeMode: CanvasInteractionMode =
      e.shiftKey || e.button === 2 ? "move" : modeRef.current;
    const hit = hitTestSubObject(e.clientX, e.clientY);

    velocityRef.current = { rotX: 0, rotY: 0 };
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      moved: false,
      activeMode,
      draggedEntry: activeMode === "move" && hit?.draggable ? hit : null,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width && rect.height) {
      pointerTargetRef.current.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerTargetRef.current.y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      pointerTargetRef.current.hover = 1;
    }

    const drag = dragRef.current;
    if (drag && drag.pointerId === e.pointerId) {
      const totalDist = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
      if (!drag.moved && totalDist > DRAG_THRESHOLD_PX) {
        drag.moved = true;
        setIsDragging(true);
      }

      if (drag.moved) {
        const dx = e.clientX - drag.lastX;
        const dy = e.clientY - drag.lastY;
        const w = Math.max(240, rect.width);
        const h = Math.max(200, rect.height);

        if (drag.activeMode === "move") {
          const worldScale = 4.2 / Math.max(0.6, currentZoomRef.current);
          const worldDx = (dx / w) * worldScale;
          const worldDy = -(dy / h) * worldScale * (h / w);

          if (drag.draggedEntry) {
            const obj = drag.draggedEntry.object;
            obj.position.x = Math.max(-2.2, Math.min(2.2, obj.position.x + worldDx));
            obj.position.y = Math.max(-1.6, Math.min(1.6, obj.position.y + worldDy));
          } else {
            stateRef.current.panX = Math.max(-1.4, Math.min(1.4, stateRef.current.panX + worldDx));
            stateRef.current.panY = Math.max(-1.0, Math.min(1.0, stateRef.current.panY + worldDy));
          }
        } else {
          const rotDeltaY = (dx / w) * Math.PI * 2.1;
          const rotDeltaX = (dy / h) * Math.PI * 1.45;
          stateRef.current.userRotY += rotDeltaY;
          stateRef.current.userRotX = Math.max(
            -1.25,
            Math.min(1.25, stateRef.current.userRotX + rotDeltaX),
          );
          velocityRef.current.rotY = rotDeltaY * 18;
          velocityRef.current.rotX = rotDeltaX * 14;
        }

        drag.lastX = e.clientX;
        drag.lastY = e.clientY;
        markSlotDirty(slotId);
      }
      return;
    }

    // Hover raycast highlight (only when not actively dragging)
    const hit = hitTestSubObject(e.clientX, e.clientY);
    const nextId = hit?.meta.id ?? null;
    if (nextId !== hoveredIdRef.current) {
      hoveredIdRef.current = nextId;
      const nextMeta = hit?.meta ?? null;
      setHoveredMeta(nextMeta);
      onHoverSubChangeRef.current?.(nextMeta);
      markSlotDirty(slotId);
    }
  };

  const finishPointer = (e: React.PointerEvent<HTMLDivElement>, allowClick: boolean) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const wasDragged = drag.moved;
    dragRef.current = null;
    setIsDragging(false);

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    onStateChangeRef.current({ ...stateRef.current, zoom: zoomTargetRef.current });
    writePersistedState(storageKey, { ...stateRef.current, zoom: zoomTargetRef.current });

    if (allowClick && !wasDragged) {
      const hit = hitTestSubObject(e.clientX, e.clientY);
      onClickCanvasRef.current?.(hit?.meta ?? null);
    }
  };

  const handlePointerLeave = () => {
    pointerTargetRef.current.x = 0;
    pointerTargetRef.current.y = 0;
    pointerTargetRef.current.hover = 0;
    if (hoveredIdRef.current !== null) {
      hoveredIdRef.current = null;
      setHoveredMeta(null);
      onHoverSubChangeRef.current?.(null);
      markSlotDirty(slotId);
    }
  };

  const cursorClass = isDragging
    ? "cursor-grabbing"
    : mode === "move"
      ? "cursor-move"
      : hoveredMeta
        ? "cursor-pointer"
        : "cursor-grab";

  return (
    <div
      ref={wrapperRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => finishPointer(e, true)}
      onPointerCancel={(e) => finishPointer(e, false)}
      onLostPointerCapture={(e) => finishPointer(e, false)}
      onPointerLeave={handlePointerLeave}
      onContextMenu={(e) => e.preventDefault()}
      style={{ touchAction: "none" }}
      className={`relative flex h-full min-h-[210px] w-full items-center justify-center select-none ${cursorClass}`}
    >
      {webglFailed ? (
        <FuturisticFallbackSvg isDark={isDark} />
      ) : (
        <canvas
          ref={canvasRef}
          className="block h-full w-full"
          aria-hidden="true"
        />
      )}
    </div>
  );
}

export function WireframeModel({
  buildScene,
  label,
  caption,
  cameraPosition = DEFAULT_CAMERA_POSITION,
  fov = 38,
  className = "",
  detail,
  expandable = true,
}: WireframeModelProps) {
  const { language } = useLanguage();
  const { resolvedTheme } = useTheme();
  const [domDark, setDomDark] = useState(
    () => typeof document !== "undefined" && document.documentElement.classList.contains("dark"),
  );
  useEffect(() => {
    if (resolvedTheme === "dark" || resolvedTheme === "light") {
      setDomDark(resolvedTheme === "dark");
    }
  }, [resolvedTheme]);
  const isDark = resolvedTheme ? resolvedTheme === "dark" : domDark;

  const figureRef = useRef<HTMLElement | null>(null);

  const storageKey = detail?.id;
  const [canvasState, setCanvasState] = useState<CanvasInteractionState>(() =>
    readPersistedState(storageKey),
  );
  const latestStateRef = useRef<CanvasInteractionState>(canvasState);
  const [hoveredSub, setHoveredSub] = useState<InteractiveSubObjectMeta | null>(null);
  const [expandedRect, setExpandedRect] = useState<DOMRect | null>(null);
  const isExpanded = expandedRect !== null;

  const resolvedDetail: ModelDetailContent = useMemo(
    () =>
      detail ?? {
        id: label.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        badge: caption || "UAI 3D MODEL",
        title: { vi: label, en: label },
        subtitle: {
          vi: "Mô hình kiến trúc tương tác 3D",
          en: "Interactive 3D architectural model",
        },
        description: {
          vi: "Kéo để xoay 360°, giữ Shift + kéo để di chuyển vật thể trong không gian 3D và nhấp từng khối để quan sát chi tiết cấu trúc.",
          en: "Drag to rotate 360°, hold Shift + drag to move objects in 3D space, and click modules to inspect structural details.",
        },
        capabilities: ["WebGL 3D", "Interactive Drag", "UAI Architecture"],
      },
    [detail, label, caption],
  );

  const handleStateChange = useCallback((next: CanvasInteractionState) => {
    latestStateRef.current = next;
  }, []);

  const openExpanded = useCallback(() => {
    if (!expandable) return;
    const rect = figureRef.current?.getBoundingClientRect();
    if (!rect) return;
    setCanvasState({ ...latestStateRef.current });
    setExpandedRect(rect);
  }, [expandable]);

  const handleCloseComplete = useCallback(() => {
    setCanvasState({ ...latestStateRef.current });
    setExpandedRect(null);
    figureRef.current?.focus({ preventScroll: true });
  }, []);

  const getOriginRect = useCallback(
    () => figureRef.current?.getBoundingClientRect() ?? null,
    [],
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (!expandable) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openExpanded();
    }
  };

  return (
    <>
      <figure
        ref={figureRef}
        tabIndex={expandable ? 0 : undefined}
        onKeyDown={handleKeyDown}
        className={`uai-3d-stage group relative flex flex-col overflow-hidden border text-[#202820] outline-none focus-visible:ring-2 focus-visible:ring-[#008F5A] dark:text-[#EEF3EA] dark:focus-visible:ring-[#34D399] ${
          isExpanded ? "opacity-25" : "opacity-100"
        } ${className}`}
        aria-label={label}
      >
        {/* Subtle precision scientific grid backdrop */}
        <div
          aria-hidden="true"
          className="uai-3d-stage__grid pointer-events-none absolute inset-0 opacity-80"
        />

        {/* Soft grounding floor shadow for white 3D contrast */}
        <div
          aria-hidden="true"
          className="uai-3d-stage__shadow pointer-events-none absolute bottom-10 left-1/2 h-8 w-44 -translate-x-1/2 rounded-full"
        />

        {/* Top-right subtle interactive expand control */}
        {expandable && (
          <div className="pointer-events-none absolute right-2.5 top-2.5 z-10 flex items-center gap-1.5">
            {hoveredSub ? (
              <span className="max-w-[180px] truncate rounded-full border border-[#008F5A]/45 bg-white/95 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#008F5A] shadow-xs backdrop-blur-sm dark:border-[#34D399]/45 dark:bg-[#0D1410]/90 dark:text-[#34D399]">
                {language === "en" ? hoveredSub.name : hoveredSub.nameVi}
              </span>
            ) : (
              <span className="hidden items-center gap-1 rounded-full border border-[#DCE5D5] bg-white/90 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.12em] text-[#526055] opacity-0 shadow-xs transition-opacity group-hover:opacity-100 sm:inline-flex dark:border-[#243129] dark:bg-[#0D1410]/85 dark:text-[#9CA89E]">
                <Move3d size={10} className="text-[#008F5A] dark:text-[#34D399]" aria-hidden="true" />
                {language === "en" ? "Drag · Click" : "Kéo · Nhấp"}
              </span>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openExpanded();
              }}
              aria-label={
                language === "en"
                  ? `Expand ${label}`
                  : `Mở rộng mô hình ${label}`
              }
              title={language === "en" ? "Expand 3D view" : "Mở rộng mô hình 3D"}
              className="pointer-events-auto flex size-8 items-center justify-center rounded-lg border border-[#DCE5D5] bg-white/90 text-[#49554C] shadow-xs backdrop-blur-sm transition-colors hover:border-[#008F5A] hover:bg-[#008F5A] hover:text-white cursor-pointer sm:size-7 dark:border-[#2A3A30] dark:bg-[#0D1410]/90 dark:text-[#C5D1C7] dark:hover:border-[#34D399] dark:hover:bg-[#00A86B] dark:hover:text-[#07100B]"
            >
              <Maximize2 size={12} aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Inline Shared-WebGL Interactive 3D Canvas */}
        <div className="relative flex flex-1 min-h-[200px] w-full items-center justify-center sm:min-h-[210px]">
          <ThreeStageSurface
            buildScene={buildScene}
            cameraPosition={cameraPosition}
            fov={fov}
            isDark={isDark}
            priority="inline"
            mode="rotate"
            zoomScale={1}
            focusScale={1}
            resetToken={0}
            selectedSubId={null}
            pausedByModal={isExpanded}
            initialState={canvasState}
            onStateChange={handleStateChange}
            onHoverSubChange={setHoveredSub}
            onClickCanvas={expandable ? openExpanded : undefined}
            storageKey={storageKey}
          />
        </div>

        {caption && (
          <figcaption className="pointer-events-none relative z-10 border-t border-[#E5EBDD] bg-white/85 px-3 py-2 text-center font-mono text-[9px] font-medium uppercase tracking-[0.12em] text-[#556157] backdrop-blur-xs sm:text-[10px] sm:tracking-[0.15em] dark:border-[#243129] dark:bg-[#0D1410]/85 dark:text-[#A5B3A8]">
            <span className="mr-1.5 inline-block size-1.5 rounded-full bg-[#008F5A] align-middle dark:bg-[#34D399]" />
            {caption}
          </figcaption>
        )}
      </figure>

      {/* Immersive Click-to-Expand 3D Modal */}
      {isExpanded && expandedRect && (
        <Interactive3DModal
          originRect={expandedRect}
          label={label}
          caption={caption}
          detail={resolvedDetail}
          buildScene={buildScene}
          cameraPosition={cameraPosition}
          fov={fov}
          initialState={canvasState}
          onSyncState={handleStateChange}
          getOriginRect={getOriginRect}
          onCloseComplete={handleCloseComplete}
          renderStage={({
            priority,
            mode,
            zoomScale,
            resetToken,
            selectedSubId,
            onSelectSubObject,
            onCatalogReady,
            initialState: modalInit,
            onStateChange: onModalStateChange,
            focusScale,
          }) => (
            <ThreeStageSurface
              buildScene={buildScene}
              cameraPosition={cameraPosition}
              fov={fov}
              isDark={isDark}
              priority={priority}
              mode={mode}
              zoomScale={zoomScale}
              focusScale={focusScale}
              resetToken={resetToken}
              selectedSubId={selectedSubId}
              initialState={modalInit}
              onStateChange={onModalStateChange}
              onClickCanvas={(hit) => onSelectSubObject(hit)}
              onCatalogReady={onCatalogReady}
              storageKey={storageKey}
            />
          )}
        />
      )}
    </>
  );
}
