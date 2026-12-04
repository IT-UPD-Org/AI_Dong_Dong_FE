import { BookOpen, BrainCircuit, Info, Workflow } from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";
import {
  VISIONARY_HERO_CONTENT,
  VISION_PILLARS,
  pickText,
  type VisionPillar,
} from "../../data/visionaryData";

const PILLAR_ICONS: Record<VisionPillar["id"], typeof BrainCircuit> = {
  intelligence: BrainCircuit,
  knowledge: BookOpen,
  action: Workflow,
};

export function VisionPillars() {
  const { language } = useLanguage();

  return (
    <section aria-labelledby="vision-pillars-title" className="space-y-6">
      {/* Section Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-text">
            {language === "en" ? "01 · Our Vision" : "01 · Tầm nhìn sản phẩm"}
          </p>
          <h2
            id="vision-pillars-title"
            className="mt-1.5 font-display text-3xl font-normal leading-tight text-foreground sm:text-4xl"
          >
            {language === "en"
              ? "Three Pillars of UAI"
              : "Ba trụ cột chiến lược của UAI"}
          </h2>
        </div>
        <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
          {language === "en"
            ? "Connecting general-purpose AI reasoning, governed university knowledge, and structured human-supervised action."
            : "Kết nối trí tuệ tạo sinh đa năng, tri thức đại học có kiểm chứng và năng lực thực thi có giám sát."}
        </p>
      </div>

      {/* Pillars Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {VISION_PILLARS.map((pillar) => {
          const Icon = PILLAR_ICONS[pillar.id];
          return (
            <article
              key={pillar.id}
              className="group flex flex-col rounded-2xl border border-border bg-card p-6 transition-colors hover:border-brand/40"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex size-10 items-center justify-center rounded-xl bg-brand-soft text-brand-text">
                  <Icon size={20} aria-hidden="true" />
                </div>
                <span className="text-xs font-semibold tracking-widest text-muted-foreground">
                  {pillar.index}
                </span>
              </div>

              <h3 className="mt-5 text-base font-bold tracking-[0.08em] text-foreground">
                {pillar.title}
              </h3>
              <p className="mt-1 text-xs font-medium text-brand-text">
                {pickText(pillar.subtitle, language)}
              </p>

              <p className="mt-3 text-sm leading-relaxed text-fg-secondary">
                {pickText(pillar.description, language)}
              </p>

              <ul className="mt-5 space-y-2 border-t border-border-subtle pt-4">
                {pillar.highlights.map((item) => (
                  <li
                    key={item.en}
                    className="flex items-start gap-2 text-xs text-muted-foreground"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-1.5 size-1.5 shrink-0 rounded-full bg-brand"
                    />
                    <span>{pickText(item, language)}</span>
                  </li>
                ))}
              </ul>
            </article>
          );
        })}
      </div>

      {/* Product Philosophy Distinction Note */}
      <div className="flex items-start gap-3 rounded-xl border border-border bg-surface/60 px-4 py-3.5 text-sm text-fg-secondary">
        <Info
          size={17}
          aria-hidden="true"
          className="mt-0.5 shrink-0 text-brand-text"
        />
        <p className="leading-relaxed">
          <span className="font-semibold text-foreground">
            {language === "en" ? "Architectural Principle: " : "Nguyên tắc kiến trúc: "}
          </span>
          {pickText(VISIONARY_HERO_CONTENT.philosophyNote, language)}
        </p>
      </div>
    </section>
  );
}
