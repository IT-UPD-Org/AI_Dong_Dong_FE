import { memo } from "react";
import {
  ArrowDown,
  ArrowRight,
  Cpu,
  Database,
  Globe,
  Layers,
  Network,
  Server,
  ShieldCheck,
  UserCheck,
  Wrench,
} from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";
import { SystemArchitectureScene } from "./3d/SystemArchitectureScene";
import { AgenticAIScene } from "./3d/AgenticAIScene";
import { MultiAgentScene } from "./3d/MultiAgentScene";

interface ModelCatalogItem {
  code: string;
  anchor: string;
  titleVi: string;
  titleEn: string;
  descVi: string;
  descEn: string;
  stage: string;
}

const SIX_MODELS_CATALOG: ModelCatalogItem[] = [
  {
    code: "MODEL 01 · AI CORE",
    anchor: "#visionary-hero-title",
    titleVi: "Lõi Trí Tuệ Nhân Tạo",
    titleEn: "Neural Intelligence Core",
    descVi: "Nền tảng suy luận đa phương thức & tổng hợp ngữ cảnh.",
    descEn: "Multimodal reasoning foundation & contextual synthesis.",
    stage: "V1.0",
  },
  {
    code: "MODEL 02 · KNOWLEDGE RAG",
    anchor: "#model-02-knowledge",
    titleVi: "Tri thức Đại học",
    titleEn: "University Knowledge",
    descVi: "Tài liệu chuẩn hóa & trích dẫn nguồn.",
    descEn: "Structured documents & grounded citations.",
    stage: "V1.0",
  },
  {
    code: "MODEL 03 · VECTOR SPACE",
    anchor: "#model-03-vector",
    titleVi: "Truy xuất ngữ nghĩa",
    titleEn: "Semantic Retrieval",
    descVi: "Cụm vector ngữ nghĩa nhiều chiều.",
    descEn: "Multi-dimensional semantic vector clusters.",
    stage: "V1.0 – V1.5",
  },
  {
    code: "MODEL 04 · INFRASTRUCTURE",
    anchor: "#section-system-architecture",
    titleVi: "Hạ tầng hệ thống",
    titleEn: "System Infrastructure",
    descVi: "Gateway · AI Layer · RBAC · Analytics.",
    descEn: "Gateway · AI Layer · RBAC · Analytics.",
    stage: "V1.5 – V2.0",
  },
  {
    code: "MODEL 05 · AGENTIC AI",
    anchor: "#section-agentic-ai",
    titleVi: "Thực thi có kiểm soát",
    titleEn: "Controlled Execution",
    descVi: "Planning · Tool Calling · Approval.",
    descEn: "Planning · Tool Calling · Approval.",
    stage: "V2.5",
  },
  {
    code: "MODEL 06 · MULTI-AGENT ECOSYSTEM",
    anchor: "#section-multi-agent-topology",
    titleVi: "Hệ Sinh Thái Đa Tác Tử",
    titleEn: "Multi-Agent Ecosystem",
    descVi: "Điều phối các tác tử chuyên biệt trên hạ tầng quản trị chung.",
    descEn: "Coordinated specialized agents over shared governance.",
    stage: "V3.0",
  },
];

const ARCH_LAYERS = [
  {
    id: "frontend",
    title: "Frontend",
    descVi: "React SPA · Chat SSE · Bản đồ 2.5D · Tương tác 3D",
    descEn: "React SPA · SSE Chat · 2.5D Map · Interactive 3D",
    Icon: Globe,
  },
  {
    id: "gateway",
    title: "API Gateway",
    descVi: "Định tuyến API · Microsoft SSO · Kiểm soát RBAC",
    descEn: "API Routing · Microsoft SSO · RBAC Enforcement",
    Icon: ShieldCheck,
  },
  {
    id: "backend",
    title: "Backend",
    descVi: "FastAPI Services · Quản lý phiên · Xử lý tài liệu",
    descEn: "FastAPI Services · Session State · Document Pipelines",
    Icon: Server,
  },
  {
    id: "database",
    title: "Database",
    descVi: "Cơ sở dữ liệu học vụ · Vector Embeddings · Kho RAG",
    descEn: "Academic Store · Vector Embeddings · RAG Index",
    Icon: Database,
  },
  {
    id: "ai-layer",
    title: "AI Layer",
    descVi: "LLM Inference · Truy xuất ngữ nghĩa · Rào chắn an toàn",
    descEn: "LLM Inference · Semantic Retrieval · Safety Guardrails",
    Icon: Cpu,
  },
] as const;

