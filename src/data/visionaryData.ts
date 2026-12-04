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
  stage: LocalizedText;
  status: MilestoneStatus;
  statusLabel: LocalizedText;
  shortDescription: LocalizedText;
  coreConcept: LocalizedText;
  capabilities: LocalizedText[];
  example?: {
    title: LocalizedText;
    steps: LocalizedText[];
  };
  potentialAgents?: LocalizedText[];
  scopeNote?: LocalizedText;
}

export interface VisionPillar {
  id: "intelligence" | "knowledge" | "action";
  index: string;
  title: string;
  subtitle: LocalizedText;
  description: LocalizedText;
  highlights: LocalizedText[];
}

export interface AIEvolutionStage {
  id: "generative" | "workflow" | "agentic" | "multi-agent";
  step: string;
  name: string;
  mappedVersions: string;
  summary: LocalizedText;
  verbs: Array<{
    en: string;
    vi: string;
  }>;
  isCurrentFoundation?: boolean;
}

export interface EcosystemActor {
  id: string;
  label: LocalizedText;
  role: LocalizedText;
}

export function pickText(text: LocalizedText, lang: Language): string {
  return lang === "en" ? text.en : text.vi;
}

export const VISIONARY_HERO_CONTENT = {
  eyebrow: {
    vi: "UAI · ĐỊNH HƯỚNG PHÁT TRIỂN SẢN PHẨM",
    en: "UAI · PRODUCT VISION & ROADMAP",
  },
  identity: "UAI — University Artificial Intelligence",
  headline: "THE FUTURE OF UAI",
  subheadline: "From Generative AI to Agentic AI.",
  vietnameseTagline: {
    vi: "Từ trợ lý trí tuệ nhân tạo đến hệ sinh thái AI thông minh dành riêng cho Đại học Phương Đông.",
    en: "From an intelligent AI assistant to a dedicated smart AI ecosystem for Phuong Dong University.",
  },
  supportingText: {
    vi: "UAI đang từng bước phát triển từ một nền tảng Generative AI thông minh trở thành hệ sinh thái AI toàn diện phục vụ học tập, giảng dạy, nghiên cứu và vận hành đại học — có kiểm soát quyền hạn và đặt con người làm trung tâm.",
    en: "UAI is evolving from an intelligent AI assistant into a comprehensive AI ecosystem for learning, teaching, research and university operations.",
  },
  philosophyNote: {
    vi: "Generative AI là nền tảng trí tuệ và tạo sinh. RAG là cơ chế tăng cường tri thức nội bộ, không phải toàn bộ UAI — và không phải một giai đoạn AI tách biệt.",
    en: "Generative AI is the intelligence and generation foundation. RAG is a knowledge augmentation mechanism, not the entirety of UAI — nor an independent AI generation stage.",
  },
} as const;

export const VISION_PILLARS: VisionPillar[] = [
  {
    id: "intelligence",
    index: "01",
    title: "INTELLIGENCE",
    subtitle: {
      vi: "Nền tảng suy luận & tạo sinh",
      en: "General AI Reasoning & Generation",
    },
    description: {
      vi: "Sức mạnh suy luận, hiểu ngôn ngữ tự nhiên, giải thích khái niệm, hỗ trợ lập trình và sáng tạo nội dung dựa trên nền tảng Generative AI.",
      en: "General AI reasoning, generation and understanding — powering natural conversation, academic explanation, coding assistance and content creation.",
    },
    highlights: [
      { vi: "Suy luận & hiểu ngữ cảnh sâu", en: "Deep contextual understanding" },
      { vi: "Tạo sinh nội dung học thuật & kỹ thuật", en: "Academic & technical generation" },
      { vi: "Học tập thích ứng theo người dùng", en: "Adaptive user assistance" },
    ],
  },
  {
    id: "knowledge",
    index: "02",
    title: "KNOWLEDGE",
    subtitle: {
      vi: "Tri thức đại học có kiểm chứng",
      en: "Grounded University Knowledge",
    },
    description: {
      vi: "Tích hợp tri thức đặc thù của Đại học Phương Đông qua cơ chế RAG, quản trị tài liệu chuẩn hóa và trích dẫn nguồn minh bạch.",
      en: "University-specific knowledge, contextual understanding and reliable information backed by governed knowledge bases and transparent citations.",
    },
    highlights: [
      { vi: "Tăng cường tri thức nội bộ (RAG)", en: "Knowledge augmentation (RAG)" },
      { vi: "Trích dẫn nguồn chính xác", en: "Verifiable source citations" },
      { vi: "Phân quyền truy cập theo vai trò (RBAC)", en: "Role-based access governance (RBAC)" },
    ],
  },
  {
    id: "action",
    index: "03",
    title: "ACTION",
    subtitle: {
      vi: "Quy trình thông minh & tác vụ có giám sát",
      en: "Workflows, Tools & Supervised Agents",
    },
    description: {
      vi: "Mở rộng từ trả lời câu hỏi sang hỗ trợ quy trình có cấu trúc, gọi công cụ có kiểm soát và tiến tới các tác tử AI hoạt động dưới sự phê duyệt của con người.",
      en: "Intelligent workflows, controlled tool execution and future autonomous agents operating with human-in-the-loop approval and auditability.",
    },
    highlights: [
      { vi: "Hướng dẫn quy trình từng bước", en: "Structured workflow guidance" },
      { vi: "Gọi công cụ theo phạm vi quyền", en: "Permission-aware tool calling" },
      { vi: "Phê duyệt bởi con người (Human-in-the-loop)", en: "Human-in-the-loop approval" },
    ],
  },
];

