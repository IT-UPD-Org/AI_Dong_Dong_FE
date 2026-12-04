import { ArrowRight, Compass, Layers } from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";
import {
  AI_EVOLUTION_STAGES,
  VISIONARY_HERO_CONTENT,
  pickText,
} from "../../data/visionaryData";

export function VisionaryHero() {
  const { language } = useLanguage();

  return (
    <section
      aria-labelledby="visionary-hero-title"
      className="relative overflow-hidden rounded-2xl border border-footer-border bg-footer px-6 py-10 text-footer-foreground sm:px-10 sm:py-14 lg:px-14 lg:py-16"
    >
      {/* Subtle architectural hairline grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.06]"
        style={{
          backgroundImage:
            "linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />

      <div className="relative z-10 mx-auto max-w-5xl">
        {/* Eyebrow & Identity */}
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-2 rounded-full border border-footer-brand/30 bg-footer-brand/10 px-3 py-1 text-[11px] font-medium uppercase tracking-[0.14em] text-footer-brand">
            <Compass size={13} aria-hidden="true" />
            {pickText(VISIONARY_HERO_CONTENT.eyebrow, language)}
          </span>
          <span className="text-xs font-medium tracking-wide text-footer-muted">
            {VISIONARY_HERO_CONTENT.identity}
          </span>
        </div>

        {/* Main Headline */}
        <h1
          id="visionary-hero-title"
          className="mt-6 font-display text-4xl font-normal leading-[1.04] tracking-tight text-footer-foreground sm:text-5xl lg:text-6xl"
        >
          {VISIONARY_HERO_CONTENT.headline}
        </h1>

        {/* Subheadline */}
        <p className="mt-3 text-lg font-medium text-footer-brand sm:text-2xl">
          {VISIONARY_HERO_CONTENT.subheadline}
        </p>

        {/* Vietnamese / localized tagline */}
        <p className="mt-4 max-w-3xl text-base leading-relaxed text-footer-foreground/90 sm:text-lg">
          {pickText(VISIONARY_HERO_CONTENT.vietnameseTagline, language)}
        </p>

        {/* Supporting text */}
        <p className="mt-3 max-w-3xl text-sm leading-7 text-footer-muted sm:text-[15px]">
          {pickText(VISIONARY_HERO_CONTENT.supportingText, language)}
        </p>

        {/* Subtle visual representation of AI Evolution */}
        <div
          aria-label={
            language === "en"
              ? "UAI capability evolution overview"
              : "Tổng quan tiến hóa năng lực UAI"
          }
          className="mt-10 rounded-xl border border-footer-border bg-footer-foreground/[0.03] p-4 sm:p-5"
        >
          <div className="mb-3 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-footer-muted">
            <Layers size={13} aria-hidden="true" className="text-footer-brand" />
            <span>
              {language === "en"
                ? "Capability Trajectory"
                : "Lộ trình tiến hóa năng lực"}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {AI_EVOLUTION_STAGES.map((stage, idx) => (
              <div key={stage.id} className="flex items-center gap-2.5">
                <div
                  className={`flex flex-1 flex-col rounded-lg border px-3.5 py-2.5 transition-colors ${
                    stage.isCurrentFoundation
                      ? "border-footer-brand/50 bg-footer-brand/12"
                      : "border-footer-border bg-footer/60"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-widest text-footer-muted">
                      {stage.mappedVersions}
                    </span>
                    {stage.isCurrentFoundation && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-footer-brand">
                        <span className="size-1.5 rounded-full bg-footer-brand" />
                        {language === "en" ? "Current" : "Hiện tại"}
                      </span>
                    )}
                  </div>
                  <span className="mt-1 text-sm font-semibold text-footer-foreground">
                    {stage.name}
                  </span>
                </div>
                {idx < AI_EVOLUTION_STAGES.length - 1 && (
                  <ArrowRight
                    size={14}
                    aria-hidden="true"
                    className="hidden shrink-0 text-footer-muted/60 lg:block"
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
