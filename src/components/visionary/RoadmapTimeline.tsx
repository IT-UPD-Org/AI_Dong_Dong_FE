import { useState } from "react";
import { ShieldAlert, Sparkles } from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";
import { ROADMAP_MILESTONES, pickText } from "../../data/visionaryData";
import { RoadmapCard } from "./RoadmapCard";
import { RoadmapLegend } from "./RoadmapLegend";

export function RoadmapTimeline() {
  const { language } = useLanguage();
  const isEn = language === "en";
  const [selectedId, setSelectedId] = useState<string>("v1-0");

  const activeMilestone =
    ROADMAP_MILESTONES.find((m) => m.id === selectedId) ?? ROADMAP_MILESTONES[0];

  return (
    <section
      id="section-roadmap"
      aria-labelledby="roadmap-title"
      className="space-y-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#008F5A] dark:text-[#34D399]">
            {isEn ? "02 · Development Roadmap" : "02 · Lộ trình phát triển"}
          </p>
          <h2
            id="roadmap-title"
            className="mt-1 font-display text-2xl font-normal leading-tight text-[#202820] sm:text-3xl lg:text-4xl dark:text-[#F4F8F2]"
          >
            V1.0 → V3.0
          </h2>
        </div>

        <div className="flex flex-col gap-1.5 sm:items-end">
          <RoadmapLegend variant="default" />
          <p className="text-xs text-[#737B73] dark:text-[#9CA89E]">
            {isEn
              ? "Select any milestone to inspect its core focus."
              : "Chọn từng cột mốc để xem trọng tâm phát triển."}
          </p>
        </div>
      </div>

      {/* Responsive Timeline: vertical rail on mobile, 2-col grid on tablet/narrow laptop, 5-col horizontal rail on xl desktop */}
      <div className="relative">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-4 right-4 top-2 hidden h-px bg-[#DCE5D5] xl:block dark:bg-[#243129]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-4 left-2 top-4 w-px bg-[#DCE5D5] md:hidden dark:bg-[#243129]"
        />

        <div className="grid grid-cols-1 gap-3.5 pl-6 md:grid-cols-2 md:pl-0 xl:grid-cols-5 xl:gap-3 xl:pt-6">
          {ROADMAP_MILESTONES.map((milestone) => {
            const isSelected = milestone.id === selectedId;
            const isCurrent = milestone.status === "current_foundation";
            return (
              <div key={milestone.id} className="relative flex flex-col">
                <span
                  aria-hidden="true"
                  className={`absolute -left-[21px] top-5 size-2.5 rounded-full border-2 md:hidden xl:block xl:-top-[21px] xl:left-4 ${
                    isCurrent
                      ? "border-[#008F5A] bg-[#008F5A] ring-4 ring-[#EBF5EF] dark:border-[#34D399] dark:bg-[#34D399] dark:ring-[#00A86B]/20"
                      : isSelected
                        ? "border-[#008F5A] bg-white dark:border-[#34D399] dark:bg-[#0B0F0C]"
                        : "border-[#CBD6C5] bg-[#F7F9F2] dark:border-[#33443A] dark:bg-[#131915]"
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

      {/* Focused Milestone Inspector Bar — preserves exact original V1.0..V3.0 technical details */}
      <div
        aria-live="polite"
        className="flex flex-col gap-3 rounded-xl border border-[#DCE5D5] bg-white px-4 py-4 shadow-[0_1px_4px_rgba(32,40,32,0.04)] sm:flex-row sm:items-start sm:justify-between sm:px-5 dark:border-[#243129] dark:bg-[#131915]"
      >
        <div className="flex items-start gap-2.5">
          <Sparkles
            size={15}
            aria-hidden="true"
            className="mt-0.5 shrink-0 text-[#008F5A] dark:text-[#34D399]"
          />
          <div className="space-y-1.5 text-xs sm:text-sm">
            <p className="font-semibold text-[#202820] dark:text-[#F4F8F2]">
              {activeMilestone.version} · {activeMilestone.stage} —{" "}
              <span className="font-normal text-[#4E584F] dark:text-[#B5C3B8]">
                {pickText(activeMilestone.coreConcept, language)}
              </span>
            </p>
            {activeMilestone.detailNote && (
              <p className="flex items-start gap-1.5 text-xs text-[#737B73] dark:text-[#9CA89E]">
                <ShieldAlert
                  size={13}
                  aria-hidden="true"
                  className="mt-0.5 shrink-0 text-[#008F5A] dark:text-[#34D399]"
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
