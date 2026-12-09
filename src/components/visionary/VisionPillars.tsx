import { BookOpen, BrainCircuit, Info, Workflow } from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";
import {
  VISIONARY_HERO_CONTENT,
  VISION_PILLARS,
  pickText,
  type VisionPillar,
} from "../../data/visionaryData";
import { KnowledgeDatabaseScene } from "./3d/KnowledgeDatabaseScene";
import { VectorSpaceScene } from "./3d/VectorSpaceScene";

const PILLAR_ICONS: Record<VisionPillar["id"], typeof BrainCircuit> = {
  intelligence: BrainCircuit,
  knowledge: BookOpen,
  action: Workflow,
};

export function VisionPillars() {
  const { language } = useLanguage();
  const isEn = language === "en";

  return (
    <section
      id="section-foundation"
      aria-labelledby="vision-pillars-title"
      className="space-y-5 sm:space-y-6"
    >
      {/* Section Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#008F5A] dark:text-[#34D399]">
            {isEn ? "01 · Intelligence Foundation" : "01 · Nền tảng trí tuệ"}
          </p>
          <h2
            id="vision-pillars-title"
            className="mt-1 font-display text-2xl font-normal leading-tight text-[#202820] sm:text-3xl lg:text-4xl dark:text-[#F4F8F2]"
          >
            {isEn ? "Intelligence. Knowledge. Action." : "Trí tuệ. Tri thức. Hành động."}
          </h2>
        </div>
        <p className="max-w-md text-xs leading-relaxed text-[#737B73] sm:text-sm dark:text-[#9CA89E]">
          {pickText(VISIONARY_HERO_CONTENT.philosophyNote, language)}
        </p>
      </div>

      {/* Three Information Cards: INTELLIGENCE · KNOWLEDGE · ACTION */}
      <div className="grid grid-cols-1 gap-3.5 sm:gap-4 md:grid-cols-3">
        {VISION_PILLARS.map((pillar) => {
          const Icon = PILLAR_ICONS[pillar.id];
          return (
            <article
              key={pillar.id}
              className="flex flex-col rounded-xl border border-[#E5EBDD] bg-white p-4 shadow-[0_1px_6px_-2px_rgba(32,40,32,0.06)] transition-colors hover:border-[#008F5A]/45 sm:p-5 dark:border-[#243129] dark:bg-[#131915] dark:hover:border-[#34D399]/45"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#EBF5EF] text-[#008F5A] dark:bg-[#00A86B]/15 dark:text-[#34D399]">
                    <Icon size={16} aria-hidden="true" />
                  </div>
                  <h3 className="text-sm font-bold tracking-[0.1em] text-[#202820] dark:text-[#F4F8F2]">
                    {pillar.title}
                  </h3>
                </div>
                <span className="font-mono text-[11px] font-semibold tracking-widest text-[#737B73] dark:text-[#8E9B90]">
                  {pillar.index}
                </span>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-[#4E584F] sm:text-sm dark:text-[#B5C3B8]">
                {pickText(pillar.description, language)}
              </p>
            </article>
          );
        })}
      </div>

      {/* MODEL 02 (Knowledge Database) & MODEL 03 (Vector Space) */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div
          id="model-02-knowledge"
          className="flex flex-col overflow-hidden rounded-xl border border-[#E5EBDD] bg-white shadow-[0_2px_12px_-6px_rgba(32,40,32,0.07)] dark:border-[#243129] dark:bg-[#131915]"
        >
          <KnowledgeDatabaseScene
            surfaceTone="auto"
            caption={
              isEn
                ? "MODEL 02 · KNOWLEDGE DATABASE — STRUCTURED RAG"
                : "MODEL 02 · KHO TRI THỨC — RAG CHUẨN HÓA"
            }
            className="h-[225px] border-0 sm:h-[265px]"
          />
          <div className="flex flex-col gap-0.5 border-t border-[#E5EBDD] bg-white px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between sm:gap-3 dark:border-[#243129] dark:bg-[#131915]">
            <span className="font-semibold text-[#202820] dark:text-[#F4F8F2]">
              {isEn ? "University Knowledge" : "Tri thức Đại học"}
            </span>
            <span className="text-[#737B73] dark:text-[#9CA89E]">
              {isEn
                ? "Structured documents & governed RAG"
                : "Tài liệu chuẩn hóa & RAG có kiểm chứng"}
            </span>
          </div>
        </div>

        <div
          id="model-03-vector"
          className="flex flex-col overflow-hidden rounded-xl border border-[#E5EBDD] bg-white shadow-[0_2px_12px_-6px_rgba(32,40,32,0.07)] dark:border-[#243129] dark:bg-[#131915]"
        >
          <VectorSpaceScene
            surfaceTone="auto"
            caption={
              isEn
                ? "MODEL 03 · VECTOR SPACE — SEMANTIC RETRIEVAL"
                : "MODEL 03 · KHÔNG GIAN VECTOR — TRUY XUẤT NGỮ NGHĨA"
            }
            className="h-[225px] border-0 sm:h-[265px]"
          />
          <div className="flex flex-col gap-0.5 border-t border-[#E5EBDD] bg-white px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between sm:gap-3 dark:border-[#243129] dark:bg-[#131915]">
            <span className="font-semibold text-[#202820] dark:text-[#F4F8F2]">
              {isEn ? "Semantic Retrieval" : "Truy xuất ngữ nghĩa"}
            </span>
            <span className="text-[#737B73] dark:text-[#9CA89E]">
              {isEn
                ? "Embeddings & multi-dimensional vector clusters"
                : "Embeddings & cụm vector ngữ nghĩa"}
            </span>
          </div>
        </div>
      </div>

      {/* Preserved conceptual relationship callout */}
      <div className="flex items-start gap-2.5 rounded-xl border border-[#DCE6D6] bg-white px-4 py-3 text-xs leading-relaxed text-[#556157] shadow-[0_1px_3px_rgba(32,40,32,0.04)] sm:items-center dark:border-[#243129] dark:bg-[#131915] dark:text-[#B5C3B8]">
        <Info size={14} aria-hidden="true" className="mt-0.5 shrink-0 text-[#008F5A] sm:mt-0 dark:text-[#34D399]" />
        <span>
          {isEn
            ? "RAG augments Generative AI with verified university context — it is not all of UAI or a separate AI stage."
            : "RAG bổ sung ngữ cảnh đại học cho Generative AI — không phải toàn bộ UAI hay một giai đoạn AI riêng biệt."}
        </span>
      </div>
    </section>
  );
}
