import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { useTheme } from "next-themes";

export interface MonochromePalette {
  primary: number;
  secondary: number;
  muted: number;
  isDark: boolean;
}

export interface SceneBuildContext {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  palette: MonochromePalette;
  isMobile: boolean;
  dotTexture: THREE.CanvasTexture;
}

export interface SceneUpdateState {
  /** Smoothly accumulated continuous loop time in seconds (never resets). */
  elapsed: number;
  /** Clamped frame delta in seconds. */
  delta: number;
  /** Normalized pointer X (-1..1), smoothly lerped to 0 on leave. */
  pointerX: number;
  /** Normalized pointer Y (-1..1), smoothly lerped to 0 on leave. */
  pointerY: number;
  /** Hover intensity (0..1), smoothly lerped. */
  hover: number;
  isMobile: boolean;
}

export type SceneBuilder = (
  ctx: SceneBuildContext,
) => (state: SceneUpdateState) => void;

export interface WireframeModelProps {
  buildScene: SceneBuilder;
  label: string;
  caption?: string;
  /** "dark" forces white/grey monochrome lines; "auto" adapts to light/dark theme. */
  surfaceTone?: "dark" | "auto";
  cameraPosition?: [number, number, number];
  fov?: number;
  className?: string;
}

const DARK_PALETTE: MonochromePalette = {
  primary: 0xffffff,
  secondary: 0xa3a3a3,
  muted: 0x525252,
  isDark: true,
};

const LIGHT_PALETTE: MonochromePalette = {
  primary: 0x121311,
  secondary: 0x52564c,
  muted: 0x9ca193,
  isDark: false,
};

/** Creates a crisp monochrome circular sprite texture for vertex nodes. */
function createMonochromeDotTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * 0.42, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function disposeObjectTree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const material = mesh.material;
    if (Array.isArray(material)) {
      material.forEach((m) => m.dispose());
    } else if (material) {
      material.dispose();
    }
  });
}

function WireframeFallbackSvg({ isDark }: { isDark: boolean }) {
  const stroke = isDark ? "rgba(255,255,255,0.65)" : "rgba(18,19,17,0.55)";
  const muted = isDark ? "rgba(255,255,255,0.22)" : "rgba(18,19,17,0.18)";
  return (
    <svg
      viewBox="0 0 240 240"
      className="size-full max-h-[220px] max-w-[220px] opacity-80"
      aria-hidden="true"
    >
      <polygon
        points="120,24 202,72 202,168 120,216 38,168 38,72"
        fill="none"
        stroke={stroke}
        strokeWidth="1"
      />
      <polygon
        points="120,54 174,86 174,154 120,186 66,154 66,86"
        fill="none"
        stroke={muted}
        strokeWidth="1"
      />
      <line x1="120" y1="24" x2="120" y2="216" stroke={muted} strokeWidth="0.8" />
      <line x1="38" y1="72" x2="202" y2="168" stroke={muted} strokeWidth="0.8" />
      <line x1="202" y1="72" x2="38" y2="168" stroke={muted} strokeWidth="0.8" />
      {[
        [120, 24],
        [202, 72],
        [202, 168],
        [120, 216],
        [38, 168],
        [38, 72],
        [120, 120],
      ].map(([cx, cy], idx) => (
        <circle key={idx} cx={cx} cy={cy} r="2.6" fill={stroke} />
      ))}
    </svg>
  );
}

