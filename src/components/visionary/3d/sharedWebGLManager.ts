import type * as THREE from "three";

export type ThreeModule = typeof import("three");

export interface ManagedWebGLSlot {
  id: string;
  targetCanvas: HTMLCanvasElement;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  width: number;
  height: number;
  dpr: number;
  isVisible: boolean;
  priority: "inline" | "modal";
  /** True when the slot needs at least one fresh frame rendered (e.g., after pointer interaction or resize). */
  dirty: boolean;
  /** True when continuous animation should keep stepping while visible. */
  continuous: boolean;
  onFrame: (deltaSeconds: number) => void;
}

interface SharedEngineState {
  THREE: ThreeModule;
  renderer: THREE.WebGLRenderer;
  glCanvas: HTMLCanvasElement;
  dotTexture: THREE.CanvasTexture;
  glowTexture: THREE.CanvasTexture;
  maxPixelW: number;
  maxPixelH: number;
}

let threePromise: Promise<ThreeModule> | null = null;
let engineState: SharedEngineState | null = null;
let webglUnavailable = false;

const slots = new Map<string, ManagedWebGLSlot>();
let rafId = 0;
let lastFrameTime = 0;
let idleDisposeTimer: ReturnType<typeof setTimeout> | null = null;
let visibilityBound = false;
let adaptiveDprScale = 1;
let slowFrameStreak = 0;

/** Lazily import Three.js once and reuse across all 3D scenes. */
export function loadThree(): Promise<ThreeModule> {
  if (!threePromise) {
    threePromise = import("three");
  }
  return threePromise;
}

let webglSupportedCache: boolean | null = null;

/** Silent capability check before creating WebGLRenderer so headless/JSDOM never spams console errors. */
export function isWebGLSupported(): boolean {
  if (webglUnavailable || typeof document === "undefined") return false;
  if (webglSupportedCache !== null) return webglSupportedCache;
  try {
    const probe = document.createElement("canvas");
    const gl =
      probe.getContext("webgl2", { failIfMajorPerformanceCaveat: false }) ||
      probe.getContext("webgl", { failIfMajorPerformanceCaveat: false });
    if (!gl) {
      webglUnavailable = true;
      webglSupportedCache = false;
      return false;
    }
    const loseExt = gl.getExtension("WEBGL_lose_context");
    loseExt?.loseContext();
    webglSupportedCache = true;
    return true;
  } catch {
    webglUnavailable = true;
    webglSupportedCache = false;
    return false;
  }
}

function createCrispDotTexture(THREE: ThreeModule): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.08,
      size / 2,
      size / 2,
      size * 0.44,
    );
    grad.addColorStop(0, "rgba(255, 255, 255, 1)");
    grad.addColorStop(0.55, "rgba(255, 255, 255, 0.96)");
    grad.addColorStop(0.82, "rgba(255, 255, 255, 0.4)");
    grad.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * 0.44, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createGlowTexture(THREE: ThreeModule): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      0,
      size / 2,
      size / 2,
      size * 0.48,
    );
    grad.addColorStop(0, "rgba(0, 143, 90, 1)");
    grad.addColorStop(0.38, "rgba(0, 168, 107, 0.85)");
    grad.addColorStop(0.72, "rgba(0, 143, 90, 0.25)");
    grad.addColorStop(1, "rgba(0, 143, 90, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function disposeSharedEngine(): void {
  if (!engineState) return;
  if (rafId) {
    window.cancelAnimationFrame(rafId);
    rafId = 0;
  }
  engineState.dotTexture.dispose();
  engineState.glowTexture.dispose();
  engineState.renderer.dispose();
  engineState = null;
}

function scheduleIdleDisposeIfEmpty(): void {
  if (slots.size > 0 || idleDisposeTimer !== null) return;
  idleDisposeTimer = setTimeout(() => {
    idleDisposeTimer = null;
    if (slots.size === 0) {
      disposeSharedEngine();
    }
  }, 2200);
}

function cancelIdleDispose(): void {
  if (idleDisposeTimer !== null) {
    clearTimeout(idleDisposeTimer);
    idleDisposeTimer = null;
  }
}

export async function acquireSharedWebGL(): Promise<SharedEngineState | null> {
  if (!isWebGLSupported()) return null;
  cancelIdleDispose();

  const THREE = await loadThree();
  if (engineState) return engineState;

  try {
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
      stencil: false,
      depth: true,
    });
    renderer.setPixelRatio(1);
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    const initialW = 640;
    const initialH = 480;
    renderer.setSize(initialW, initialH, false);

    engineState = {
      THREE,
      renderer,
      glCanvas: renderer.domElement,
      dotTexture: createCrispDotTexture(THREE),
      glowTexture: createGlowTexture(THREE),
      maxPixelW: initialW,
      maxPixelH: initialH,
    };

    if (!visibilityBound && typeof document !== "undefined") {
      visibilityBound = true;
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden) {
          ensureRenderLoop();
        } else if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      });
    }

    return engineState;
  } catch {
    webglUnavailable = true;
    return null;
  }
}

