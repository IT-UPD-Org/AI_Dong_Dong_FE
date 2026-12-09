import { Compass } from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";
import { VISIONARY_HERO_CONTENT, pickText } from "../../data/visionaryData";
import { AICoreScene } from "./3d/AICoreScene";

export function VisionaryHero() {
  const { language } = useLanguage();
  const isEn = language === "en";

  return (
    <section
      aria-labelledby="visionary-hero-title"
      className="relative overflow-hidden rounded-2xl border border-[#E5EBDD] bg-white px-4 py-6 text-[#202820] shadow-[0_2px_20px_-10px_rgba(32,40,32,0.09)] transition-colors sm:px-8 sm:py-10 lg:px-12 lg:py-12 dark:border-[#243129] dark:bg-[#131915] dark:text-[#EEF3EA] dark:shadow-[0_12px_36px_-18px_rgba(0,0,0,0.6)]"
    >
      {/* Subtle architectural engineering grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-70 dark:opacity-45"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(0, 143, 90, 0.055) 1px, transparent 1px), linear-gradient(to bottom, rgba(0, 143, 90, 0.055) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />

      <div className="relative z-10 grid grid-cols-1 items-center gap-6 sm:gap-8 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#008F5A]/25 bg-[#EBF5EF] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#008F5A] sm:px-3 sm:tracking-[0.16em] dark:border-[#34D399]/30 dark:bg-[#00A86B]/15 dark:text-[#34D399]">
              <Compass size={12} aria-hidden="true" className="shrink-0 text-[#008F5A] dark:text-[#34D399]" />
              {pickText(VISIONARY_HERO_CONTENT.eyebrow, language)}
            </span>
            <span className="text-[11px] font-medium tracking-wide text-[#737B73] dark:text-[#9CA89E]">
              {VISIONARY_HERO_CONTENT.identity}
            </span>
          </div>

          <h1
            id="visionary-hero-title"
            className="mt-4 font-display text-3xl font-normal leading-[1.05] tracking-tight text-[#202820] sm:mt-5 sm:text-5xl lg:text-6xl dark:text-[#F4F8F2]"
          >
            {VISIONARY_HERO_CONTENT.headline}
          </h1>

          <p className="mt-2.5 text-base font-semibold text-[#008F5A] sm:mt-3 sm:text-xl dark:text-[#34D399]">
            {VISIONARY_HERO_CONTENT.subheadline}
          </p>

          <p className="mt-3 max-w-xl text-sm leading-7 text-[#58635A] sm:mt-4 sm:text-[15px] dark:text-[#B5C3B8]">
            {pickText(VISIONARY_HERO_CONTENT.tagline, language)}
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[#E5EBDD] pt-4 font-mono text-[10px] uppercase tracking-[0.12em] text-[#737B73] sm:mt-6 sm:gap-x-5 sm:text-[11px] sm:tracking-[0.14em] dark:border-[#243129] dark:text-[#9CA89E]">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#202820] dark:text-[#EEF3EA]">
              <span className="size-2 rounded-full bg-[#008F5A] dark:bg-[#34D399]" />
              {isEn ? "V1.0 · Current" : "V1.0 · Hiện tại"}
            </span>
            <span>{isEn ? "V1.5 – V2.0 · Planned" : "V1.5 – V2.0 · Hoạch định"}</span>
            <span>{isEn ? "V2.5 – V3.0 · Vision" : "V2.5 – V3.0 · Tầm nhìn"}</span>
          </div>
        </div>

        {/* MODEL 01 — AI CORE (Interactive Adaptive Light/Dark Studio 3D) */}
        <AICoreScene
          surfaceTone="auto"
          caption={
            isEn
              ? "MODEL 01 · AI CORE — NEURAL INTELLIGENCE"
              : "MODEL 01 · AI CORE — LÕI TRÍ TUỆ NHÂN TẠO"
          }
          className="h-[240px] rounded-xl border border-[#DCE5D5] sm:h-[300px] lg:h-[330px] dark:border-[#243129]"
        />
      </div>
    </section>
  );
}
