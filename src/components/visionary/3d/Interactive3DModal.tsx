import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Hand,
  Maximize2,
  Move,
  RotateCcw,
  Rotate3d,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { LocalizedText } from "../../../data/visionaryData";
import { pickText } from "../../../data/visionaryData";
import { useLanguage } from "../../../contexts/LanguageContext";
import type { InteractiveSubObjectMeta } from "./sceneHelpers";
import type {
  CanvasInteractionMode,
  CanvasInteractionState,
  SceneBuilder,
} from "./WireframeModel";
import "./interactive3d.css";

export interface ModelDetailContent {
  id: string;
  badge: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  description: LocalizedText;
  stageVersion?: LocalizedText | string;
  capabilities: string[];
  architectureNotes?: LocalizedText;
}

interface Interactive3DModalProps {
  originRect: DOMRect;
  label: string;
  caption?: string;
  detail: ModelDetailContent;
  buildScene: SceneBuilder;
  cameraPosition: [number, number, number];
  fov: number;
  initialState: CanvasInteractionState;
  onSyncState: (state: CanvasInteractionState) => void;
  getOriginRect: () => DOMRect | null;
  onCloseComplete: () => void;
  renderStage: (props: {
    priority: "modal";
    mode: CanvasInteractionMode;
    zoomScale: number;
    resetToken: number;
    selectedSubId: string | null;
    onSelectSubObject: (meta: InteractiveSubObjectMeta | null) => void;
    onCatalogReady: (items: InteractiveSubObjectMeta[]) => void;
    initialState: CanvasInteractionState;
    onStateChange: (state: CanvasInteractionState) => void;
    focusScale: number;
  }) => React.ReactNode;
}

type ModalPhase = "entering" | "open" | "closing";

function computeFlipTransform(
  shellEl: HTMLDivElement | null,
  originRect: DOMRect | null,
): string {
  if (!shellEl || !originRect) return "translate3d(0, 0, 0) scale(0.86)";
  const target = shellEl.getBoundingClientRect();
  if (!target.width || !target.height) return "translate3d(0, 0, 0) scale(0.86)";

  const originCx = originRect.left + originRect.width / 2;
  const originCy = originRect.top + originRect.height / 2;
  const targetCx = target.left + target.width / 2;
  const targetCy = target.top + target.height / 2;

  const dx = originCx - targetCx;
  const dy = originCy - targetCy;
  const sx = Math.max(0.25, Math.min(1, originRect.width / target.width));
  const sy = Math.max(0.25, Math.min(1, originRect.height / target.height));
  const uniformScale = Math.min(sx, sy);

  return `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${uniformScale.toFixed(4)})`;
}

