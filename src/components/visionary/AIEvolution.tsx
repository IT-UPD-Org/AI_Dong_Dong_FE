import { ArrowRight } from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";
import { AI_EVOLUTION_STAGES, pickText } from "../../data/visionaryData";

export function AIEvolution() {
  const { language } = useLanguage();

  return (
    <section aria-labelledby="ai-evolution-title" className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-text">
            {language === "en" ? "03 · AI Evolution" : "03 · Tiến hóa năng lực AI"}
          </p>
          <h2
            id="ai-evolution-title"
            className="mt-1.5 font-display text-3xl font-normal leading-tight text-foreground sm:text-4xl"
          >
            {language === "en"
              ? "A Progressive Capability Stack"
              : "Tiến trình nâng cấp từ tạo sinh đến đa tác tử"}
          </h2>
        </div>
        <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
          {language === "en"
            ? "Each stage builds directly upon the previous foundation rather than replacing it."
            : "Mỗi giai đoạn kế thừa và mở rộng trực tiếp trên nền tảng trước đó, không phải các sản phẩm rời rạc."}
        </p>
      </div>

      {/* 4-Stage Progressive Comparison */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {AI_EVOLUTION_STAGES.map((stage, idx) => (
          <div key={stage.id} className="relative flex flex-col">
            <article
              className={`flex flex-1 flex-col rounded-2xl border p-5 transition-colors ${
                stage.isCurrentFoundation
                  ? "border-brand/50 bg-card shadow-xs"
                  : "border-border bg-card/85 hover:border-brand/35"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold tracking-widest text-brand-text">
                  {stage.step} · {stage.mappedVersions}
                </span>
                {stage.isCurrentFoundation ? (
                  <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-brand-text">
                    {language === "en" ? "Active" : "Hiện tại"}
                  </span>
                ) : (
                  <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                    {language === "en" ? "Next Stage" : "Giai đoạn tới"}
                  </span>
                )}
              </div>

              <h3 className="mt-3 font-display text-2xl font-normal text-foreground">
                {stage.name}
              </h3>

              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                {pickText(stage.summary, language)}
              </p>

              {/* 4 Core Verbs */}
              <ul className="mt-5 grid grid-cols-2 gap-2 border-t border-border-subtle pt-4">
                {stage.verbs.map((verb) => (
                  <li
                    key={verb.en}
                    className={`rounded-lg border px-2.5 py-2 ${
                      stage.isCurrentFoundation
                        ? "border-brand/25 bg-brand-soft/45"
                        : "border-border-subtle bg-background/70"
                    }`}
                  >
                    <span className="block text-xs font-semibold text-foreground">
                      {verb.en}
                    </span>
                    {language === "vi" && (
                      <span className="mt-0.5 block text-[11px] text-muted-foreground">
                        {verb.vi}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </article>

            {/* Progression arrow between cards on xl screens */}
            {idx < AI_EVOLUTION_STAGES.length - 1 && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-3 top-1/2 z-10 hidden -translate-y-1/2 rounded-full border border-border bg-background p-1 text-muted-foreground xl:flex"
              >
                <ArrowRight size={12} />
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
