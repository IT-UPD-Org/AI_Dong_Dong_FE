import type { Language } from "../contexts/LanguageContext";

export interface LocalizedText {
  vi: string;
  en: string;
}

export type MilestoneStatus =
  | "current_foundation"
  | "planned"
  | "future_vision"
  | "long_term_vision";

export interface RoadmapMilestone {
  id: string;
  version: "V1.0" | "V1.5" | "V2.0" | "V2.5" | "V3.0";
  stage: string;
  status: MilestoneStatus;
  statusLabel: LocalizedText;
  shortDescription: LocalizedText;
  coreConcept: LocalizedText;
  /** 3–5 concise capability tags shown directly on the compact card. */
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
  verbs: string[];
  isCurrent?: boolean;
}

export function pickText(text: LocalizedText, lang: Language): string {
  return lang === "en" ? text.en : text.vi;
}

export const VISIONARY_HERO_CONTENT = {
  eyebrow: {
    vi: "UAI · ĐỊNH HƯỚNG PHÁT TRIỂN",
    en: "UAI · PRODUCT VISION",
  },
  identity: "UAI — University Artificial Intelligence",
  headline: "UAI - VISIONARY",
  subheadline: "From Generative AI to Agentic AI.",
  tagline: {
    vi: "Từ trợ lý trí tuệ nhân tạo đến hệ sinh thái AI thông minh dành riêng cho Đại học Phương Đông.",
    en: "Evolving from an intelligent AI assistant into a university-wide AI ecosystem.",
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

export const ROADMAP_MILESTONES: RoadmapMilestone[] = [
  {
    id: "v1-0",
    version: "V1.0",
    stage: "Generative AI Foundation",
    status: "current_foundation",
    statusLabel: {
      vi: "Hiện tại",
      en: "Current",
    },
    shortDescription: {
      vi: "Trợ lý Generative AI đa năng kết hợp kho tri thức đặc thù của nhà trường.",
      en: "General-purpose Generative AI assistant integrated with university knowledge.",
    },
    coreConcept: {
      vi: "Suy luận, giải thích, sáng tạo và am hiểu thông tin nội bộ nhà trường.",
      en: "Think, explain, create and understand university-specific knowledge.",
    },
    capabilities: [
      "Generative AI Chat",
      "University RAG",
      "Source Citation",
      "Document Understanding",
      "Auth & RBAC",
    ],
    detailNote: {
      vi: "Nền tảng đang vận hành: kết hợp LLM hiện đại với kho tri thức nội bộ (không chỉ là chatbot tra cứu tài liệu).",
      en: "Active foundation: combines modern Generative AI with RAG knowledge governance (not a simple lookup bot).",
    },
  },
  {
    id: "v1-5",
    version: "V1.5",
    stage: "Intelligent Workflow AI",
    status: "planned",
    statusLabel: {
      vi: "Hoạch định",
      en: "Planned",
    },
    shortDescription: {
      vi: "Chuyển từ trả lời câu hỏi sang hỗ trợ hoàn thành quy trình và tác vụ có cấu trúc.",
      en: "Move from answering questions to guiding structured university workflows.",
    },
    coreConcept: {
      vi: "Từ giải đáp thông tin đến đồng hành hoàn thành công việc thực tế.",
      en: "From answering questions to getting structured work done.",
    },
    capabilities: [
      "Procedure Navigator",
      "Form Finder",
      "AI Draft Generation",
      "Structured Output",
    ],
    detailNote: {
      vi: "Ví dụ: Giảng viên cần soạn đề xuất → UAI nhận diện loại văn bản, tìm biểu mẫu chuẩn, thu thập thông tin và tạo bản nháp.",
      en: "Example: A lecturer requests a proposal → UAI selects the template, gathers details and drafts the document.",
    },
  },
  {
    id: "v2-0",
    version: "V2.0",
    stage: "Academic AI Copilot",
    status: "planned",
    statusLabel: {
      vi: "Hoạch định",
      en: "Planned",
    },
    shortDescription: {
      vi: "Mở rộng thành trợ lý học thuật chuyên sâu cho sinh viên, giảng viên và nghiên cứu.",
      en: "Specialized academic companion for learning, teaching and research.",
    },
    coreConcept: {
      vi: "Người đồng hành học thuật toàn diện cho đào tạo và nghiên cứu.",
      en: "An AI companion for learning, teaching, research and productivity.",
    },
    capabilities: [
      "Study & Code Assistant",
      "Writing & Research",
      "Data Assistant",
      "Word / Excel / PDF",
    ],
    detailNote: {
      vi: "Tập trung nâng cao hiệu suất học tập, giảng dạy, phân tích dữ liệu và xuất tài liệu chuẩn định dạng.",
      en: "Focused on academic productivity, research support, data analysis and formatted document generation.",
    },
  },
  {
    id: "v2-5",
    version: "V2.5",
    stage: "Agentic AI",
    status: "future_vision",
    statusLabel: {
      vi: "Tầm nhìn",
      en: "Future Vision",
    },
    shortDescription: {
      vi: "Tác tử AI lập kế hoạch và thực thi tác vụ nhiều bước qua công cụ có kiểm soát.",
      en: "Agents planning and executing multi-step tasks via controlled tool calling.",
    },
    coreConcept: {
      vi: "Thực thi tác vụ nhiều bước dưới sự giám sát và phê duyệt của con người.",
      en: "Multi-step task execution under human-in-the-loop supervision.",
    },
    capabilities: [
      "Task Planning",
      "Tool Calling",
      "Context & Memory",
      "Human Approval",
    ],
    detailNote: {
      vi: "Định hướng tương lai (chưa triển khai): Mọi chuỗi hành động nhiều bước đều yêu cầu phân quyền và xác nhận của người dùng.",
      en: "Future milestone (not yet available): All multi-step actions operate within strict permissions and human approval.",
    },
  },
  {
    id: "v3-0",
    version: "V3.0",
    stage: "Multi-Agent Ecosystem",
    status: "long_term_vision",
    statusLabel: {
      vi: "Dài hạn",
      en: "Long-term Vision",
    },
    shortDescription: {
      vi: "Hệ sinh thái đa tác tử chuyên biệt kết nối có kiểm soát với dịch vụ số đại học.",
      en: "Coordinated specialized agents integrated with digital university services.",
    },
    coreConcept: {
      vi: "Hạ tầng trí tuệ kết nối hỗ trợ vận hành số toàn trường đại học.",
      en: "A connected AI ecosystem supporting digital university operations.",
    },
    capabilities: [
      "Multi-Agent Orchestration",
      "Shared Knowledge",
      "Cross-system Integration",
      "Governance & Audit",
    ],
    detailNote: {
      vi: "Tầm nhìn chiến lược dài hạn: Academic, Student Service, Teacher Assistant, Research, Administrative & Knowledge Agents.",
      en: "Long-term strategic vision: Academic, Student Service, Teacher Assistant, Research, Administrative & Knowledge Agents.",
    },
  },
];

export const AI_EVOLUTION_STAGES: AIEvolutionStage[] = [
  {
    id: "generative",
    step: "01",
    name: "GENERATIVE AI",
    mappedVersions: "V1.0",
    verbs: ["Understand", "Reason", "Generate", "Explain"],
    isCurrent: true,
  },
  {
    id: "workflow",
    step: "02",
    name: "WORKFLOW AI",
    mappedVersions: "V1.5 – V2.0",
    verbs: ["Organize", "Guide", "Structure", "Prepare"],
  },
  {
    id: "agentic",
    step: "03",
    name: "AGENTIC AI",
    mappedVersions: "V2.5",
    verbs: ["Plan", "Decide", "Use Tools", "Execute"],
  },
  {
    id: "multi-agent",
    step: "04",
    name: "MULTI-AGENT AI",
    mappedVersions: "V3.0",
    verbs: ["Collaborate", "Delegate", "Coordinate", "Optimize"],
  },
];

export const ECOSYSTEM_LAYERS = [
  { vi: "Sinh viên", en: "Students" },
  { vi: "Giảng viên", en: "Lecturers" },
  { vi: "Nhà nghiên cứu", en: "Researchers" },
  { vi: "Khoa & Phòng ban", en: "Departments" },
  { vi: "Dịch vụ số Đại học", en: "Digital Services" },
] as const;
