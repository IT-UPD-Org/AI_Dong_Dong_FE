import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from "react";
import { useLanguage } from "../../contexts/LanguageContext";

export type AgentLevel = "L1" | "L2" | "L3";

export interface AgentLevelConfig {
  id: AgentLevel;
  label: string;
  descriptionVi: string;
  descriptionEn: string;
  usageMultiplier: string;
}

export const AGENT_LEVEL_CONFIGS: Record<AgentLevel, AgentLevelConfig> = {
  L1: {
    id: "L1",
    label: "Instant",
    descriptionVi: "Trả lời nhanh, súc tích",
    descriptionEn: "Fast, concise responses",
    usageMultiplier: "1x Token",
  },
  L2: {
    id: "L2",
    label: "Standard",
    descriptionVi: "Cân bằng tốc độ và chi tiết",
    descriptionEn: "Balanced speed and detail",
    usageMultiplier: "1.5x Token",
  },
  L3: {
    id: "L3",
    label: "Detail",
    descriptionVi: "Phân tích sâu, đầy đủ với suy luận nâng cao",
    descriptionEn: "In-depth analysis with advanced reasoning",
    usageMultiplier: "2x Token",
  },
};

interface AgentEffortModalProps {
  isOpen: boolean;
  onClose: () => void;
  level: AgentLevel;
  onLevelChange: (level: AgentLevel) => void;
}

const LEVEL_KEYS: AgentLevel[] = ["L1", "L2", "L3"];

interface EffortSliderProps {
  index: number;
  count: number;
  label: string;
  valueText: string;
  onChange: (index: number) => void;
}

/**
 * Rail-less level slider. The thumb follows the pointer 1:1 while dragging and
 * only changes level after passing the midpoint (50%) between two levels; on
 * release it glides to the chosen level. Clicks, arrow/Home/End keys also work.
 */
function EffortSlider({ index, count, label, valueText, onChange }: EffortSliderProps) {
  const areaRef = useRef<HTMLDivElement>(null);
  // Thumb position as a fraction 0..1 while dragging; null when resting on a level.
  const [dragPosition, setDragPosition] = useState<number | null>(null);
  const last = count - 1;

  const positionAt = (clientX: number) => {
    const rect = areaRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return 0;
    return Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  };
  // Nearest level, i.e. a level changes exactly at the halfway point between two.
  const levelAt = (position: number) => Math.round(position * last);

  const update = (position: number) => {
    setDragPosition(position);
    const next = levelAt(position);
    if (next !== index) onChange(next);
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    update(positionAt(event.clientX));
  };
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragPosition === null) return;
    update(positionAt(event.clientX));
  };
  const finish = () => setDragPosition(null);

  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const target =
      event.key === "ArrowLeft" || event.key === "ArrowDown"
        ? index - 1
        : event.key === "ArrowRight" || event.key === "ArrowUp"
          ? index + 1
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : null;
    if (target === null) return;
    event.preventDefault();
    onChange(Math.min(last, Math.max(0, target)));
  };

  const dragging = dragPosition !== null;
  const position = dragging ? dragPosition : index / last;

  return (
    // The inner area is inset by the thumb radius so the thumb center reaches each end.
    <div className="px-3">
      <div
        ref={areaRef}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={last}
        aria-valuenow={index}
        aria-valuetext={valueText}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={finish}
        onPointerCancel={finish}
        onKeyDown={onKeyDown}
        className="group relative h-11 cursor-pointer touch-none select-none outline-none"
      >
        <span
          aria-hidden="true"
          // Instant follow while dragging; a soft spring-like glide when settling.
          className={`absolute top-1/2 size-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-elevated bg-brand shadow-[0_0_0_2px_var(--brand),0_1px_4px_rgb(0_0_0/0.3)] group-focus-visible:shadow-[0_0_0_2px_var(--brand),0_0_0_6px_rgb(0_168_107/0.3)] will-change-[left] ${
            dragging
              ? "scale-110 cursor-grabbing transition-transform duration-150"
              : "cursor-grab transition-[left,transform] duration-300 ease-[cubic-bezier(0.34,1.4,0.64,1)]"
          }`}
          style={{ left: `${position * 100}%` }}
        />
      </div>
    </div>
  );
}

