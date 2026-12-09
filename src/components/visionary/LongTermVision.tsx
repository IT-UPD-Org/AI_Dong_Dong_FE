import {
  Building2,
  Cpu,
  FlaskConical,
  GraduationCap,
  Layers,
  Users,
} from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";
import { ECOSYSTEM_LAYERS, pickText } from "../../data/visionaryData";
import { MultiAgentScene } from "./3d/MultiAgentScene";

const ENTITY_ICONS = [
  GraduationCap,
  Users,
  FlaskConical,
  Building2,
  Layers,
] as const;

export function LongTermVision() {
  const { language } = useLanguage();
  const isEn = language === "en";

  return (
    <section
      id="section-long-term-vision"
      aria-labelledby="long-term-vision-title"
      className="overflow-hidden rounded-2xl border border-[#DCE5D5] bg-white px-4 py-6 text-[#202820] shadow-[0_2px_20px_-10px_rgba(32,40,32,0.09)] sm:px-8 sm:py-10 lg:px-10 lg:py-12 dark:border-[#243129] dark:bg-[#131915] dark:text-[#EEF3EA]"
    >
      <div className="grid grid-cols-1 items-center gap-6 sm:gap-8 lg:grid-cols-[1.08fr_0.92fr]">
        <div className="min-w-0 space-y-5 sm:space-y-6">
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#008F5A] dark:text-[#34D399]">
              {isEn ? "08 · Long-Term Vision" : "08 · Tầm nhìn dài hạn"}
            </p>
            <h2
              id="long-term-vision-title"
              className="mt-2 font-display text-2xl font-normal leading-tight text-[#202820] sm:text-3xl lg:text-4xl dark:text-[#F4F8F2]"
            >
              ONE UNIVERSITY. ONE INTELLIGENT AI ECOSYSTEM.
            </h2>
          </div>

          <p className="max-w-xl text-sm leading-7 text-[#556157] sm:text-[15px] dark:text-[#B5C3B8]">
            {isEn
              ? "Connecting knowledge, people, and digital university services through a governed, intelligent AI ecosystem."
              : "Kết nối tri thức, con người và các dịch vụ số thông qua hệ sinh thái AI thông minh, có kiểm soát."}
          </p>

          {/* Visual University Ecosystem Hub-and-Spoke Diagram */}
          <div
            aria-label={isEn ? "University AI ecosystem diagram" : "Sơ đồ hệ sinh thái AI đại học"}
            className="rounded-xl border border-[#DCE5D5] bg-[#F7F9F2] p-4 sm:p-5 dark:border-[#243129] dark:bg-[#0E1410]"
          >
            {/* Central Component */}
            <div className="flex flex-col items-center text-center">
              <div className="inline-flex max-w-full flex-wrap items-center justify-center gap-2 rounded-xl border border-[#008F5A]/45 bg-[#008F5A] px-3.5 py-2.5 text-white shadow-[0_6px_18px_-6px_rgba(0,143,90,0.45)] sm:px-4 dark:border-[#34D399]/50 dark:bg-[#00A86B] dark:text-[#07100B]">
                <Cpu size={16} aria-hidden="true" className="shrink-0" />
                <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] sm:text-xs sm:tracking-[0.16em]">
                  UAI INTELLIGENCE LAYER
                </span>
              </div>
              <p className="mt-1.5 text-[11px] text-[#737B73] dark:text-[#8E9B90]">
                {isEn
                  ? "Shared orchestration, knowledge & governance layer"
                  : "Tầng trí tuệ điều phối, tri thức và quản trị dùng chung"}
              </p>

              {/* Connecting Spine & Branch Rail */}
              <div aria-hidden="true" className="mt-1 h-4 w-px bg-[#008F5A]/45 dark:bg-[#34D399]/45" />
              <div
                aria-hidden="true"
                className="hidden h-px w-[82%] bg-gradient-to-r from-transparent via-[#008F5A]/45 to-transparent sm:block dark:via-[#34D399]/45"
              />
            </div>

            {/* Five Connected University Entities — symmetrical 2-col mobile with full-width 5th card */}
            <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              {ECOSYSTEM_LAYERS.map((node, idx) => {
                const Icon = ENTITY_ICONS[idx % ENTITY_ICONS.length];
                const isLastOdd = idx === ECOSYSTEM_LAYERS.length - 1;
                return (
                  <div
                    key={node.en}
                    className={`flex flex-col items-center justify-center rounded-lg border border-[#E5EBDD] bg-white px-2.5 py-3 text-center shadow-[0_1px_3px_rgba(32,40,32,0.04)] transition-colors hover:border-[#008F5A]/45 dark:border-[#243129] dark:bg-[#131915] dark:hover:border-[#34D399]/45 ${
                      isLastOdd ? "col-span-2 sm:col-span-1" : ""
                    }`}
                  >
                    <div className="flex size-7 items-center justify-center rounded-md bg-[#EBF5EF] text-[#008F5A] dark:bg-[#00A86B]/15 dark:text-[#34D399]">
                      <Icon size={14} aria-hidden="true" />
                    </div>
                    <span className="mt-2 text-[11px] font-semibold leading-tight text-[#202820] dark:text-[#EEF3EA]">
                      {pickText(node, language)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <p className="border-t border-[#E5EBDD] pt-4 text-xs leading-relaxed text-[#737B73] dark:border-[#243129] dark:text-[#8E9B90]">
            {isEn
              ? "Strategic long-term vision: cross-system integrations and multi-agent orchestration are future milestones, not currently active features."
              : "Định hướng chiến lược dài hạn: các tích hợp liên hệ thống và điều phối đa tác tử thuộc lộ trình tương lai, chưa triển khai ở hiện tại."}
          </p>
        </div>

        {/* MODEL 06 — Final visual centerpiece */}
        <MultiAgentScene
          surfaceTone="auto"
          caption={
            isEn
              ? "MODEL 06 · MULTI-AGENT ECOSYSTEM — DISTRIBUTED INTELLIGENCE"
              : "MODEL 06 · HỆ SINH THÁI ĐA TÁC TỬ — TRÍ TUỆ PHÂN TÁN"
          }
          className="h-[245px] rounded-xl border border-[#DCE5D5] sm:h-[310px] lg:h-[340px] dark:border-[#243129]"
        />
      </div>
    </section>
  );
}
