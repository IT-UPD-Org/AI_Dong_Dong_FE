import { memo } from "react";
import { Check } from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";
import {
  pickText,
  type MilestoneStatus,
  type RoadmapMilestone,
} from "../../data/visionaryData";

interface RoadmapCardProps {
  milestone: RoadmapMilestone;
  isSelected: boolean;
  onSelect: () => void;
}

const STATUS_STYLES: Record<
  MilestoneStatus,
  { badge: string; card: string; version: string }
> = {
  current_foundation: {
    badge:
      "border-[#008F5A]/30 bg-[#EBF5EF] text-[#008F5A] font-semibold dark:border-[#34D399]/35 dark:bg-[#00A86B]/15 dark:text-[#34D399]",
    card: "border-[#008F5A]/45 bg-white shadow-[0_2px_12px_-6px_rgba(0,143,90,0.16)] dark:border-[#34D399]/45 dark:bg-[#131C16] dark:shadow-[0_6px_22px_-12px_rgba(0,168,107,0.3)]",
    version: "bg-[#008F5A] text-white dark:bg-[#00A86B] dark:text-[#07100B]",
  },
  planned: {
    badge:
      "border-[#E5EBDD] bg-[#F7F9F2] text-[#556157] font-medium dark:border-[#243129] dark:bg-[#0E1410] dark:text-[#A5B3A8]",
    card: "border-[#E5EBDD] bg-white hover:border-[#008F5A]/40 shadow-[0_1px_4px_rgba(32,40,32,0.04)] dark:border-[#243129] dark:bg-[#131915] dark:hover:border-[#34D399]/40",
    version:
      "bg-[#F7F9F2] text-[#202820] border border-[#DCE5D5] dark:bg-[#0E1410] dark:text-[#EEF3EA] dark:border-[#2A3A30]",
  },
  future_vision: {
    badge:
      "border-[#E5EBDD] bg-[#FAFBF8] text-[#737B73] font-medium dark:border-[#243129] dark:bg-[#0E1410] dark:text-[#8E9B90]",
    card: "border-dashed border-[#DCE5D5] bg-white/95 hover:border-[#008F5A]/40 dark:border-[#2B3A31] dark:bg-[#111713] dark:hover:border-[#34D399]/40",
    version:
      "bg-[#FAFBF8] text-[#556157] border border-[#E5EBDD] dark:bg-[#0E1410] dark:text-[#A5B3A8] dark:border-[#26352B]",
  },
  long_term_vision: {
    badge:
      "border-[#E5EBDD] bg-[#FAFBF8] text-[#737B73] font-medium dark:border-[#243129] dark:bg-[#0E1410] dark:text-[#8E9B90]",
    card: "border-dashed border-[#DCE5D5] bg-white/90 hover:border-[#008F5A]/40 dark:border-[#2B3A31] dark:bg-[#101612] dark:hover:border-[#34D399]/40",
    version:
      "bg-[#FAFBF8] text-[#737B73] border border-[#E5EBDD] dark:bg-[#0E1410] dark:text-[#9CA89E] dark:border-[#26352B]",
  },
};

export const RoadmapCard = memo(function RoadmapCard({
  milestone,
  isSelected,
  onSelect,
}: RoadmapCardProps) {
  const { language } = useLanguage();
  const styles = STATUS_STYLES[milestone.status];
  const isCurrent = milestone.status === "current_foundation";

  const completedCount = milestone.features.filter(
    (f) => f.status === "completed",
  ).length;
  const totalCount = milestone.features.length;

  return (
    <article
      id={`milestone-${milestone.id}`}
      className={`flex h-full flex-col rounded-xl border transition-all ${styles.card} ${
        isSelected
          ? "ring-2 ring-[#008F5A]/45 border-[#008F5A] dark:ring-[#34D399]/45 dark:border-[#34D399]"
          : ""
      }`}
    >
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={isSelected}
        className="flex h-full w-full cursor-pointer flex-col rounded-xl p-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-[#008F5A] dark:focus-visible:ring-[#34D399]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={`inline-flex items-center rounded-md px-2 py-0.5 font-mono text-[11px] font-bold tracking-wider ${styles.version}`}
          >
            {milestone.version}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-wider ${styles.badge}`}
          >
            {isCurrent && (
              <span
                aria-hidden="true"
                className="size-1.5 rounded-full bg-[#008F5A] dark:bg-[#34D399]"
              />
            )}
            {pickText(milestone.statusLabel, language)}
          </span>
        </div>

        <h3 className="mt-3 font-display text-xl font-normal leading-snug text-[#202820] dark:text-[#F4F8F2]">
          {milestone.stage}
        </h3>

        <p className="mt-2 text-xs leading-relaxed text-[#556157] dark:text-[#A5B3A8]">
          {pickText(milestone.shortDescription, language)}
        </p>

        {/* Per-feature completion status driven strictly from roadmapConfig.json */}
        <ul className="mt-4 flex flex-wrap gap-1.5 border-t border-[#E5EBDD] pt-3 dark:border-[#243129]">
          {milestone.features.map((feature) => {
            const isCompleted = feature.status === "completed";
            return (
              <li
                key={feature.id}
                data-feature-status={feature.status}
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-medium transition-colors ${
                  isCompleted
                    ? "border-[#008F5A]/40 bg-[#EBF5EF] text-[#006B43] shadow-[0_0_10px_-4px_rgba(0,143,90,0.45)] dark:border-[#34D399]/40 dark:bg-[#00A86B]/18 dark:text-[#6EE7B7] dark:shadow-[0_0_12px_-4px_rgba(52,211,153,0.4)]"
                    : "border-[#E5EBDD] bg-[#F7F9F2] text-[#737B73] dark:border-[#243129] dark:bg-[#0E1410] dark:text-[#8E9B90]"
                }`}
              >
                {isCompleted && (
                  <Check
                    size={10}
                    strokeWidth={2.75}
                    aria-hidden="true"
                    className="shrink-0 text-[#008F5A] dark:text-[#34D399]"
                  />
                )}
                <span>{feature.label}</span>
              </li>
            );
          })}
        </ul>

        {/* Per-milestone completion ratio without auto-marking version completed */}
        <div className="mt-auto flex items-center justify-between pt-3 font-mono text-[10px] text-[#737B73] dark:text-[#8E9B90]">
          <span>{language === "en" ? "Completed" : "Hoàn thành"}</span>
          <span
            className={
              completedCount > 0
                ? "font-semibold text-[#008F5A] dark:text-[#34D399]"
                : ""
            }
          >
            {completedCount}/{totalCount}
          </span>
        </div>
      </button>
    </article>
  );
});