export const ROADMAP_MILESTONES: RoadmapMilestone[] = [
  {
    id: "v1-0",
    version: "V1.0",
    stage: {
      vi: "Generative AI Foundation",
      en: "Generative AI Foundation",
    },
    status: "current_foundation",
    statusLabel: {
      vi: "Nền tảng hiện tại",
      en: "Current Foundation",
    },
    shortDescription: {
      vi: "Xây dựng UAI như một nền tảng Generative AI đa năng kết hợp năng lực hiểu tri thức đặc thù của Đại học Phương Đông.",
      en: "Establish UAI as a general-purpose Generative AI assistant with university-specific knowledge capabilities.",
    },
    coreConcept: {
      vi: "Một hệ thống AI có thể suy luận, giải thích, sáng tạo và am hiểu thông tin đặc thù của nhà trường.",
      en: "An AI that can think, explain, create and understand university-specific information.",
    },
    capabilities: [
      { vi: "Hội thoại AI đa năng (General AI Conversation)", en: "General AI Conversation" },
      { vi: "Hiểu ngôn ngữ tự nhiên (NLU)", en: "Natural Language Understanding" },
      { vi: "Tạo sinh văn bản (Text Generation)", en: "Text Generation" },
      { vi: "Hỗ trợ học tập (Learning Assistance)", en: "Learning Assistance" },
      { vi: "Hỗ trợ lập trình (Programming Assistance)", en: "Programming Assistance" },
      { vi: "Sáng tạo nội dung (Content Creation)", en: "Content Creation" },
      { vi: "Đọc hiểu tài liệu (Document Understanding)", en: "Document Understanding" },
      { vi: "Tích hợp tri thức đại học (RAG)", en: "University Knowledge Integration (RAG)" },
      { vi: "Quản trị kho tri thức (Knowledge Management)", en: "Knowledge Management" },
      { vi: "Trích dẫn nguồn (Source Citation)", en: "Source Citation" },
      { vi: "Xác thực & phân quyền (Authentication & RBAC)", en: "Authentication & RBAC" },
      { vi: "Phản hồi & hiệu chỉnh câu trả lời", en: "Feedback & Answer Correction" },
      { vi: "Giám sát mức sử dụng (Usage Monitoring)", en: "Usage Monitoring" },
    ],
    scopeNote: {
      vi: "V1.0 kết hợp năng lực suy luận của Generative AI hiện đại với kho tri thức nội bộ qua RAG — không chỉ là chatbot tra cứu tài liệu đơn thuần và không yêu cầu huấn luyện lại LLM từ đầu.",
      en: "V1.0 combines modern Generative AI reasoning with university knowledge via RAG — it is not merely a document lookup chatbot and does not require training a new LLM from scratch.",
    },
  },
  {
    id: "v1-5",
    version: "V1.5",
    stage: {
      vi: "Intelligent Workflow AI",
      en: "Intelligent Workflow AI",
    },
    status: "planned",
    statusLabel: {
      vi: "Đang hoạch định",
      en: "Planned",
    },
    shortDescription: {
      vi: "Chuyển dịch từ trả lời câu hỏi đơn lẻ sang hỗ trợ người dùng hoàn thành các tác vụ và quy trình có cấu trúc.",
      en: "Move from answering questions to assisting users in completing structured tasks.",
    },
    coreConcept: {
      vi: "Từ trả lời câu hỏi đến giúp người dùng hoàn thành công việc thực tế.",
      en: "From answering questions to helping people get work done.",
    },
    capabilities: [
      { vi: "Điều hướng quy trình thủ tục (Procedure Navigator)", en: "Procedure Navigator" },
      { vi: "Tìm kiếm biểu mẫu chuẩn (Form Finder)", en: "Form Finder" },
      { vi: "Trợ lý xử lý văn bản (Document Assistant)", en: "Document Assistant" },
      { vi: "Soạn thảo bản nháp bằng AI (AI Draft Generation)", en: "AI Draft Generation" },
      { vi: "Hướng dẫn theo quy trình (Workflow Guidance)", en: "Workflow Guidance" },
      { vi: "Đầu ra có cấu trúc (Structured Output)", en: "Structured Output" },
      { vi: "Hỗ trợ tác vụ từng bước (Step-by-step Task Assistance)", en: "Step-by-step Task Assistance" },
    ],
    example: {
      title: {
        vi: "Ví dụ minh họa: Giảng viên cần soạn đề xuất công việc",
        en: "Illustrative scenario: A lecturer requests a proposal",
      },
      steps: [
        { vi: "UAI xác định đúng loại văn bản và quy trình liên quan.", en: "UAI identifies the document type and relevant procedure." },
        { vi: "Truy xuất biểu mẫu chuẩn tương ứng từ kho tài liệu.", en: "Finds the appropriate official template." },
        { vi: "Hỏi bổ sung các thông tin cần thiết theo từng bước.", en: "Collects necessary details step by step." },
        { vi: "Tạo bản nháp có cấu trúc sẵn sàng để giảng viên rà soát.", en: "Generates a structured draft ready for review." },
      ],
    },
  },
  {
    id: "v2-0",
    version: "V2.0",
    stage: {
      vi: "Academic AI Copilot",
      en: "Academic AI Copilot",
    },
    status: "planned",
    statusLabel: {
      vi: "Đang hoạch định",
      en: "Planned",
    },
    shortDescription: {
      vi: "Mở rộng UAI thành người đồng hành học thuật chuyên sâu cho sinh viên, giảng viên và nhà nghiên cứu.",
      en: "Expand UAI into an academic companion for students, lecturers and researchers.",
    },
    coreConcept: {
      vi: "Người đồng hành AI cho học tập, giảng dạy, nghiên cứu và nâng cao hiệu suất.",
      en: "An AI companion for learning, teaching, research and productivity.",
    },
    capabilities: [
      { vi: "Trợ lý học tập (Study Assistant)", en: "Study Assistant" },
      { vi: "Trợ lý lập trình (Code Assistant)", en: "Code Assistant" },
      { vi: "Trợ lý viết học thuật (Writing Assistant)", en: "Writing Assistant" },
      { vi: "Trợ lý nghiên cứu (Research Assistant)", en: "Research Assistant" },
      { vi: "Trợ lý dữ liệu (Data Assistant)", en: "Data Assistant" },
      { vi: "Trợ lý lập kế hoạch (Planning Assistant)", en: "Planning Assistant" },
      { vi: "Tạo lập tài liệu (Document Generation)", en: "Document Generation" },
      { vi: "Xuất tệp Word / Excel / PDF", en: "Word / Excel / PDF Generation" },
      { vi: "Hỗ trợ tri thức học thuật chuyên ngành", en: "Academic Knowledge Support" },
    ],
  },
  {
    id: "v2-5",
    version: "V2.5",
    stage: {
      vi: "Agentic AI",
      en: "Agentic AI",
    },
    status: "future_vision",
    statusLabel: {
      vi: "Tầm nhìn tương lai",
      en: "Future Vision",
    },
    shortDescription: {
      vi: "Đưa vào các tác tử AI có khả năng lập kế hoạch và thực thi tác vụ nhiều bước thông qua công cụ ngoài và tương tác hệ thống có kiểm soát.",
      en: "Introduce AI agents capable of planning and executing multi-step tasks using external tools and controlled system interactions.",
    },
    coreConcept: {
      vi: "Từ AI hỗ trợ người dùng đến AI có thể thực thi tác vụ dưới sự giám sát của con người.",
      en: "From an AI that assists users to an AI that can execute tasks under human supervision.",
    },
    capabilities: [
      { vi: "Tác tử lập kế hoạch tác vụ (Task Planning Agent)", en: "Task Planning Agent" },
      { vi: "Tác tử nghiên cứu (Research Agent)", en: "Research Agent" },
      { vi: "Tác tử xử lý tài liệu (Document Processing Agent)", en: "Document Processing Agent" },
      { vi: "Tác tử phân tích dữ liệu (Data Analysis Agent)", en: "Data Analysis Agent" },
      { vi: "Gọi công cụ có kiểm soát (Tool Calling)", en: "Tool Calling" },
      { vi: "Quản lý ngữ cảnh & bộ nhớ (Context & Memory)", en: "Context & Memory Management" },
      { vi: "Thực thi nhiều bước (Multi-step Execution)", en: "Multi-step Execution" },
      { vi: "Phê duyệt có con người giám sát (Human-in-the-loop)", en: "Human-in-the-loop Approval" },
      { vi: "Theo dõi tiến trình tác vụ (Task Monitoring)", en: "Task Monitoring" },
    ],
    example: {
      title: {
        vi: "Ví dụ minh họa: Người dùng yêu cầu xây dựng báo cáo nghiên cứu",
        en: "Illustrative scenario: A user requests a research report",
      },
      steps: [
        { vi: "UAI lập kế hoạch thực hiện gồm các bước rõ ràng.", en: "UAI plans the multi-step execution." },
        { vi: "Tìm kiếm và tổng hợp thông tin từ các nguồn đã được phê duyệt.", en: "Searches approved sources and collects findings." },
        { vi: "Phân tích dữ liệu và biên soạn báo cáo có cấu trúc.", en: "Analyzes findings and builds a structured report." },
        { vi: "Trình người dùng phê duyệt trước khi hoàn tất hoặc xuất bản.", en: "Requests human approval before finalizing." },
      ],
    },
    scopeNote: {
      vi: "Năng lực Agentic AI thuộc tầm nhìn giai đoạn tới và chưa triển khai ở hiện tại; mọi hành động tự động đều phải đi kèm cơ chế phân quyền và phê duyệt của con người.",
      en: "Agentic AI is a future vision milestone and is not yet available; all agent actions require permission boundaries and human approval.",
    },
  },
  {
    id: "v3-0",
    version: "V3.0",
    stage: {
      vi: "Multi-Agent University Ecosystem",
      en: "Multi-Agent University Ecosystem",
    },
    status: "long_term_vision",
    statusLabel: {
      vi: "Tầm nhìn dài hạn",
      en: "Long-term Vision",
    },
    shortDescription: {
      vi: "Phát triển UAI thành hệ sinh thái điều phối nhiều tác tử AI chuyên biệt, kết nối có kiểm soát với các dịch vụ số của nhà trường.",
      en: "Evolve UAI into a coordinated ecosystem of specialized AI agents integrated with university digital services.",
    },
    coreConcept: {
      vi: "Một hệ sinh thái AI kết nối giúp hỗ trợ thông minh các hoạt động số của toàn trường đại học.",
      en: "A connected AI ecosystem that intelligently supports the university's digital operations.",
    },
    capabilities: [
      { vi: "Điều phối đa tác tử (Multi-Agent Orchestration)", en: "Multi-Agent Orchestration" },
      { vi: "Giao tiếp giữa các tác tử (Agent-to-Agent Communication)", en: "Agent-to-Agent Communication" },
      { vi: "Hạ tầng tri thức dùng chung (Shared Knowledge Infrastructure)", en: "Shared Knowledge Infrastructure" },
      { vi: "Tích hợp liên hệ thống (Cross-system Integration)", en: "Cross-system Integration" },
      { vi: "Thực thi theo phân quyền (Permission-aware Execution)", en: "Permission-aware Execution" },
      { vi: "Phối hợp tác vụ tự chủ có kiểm soát", en: "Autonomous Task Coordination" },
      { vi: "Quản trị & kiểm toán bởi con người (Governance & Audit)", en: "Human Governance & Audit" },
    ],
    potentialAgents: [
      { vi: "Academic Agent — Học vụ & Chương trình đào tạo", en: "Academic Agent" },
      { vi: "Student Service Agent — Hỗ trợ sinh viên", en: "Student Service Agent" },
      { vi: "Teacher Assistant Agent — Hỗ trợ giảng dạy", en: "Teacher Assistant Agent" },
      { vi: "Research Agent — Nghiên cứu khoa học", en: "Research Agent" },
      { vi: "Administrative Agent — Quy trình hành chính", en: "Administrative Agent" },
      { vi: "Knowledge Agent — Quản trị kho tri thức", en: "Knowledge Agent" },
      { vi: "Data Intelligence Agent — Phân tích & tổng hợp dữ liệu", en: "Data Intelligence Agent" },
    ],
    scopeNote: {
      vi: "Đây là định hướng chiến lược dài hạn, không phải các tính năng hay tích hợp đã triển khai ở thời điểm hiện tại.",
      en: "These are strategic long-term aspirations, not currently implemented features or live system integrations.",
    },
  },
];

