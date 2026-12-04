import { Compass } from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";
import { VISIONARY_HERO_CONTENT, pickText } from "../../data/visionaryData";
import { AICoreScene } from "./3d/AICoreScene";

export function VisionaryHero() {
  const { language } = useLanguage();

  return (
    <section
      aria-labelledby="visionary-hero-title"
      className="relative overflow-hidden rounded-2xl border border-footer-border bg-footer px-6 py-8 text-footer-foreground sm:px-10 sm:py-12 lg:px-12"
    >
      {/* Subtle monochrome engineering grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.045]"
        style={{
          backgroundImage:
            "linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />

      <div className="relative z-10 grid grid-cols-1 items-center gap-8 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-footer-border bg-footer-foreground/[0.04] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-footer-foreground/90">
              <Compass size={12} aria-hidden="true" className="text-footer-brand" />
              {pickText(VISIONARY_HERO_CONTENT.eyebrow, language)}
            </span>
            <span className="text-[11px] tracking-wide text-footer-muted">
              {VISIONARY_HERO_CONTENT.identity}
            </span>
          </div>

          <h1
            id="visionary-hero-title"
            className="mt-5 font-display text-4xl font-normal leading-[1.03] tracking-tight text-footer-foreground sm:text-5xl lg:text-6xl"
          >
            {VISIONARY_HERO_CONTENT.headline}
          </h1>

          <p className="mt-3 text-lg font-medium text-footer-brand sm:text-xl">
            {VISIONARY_HERO_CONTENT.subheadline}
          </p>

          <p className="mt-4 max-w-xl text-sm leading-7 text-footer-muted sm:text-[15px]">
            {pickText(VISIONARY_HERO_CONTENT.tagline, language)}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-footer-border pt-4 text-[11px] uppercase tracking-[0.14em] text-footer-muted">
            <span className="inline-flex items-center gap-1.5 text-footer-foreground">
              <span className="size-1.5 rounded-full bg-footer-brand" />
              V1.0 · Current
            </span>
            <span>V1.5 – V2.0 · Planned</span>
            <span>V2.5 – V3.0 · Vision</span>
          </div>
        </div>

        {/* MODEL 01 — AI CORE */}
        <AICoreScene
          surfaceTone="dark"
          caption="MODEL 01 · AI CORE — NEURAL INTELLIGENCE"
          className="h-[260px] rounded-xl border border-footer-border/70 bg-footer-foreground/[0.02] sm:h-[300px] lg:h-[320px]"
        />
      </div>
    </section>
  );
}
