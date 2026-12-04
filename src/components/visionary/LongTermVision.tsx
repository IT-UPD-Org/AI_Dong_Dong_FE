import { useLanguage } from "../../contexts/LanguageContext";
import { ECOSYSTEM_LAYERS, pickText } from "../../data/visionaryData";
import { MultiAgentScene } from "./3d/MultiAgentScene";

export function LongTermVision() {
  const { language } = useLanguage();

  return (
    <section
      aria-labelledby="long-term-vision-title"
      className="overflow-hidden rounded-2xl border border-footer-border bg-footer px-6 py-8 text-footer-foreground sm:px-10 sm:py-12"
    >
      <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-[1.05fr_0.95fr]">
        <div className="min-w-0 space-y-5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-footer-brand">
              {language === "en"
                ? "04 · Long-Term Vision"
                : "04 · Tầm nhìn dài hạn"}
            </p>
            <h2
              id="long-term-vision-title"
              className="mt-2 font-display text-3xl font-normal leading-tight text-footer-foreground sm:text-4xl"
            >
              ONE UNIVERSITY. ONE INTELLIGENT AI ECOSYSTEM.
            </h2>
          </div>

          <p className="max-w-xl text-sm leading-7 text-footer-muted sm:text-[15px]">
            {language === "en"
              ? "Connecting knowledge, people and digital services through intelligent AI systems."
              : "Kết nối tri thức, con người và các dịch vụ số thông qua hệ sinh thái AI thông minh, có kiểm soát."}
          </p>

          {/* Compact ecosystem node chips */}
          <div className="space-y-2.5 pt-1">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-footer-muted">
              UAI INTELLIGENCE LAYER
            </p>
            <div className="flex flex-wrap gap-2">
              {ECOSYSTEM_LAYERS.map((node) => (
                <span
                  key={node.en}
                  className="rounded-lg border border-footer-border bg-footer-foreground/[0.04] px-3 py-1.5 text-xs font-medium text-footer-foreground/90"
                >
                  {pickText(node, language)}
                </span>
              ))}
            </div>
          </div>

          <p className="border-t border-footer-border pt-4 text-[11px] leading-relaxed text-footer-muted/85">
            {language === "en"
              ? "Strategic long-term vision: cross-system integrations and multi-agent orchestration are future milestones, not currently active features."
              : "Định hướng chiến lược dài hạn: các tích hợp liên hệ thống và điều phối đa tác tử thuộc lộ trình tương lai, chưa triển khai ở hiện tại."}
          </p>
        </div>

        {/* MODEL 06 — Final visual centerpiece */}
        <MultiAgentScene
          surfaceTone="dark"
          caption="MODEL 06 · MULTI-AGENT ECOSYSTEM — DISTRIBUTED INTELLIGENCE"
          className="h-[260px] rounded-xl border border-footer-border/70 bg-footer-foreground/[0.02] sm:h-[310px]"
        />
      </div>
    </section>
  );
}
