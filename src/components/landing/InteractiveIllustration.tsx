import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Maximize2, RotateCcw, X } from "lucide-react";
import { useIllustrationRotation } from "./useIllustrationRotation";
import type { Rotation3D } from "./scene3d";
import "./InteractiveIllustration.css";
import "../visionary/3d/interactive3d.css";

interface InteractiveIllustrationProps {
  label: string;
  className?: string;
  initialRotation: Rotation3D;
  shape?: "rectangle" | "circle";
  autoRotate?: boolean;
  autoRotateSpeed?: number;
  returnOnRelease?: boolean;
  expandable?: boolean;
  modalTitle?: string;
  modalDescription?: string;
  onVisibilityChange?: (visible: boolean) => void;
  children: (rotation: Rotation3D, reducedMotion: boolean) => ReactNode;
}

const CLICK_DRAG_THRESHOLD_PX = 6;

function isInsideCircle(event: PointerEvent<HTMLDivElement>) {
  const bounds = event.currentTarget.getBoundingClientRect();
  const radius = bounds.width / 2;
  const x = event.clientX - bounds.left - radius;
  const y = event.clientY - bounds.top - bounds.height / 2;
  return radius === 0 || x * x + y * y <= radius * radius;
}

function computeFlip(shellEl: HTMLDivElement | null, originRect: DOMRect | null): string {
  if (!shellEl || !originRect) return "translate3d(0, 0, 0) scale(0.86)";
  const target = shellEl.getBoundingClientRect();
  if (!target.width || !target.height) return "translate3d(0, 0, 0) scale(0.86)";
  const dx = originRect.left + originRect.width / 2 - (target.left + target.width / 2);
  const dy = originRect.top + originRect.height / 2 - (target.top + target.height / 2);
  const scale = Math.max(
    0.25,
    Math.min(1, originRect.width / target.width, originRect.height / target.height),
  );
  return `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
}

export function InteractiveIllustration({
  label,
  className = "",
  initialRotation,
  shape = "rectangle",
  autoRotate = false,
  autoRotateSpeed,
  returnOnRelease = true,
  expandable = true,
  modalTitle,
  modalDescription,
  onVisibilityChange,
  children,
}: InteractiveIllustrationProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);

  const [inView, setInView] = useState(true);
  const [tabHidden, setTabHidden] = useState(() =>
    typeof document !== "undefined" ? document.hidden : false,
  );
  const [expandedRect, setExpandedRect] = useState<DOMRect | null>(null);
  const [modalPhase, setModalPhase] = useState<"entering" | "open" | "closing">("entering");
  const [flipTransform, setFlipTransform] = useState("translate3d(0, 0, 0) scale(0.86)");

  const isExpanded = expandedRect !== null;

  useEffect(() => {
    const onVis = () => setTabHidden(document.hidden);
    document.addEventListener("visibilitychange", onVis);

    const el = containerRef.current;
    let observer: IntersectionObserver | null = null;
    if (el && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        ([entry]) => setInView(entry.isIntersecting),
        { rootMargin: "120px 0px", threshold: 0.01 },
      );
      observer.observe(el);
    }

    return () => {
      document.removeEventListener("visibilitychange", onVis);
      observer?.disconnect();
    };
  }, []);

  useEffect(() => {
    onVisibilityChange?.(inView && !tabHidden);
  }, [inView, tabHidden, onVisibilityChange]);

  const scene = useIllustrationRotation(initialRotation, {
    autoRotate,
    autoRotateSpeed,
    returnOnRelease: isExpanded ? false : returnOnRelease,
    paused: (!inView && !isExpanded) || tabHidden,
  });

  const isCircle = shape === "circle";
  const [keyboardFocused, setKeyboardFocused] = useState(false);

  const openModal = useCallback(() => {
    if (!expandable) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    setModalPhase("entering");
    setExpandedRect(rect);
  }, [expandable]);

  const closeModal = useCallback(() => {
    if (!isExpanded || modalPhase === "closing") return;
    if (scene.reducedMotion) {
      setExpandedRect(null);
      return;
    }
    const liveRect = containerRef.current?.getBoundingClientRect() ?? expandedRect;
    setModalPhase("closing");
    setFlipTransform(computeFlip(shellRef.current, liveRect));
  }, [isExpanded, modalPhase, scene.reducedMotion, expandedRect]);

  useLayoutEffect(() => {
    if (!isExpanded) return;
    if (scene.reducedMotion) {
      setFlipTransform("translate3d(0, 0, 0) scale(1)");
      setModalPhase("open");
      return;
    }
    setFlipTransform(computeFlip(shellRef.current, expandedRect));
    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setFlipTransform("translate3d(0, 0, 0) scale(1)");
        setModalPhase("open");
      });
    });
    return () => {
      window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
    };
  }, [isExpanded, expandedRect, scene.reducedMotion]);

  useEffect(() => {
    if (!isExpanded) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeModal();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isExpanded, closeModal]);

  useEffect(() => {
    if (modalPhase !== "closing") return;
    const timer = window.setTimeout(() => setExpandedRect(null), 500);
    return () => window.clearTimeout(timer);
  }, [modalPhase]);

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (isCircle && !isExpanded && !isInsideCircle(event)) return;
    pointerDownPosRef.current = { x: event.clientX, y: event.clientY };
    scene.startDrag(event);
    setKeyboardFocused(false);
  }

  function handlePointerUp(event: PointerEvent<HTMLDivElement>) {
    const start = pointerDownPosRef.current;
    pointerDownPosRef.current = null;
    scene.endDrag(event);
    if (!isExpanded && expandable && start) {
      const dist = Math.hypot(event.clientX - start.x, event.clientY - start.y);
      if (dist <= CLICK_DRAG_THRESHOLD_PX) {
        openModal();
      }
    }
  }

  function handlePointerCancel(event: PointerEvent<HTMLDivElement>) {
    pointerDownPosRef.current = null;
    scene.endDrag(event);
  }

  return (
    <>
      <div
        ref={containerRef}
        className={`interactive-illustration interactive-illustration--${shape} group ${
          isExpanded ? "opacity-25" : ""
        } ${className}`}
      >
        {expandable && (
          <button
            type="button"
            onClick={openModal}
            aria-label={`Phóng to ${label}`}
            title={`Phóng to ${label}`}
            className="absolute right-3 top-3 z-10 flex size-8 items-center justify-center rounded-lg border border-border/80 bg-background/80 text-fg-secondary opacity-0 backdrop-blur-sm transition-all group-hover:opacity-100 focus-visible:opacity-100 hover:border-brand-bright hover:text-brand-text cursor-pointer"
          >
            <Maximize2 size={13} aria-hidden="true" />
          </button>
        )}

        <div
          className="interactive-illustration__viewport"
          role="group"
          aria-label={`Xoay ${label}`}
          tabIndex={0}
          data-dragging={scene.dragging}
          data-keyboard-focus={keyboardFocused}
          data-pitch={scene.rotation.pitch}
          data-yaw={scene.rotation.yaw}
          style={{ touchAction: "none" }}
          onPointerDown={handlePointerDown}
          onPointerMove={scene.moveDrag}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
          onLostPointerCapture={handlePointerCancel}
          onFocus={(event) =>
            setKeyboardFocused(event.currentTarget.matches(":focus-visible"))
          }
          onBlur={() => setKeyboardFocused(false)}
          onKeyDown={(event) => {
            setKeyboardFocused(true);
            if ((event.key === "Enter" || event.key === " ") && expandable && !isExpanded) {
              event.preventDefault();
              openModal();
              return;
            }
            scene.handleKeyDown(event);
          }}
          onDoubleClick={scene.reset}
        >
          {children(scene.rotation, scene.reducedMotion)}
        </div>
      </div>

      {isExpanded &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="uai-3d-modal-backdrop"
            data-phase={modalPhase}
            role="dialog"
            aria-modal="true"
            aria-label={modalTitle || label}
            onClick={(e) => {
              if (e.target === e.currentTarget) closeModal();
            }}
          >
            <div
              ref={shellRef}
              className="uai-3d-modal-shell max-w-4xl"
              style={{
                transform: flipTransform,
                opacity: modalPhase === "closing" ? 0.15 : 1,
              }}
              onTransitionEnd={(e) => {
                if (e.target === shellRef.current && modalPhase === "closing") {
                  setExpandedRect(null);
                }
              }}
            >
              <div className="flex items-center justify-between gap-3 border-b border-[#E5EBDD] bg-[#F7F9F2] px-5 py-3.5 text-[#202820]">
                <div className="min-w-0">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#008F5A]">
                    UAI INTERACTIVE 3D
                  </p>
                  <h3 className="truncate font-display text-xl font-normal text-[#202820]">
                    {modalTitle || label}
                  </h3>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={scene.reset}
                    aria-label="Đặt lại góc xoay"
                    className="flex size-8 items-center justify-center rounded-lg border border-[#DCE5D5] bg-white text-[#49554C] hover:border-[#008F5A] hover:text-[#008F5A] cursor-pointer"
                  >
                    <RotateCcw size={14} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={closeModal}
                    aria-label="Đóng"
                    className="flex size-8 items-center justify-center rounded-lg border border-[#DCE5D5] bg-white text-[#202820] hover:border-[#008F5A] hover:bg-[#008F5A] hover:text-white cursor-pointer"
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div
                className="uai-3d-stage relative flex min-h-[340px] flex-col items-center justify-center border-0 p-4 sm:min-h-[480px] sm:p-8"
                style={{ touchAction: "none" }}
                onPointerDown={scene.startDrag}
                onPointerMove={scene.moveDrag}
                onPointerUp={scene.endDrag}
                onPointerCancel={scene.endDrag}
                onLostPointerCapture={scene.endDrag}
              >
                <div className="uai-3d-stage__grid pointer-events-none absolute inset-0 opacity-75" />
                <div className="relative z-10 w-full max-w-[680px] cursor-grab active:cursor-grabbing select-none">
                  {children(scene.rotation, scene.reducedMotion)}
                </div>
              </div>

              {modalDescription && (
                <div className="uai-3d-modal-info border-t border-[#E5EBDD] bg-white px-5 py-4 text-xs leading-6 text-[#556157] sm:text-sm">
                  {modalDescription}
                </div>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