export function WireframeModel({
  buildScene,
  label,
  caption,
  surfaceTone = "auto",
  cameraPosition = [0, 0, 5.2],
  fov = 38,
  className = "",
}: WireframeModelProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { resolvedTheme } = useTheme();
  const isDark = surfaceTone === "dark" || resolvedTheme === "dark";

  const [hasEnteredViewport, setHasEnteredViewport] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const isVisibleRef = useRef(true);

  const pointerTargetRef = useRef({ x: 0, y: 0, hover: 0 });
  const pointerSmoothRef = useRef({ x: 0, y: 0, hover: 0 });

  // IntersectionObserver for lazy mounting + pausing off-screen render loops.
  useEffect(() => {
    const el = containerRef.current;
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
      },
      { rootMargin: "140px 0px", threshold: 0.01 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Three.js lifecycle: mount, continuous clock-based animation loop, resize, cleanup.
  useEffect(() => {
    if (!hasEnteredViewport || webglFailed) return;
    const container = containerRef.current;
    if (!container) return;

    const isMobile = window.innerWidth < 768;
    const reducedMotion =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
    renderer.setPixelRatio(dpr);
    renderer.setClearColor(0x000000, 0);

    const width = container.clientWidth || 320;
    const height = container.clientHeight || 260;
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(fov, width / height, 0.1, 100);
    camera.position.set(cameraPosition[0], cameraPosition[1], cameraPosition[2]);
    camera.lookAt(0, 0, 0);

    const dotTexture = createMonochromeDotTexture();
    const palette = isDark ? DARK_PALETTE : LIGHT_PALETTE;
    const updateScene = buildScene({
      scene,
      camera,
      palette,
      isMobile,
      dotTexture,
    });

    // ResizeObserver keeps aspect ratio exact without thrashing layout.
    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        const w = Math.max(1, Math.floor(entry.contentRect.width));
        const h = Math.max(1, Math.floor(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      });
      resizeObserver.observe(container);
    }

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const animate = (now: number) => {
      rafId = window.requestAnimationFrame(animate);

      // Pause GPU rendering when outside the viewport.
      if (!isVisibleRef.current || document.hidden) {
        lastTime = now;
        return;
      }

      const rawDelta = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      // Smoothly lerp pointer parallax and hover multiplier.
      const target = pointerTargetRef.current;
      const smooth = pointerSmoothRef.current;
      const lerpAlpha = Math.min(1, rawDelta * 4.5);
      smooth.x += (target.x - smooth.x) * lerpAlpha;
      smooth.y += (target.y - smooth.y) * lerpAlpha;
      smooth.hover += (target.hover - smooth.hover) * lerpAlpha;

      const motionScale = reducedMotion
        ? 0.15
        : isMobile
          ? 0.72
          : 1 + smooth.hover * 0.35;
      const scaledDelta = rawDelta * motionScale;
      elapsed += scaledDelta;

      updateScene({
        elapsed,
        delta: scaledDelta,
        pointerX: smooth.x,
        pointerY: smooth.y,
        hover: smooth.hover,
        isMobile,
      });

      renderer.render(scene, camera);
    };

    // Initial render so the frame is immediately populated.
    updateScene({
      elapsed: 0,
      delta: 0,
      pointerX: 0,
      pointerY: 0,
      hover: 0,
      isMobile,
    });
    renderer.render(scene, camera);
    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      disposeObjectTree(scene);
      dotTexture.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [hasEnteredViewport, webglFailed, buildScene, isDark, fov, cameraPosition]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointerTargetRef.current.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerTargetRef.current.y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    pointerTargetRef.current.hover = 1;
  };

  const handlePointerLeave = () => {
    pointerTargetRef.current.x = 0;
    pointerTargetRef.current.y = 0;
    pointerTargetRef.current.hover = 0;
  };

  return (
    <figure
      className={`relative flex flex-col overflow-hidden ${className}`}
      aria-label={label}
    >
      <div
        ref={containerRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className="relative flex flex-1 min-h-[210px] w-full items-center justify-center select-none"
      >
        {webglFailed && <WireframeFallbackSvg isDark={isDark} />}
      </div>
      {caption && (
        <figcaption
          className={`pointer-events-none px-3 pb-2.5 text-center text-[10px] font-medium uppercase tracking-[0.16em] ${
            surfaceTone === "dark"
              ? "text-footer-muted/80"
              : "text-muted-foreground"
          }`}
        >
          {caption}
        </figcaption>
      )}
    </figure>
  );
}
