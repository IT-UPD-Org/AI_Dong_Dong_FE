import { ArrowRight } from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";
import { AI_EVOLUTION_STAGES } from "../../data/visionaryData";
import { SystemArchitectureScene } from "./3d/SystemArchitectureScene";
import { AgenticAIScene } from "./3d/AgenticAIScene";
import { MultiAgentScene } from "./3d/MultiAgentScene";

export function AIEvolution() {
  const { language } = useLanguage();

  return (
    <section aria-labelledby="ai-evolution-title" className="space-y-6">
      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-text">
            {language === "en"
              ? "03 · Technology Evolution"
              : "03 · Tiến hóa công nghệ"}
          </p>
          <h2
            id="ai-evolution-title"
            className="mt-1 font-display text-3xl font-normal leading-tight text-foreground sm:text-4xl"
          >
            {language === "en"
              ? "From Generation to Multi-Agent Coordination"
              : "Từ tạo sinh đến điều phối đa tác tử"}
          </h2>
        </div>
        <p className="text-xs text-muted-foreground sm:text-sm">
          {language === "en"
            ? "Each layer builds progressively on the previous capability."
            : "Mỗi tầng năng lực kế thừa trực tiếp từ tầng nền tảng trước đó."}
        </p>
      </div>

      {/* Compact 4-Stage Capability Progression */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {AI_EVOLUTION_STAGES.map((stage, idx) => (
          <div key={stage.id} className="relative flex flex-col">
            <article
              className={`flex flex-1 flex-col rounded-xl border p-4 ${
                stage.isCurrent
                  ? "border-brand/50 bg-card"
                  : "border-border bg-card/80"
              }`}
            >
              <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                <span>
                  {stage.step} · {stage.mappedVersions}
                </span>
                {stage.isCurrent && (
                  <span className="text-brand-text">
                    {language === "en" ? "Current" : "Hiện tại"}
                  </span>
                )}
              </div>

              <h3 className="mt-2 text-sm font-bold tracking-[0.08em] text-foreground">
                {stage.name}
              </h3>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {stage.verbs.map((verb) => (
                  <span
                    key={verb}
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                      stage.isCurrent
                        ? "border-brand/25 bg-brand-soft/50 text-foreground"
                        : "border-border-subtle bg-background/70 text-fg-secondary"
                    }`}
                  >
                    {verb}
                  </span>
                ))}
              </div>
            </article>

            {idx < AI_EVOLUTION_STAGES.length - 1 && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-2.5 top-1/2 z-10 hidden -translate-y-1/2 rounded-full border border-border bg-background p-0.5 text-muted-foreground lg:flex"
              >
                <ArrowRight size={11} />
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Technical 3D Visualizations: MODEL 04, MODEL 05, MODEL 06 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="flex flex-col overflow-hidden rounded-xl border border-border bg-card">
          <SystemArchitectureScene
            surfaceTone="auto"
            caption="MODEL 04 · SYSTEM ARCHITECTURE"
            className="h-[225px]"
          />
          <div className="border-t border-border-subtle px-4 py-3 text-xs">
            <p className="font-semibold text-foreground">
              {language === "en" ? "Technology Infrastructure" : "Hạ tầng hệ thống"}
            </p>
            <p className="mt-0.5 text-muted-foreground">
              Frontend · Backend · API Gateway · Database · AI Layer
            </p>
          </div>
        </div>

        <div className="flex flex-col overflow-hidden rounded-xl border border-border bg-card">
          <AgenticAIScene
            surfaceTone="auto"
            caption="MODEL 05 · AGENTIC AI"
            className="h-[225px]"
          />
          <div className="border-t border-border-subtle px-4 py-3 text-xs">
            <p className="font-semibold text-foreground">
              {language === "en" ? "Autonomous Task Execution" : "Thực thi tác vụ có kiểm soát"}
            </p>
            <p className="mt-0.5 text-muted-foreground">
              Planning · Tool Calling · Execution · Human Approval
            </p>
          </div>
        </div>

        <div className="flex flex-col overflow-hidden rounded-xl border border-border bg-card">
          <MultiAgentScene
            surfaceTone="auto"
            caption="MODEL 06 · MULTI-AGENT TOPOLOGY"
            className="h-[225px]"
          />
          <div className="border-t border-border-subtle px-4 py-3 text-xs">
            <p className="font-semibold text-foreground">
              {language === "en" ? "Distributed Intelligence" : "Trí tuệ phân tán"}
            </p>
            <p className="mt-0.5 text-muted-foreground">
              Orchestration · Specialized Agents · Shared Governance
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