export const AI_EVOLUTION_STAGES: AIEvolutionStage[] = [
  {
    id: "generative",
    step: "01",
    name: "Generative AI",
    mappedVersions: "V1.0",
    summary: {
      vi: "Nền tảng trí tuệ: hiểu ngữ cảnh, suy luận và tạo sinh nội dung kết hợp tri thức nội bộ.",
      en: "Intelligence foundation: contextual reasoning and generation augmented with university knowledge.",
    },
    verbs: [
      { en: "Understand", vi: "Hiểu ngữ cảnh" },
      { en: "Reason", vi: "Suy luận" },
      { en: "Generate", vi: "Tạo sinh" },
      { en: "Explain", vi: "Giải thích" },
    ],
    isCurrentFoundation: true,
  },
  {
    id: "workflow",
    step: "02",
    name: "Workflow AI",
    mappedVersions: "V1.5 – V2.0",
    summary: {
      vi: "Hỗ trợ công việc có cấu trúc: điều hướng quy trình, chuẩn hóa đầu ra và đồng hành học thuật.",
      en: "Structured task assistance: guided procedures, reusable drafts and academic copilot workflows.",
    },
    verbs: [
      { en: "Organize", vi: "Tổ chức" },
      { en: "Guide", vi: "Hướng dẫn" },
      { en: "Structure", vi: "Cấu trúc hóa" },
      { en: "Prepare", vi: "Chuẩn bị" },
    ],
  },
  {
    id: "agentic",
    step: "03",
    name: "Agentic AI",
    mappedVersions: "V2.5",
    summary: {
      vi: "Thực thi tác vụ nhiều bước bằng công cụ ngoài trong phạm vi phân quyền và giám sát con người.",
      en: "Multi-step execution with controlled tool calling, memory and human-in-the-loop approval.",
    },
    verbs: [
      { en: "Plan", vi: "Lập kế hoạch" },
      { en: "Decide", vi: "Ra quyết định" },
      { en: "Use Tools", vi: "Sử dụng công cụ" },
      { en: "Execute", vi: "Thực thi" },
    ],
  },
  {
    id: "multi-agent",
    step: "04",
    name: "Multi-Agent AI",
    mappedVersions: "V3.0",
    summary: {
      vi: "Hệ sinh thái đa tác tử chuyên biệt phối hợp an toàn trên hạ tầng tri thức và dịch vụ số đại học.",
      en: "Specialized agents collaborating across governed knowledge and university digital services.",
    },
    verbs: [
      { en: "Collaborate", vi: "Phối hợp" },
      { en: "Delegate", vi: "Phân công" },
      { en: "Coordinate", vi: "Điều phối" },
      { en: "Optimize", vi: "Tối ưu hóa" },
    ],
  },
];

