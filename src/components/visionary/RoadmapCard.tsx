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
    badge: "border-brand/35 bg-brand-soft text-brand-text font-semibold",
    card: "border-brand/50 bg-card",
    version: "bg-brand text-brand-foreground",
  },
  planned: {
    badge: "border-border bg-surface text-fg-secondary font-medium",
    card: "border-border bg-card hover:border-brand/35",
    version: "bg-surface text-foreground border border-border",
  },
  future_vision: {
    badge: "border-border bg-background text-muted-foreground font-medium",
    card: "border-dashed border-border bg-card/85 hover:border-brand/35",
    version: "bg-background text-fg-secondary border border-border",
  },
  long_term_vision: {
    badge: "border-border bg-background text-muted-foreground font-medium",
    card: "border-dashed border-border bg-card/75 hover:border-brand/35",
    version: "bg-background text-muted-foreground border border-border",
  },
};

export function RoadmapCard({
  milestone,
  isSelected,
  onSelect,
}: RoadmapCardProps) {
  const { language } = useLanguage();
  const styles = STATUS_STYLES[milestone.status];
  const isCurrent = milestone.status === "current_foundation";

  return (
    <article
      id={`milestone-${milestone.id}`}
      className={`flex h-full flex-col rounded-xl border transition-colors ${styles.card} ${
        isSelected ? "ring-1 ring-brand/60" : ""
      }`}
    >
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={isSelected}
        className="flex h-full w-full cursor-pointer flex-col p-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-xl"
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-bold tracking-wider ${styles.version}`}
          >
            {milestone.version}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-wider ${styles.badge}`}
          >
            {isCurrent && (
              <span
                aria-hidden="true"
                className="size-1.5 rounded-full bg-brand-bright"
              />
            )}
            {pickText(milestone.statusLabel, language)}
          </span>
        </div>

        <h3 className="mt-3 font-display text-xl font-normal leading-snug text-foreground">
          {milestone.stage}
        </h3>

        <p className="mt-2 text-xs leading-relaxed text-fg-secondary">
          {pickText(milestone.shortDescription, language)}
        </p>

        <ul className="mt-4 flex flex-wrap gap-1.5 pt-3 border-t border-border-subtle">
          {milestone.capabilities.map((cap) => (
            <li
              key={cap}
              className="rounded-md border border-border-subtle bg-background/80 px-2 py-0.5 text-[10px] font-medium text-muted-foreground"
            >
              {cap}
            </li>
          ))}
        </ul>
      </button>
    </article>
  );
}