function hasActiveModalSlot(): boolean {
  for (const slot of slots.values()) {
    if (slot.priority === "modal" && slot.isVisible) return true;
  }
  return false;
}

function renderSlot(engine: SharedEngineState, slot: ManagedWebGLSlot, delta: number): void {
  const effectiveDpr = Math.max(1, slot.dpr * adaptiveDprScale);
  const pixelW = Math.max(1, Math.round(slot.width * effectiveDpr));
  const pixelH = Math.max(1, Math.round(slot.height * effectiveDpr));

  if (pixelW > engine.maxPixelW || pixelH > engine.maxPixelH) {
    engine.maxPixelW = Math.max(engine.maxPixelW, pixelW);
    engine.maxPixelH = Math.max(engine.maxPixelH, pixelH);
    engine.renderer.setSize(engine.maxPixelW, engine.maxPixelH, false);
  }

  if (slot.targetCanvas.width !== pixelW || slot.targetCanvas.height !== pixelH) {
    slot.targetCanvas.width = pixelW;
    slot.targetCanvas.height = pixelH;
  }

  const aspect = pixelW / pixelH;
  if (Math.abs(slot.camera.aspect - aspect) > 0.001) {
    slot.camera.aspect = aspect;
    slot.camera.updateProjectionMatrix();
  }

  slot.onFrame(delta);

  engine.renderer.setScissorTest(true);
  engine.renderer.setViewport(0, 0, pixelW, pixelH);
  engine.renderer.setScissor(0, 0, pixelW, pixelH);
  engine.renderer.render(slot.scene, slot.camera);

  const ctx2d = slot.targetCanvas.getContext("2d");
  if (ctx2d) {
    ctx2d.clearRect(0, 0, pixelW, pixelH);
    const srcY = engine.glCanvas.height - pixelH;
    ctx2d.drawImage(
      engine.glCanvas,
      0,
      srcY,
      pixelW,
      pixelH,
      0,
      0,
      pixelW,
      pixelH,
    );
  }
  slot.dirty = false;
}

function tick(now: number): void {
  rafId = 0;
  if (!engineState || typeof document === "undefined" || document.hidden || slots.size === 0) {
    lastFrameTime = now;
    return;
  }

  const rawMs = lastFrameTime ? now - lastFrameTime : 16.6;
  lastFrameTime = now;
  const delta = Math.min(Math.max(rawMs / 1000, 0.001), 0.05);

  // Adaptive DPR protection: gracefully scale down if sustained frame budget spikes.
  if (rawMs > 30) {
    slowFrameStreak++;
    if (slowFrameStreak > 12 && adaptiveDprScale > 0.75) {
      adaptiveDprScale = Math.max(0.75, adaptiveDprScale - 0.1);
      slowFrameStreak = 0;
    }
  } else {
    slowFrameStreak = 0;
  }

  const modalActive = hasActiveModalSlot();
  let keepLooping = false;

  for (const slot of slots.values()) {
    if (!slot.isVisible) continue;
    // Pause background inline scenes while an expanded 3D modal is focused.
    if (modalActive && slot.priority !== "modal") continue;

    if (slot.continuous || slot.dirty) {
      renderSlot(engineState, slot, delta);
    }
    if (slot.continuous) {
      keepLooping = true;
    }
  }

  if (keepLooping) {
    rafId = window.requestAnimationFrame(tick);
  }
}

export function ensureRenderLoop(): void {
  if (!engineState || rafId !== 0 || typeof document === "undefined" || document.hidden) {
    return;
  }
  const modalActive = hasActiveModalSlot();
  let needsTick = false;
  for (const slot of slots.values()) {
    if (!slot.isVisible) continue;
    if (modalActive && slot.priority !== "modal") continue;
    if (slot.continuous || slot.dirty) {
      needsTick = true;
      break;
    }
  }
  if (needsTick) {
    lastFrameTime = performance.now();
    rafId = window.requestAnimationFrame(tick);
  }
}

export function registerWebGLSlot(slot: ManagedWebGLSlot): void {
  cancelIdleDispose();
  slots.set(slot.id, slot);
  ensureRenderLoop();
}

export function unregisterWebGLSlot(id: string): void {
  slots.delete(id);
  if (slots.size === 0) {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    scheduleIdleDisposeIfEmpty();
  } else {
    // Resume inline scenes cleanly when a modal slot unmounts.
    ensureRenderLoop();
  }
}

export function markSlotDirty(id: string): void {
  const slot = slots.get(id);
  if (slot) {
    slot.dirty = true;
    ensureRenderLoop();
  }
}

export function getActiveWebGLContextCount(): number {
  return engineState ? 1 : 0;
}

export function disposeObjectTree(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) geometries.add(mesh.geometry);
    const material = mesh.material;
    if (Array.isArray(material)) {
      material.forEach((m) => materials.add(m));
    } else if (material) {
      materials.add(material);
    }
  });

  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
}
