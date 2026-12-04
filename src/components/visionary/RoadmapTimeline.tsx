import { useState } from "react";
import { ArrowRight, ChevronsDownUp, ChevronsUpDown } from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";
import { ROADMAP_MILESTONES, pickText } from "../../data/visionaryData";
import { RoadmapCard } from "./RoadmapCard";

export function RoadmapTimeline() {
  const { language } = useLanguage();
  // Default with V1.0 (Current Foundation) expanded so users immediately see what exists today.
  const [expandedIds, setExpandedIds] = useState<string[]>(["v1-0"]);

  const allExpanded = expandedIds.length === ROADMAP_MILESTONES.length;

  const toggleMilestone = (id: string) => {
    setExpandedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleToggleAll = () => {
    if (allExpanded) {
      setExpandedIds(["v1-0"]);
    } else {
      setExpandedIds(ROADMAP_MILESTONES.map((m) => m.id));
    }
  };

  const handleSelectNode = (id: string) => {
    setExpandedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    const target = document.getElementById(`milestone-${id}`);
    if (target) {
      const reducedMotion = window.matchMedia?.(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      target.scrollIntoView({
        behavior: reducedMotion ? "auto" : "smooth",
        block: "nearest",
      });
    }
  };

  return (
    <section aria-labelledby="roadmap-title" className="space-y-6">
      {/* Header + Expand/Collapse Control */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-text">
            {language === "en"
              ? "02 · Development Roadmap"
              : "02 · Lộ trình phát triển"}
          </p>
          <h2
            id="roadmap-title"
            className="mt-1.5 font-display text-3xl font-normal leading-tight text-foreground sm:text-4xl"
          >
            {language === "en"
              ? "Five Progressive Milestones"
              : "Năm cột mốc phát triển tiến hóa"}
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            {language === "en"
              ? "Click any milestone to explore its capabilities, architectural focus, and supervision model."
              : "Chọn từng cột mốc để khám phá năng lực cốt lõi, ví dụ ứng dụng và nguyên tắc giám sát."}
          </p>
        </div>

        <button
          type="button"
          onClick={handleToggleAll}
          className="inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-2 self-start rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-semibold text-fg-secondary transition-colors hover:border-brand/40 hover:text-brand-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:self-auto"
        >
          {allExpanded ? (
            <>
              <ChevronsDownUp size={14} aria-hidden="true" />
              <span>
                {language === "en" ? "Collapse future stages" : "Thu gọn giai đoạn sau"}
              </span>
            </>
          ) : (
            <>
              <ChevronsUpDown size={14} aria-hidden="true" />
              <span>
                {language === "en" ? "Expand all milestones" : "Mở rộng tất cả"}
              </span>
            </>
          )}
        </button>
      </div>

      {/* Interactive Milestone Progression Stepper */}
      <div
        role="navigation"
        aria-label={
          language === "en"
            ? "Roadmap milestone quick navigation"
            : "Điều hướng nhanh các cột mốc lộ trình"
        }
        className="overflow-x-auto pb-1 [scrollbar-width:thin]"
      >
        <div className="flex min-w-max items-center gap-2">
          {ROADMAP_MILESTONES.map((milestone, index) => {
            const isExpanded = expandedIds.includes(milestone.id);
            const isCurrent = milestone.status === "current_foundation";
            return (
              <div key={milestone.id} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSelectNode(milestone.id)}
                  className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    isCurrent
                      ? "border-brand/50 bg-brand-soft text-brand-text"
                      : isExpanded
                        ? "border-brand/35 bg-card text-foreground"
                        : "border-border bg-card/70 text-muted-foreground hover:border-brand/30 hover:text-foreground"
                  }`}
                >
                  <span className="text-xs font-bold tracking-wider">
                    {milestone.version}
                  </span>
                  <span className="text-xs font-medium">
                    {pickText(milestone.stage, language)}
                  </span>
                </button>
                {index < ROADMAP_MILESTONES.length - 1 && (
                  <ArrowRight
                    size={14}
                    aria-hidden="true"
                    className="shrink-0 text-muted-foreground/60"
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Vertical Timeline List */}
      <div className="relative space-y-4 md:pl-8">
        {/* Connecting vertical rail on desktop */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-6 left-3 top-6 hidden w-px bg-border md:block"
        />

        {ROADMAP_MILESTONES.map((milestone) => {
          const isCurrent = milestone.status === "current_foundation";
          const isExpanded = expandedIds.includes(milestone.id);
          return (
            <div key={milestone.id} className="relative">
              {/* Timeline node dot on desktop */}
              <span
                aria-hidden="true"
                className={`absolute -left-[25px] top-7 hidden size-3 rounded-full border-2 md:block ${
                  isCurrent
                    ? "border-brand bg-brand-bright ring-4 ring-brand-soft"
                    : isExpanded
                      ? "border-brand bg-card"
                      : "border-border bg-background"
                }`}
              />

              <RoadmapCard
                milestone={milestone}
                isExpanded={isExpanded}
                onToggle={() => toggleMilestone(milestone.id)}
              />
            </div>
          );
        })}
      </div>
    </section>
  );
}