export function Interactive3DModal({
  originRect,
  label,
  caption,
  detail,
  initialState,
  onSyncState,
  getOriginRect,
  onCloseComplete,
  renderStage,
}: Interactive3DModalProps) {
  const { language } = useLanguage();
  const shellRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const latestStateRef = useRef<CanvasInteractionState>({ ...initialState });

  const [phase, setPhase] = useState<ModalPhase>("entering");
  const [flipTransform, setFlipTransform] = useState<string>(
    "translate3d(0, 0, 0) scale(0.84)",
  );
  const [mode, setMode] = useState<CanvasInteractionMode>("rotate");
  const [zoomScale, setZoomScale] = useState<number>(initialState.zoom || 1);
  const [resetToken, setResetToken] = useState(0);
  const [catalog, setCatalog] = useState<InteractiveSubObjectMeta[]>([]);
  const [selectedSub, setSelectedSub] = useState<InteractiveSubObjectMeta | null>(null);

  const reducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  // FLIP Step 1 & 2: Measure target centered box before paint, invert to originRect, then animate to identity.
  useLayoutEffect(() => {
    const shellEl = shellRef.current;
    if (reducedMotion) {
      setFlipTransform("translate3d(0, 0, 0) scale(1)");
      setPhase("open");
      return;
    }

    const inverted = computeFlipTransform(shellEl, originRect);
    setFlipTransform(inverted);

    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setFlipTransform("translate3d(0, 0, 0) scale(1)");
        setPhase("open");
      });
    });

    return () => {
      window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
    };
  }, [originRect, reducedMotion]);

  // Focus the close button once open for clean keyboard navigation.
  useEffect(() => {
    if (phase === "open") {
      closeBtnRef.current?.focus({ preventScroll: true });
    }
  }, [phase]);

  const handleStateChange = useCallback(
    (next: CanvasInteractionState) => {
      latestStateRef.current = next;
      onSyncState(next);
    },
    [onSyncState],
  );

  const triggerClose = useCallback(() => {
    if (phase === "closing") return;
    onSyncState(latestStateRef.current);

    if (reducedMotion) {
      onCloseComplete();
      return;
    }

    const liveOrigin = getOriginRect() ?? originRect;
    const targetBack = computeFlipTransform(shellRef.current, liveOrigin);
    setPhase("closing");
    setFlipTransform(targetBack);
  }, [phase, onSyncState, reducedMotion, onCloseComplete, getOriginRect, originRect]);

  // Close cleanly on Escape key.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        triggerClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [triggerClose]);

  const handleShellTransitionEnd = (e: React.TransitionEvent<HTMLDivElement>) => {
    if (e.target !== shellRef.current) return;
    if (phase === "closing" && e.propertyName === "transform") {
      onCloseComplete();
    }
  };

  // Safety guard in case transitionend doesn't fire (e.g., hidden tab or zero-delta transform).
  useEffect(() => {
    if (phase !== "closing") return;
    const fallback = window.setTimeout(onCloseComplete, 520);
    return () => window.clearTimeout(fallback);
  }, [phase, onCloseComplete]);

  const handleWheelZoom = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const step = e.deltaY > 0 ? -0.08 : 0.08;
    setZoomScale((prev) => Math.max(0.65, Math.min(1.65, +(prev + step).toFixed(2))));
  };

  const handleResetView = () => {
    setZoomScale(1);
    setSelectedSub(null);
    setResetToken((n) => n + 1);
  };

  const modalNode = (
    <div
      className="uai-3d-modal-backdrop"
      data-phase={phase}
      role="dialog"
      aria-modal="true"
      aria-label={`${pickText(detail.title, language)} — ${label}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) triggerClose();
      }}
    >
      <div
        ref={shellRef}
        className="uai-3d-modal-shell"
        style={{
          transform: flipTransform,
          opacity: phase === "closing" ? 0.15 : 1,
        }}
        onTransitionEnd={handleShellTransitionEnd}
      >
        {/* Top Interactive Control Header — Adaptive Light & Dark Scientific Surface */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5EBDD] bg-[#F7F9F2] px-3.5 py-2.5 sm:px-6 sm:py-3 dark:border-[#243129] dark:bg-[#111914]">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#008F5A]/30 bg-[#EBF5EF] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#008F5A] dark:border-[#34D399]/35 dark:bg-[#00A86B]/15 dark:text-[#34D399]">
              <Sparkles size={11} aria-hidden="true" />
              {detail.badge}
            </span>
            {detail.stageVersion && (
              <span className="rounded-md border border-[#E5EBDD] bg-white px-2 py-0.5 font-mono text-[10px] font-medium text-[#526055] dark:border-[#26352B] dark:bg-[#0A100D] dark:text-[#A5B3A8]">
                {typeof detail.stageVersion === "string"
                  ? detail.stageVersion
                  : pickText(detail.stageVersion, language)}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Rotate vs Move Mode Switch */}
            <div
              role="group"
              aria-label={language === "en" ? "3D interaction mode" : "Chế độ tương tác 3D"}
              className="inline-flex items-center rounded-lg border border-[#E5EBDD] bg-white p-0.5 text-[11px] dark:border-[#26352B] dark:bg-[#0A100D]"
            >
              <button
                type="button"
                onClick={() => setMode("rotate")}
                aria-pressed={mode === "rotate"}
                className={`inline-flex min-h-8 items-center gap-1 rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer sm:min-h-7 ${
                  mode === "rotate"
                    ? "bg-[#008F5A] text-white font-semibold dark:bg-[#00A86B] dark:text-[#07100B]"
                    : "text-[#5A655C] hover:text-[#202820] dark:text-[#9CA89E] dark:hover:text-[#EEF3EA]"
                }`}
              >
                <Rotate3d size={13} aria-hidden="true" />
                <span className="hidden xs:inline">
                  {language === "en" ? "Rotate" : "Xoay"}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setMode("move")}
                aria-pressed={mode === "move"}
                className={`inline-flex min-h-8 items-center gap-1 rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer sm:min-h-7 ${
                  mode === "move"
                    ? "bg-[#008F5A] text-white font-semibold dark:bg-[#00A86B] dark:text-[#07100B]"
                    : "text-[#5A655C] hover:text-[#202820] dark:text-[#9CA89E] dark:hover:text-[#EEF3EA]"
                }`}
              >
                <Move size={13} aria-hidden="true" />
                <span className="hidden xs:inline">
                  {language === "en" ? "Drag" : "Di chuyển"}
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setZoomScale((z) => Math.max(0.65, +(z - 0.15).toFixed(2)))}
              aria-label={language === "en" ? "Zoom out" : "Thu nhỏ"}
              title={language === "en" ? "Zoom out" : "Thu nhỏ"}
              className="flex size-9 items-center justify-center rounded-lg border border-[#E5EBDD] bg-white text-[#49554C] transition-colors hover:border-[#008F5A] hover:text-[#008F5A] cursor-pointer sm:size-8 dark:border-[#26352B] dark:bg-[#0A100D] dark:text-[#B5C3B8] dark:hover:border-[#34D399] dark:hover:text-[#34D399]"
            >
              <ZoomOut size={14} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setZoomScale((z) => Math.min(1.65, +(z + 0.15).toFixed(2)))}
              aria-label={language === "en" ? "Zoom in" : "Phóng to"}
              title={language === "en" ? "Zoom in" : "Phóng to"}
              className="flex size-9 items-center justify-center rounded-lg border border-[#E5EBDD] bg-white text-[#49554C] transition-colors hover:border-[#008F5A] hover:text-[#008F5A] cursor-pointer sm:size-8 dark:border-[#26352B] dark:bg-[#0A100D] dark:text-[#B5C3B8] dark:hover:border-[#34D399] dark:hover:text-[#34D399]"
            >
              <ZoomIn size={14} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleResetView}
              aria-label={language === "en" ? "Reset 3D view" : "Đặt lại góc nhìn 3D"}
              title={language === "en" ? "Reset view" : "Đặt lại góc nhìn"}
              className="flex size-9 items-center justify-center rounded-lg border border-[#E5EBDD] bg-white text-[#49554C] transition-colors hover:border-[#008F5A] hover:text-[#008F5A] cursor-pointer sm:size-8 dark:border-[#26352B] dark:bg-[#0A100D] dark:text-[#B5C3B8] dark:hover:border-[#34D399] dark:hover:text-[#34D399]"
            >
              <RotateCcw size={14} aria-hidden="true" />
            </button>
            <button
              ref={closeBtnRef}
              type="button"
              onClick={triggerClose}
              aria-label={language === "en" ? "Close 3D view" : "Đóng chế độ 3D"}
              className="ml-0.5 flex size-9 items-center justify-center rounded-lg border border-[#DCE5D5] bg-white text-[#202820] transition-colors hover:border-[#008F5A] hover:bg-[#008F5A] hover:text-white cursor-pointer sm:ml-1 sm:size-8 dark:border-[#2D3F34] dark:bg-[#0A100D] dark:text-[#EEF3EA] dark:hover:border-[#34D399] dark:hover:bg-[#00A86B] dark:hover:text-[#07100B]"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Main Modal Grid: Large Interactive Studio 3D Canvas + Technical Info Sidebar */}
        <div className="grid grid-cols-1 lg:grid-cols-[1.28fr_0.92fr]">
          {/* Focused 3D Interactive Stage */}
          <div
            onWheel={handleWheelZoom}
            className="uai-3d-stage relative flex min-h-[250px] flex-col overflow-hidden border-0 sm:min-h-[380px] lg:min-h-[540px]"
          >
            <div
              aria-hidden="true"
              className="uai-3d-stage__grid pointer-events-none absolute inset-0 opacity-80"
            />
            <div
              aria-hidden="true"
              className="uai-3d-stage__shadow pointer-events-none absolute bottom-14 left-1/2 h-10 w-64 -translate-x-1/2 rounded-full"
            />
            <div className="relative flex-1 min-h-0">
              {renderStage({
                priority: "modal",
                mode,
                zoomScale,
                resetToken,
                selectedSubId: selectedSub?.id ?? null,
                onSelectSubObject: setSelectedSub,
                onCatalogReady: setCatalog,
                initialState,
                onStateChange: handleStateChange,
                focusScale: phase === "open" ? 1.06 : 0.9,
              })}
            </div>

            {/* Subtle Bottom HUD Hint */}
            <div className="pointer-events-none flex flex-wrap items-center justify-between gap-2 border-t border-[#E5EBDD] bg-white/90 px-3.5 py-2 text-[11px] text-[#5F6A61] sm:px-4 dark:border-[#243129] dark:bg-[#0D1410]/90 dark:text-[#9CA89E]">
              <span className="inline-flex items-center gap-1.5">
                <Hand size={12} className="shrink-0 text-[#008F5A] dark:text-[#34D399]" aria-hidden="true" />
                {mode === "rotate"
                  ? language === "en"
                    ? "Drag to rotate 360° · Shift+drag to move · Click any module to inspect"
                    : "Kéo để xoay 360° · Giữ Shift + kéo để di chuyển · Nhấp từng khối để xem chi tiết"
                  : language === "en"
                    ? "Drag to move objects in 3D space · Scroll to zoom"
                    : "Kéo để di chuyển vật thể trong không gian 3D · Cuộn chuột để phóng to/thu nhỏ"}
              </span>
              {caption && (
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#008F5A] dark:text-[#34D399]">
                  {caption}
                </span>
              )}
            </div>
          </div>

          {/* Associated Information & Interactive Node Inspector */}
          <div className="uai-3d-modal-info flex flex-col justify-between gap-5 border-t border-[#E5EBDD] bg-white p-4 text-[#202820] sm:p-6 lg:border-l lg:border-t-0 dark:border-[#243129] dark:bg-[#0D1410] dark:text-[#EEF3EA]">
            <div className="space-y-4">
              <div>
                <h2 className="font-display text-2xl font-normal leading-tight text-[#202820] sm:text-3xl dark:text-[#F2F7F0]">
                  {pickText(detail.title, language)}
                </h2>
                <p className="mt-1 text-sm font-medium text-[#008F5A] dark:text-[#34D399]">
                  {pickText(detail.subtitle, language)}
                </p>
              </div>

              <p className="text-xs leading-6 text-[#4D564E] sm:text-sm dark:text-[#B5C3B8]">
                {pickText(detail.description, language)}
              </p>

              {/* Selected Interactive 3D Sub-Object Inspector */}
              {selectedSub ? (
                <div className="rounded-xl border border-[#008F5A]/35 bg-[#EBF5EF] p-3.5 dark:border-[#34D399]/35 dark:bg-[#00A86B]/15">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#008F5A] dark:text-[#34D399]">
                      {language === "en" ? "Selected 3D Module" : "Khối 3D đang chọn"}
                    </span>
                    {selectedSub.metric && (
                      <span className="rounded border border-[#008F5A]/25 bg-white px-2 py-0.5 font-mono text-[10px] text-[#202820] dark:border-[#34D399]/30 dark:bg-[#0A100D] dark:text-[#EEF3EA]">
                        {selectedSub.metric}
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-sm font-semibold text-[#202820] dark:text-[#F2F7F0]">
                    {language === "en" ? selectedSub.name : selectedSub.nameVi}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#4D564E] dark:text-[#C5D1C7]">
                    {language === "en" ? selectedSub.role : selectedSub.roleVi}
                  </p>
                </div>
              ) : (
                detail.architectureNotes && (
                  <div className="rounded-xl border border-[#E5EBDD] bg-[#F7F9F2] p-3.5 text-xs leading-relaxed text-[#4D564E] dark:border-[#243129] dark:bg-[#121B15] dark:text-[#A5B3A8]">
                    {pickText(detail.architectureNotes, language)}
                  </div>
                )
              )}

              {/* Interactive Sub-Object Selector Pills */}
              {catalog.length > 0 && (
                <div className="space-y-2">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#737B73] dark:text-[#8E9B90]">
                    {language === "en" ? "Interactive 3D Nodes" : "Thành phần 3D tương tác"}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {catalog.map((item) => {
                      const active = selectedSub?.id === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setSelectedSub(active ? null : item)}
                          aria-pressed={active}
                          className={`min-h-8 rounded-lg border px-2.5 py-1 text-xs transition-colors cursor-pointer sm:min-h-7 ${
                            active
                              ? "border-[#008F5A] bg-[#008F5A] font-semibold text-white dark:border-[#34D399] dark:bg-[#00A86B] dark:text-[#07100B]"
                              : "border-[#E5EBDD] bg-[#F7F9F2] text-[#49554C] hover:border-[#008F5A]/50 hover:text-[#202820] dark:border-[#243129] dark:bg-[#121B15] dark:text-[#B5C3B8] dark:hover:border-[#34D399]/50 dark:hover:text-[#EEF3EA]"
                          }`}
                        >
                          {language === "en" ? item.name : item.nameVi}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Capability Tags */}
              <div className="space-y-2">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#737B73] dark:text-[#8E9B90]">
                  {language === "en" ? "Core Capabilities" : "Năng lực cốt lõi"}
                </p>
                <ul className="flex flex-wrap gap-1.5">
                  {detail.capabilities.map((cap) => (
                    <li
                      key={cap}
                      className="rounded-md border border-[#008F5A]/25 bg-[#EBF5EF] px-2.5 py-1 text-[11px] font-medium text-[#006B43] dark:border-[#34D399]/30 dark:bg-[#00A86B]/15 dark:text-[#6EE7B7]"
                    >
                      {cap}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-[#E5EBDD] pt-3.5 text-[11px] text-[#737B73] dark:border-[#243129] dark:text-[#8E9B90]">
              <span className="inline-flex items-center gap-1.5">
                <Maximize2 size={12} className="text-[#008F5A] dark:text-[#34D399]" aria-hidden="true" />
                {language === "en" ? "Press Esc to return" : "Nhấn Esc để thu gọn"}
              </span>
              <button
                type="button"
                onClick={triggerClose}
                className="min-h-9 rounded-full border border-[#DCE5D5] bg-[#F7F9F2] px-4 py-1.5 text-xs font-medium text-[#202820] transition-colors hover:border-[#008F5A] hover:bg-[#008F5A] hover:text-white cursor-pointer sm:min-h-8 dark:border-[#2A3A30] dark:bg-[#131C16] dark:text-[#EEF3EA] dark:hover:border-[#34D399] dark:hover:bg-[#00A86B] dark:hover:text-[#07100B]"
              >
                {language === "en" ? "Close" : "Đóng"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(modalNode, document.body) : null;
}