export const ECOSYSTEM_ACTORS: EcosystemActor[] = [
  {
    id: "students",
    label: { vi: "Sinh viên", en: "Students" },
    role: { vi: "Học tập, tra cứu học vụ & rèn luyện kỹ năng", en: "Learning, academic guidance & skill growth" },
  },
  {
    id: "lecturers",
    label: { vi: "Giảng viên", en: "Lecturers" },
    role: { vi: "Giảng dạy, chuẩn bị học liệu & quy trình đào tạo", en: "Teaching, course prep & academic workflows" },
  },
  {
    id: "researchers",
    label: { vi: "Nhà nghiên cứu", en: "Researchers" },
    role: { vi: "Tổng hợp tài liệu, phân tích & nghiên cứu khoa học", en: "Literature synthesis, analysis & research" },
  },
  {
    id: "departments",
    label: { vi: "Khoa & Phòng ban", en: "University Departments" },
    role: { vi: "Quản trị tri thức, biểu mẫu & hỗ trợ vận hành", en: "Knowledge governance, forms & operations" },
  },
];

export const ECOSYSTEM_SERVICES: EcosystemActor[] = [
  {
    id: "knowledge-infra",
    label: { vi: "Hạ tầng Tri thức số", en: "Digital Knowledge Infrastructure" },
    role: { vi: "Giáo trình, quy chế, biểu mẫu & thư viện chuẩn hóa", en: "Curricula, regulations, forms & library" },
  },
  {
    id: "academic-services",
    label: { vi: "Dịch vụ Đào tạo & Học vụ", en: "Academic & Student Services" },
    role: { vi: "Tích hợp có kiểm soát quyền hạn trong tương lai", en: "Future permission-aware integrations" },
  },
  {
    id: "governance-audit",
    label: { vi: "Quản trị, Phân quyền & Kiểm toán", en: "Governance, RBAC & Audit Layer" },
    role: { vi: "Kiểm soát truy cập và phê duyệt bởi con người", en: "Access controls and human oversight" },
  },
];