const AGENTIC_STEPS = [
  {
    step: "01",
    title: "Planning",
    labelVi: "Lập kế hoạch",
    descVi: "Phân rã mục tiêu thành chuỗi bước có cấu trúc, rõ đầu ra.",
    descEn: "Decompose complex goals into verifiable ordered steps.",
    Icon: Layers,
  },
  {
    step: "02",
    title: "Tool Calling",
    labelVi: "Gọi công cụ",
    descVi: "Gọi đúng công cụ và dữ liệu trong giới hạn quyền hạn được cấp.",
    descEn: "Invoke permitted university tools within strict RBAC bounds.",
    Icon: Wrench,
  },
  {
    step: "03",
    title: "Execution",
    labelVi: "Thực thi",
    descVi: "Thực thi từng bước có kiểm soát, ghi nhận trạng thái & nhật ký.",
    descEn: "Execute multi-step tasks transparently with state logging.",
    Icon: Cpu,
  },
  {
    step: "04",
    title: "Human Approval",
    labelVi: "Con người phê duyệt",
    descVi: "Dừng tại các điểm trọng yếu để sinh viên/giảng viên phê duyệt.",
    descEn: "Pause at critical actions for explicit human confirmation.",
    Icon: UserCheck,
  },
] as const;

const SPECIALIZED_AGENTS = [
  { vi: "Tác tử Học vụ (Academic)", en: "Academic Agent" },
  { vi: "Tác tử Sinh viên (Student Service)", en: "Student Service Agent" },
  { vi: "Tác tử Giảng viên (Teacher Assistant)", en: "Teacher Assistant Agent" },
  { vi: "Tác tử Nghiên cứu (Research)", en: "Research Agent" },
  { vi: "Tác tử Hành chính (Administrative)", en: "Administrative Agent" },
  { vi: "Tác tử Tri thức (Knowledge)", en: "Knowledge Agent" },
] as const;

