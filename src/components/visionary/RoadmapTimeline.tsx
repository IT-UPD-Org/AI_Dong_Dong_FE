import { useState } from "react";
import { ShieldAlert, Sparkles } from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";
import { ROADMAP_MILESTONES, pickText } from "../../data/visionaryData";
import { RoadmapCard } from "./RoadmapCard";

export function RoadmapTimeline() {
  const { language } = useLanguage();
  const [selectedId, setSelectedId] = useState<string>("v1-0");

  const activeMilestone =
    ROADMAP_MILESTONES.find((m) => m.id === selectedId) ?? ROADMAP_MILESTONES[0];

  return (
    <section aria-labelledby="roadmap-title" className="space-y-5">
      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-text">
            {language === "en"
              ? "02 · Development Roadmap"
              : "02 · Lộ trình phát triển"}
          </p>
          <h2
            id="roadmap-title"
            className="mt-1 font-display text-3xl font-normal leading-tight text-foreground sm:text-4xl"
          >
            V1.0 → V3.0
          </h2>
        </div>
        <p className="text-xs text-muted-foreground sm:text-sm">
          {language === "en"
            ? "Select any milestone to inspect its core focus."
            : "Chọn từng cột mốc để xem trọng tâm phát triển."}
        </p>
      </div>

      {/* Horizontal timeline on desktop, vertical timeline on mobile */}
      <div className="relative">
        {/* Horizontal connecting rail on desktop */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-4 right-4 top-2 hidden h-px bg-border lg:block"
        />
        {/* Vertical connecting rail on mobile */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-4 left-2 top-4 w-px bg-border lg:hidden"
        />

        <div className="grid grid-cols-1 gap-3.5 pl-6 lg:grid-cols-5 lg:gap-3 lg:pl-0 lg:pt-6">
          {ROADMAP_MILESTONES.map((milestone) => {
            const isSelected = milestone.id === selectedId;
            const isCurrent = milestone.status === "current_foundation";
            return (
              <div key={milestone.id} className="relative flex flex-col">
                {/* Timeline node marker */}
                <span
                  aria-hidden="true"
                  className={`absolute -left-[21px] top-5 size-2.5 rounded-full border-2 lg:-top-[21px] lg:left-4 ${
                    isCurrent
                      ? "border-brand bg-brand-bright ring-4 ring-brand-soft"
                      : isSelected
                        ? "border-brand bg-card"
                        : "border-border bg-background"
                  }`}
                />
                <RoadmapCard
                  milestone={milestone}
                  isSelected={isSelected}
                  onSelect={() => setSelectedId(milestone.id)}
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Focused Milestone Inspector Bar */}
      <div
        aria-live="polite"
        className="flex flex-col gap-3 rounded-xl border border-border bg-surface/50 px-4 py-3.5 sm:flex-row sm:items-start sm:justify-between sm:px-5"
      >
        <div className="flex items-start gap-2.5">
          <Sparkles
            size={15}
            aria-hidden="true"
            className="mt-0.5 shrink-0 text-brand-text"
          />
          <div className="space-y-1 text-xs sm:text-sm">
            <p className="font-semibold text-foreground">
              {activeMilestone.version} · {activeMilestone.stage} —{" "}
              <span className="font-normal text-fg-secondary">
                {pickText(activeMilestone.coreConcept, language)}
              </span>
            </p>
            {activeMilestone.detailNote && (
              <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
                <ShieldAlert
                  size={13}
                  aria-hidden="true"
                  className="mt-0.5 shrink-0 text-brand-text"
                />
                <span>{pickText(activeMilestone.detailNote, language)}</span>
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
