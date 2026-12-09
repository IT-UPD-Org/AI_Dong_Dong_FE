import { ArrowRight } from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";
import { AI_EVOLUTION_STAGES, pickText } from "../../data/visionaryData";

export function AIEvolution() {
  const { language } = useLanguage();
  const isEn = language === "en";

  return (
    <section
      id="section-technology-evolution"
      aria-labelledby="ai-evolution-title"
      className="space-y-5 sm:space-y-6"
    >
      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#008F5A] dark:text-[#34D399]">
            {isEn ? "03 · Technology Evolution" : "03 · Tiến hóa công nghệ"}
          </p>
          <h2
            id="ai-evolution-title"
            className="mt-1 font-display text-2xl font-normal leading-tight text-[#202820] sm:text-3xl lg:text-4xl dark:text-[#F4F8F2]"
          >
            {isEn
              ? "From Generation to Multi-Agent Coordination"
              : "Từ tạo sinh đến điều phối đa tác tử"}
          </h2>
        </div>
        <p className="text-xs text-[#737B73] sm:text-sm dark:text-[#9CA89E]">
          {isEn
            ? "Each layer builds progressively on the previous capability."
            : "Mỗi tầng năng lực kế thừa trực tiếp từ tầng nền tảng trước đó."}
        </p>
      </div>

      {/* Progressive connecting rail on desktop */}
      <div className="relative">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-6 right-6 top-1/2 hidden h-px -translate-y-1/2 bg-gradient-to-r from-[#008F5A]/55 via-[#008F5A]/25 to-[#DCE5D5] xl:block dark:from-[#34D399]/55 dark:via-[#34D399]/25 dark:to-[#243129]"
        />

        {/* 4-Stage Capability Progression: GENERATIVE -> WORKFLOW -> AGENTIC -> MULTI-AGENT */}
        <div className="relative z-10 grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          {AI_EVOLUTION_STAGES.map((stage, idx) => (
            <div key={stage.id} className="relative flex flex-col">
              <article
                className={`flex flex-1 flex-col rounded-xl border bg-white p-4 transition-all sm:p-5 dark:bg-[#131915] ${
                  stage.isCurrent
                    ? "border-[#008F5A]/55 shadow-[0_4px_18px_-8px_rgba(0,143,90,0.22)] dark:border-[#34D399]/50 dark:bg-[#131D17]"
                    : "border-[#E5EBDD] shadow-[0_1px_4px_rgba(32,40,32,0.04)] hover:border-[#008F5A]/40 dark:border-[#243129] dark:hover:border-[#34D399]/40"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-widest text-[#737B73] dark:text-[#8E9B90]">
                  <span>
                    {stage.step} · {stage.mappedVersions}
                  </span>
                  {stage.isCurrent && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#EBF5EF] px-2 py-0.5 text-[#008F5A] dark:bg-[#00A86B]/18 dark:text-[#34D399]">
                      <span className="size-1.5 rounded-full bg-[#008F5A] dark:bg-[#34D399]" />
                      {isEn ? "Current" : "Hiện tại"}
                    </span>
                  )}
                </div>

                <h3 className="mt-2.5 text-sm font-bold tracking-[0.08em] text-[#202820] dark:text-[#F4F8F2]">
                  {stage.name}
                </h3>

                <p className="mt-1.5 text-xs leading-relaxed text-[#556157] dark:text-[#9CA89E]">
                  {pickText(stage.summary, language)}
                </p>

                <div className="mt-3.5 flex flex-wrap gap-1.5">
                  {stage.verbs.map((verb) => (
                    <span
                      key={verb.en}
                      className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                        stage.isCurrent
                          ? "border-[#008F5A]/30 bg-[#EBF5EF] text-[#006B43] dark:border-[#34D399]/35 dark:bg-[#00A86B]/18 dark:text-[#6EE7B7]"
                          : "border-[#E5EBDD] bg-[#F7F9F2] text-[#4E584F] dark:border-[#243129] dark:bg-[#0E1410] dark:text-[#B5C3B8]"
                      }`}
                    >
                      {pickText(verb, language)}
                    </span>
                  ))}
                </div>
              </article>

              {idx < AI_EVOLUTION_STAGES.length - 1 && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-3 top-1/2 z-20 hidden -translate-y-1/2 rounded-full border border-[#008F5A]/35 bg-white p-1 text-[#008F5A] shadow-xs xl:flex dark:border-[#34D399]/40 dark:bg-[#131915] dark:text-[#34D399]"
                >
                  <ArrowRight size={12} />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