export const ArchitectureDeepDive = memo(function ArchitectureDeepDive() {
  const { language } = useLanguage();
  const isEn = language === "en";

  const scrollToAnchor = (anchor: string) => {
    const id = anchor.replace(/^#/, "");
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({
      behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
      block: "start",
    });
  };

  return (
    <div className="space-y-9 sm:space-y-12 lg:space-y-14">
      {/* SECTION 04 — SYSTEM ARCHITECTURE & ALL 6 MODEL CONCEPTS */}
      <section
        id="section-models-overview"
        aria-labelledby="models-overview-title"
        className="space-y-5"
      >
        <div className="flex flex-col gap-1.5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#008F5A] dark:text-[#34D399]">
              {isEn
                ? "04 · System Architecture & 3D Models"
                : "04 · Kiến trúc hệ thống & 6 Mô hình 3D"}
            </p>
            <h2
              id="models-overview-title"
              className="mt-1 font-display text-2xl font-normal leading-tight text-[#202820] sm:text-3xl lg:text-4xl dark:text-[#F4F8F2]"
            >
              {isEn
                ? "Six Interactive Architectural Models"
                : "Sáu mô hình kiến trúc tương tác 3D"}
            </h2>
          </div>
          <p className="text-xs text-[#737B73] sm:text-sm dark:text-[#9CA89E]">
            {isEn
              ? "Drag any 3D model to rotate, hold Shift to move, or click to expand and inspect sub-modules."
              : "Kéo mô hình 3D để xoay, giữ Shift để di chuyển, hoặc nhấp để phóng to xem chi tiết."}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SIX_MODELS_CATALOG.map((item) => (
            <button
              key={item.code}
              type="button"
              onClick={() => scrollToAnchor(item.anchor)}
              className="group flex min-h-11 flex-col rounded-xl border border-[#E5EBDD] bg-white p-4 text-left shadow-[0_1px_4px_rgba(32,40,32,0.04)] transition-all hover:border-[#008F5A]/50 hover:shadow-[0_6px_20px_-12px_rgba(0,143,90,0.22)] cursor-pointer dark:border-[#243129] dark:bg-[#131915] dark:hover:border-[#34D399]/50"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#008F5A] sm:tracking-[0.14em] dark:text-[#34D399]">
                  {item.code}
                </span>
                <span className="rounded border border-[#E5EBDD] bg-[#F7F9F2] px-1.5 py-0.5 font-mono text-[10px] text-[#556157] dark:border-[#243129] dark:bg-[#0E1410] dark:text-[#9CA89E]">
                  {item.stage}
                </span>
              </div>
              <h3 className="mt-2 text-sm font-semibold text-[#202820] transition-colors group-hover:text-[#008F5A] dark:text-[#F4F8F2] dark:group-hover:text-[#34D399]">
                {isEn ? item.titleEn : item.titleVi}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#737B73] dark:text-[#9CA89E]">
                {isEn ? item.descEn : item.descVi}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* SECTION 05 — HẠ TẦNG HỆ THỐNG (MODEL 04 · SYSTEM ARCHITECTURE) */}
      <section
        id="section-system-architecture"
        aria-labelledby="system-arch-title"
        className="overflow-hidden rounded-2xl border border-[#E5EBDD] bg-white p-4 shadow-[0_2px_18px_-10px_rgba(32,40,32,0.08)] sm:p-6 lg:p-8 dark:border-[#243129] dark:bg-[#131915]"
      >
        <div className="grid grid-cols-1 items-center gap-6 sm:gap-8 lg:grid-cols-[1.08fr_0.92fr]">
          <div className="min-w-0 space-y-5">
            <div>
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#008F5A] dark:text-[#34D399]">
                {isEn
                  ? "05 · System Infrastructure · MODEL 04"
                  : "05 · Hạ tầng hệ thống · MODEL 04"}
              </p>
              <h2
                id="system-arch-title"
                className="mt-1.5 font-display text-2xl font-normal leading-tight text-[#202820] sm:text-3xl lg:text-4xl dark:text-[#F4F8F2]"
              >
                {isEn ? "System Infrastructure" : "Hạ tầng hệ thống"}
              </h2>
              <p className="mt-1 font-mono text-[11px] font-medium leading-relaxed text-[#008F5A] sm:text-xs dark:text-[#34D399]">
                Frontend · Backend · API Gateway · Database · AI Layer
              </p>
            </div>

            <p className="text-sm leading-7 text-[#556157] dark:text-[#B5C3B8]">
              {isEn
                ? "UAI separates user experience, access governance, institutional storage, and AI inference into cleanly bounded layers so every request flows securely from the client interface through API Gateway and Backend into Database and AI Layer."
                : "UAI tách bạch rõ ràng giữa giao diện người dùng, cổng kiểm soát truy cập, tầng xử lý nghiệp vụ, cơ sở dữ liệu học vụ và tầng trí tuệ AI — bảo đảm tốc độ phản hồi nhanh, an toàn phân quyền và dễ dàng mở rộng."}
            </p>

            {/* Visual 5-Layer Architectural Relationship Diagram */}
            <div
              aria-label={isEn ? "System architecture layer diagram" : "Sơ đồ liên kết 5 tầng hạ tầng hệ thống"}
              className="rounded-xl border border-[#E5EBDD] bg-[#F7F9F2] p-3.5 sm:p-4 dark:border-[#243129] dark:bg-[#0E1410]"
            >
              <p className="mb-3 font-mono text-[10px] font-semibold uppercase tracking-[0.15em] text-[#737B73] dark:text-[#8E9B90]">
                {isEn ? "End-to-End Request & Intelligence Pipeline" : "Luồng kết nối 5 tầng kiến trúc"}
              </p>
              <div className="flex flex-col gap-2">
                {ARCH_LAYERS.map((layer, index) => {
                  const Icon = layer.Icon;
                  return (
                    <div key={layer.id} className="flex flex-col items-stretch">
                      <div className="flex items-start gap-3 rounded-lg border border-[#DCE5D5] bg-white px-3 py-2.5 shadow-[0_1px_2px_rgba(32,40,32,0.03)] sm:items-center sm:px-3.5 dark:border-[#243129] dark:bg-[#131915]">
                        <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#EBF5EF] text-[#008F5A] sm:mt-0 dark:bg-[#00A86B]/15 dark:text-[#34D399]">
                          <Icon size={15} aria-hidden="true" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-[#202820] dark:text-[#F4F8F2]">
                            {layer.title}
                          </p>
                          <p className="text-[11px] leading-relaxed text-[#737B73] dark:text-[#9CA89E]">
                            {isEn ? layer.descEn : layer.descVi}
                          </p>
                        </div>
                        <span className="shrink-0 font-mono text-[10px] font-semibold text-[#008F5A] dark:text-[#34D399]">
                          L0{index + 1}
                        </span>
                      </div>
                      {index < ARCH_LAYERS.length - 1 && (
                        <div className="flex justify-center py-0.5 text-[#008F5A]/70 dark:text-[#34D399]/70" aria-hidden="true">
                          <ArrowDown size={12} />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <SystemArchitectureScene
            surfaceTone="auto"
            caption={
              isEn
                ? "MODEL 04 · SYSTEM ARCHITECTURE"
                : "MODEL 04 · KIẾN TRÚC HẠ TẦNG HỆ THỐNG"
            }
            className="h-[245px] rounded-xl border border-[#DCE5D5] sm:h-[310px] lg:h-[360px] dark:border-[#243129]"
          />
        </div>
      </section>

      {/* SECTION 06 — AGENTIC AI (MODEL 05 · AGENTIC AI) */}
      <section
        id="section-agentic-ai"
        aria-labelledby="agentic-ai-title"
        className="overflow-hidden rounded-2xl border border-[#E5EBDD] bg-white p-4 shadow-[0_2px_18px_-10px_rgba(32,40,32,0.08)] sm:p-6 lg:p-8 dark:border-[#243129] dark:bg-[#131915]"
      >
        <div className="grid grid-cols-1 items-center gap-6 sm:gap-8 lg:grid-cols-[0.92fr_1.08fr]">
          <AgenticAIScene
            surfaceTone="auto"
            caption={
              isEn
                ? "MODEL 05 · AGENTIC AI"
                : "MODEL 05 · TÁC TỬ AI TỰ CHỦ (AGENTIC AI)"
            }
            className="order-2 h-[245px] rounded-xl border border-[#DCE5D5] sm:h-[310px] lg:order-1 lg:h-[350px] dark:border-[#243129]"
          />

          <div className="order-1 min-w-0 space-y-5 lg:order-2">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#008F5A] dark:text-[#34D399]">
                  {isEn ? "06 · Agentic AI · MODEL 05" : "06 · Tác tử AI (Agentic AI) · MODEL 05"}
                </p>
                <span className="rounded-full border border-[#DCE5D5] bg-[#F7F9F2] px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[#556157] dark:border-[#243129] dark:bg-[#0E1410] dark:text-[#9CA89E]">
                  V2.5 · {isEn ? "Future Vision" : "Tầm nhìn tương lai"}
                </span>
              </div>
              <h2
                id="agentic-ai-title"
                className="mt-1.5 font-display text-2xl font-normal leading-tight text-[#202820] sm:text-3xl lg:text-4xl dark:text-[#F4F8F2]"
              >
                {isEn
                  ? "Controlled Task Execution"
                  : "Thực thi tác vụ có kiểm soát"}
              </h2>
              <p className="mt-1 font-mono text-[11px] font-medium leading-relaxed text-[#008F5A] sm:text-xs dark:text-[#34D399]">
                Planning · Tool Calling · Execution · Human Approval
              </p>
            </div>

            <p className="text-sm leading-7 text-[#556157] dark:text-[#B5C3B8]">
              {isEn
                ? "Marks the shift from an assistant that only generates answers to a supervised agent capable of planning and completing multi-step workflows via controlled tools. Permission boundaries and explicit Human Approval stay at the core of every execution loop."
                : "Đánh dấu bước chuyển từ AI chỉ tạo câu trả lời sang tác tử AI có khả năng lập kế hoạch và thực thi chuỗi tác vụ nhiều bước thông qua công cụ được kiểm soát. Cơ chế phân quyền chặt chẽ và sự phê duyệt trực tiếp của con người luôn giữ vai trò trung tâm."}
            </p>

            {/* 4-Step Controlled Execution Loop */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {AGENTIC_STEPS.map((item) => {
                const Icon = item.Icon;
                const isApproval = item.title === "Human Approval";
                return (
                  <div
                    key={item.title}
                    className={`rounded-xl border p-3.5 ${
                      isApproval
                        ? "border-[#008F5A]/45 bg-[#EBF5EF]/75 dark:border-[#34D399]/40 dark:bg-[#00A86B]/15"
                        : "border-[#E5EBDD] bg-[#F7F9F2] dark:border-[#243129] dark:bg-[#0E1410]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#202820] dark:text-[#F4F8F2]">
                        <Icon size={14} className="shrink-0 text-[#008F5A] dark:text-[#34D399]" aria-hidden="true" />
                        <span>
                          {isEn ? item.title : `${item.title} · ${item.labelVi}`}
                        </span>
                      </span>
                      <span className="shrink-0 font-mono text-[10px] text-[#737B73] dark:text-[#8E9B90]">
                        {item.step}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#556157] dark:text-[#B5C3B8]">
                      {isEn ? item.descEn : item.descVi}
                    </p>
                  </div>
                );
              })}
            </div>

            <p className="border-t border-[#E5EBDD] pt-3 text-xs leading-relaxed text-[#737B73] dark:border-[#243129] dark:text-[#8E9B90]">
              {isEn
                ? "Roadmap note: Full multi-step autonomous Agentic execution is a planned V2.5 milestone and is not currently deployed."
                : "Lưu ý lộ trình: Thực thi đa bước tự chủ là năng lực thuộc giai đoạn V2.5 trong tương lai, chưa triển khai toàn diện ở hiện tại."}
            </p>
          </div>
        </div>
      </section>

      {/* SECTION 07 — MULTI-AGENT TOPOLOGY (MODEL 06 · MULTI-AGENT TOPOLOGY) */}
      <section
        id="section-multi-agent-topology"
        aria-labelledby="multi-agent-topology-title"
        className="overflow-hidden rounded-2xl border border-[#E5EBDD] bg-white p-4 shadow-[0_2px_18px_-10px_rgba(32,40,32,0.08)] sm:p-6 lg:p-8 dark:border-[#243129] dark:bg-[#131915]"
      >
        <div className="grid grid-cols-1 items-center gap-6 sm:gap-8 lg:grid-cols-[1.08fr_0.92fr]">
          <div className="min-w-0 space-y-5">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#008F5A] dark:text-[#34D399]">
                  {isEn
                    ? "07 · Multi-Agent Topology · MODEL 06"
                    : "07 · Kiến trúc đa tác tử · MODEL 06"}
                </p>
                <span className="rounded-full border border-[#DCE5D5] bg-[#F7F9F2] px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[#556157] dark:border-[#243129] dark:bg-[#0E1410] dark:text-[#9CA89E]">
                  V3.0 · {isEn ? "Long-Term Vision" : "Tầm nhìn dài hạn"}
                </span>
              </div>
              <h2
                id="multi-agent-topology-title"
                className="mt-1.5 font-display text-2xl font-normal leading-tight text-[#202820] sm:text-3xl lg:text-4xl dark:text-[#F4F8F2]"
              >
                {isEn ? "Distributed Intelligence" : "Trí tuệ phân tán"}
              </h2>
              <p className="mt-1 font-mono text-[11px] font-medium leading-relaxed text-[#008F5A] sm:text-xs dark:text-[#34D399]">
                Orchestration · Specialized Agents · Shared Governance
              </p>
            </div>

            <p className="text-sm leading-7 text-[#556157] dark:text-[#B5C3B8]">
              {isEn
                ? "Rather than a single monolithic model handling every domain, UAI's long-term architecture envisions specialized university agents collaborating through a shared Orchestration layer and unified Governance & Audit framework."
                : "Thay vì một mô hình đơn lẻ gánh mọi nghiệp vụ, tầm nhìn dài hạn của UAI kết nối các tác tử chuyên biệt theo từng lĩnh vực đại học, cộng tác nhịp nhàng thông qua tầng Điều phối (Orchestration) và Khung Quản trị chung (Shared Governance)."}
            </p>

            {/* Topology Flow Visual */}
            <div className="space-y-3 rounded-xl border border-[#E5EBDD] bg-[#F7F9F2] p-3.5 sm:p-4 dark:border-[#243129] dark:bg-[#0E1410]">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#202820] dark:text-[#EEF3EA]">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#008F5A]/35 bg-[#EBF5EF] px-2.5 py-1.5 text-[#006B43] sm:px-3 dark:border-[#34D399]/35 dark:bg-[#00A86B]/18 dark:text-[#6EE7B7]">
                  <Network size={13} aria-hidden="true" />
                  {isEn ? "Orchestration" : "Điều phối (Orchestration)"}
                </span>
                <ArrowRight size={13} className="shrink-0 text-[#008F5A] dark:text-[#34D399]" aria-hidden="true" />
                <span className="rounded-lg border border-[#DCE5D5] bg-white px-2.5 py-1.5 sm:px-3 dark:border-[#243129] dark:bg-[#131915]">
                  {isEn ? "Specialized Agents" : "Tác tử chuyên biệt"}
                </span>
                <ArrowRight size={13} className="shrink-0 text-[#008F5A] dark:text-[#34D399]" aria-hidden="true" />
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE5D5] bg-white px-2.5 py-1.5 sm:px-3 dark:border-[#243129] dark:bg-[#131915]">
                  <ShieldCheck size={13} className="shrink-0 text-[#008F5A] dark:text-[#34D399]" aria-hidden="true" />
                  {isEn ? "Shared Governance" : "Quản trị chung"}
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1">
                {SPECIALIZED_AGENTS.map((agent) => (
                  <span
                    key={agent.en}
                    className="rounded-md border border-[#E5EBDD] bg-white px-2.5 py-1 text-[11px] font-medium text-[#4E584F] dark:border-[#243129] dark:bg-[#131915] dark:text-[#B5C3B8]"
                  >
                    {isEn ? agent.en : agent.vi}
                  </span>
                ))}
              </div>
            </div>

            <p className="border-t border-[#E5EBDD] pt-3 text-xs leading-relaxed text-[#737B73] dark:border-[#243129] dark:text-[#8E9B90]">
              {isEn
                ? "Long-term architectural vision: distributed multi-agent coordination belongs to the V3.0 roadmap and is not currently active."
                : "Tầm nhìn phát triển dài hạn: mô hình điều phối đa tác tử phân tán thuộc giai đoạn V3.0 và chưa kích hoạt ở phiên bản hiện tại."}
            </p>
          </div>

          <MultiAgentScene
            surfaceTone="auto"
            caption={
              isEn
                ? "MODEL 06 · MULTI-AGENT TOPOLOGY"
                : "MODEL 06 · KIẾN TRÚC ĐA TÁC TỬ"
            }
            className="h-[245px] rounded-xl border border-[#DCE5D5] sm:h-[310px] lg:h-[350px] dark:border-[#243129]"
          />
        </div>
      </section>
    </div>
  );
});
