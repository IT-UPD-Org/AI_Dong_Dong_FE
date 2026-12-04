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

  return (
    <section aria-labelledby="vision-pillars-title" className="space-y-6">
      {/* Compact Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-text">
            {language === "en"
              ? "01 · Intelligence Foundation"
              : "01 · Nền tảng trí tuệ"}
          </p>
          <h2
            id="vision-pillars-title"
            className="mt-1 font-display text-3xl font-normal leading-tight text-foreground sm:text-4xl"
          >
            {language === "en"
              ? "Intelligence. Knowledge. Action."
              : "Trí tuệ. Tri thức. Hành động."}
          </h2>
        </div>
        <p className="max-w-md text-xs leading-relaxed text-muted-foreground sm:text-sm">
          {pickText(VISIONARY_HERO_CONTENT.philosophyNote, language)}
        </p>
      </div>

      {/* Three Compact Pillars */}
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
        {VISION_PILLARS.map((pillar) => {
          const Icon = PILLAR_ICONS[pillar.id];
          return (
            <article
              key={pillar.id}
              className="flex flex-col rounded-xl border border-border bg-card p-5 transition-colors hover:border-brand/40"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex size-8 items-center justify-center rounded-lg bg-brand-soft text-brand-text">
                    <Icon size={16} aria-hidden="true" />
                  </div>
                  <h3 className="text-sm font-bold tracking-[0.1em] text-foreground">
                    {pillar.title}
                  </h3>
                </div>
                <span className="text-[11px] font-semibold tracking-widest text-muted-foreground">
                  {pillar.index}
                </span>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-fg-secondary sm:text-sm">
                {pickText(pillar.description, language)}
              </p>
            </article>
          );
        })}
      </div>

      {/* MODEL 02 (Knowledge Database) & MODEL 03 (Vector Space) */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex flex-col overflow-hidden rounded-xl border border-border bg-card">
          <KnowledgeDatabaseScene
            surfaceTone="auto"
            caption="MODEL 02 · KNOWLEDGE DATABASE — STRUCTURED RAG"
            className="h-[230px] sm:h-[250px]"
          />
          <div className="flex items-center justify-between gap-3 border-t border-border-subtle px-4 py-3 text-xs">
            <span className="font-semibold text-foreground">
              {language === "en" ? "University Knowledge" : "Tri thức Đại học"}
            </span>
            <span className="text-muted-foreground">
              {language === "en"
                ? "Structured documents & governed RAG"
                : "Tài liệu chuẩn hóa & RAG có kiểm chứng"}
            </span>
          </div>
        </div>

        <div className="flex flex-col overflow-hidden rounded-xl border border-border bg-card">
          <VectorSpaceScene
            surfaceTone="auto"
            caption="MODEL 03 · VECTOR SPACE — SEMANTIC RETRIEVAL"
            className="h-[230px] sm:h-[250px]"
          />
          <div className="flex items-center justify-between gap-3 border-t border-border-subtle px-4 py-3 text-xs">
            <span className="font-semibold text-foreground">
              {language === "en" ? "Semantic Retrieval" : "Truy xuất ngữ nghĩa"}
            </span>
            <span className="text-muted-foreground">
              {language === "en"
                ? "Embeddings & multi-dimensional vector clusters"
                : "Embeddings & cụm vector ngữ nghĩa"}
            </span>
          </div>
        </div>
      </div>

      {/* Compact distinction callout */}
      <div className="flex items-center gap-2.5 rounded-xl border border-border-subtle bg-surface/50 px-4 py-2.5 text-xs text-muted-foreground">
        <Info size={14} aria-hidden="true" className="shrink-0 text-brand-text" />
        <span>
          {language === "en"
            ? "RAG augments Generative AI with verified university context — it is not a separate AI stage."
            : "RAG bổ sung ngữ cảnh đại học cho Generative AI — không phải toàn bộ UAI hay một giai đoạn AI riêng biệt."}
        </span>
      </div>
    </section>
  );
}