export function AgentEffortModal({
  isOpen,
  onClose,
  level,
  onLevelChange,
}: AgentEffortModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);
  const { t, language } = useLanguage();

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const currentIndex = LEVEL_KEYS.indexOf(level);
  const currentConfig = AGENT_LEVEL_CONFIGS[level];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t("effortTitle")}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-overlay p-3 sm:p-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-xs"
    >
      {/* Backdrop overlay click to close */}
      <div className="absolute inset-0" onClick={onClose} />

      <div
        ref={modalRef}
        className="relative z-10 w-full max-w-md max-h-[88dvh] overflow-y-auto rounded-2xl bg-elevated p-4 sm:p-5 shadow-xl border border-border transition-colors"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-border">
          <div className="min-w-0">
            <h3 className="font-display text-[26px] font-normal leading-tight text-foreground">
              {t("effortTitle")}
            </h3>
            <p className="text-xs text-muted-foreground">
              {t("effortSubtitle")}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={language === "vi" ? "Đóng" : "Close"}
            className="flex size-10 sm:size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-hover hover:text-foreground cursor-pointer"
          >
            <svg
              viewBox="0 0 24 24"
              width="20"
              height="20"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* 3-Step Slider / Bar */}
        <div className="my-5">
          <div className="grid grid-cols-3 gap-1 text-xs font-semibold mb-2">
            {LEVEL_KEYS.map((key, idx) => (
              <button
                key={key}
                type="button"
                onClick={() => onLevelChange(key)}
                className={`min-h-[36px] rounded-lg px-2 py-1.5 cursor-pointer transition-colors ${
                  idx === 0 ? "text-left" : idx === 1 ? "text-center" : "text-right"
                } ${
                  level === key ? "text-brand-text font-bold" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {AGENT_LEVEL_CONFIGS[key].label}
              </button>
            ))}
          </div>

          <EffortSlider
            index={currentIndex}
            count={LEVEL_KEYS.length}
            label={t("effortTitle")}
            valueText={currentConfig.label}
            onChange={(index) => onLevelChange(LEVEL_KEYS[index])}
          />
        </div>

        {/* Dynamic Model & Usage Details */}
        <div className="rounded-xl bg-surface p-3.5 sm:p-4 border border-border-subtle text-xs space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <span className="font-semibold text-fg-secondary shrink-0">Level:</span>
            <span className="font-bold text-brand-text text-right">
              {currentConfig.label} ({currentConfig.id})
            </span>
          </div>
          <div>
            <span className="font-semibold text-fg-secondary">
              {language === "vi" ? "Mô tả:" : "Description:"}
            </span>
            <p className="text-muted-foreground mt-0.5 leading-relaxed">
              {language === "vi" ? currentConfig.descriptionVi : currentConfig.descriptionEn}
            </p>
          </div>
          <div className="pt-2 border-t border-border-subtle">
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground shrink-0">{t("tokenMultiplierLabel")}</span>
              <span className="inline-flex shrink-0 items-center rounded-md bg-brand-soft px-2 py-0.5 text-xs font-semibold text-brand-text ring-1 ring-inset ring-brand/20">
                {currentConfig.usageMultiplier}
              </span>
            </div>
          </div>
        </div>

        {/* Footer Action */}
        <div className="mt-5 text-right">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] w-full rounded-xl bg-brand py-2.5 text-sm font-semibold text-brand-foreground shadow-sm hover:bg-brand-hover transition-colors cursor-pointer"
          >
            {language === "vi" ? "Xác nhận" : "Confirm"}
          </button>
        </div>
      </div>
    </div>
  );
}
