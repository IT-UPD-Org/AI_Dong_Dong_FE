import type { Language } from "../contexts/LanguageContext";
import roadmapConfigJson from "./roadmapConfig.json";

export interface LocalizedText {
  vi: string;
  en: string;
}

export type MilestoneStatus =
  | "current_foundation"
  | "planned"
  | "future_vision"
  | "long_term_vision";

export type FeatureStatus = "completed" | "planned";

export interface RoadmapFeature {
  id: string;
  label: string;
  status: FeatureStatus;
}

export interface RoadmapMilestone {
  id: string;
  version: "V1.0" | "V1.5" | "V2.0" | "V2.5" | "V3.0";
  stage: string;
  status: MilestoneStatus;
  statusLabel: LocalizedText;
  shortDescription: LocalizedText;
  coreConcept: LocalizedText;
  /** Single source of truth for feature completion status. */
  features: RoadmapFeature[];
  /** Derived labels kept for compatibility with existing consumers. */
  capabilities: string[];
  detailNote?: LocalizedText;
}

export interface VisionPillar {
  id: "intelligence" | "knowledge" | "action";
  index: string;
  title: string;
  description: LocalizedText;
}

export interface AIEvolutionStage {
  id: "generative" | "workflow" | "agentic" | "multi-agent";
  step: string;
  name: string;
  mappedVersions: string;
  summary: LocalizedText;
  verbs: LocalizedText[];
  isCurrent?: boolean;
}

export function pickText(text: LocalizedText, lang: Language): string {
  return lang === "en" ? text.en : text.vi;
}

export const VISIONARY_HERO_CONTENT = {
  eyebrow: {
    vi: "UAI · ĐỊNH HƯỚNG PHÁT TRIỂN",
    en: "UAI · DEVELOPMENT DIRECTION",
  },
  identity: "UAI — University Artificial Intelligence",
  headline: "UAI - VISIONARY",
  subheadline: "From Generative AI to Agentic AI.",
  tagline: {
    vi: "Từ trợ lý trí tuệ nhân tạo đến hệ sinh thái AI thông minh dành riêng cho Đại học Phương Đông.",
    en: "Evolving from an intelligent AI assistant into a university-wide AI ecosystem for Phuong Dong University.",
  },
  philosophyNote: {
    vi: "Generative AI là nền tảng trí tuệ; RAG là cơ chế tăng cường tri thức nội bộ, không phải một giai đoạn AI tách biệt.",
    en: "Generative AI is the intelligence foundation; RAG is a knowledge augmentation mechanism, not an independent AI stage.",
  },
} as const;

export const VISION_PILLARS: VisionPillar[] = [
  {
    id: "intelligence",
    index: "01",
    title: "INTELLIGENCE",
    description: {
      vi: "Suy luận, tạo sinh và hiểu ngôn ngữ tự nhiên trên nền tảng Generative AI.",
      en: "General AI reasoning, generation and natural language understanding.",
    },
  },
  {
    id: "knowledge",
    index: "02",
    title: "KNOWLEDGE",
    description: {
      vi: "Tri thức đặc thù đại học được chuẩn hóa qua RAG, truy xuất ngữ nghĩa và trích dẫn nguồn.",
      en: "Governed university knowledge via RAG, semantic vector search and citations.",
    },
  },
  {
    id: "action",
    index: "03",
    title: "ACTION",
    description: {
      vi: "Quy trình có cấu trúc, gọi công cụ có phân quyền và tác tử AI dưới sự phê duyệt của con người.",
      en: "Structured workflows, permission-aware tools and human-supervised agents.",
    },
  },
];

type RawRoadmapMilestone = Omit<RoadmapMilestone, "capabilities">;

/**
 * Centralized roadmap milestones loaded strictly from `roadmapConfig.json`.
 * Never automatically flips an entire version to completed just because some
 * features are completed; feature statuses remain per-feature and data-driven.
 */
export const ROADMAP_MILESTONES: RoadmapMilestone[] = (
  roadmapConfigJson.milestones as RawRoadmapMilestone[]
).map((milestone) => ({
  ...milestone,
  capabilities: milestone.features.map((feature) => feature.label),
}));

export const AI_EVOLUTION_STAGES: AIEvolutionStage[] = [
  {
    id: "generative",
    step: "01",
    name: "GENERATIVE AI",
    mappedVersions: "V1.0",
    summary: {
      vi: "Hiểu ngôn ngữ, suy luận và tạo sinh có kiểm chứng.",
      en: "Understand, reason, and generate grounded answers.",
    },
    verbs: [
      { vi: "Understand · Hiểu", en: "Understand" },
      { vi: "Reason · Suy luận", en: "Reason" },
      { vi: "Generate · Tạo sinh", en: "Generate" },
      { vi: "Explain · Giải thích", en: "Explain" },
    ],
    isCurrent: true,
  },
  {
    id: "workflow",
    step: "02",
    name: "WORKFLOW AI",
    mappedVersions: "V1.5 – V2.0",
    summary: {
      vi: "Dẫn dắt quy trình, chuẩn hóa biểu mẫu & tài liệu.",
      en: "Guide procedures, structure outputs, and draft files.",
    },
    verbs: [
      { vi: "Organize · Tổ chức", en: "Organize" },
      { vi: "Guide · Hướng dẫn", en: "Guide" },
      { vi: "Structure · Chuẩn hóa", en: "Structure" },
      { vi: "Prepare · Soạn thảo", en: "Prepare" },
    ],
  },
  {
    id: "agentic",
    step: "03",
    name: "AGENTIC AI",
    mappedVersions: "V2.5",
    summary: {
      vi: "Lập kế hoạch & gọi công cụ dưới sự phê duyệt của con người.",
      en: "Plan and call permitted tools under human approval.",
    },
    verbs: [
      { vi: "Plan · Lập kế hoạch", en: "Plan" },
      { vi: "Decide · Quyết định", en: "Decide" },
      { vi: "Use Tools · Gọi công cụ", en: "Use Tools" },
      { vi: "Execute · Thực thi", en: "Execute" },
    ],
  },
  {
    id: "multi-agent",
    step: "04",
    name: "MULTI-AGENT AI",
    mappedVersions: "V3.0",
    summary: {
      vi: "Cộng tác & điều phối nhiều tác tử chuyên biệt toàn trường.",
      en: "Collaborate and orchestrate specialized campus agents.",
    },
    verbs: [
      { vi: "Collaborate · Cộng tác", en: "Collaborate" },
      { vi: "Delegate · Phân công", en: "Delegate" },
      { vi: "Coordinate · Điều phối", en: "Coordinate" },
      { vi: "Optimize · Tối ưu hóa", en: "Optimize" },
    ],
  },
];

export const ECOSYSTEM_LAYERS = [
  { vi: "Sinh viên", en: "Students" },
  { vi: "Giảng viên", en: "Lecturers" },
  { vi: "Nhà nghiên cứu", en: "Researchers" },
  { vi: "Khoa & Phòng ban", en: "Departments" },
  { vi: "Dịch vụ số Đại học", en: "Digital Services" },
] as const;
