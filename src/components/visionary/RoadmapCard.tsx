import {
  Bot,
  CheckCircle2,
  ChevronDown,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";
import {
  pickText,
  type MilestoneStatus,
  type RoadmapMilestone,
} from "../../data/visionaryData";

interface RoadmapCardProps {
  milestone: RoadmapMilestone;
  isExpanded: boolean;
  onToggle: () => void;
}

const STATUS_STYLES: Record<
  MilestoneStatus,
  { badge: string; card: string; version: string }
> = {
  current_foundation: {
    badge:
      "border-brand/30 bg-brand-soft text-brand-text font-semibold",
    card: "border-brand/45 bg-card shadow-xs",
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
  isExpanded,
  onToggle,
}: RoadmapCardProps) {
  const { language } = useLanguage();
  const styles = STATUS_STYLES[milestone.status];
  const isCurrent = milestone.status === "current_foundation";
  const panelId = `milestone-panel-${milestone.id}`;

  return (
    <article
      id={`milestone-${milestone.id}`}
      className={`rounded-2xl border transition-colors ${styles.card}`}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isExpanded}
        aria-controls={panelId}
        className="flex w-full cursor-pointer flex-col gap-4 p-5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-2xl sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <span
              className={`inline-flex items-center rounded-lg px-2.5 py-1 text-xs font-bold tracking-wider ${styles.version}`}
            >
              {milestone.version}
            </span>
            <h3 className="font-display text-2xl font-normal leading-snug text-foreground sm:text-[26px]">
              {pickText(milestone.stage, language)}
            </h3>
          </div>

          <div className="flex items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] uppercase tracking-wider ${styles.badge}`}
            >
              {isCurrent && (
                <span
                  aria-hidden="true"
                  className="size-1.5 rounded-full bg-brand-bright"
                />
              )}
              {pickText(milestone.statusLabel, language)}
            </span>
            <span
              aria-hidden="true"
              className={`flex size-8 items-center justify-center rounded-lg border border-border-subtle bg-background text-muted-foreground transition-transform duration-200 ${
                isExpanded ? "rotate-180 text-foreground" : ""
              }`}
            >
              <ChevronDown size={16} />
            </span>
          </div>
        </div>

        <p className="max-w-3xl text-sm leading-relaxed text-fg-secondary">
          {pickText(milestone.shortDescription, language)}
        </p>

        {/* Core concept bar */}
        <div className="flex items-start gap-2 rounded-xl bg-surface/65 px-3.5 py-2.5 text-xs sm:text-sm">
          <Sparkles
            size={15}
            aria-hidden="true"
            className="mt-0.5 shrink-0 text-brand-text"
          />
          <p className="font-medium text-foreground">
            {pickText(milestone.coreConcept, language)}
          </p>
        </div>
      </button>

      {/* Expandable details */}
      {isExpanded && (
        <div
          id={panelId}
          className="border-t border-border-subtle px-5 pb-6 pt-5 sm:px-6 space-y-5"
        >
          {/* Capabilities list */}
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              {language === "en"
                ? `Core Capabilities (${milestone.capabilities.length})`
                : `Năng lực cốt lõi (${milestone.capabilities.length})`}
            </p>
            <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {milestone.capabilities.map((cap) => (
                <li
                  key={cap.en}
                  className="flex items-start gap-2 rounded-lg border border-border-subtle bg-background/70 px-3 py-2 text-xs text-fg-secondary"
                >
                  <CheckCircle2
                    size={14}
                    aria-hidden="true"
                    className={`mt-0.5 shrink-0 ${
                      isCurrent ? "text-brand-text" : "text-muted-foreground"
                    }`}
                  />
                  <span>{pickText(cap, language)}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Illustrative workflow / agentic example */}
          {milestone.example && (
            <div className="rounded-xl border border-border bg-surface/45 p-4">
              <p className="text-xs font-semibold text-foreground">
                {pickText(milestone.example.title, language)}
              </p>
              <ol className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {milestone.example.steps.map((step, index) => (
                  <li
                    key={step.en}
                    className="flex flex-col gap-1.5 rounded-lg border border-border-subtle bg-card p-3"
                  >
                    <span className="text-[10px] font-bold uppercase tracking-widest text-brand-text">
                      {language === "en" ? `Step 0${index + 1}` : `Bước 0${index + 1}`}
                    </span>
                    <span className="text-xs leading-relaxed text-fg-secondary">
                      {pickText(step, language)}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {/* Potential specialized agents (V3.0) */}
          {milestone.potentialAgents && (
            <div>
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                <Bot size={14} aria-hidden="true" className="text-brand-text" />
                <span>
                  {language === "en"
                    ? "Potential Specialized Agents"
                    : "Các tác tử chuyên biệt tiềm năng"}
                </span>
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {milestone.potentialAgents.map((agent) => (
                  <span
                    key={agent.en}
                    className="inline-flex items-center rounded-full border border-border bg-background px-3 py-1 text-xs font-medium text-fg-secondary"
                  >
                    {pickText(agent, language)}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Governance / Scope note */}
          {milestone.scopeNote && (
            <div className="flex items-start gap-2.5 rounded-xl border border-border-subtle bg-background/80 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground">
              <ShieldAlert
                size={15}
                aria-hidden="true"
                className="mt-0.5 shrink-0 text-brand-text"
              />
              <p>{pickText(milestone.scopeNote, language)}</p>
            </div>
          )}
        </div>
      )}
    </article>
  );
}
