import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { CareerUniversePage } from "../pages/CareerUniversePage";
import { documentApi } from "../api/document.api";
import {
  CareerApiError,
  resetCareerApiClient,
  setCareerApiClient,
  type ICareerApiClient,
} from "../services/careerApi.service";
import {
  KNOWLEDGE_NOT_AVAILABLE_MESSAGE_VI,
  type AcademicProfile,
  type CareerDomainAnalysis,
  type CareerOccupationAnalysis,
  type CareerSpecializationAnalysis,
} from "../types/careerUniverse";

let mockAuth: {
  user: { id: string; email: string; display_name: string; role: string } | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isLoading: boolean;
  logout: () => Promise<void>;
};

vi.mock("../contexts/AuthContext", () => ({
  useAuth: () => mockAuth,
}));

vi.mock("../api/document.api", () => ({
  documentApi: {
    listDocuments: vi.fn().mockResolvedValue({ items: [], total: 0 }),
    uploadDocument: vi.fn().mockResolvedValue({
      document_id: "doc-transcript-1",
      title: "BangDiem.pdf",
      filename: "BangDiem.pdf",
      file_type: "docs",
      size_bytes: 1024 * 512,
      file_url: null,
      status: "ready",
    }),
  },
  STORAGE_QUOTA_BYTES: 236 * 1024 * 1024,
}));

const VALID_PROFILE: AcademicProfile = {
  academic_profile_id: "prof-user-1",
  user_id: "user-1",
  document_id: "doc-transcript-1",
  document_name: "BangDiem.pdf",
  status: "completed",
  faculty: { id: "cns-tt", name: "Khoa Công nghệ số – Truyền thông" },
  major: { id: "cntt", name: "Công nghệ thông tin" },
  curriculum: {
    curriculum_id: "curr_cntt_k22",
    curriculum_version: "2022.1",
  },
  completed_courses: [
    { code: "IT202", name: "Cấu trúc Dữ liệu & Giải thuật", credits: 3, status: "completed", grade_4: 3.5 },
  ],
  in_progress_courses: [],
  failed_courses: [],
  remaining_courses: [
    { code: "IT401", name: "Kiến trúc Hệ thống Phân tán", credits: 3, status: "remaining" },
  ],
  completed_courses_count: 32,
  total_courses_count: 52,
  completed_credits: 96,
  total_credits: 150,
  completion_percentage: 61.54,
  gpa: 3.42,
  extraction_confidence: 95,
};

const IDLE_DOMAINS: CareerDomainAnalysis[] = [
  {
    domain_id: "domain-se",
    name: "Software Engineering",
    vietnamese_name: "Kỹ nghệ Phần mềm",
    icon: "Code2",
    description: "Phát triển phần mềm",
    status: "idle",
    fit_score: null,
    confidence: null,
    related_courses: [],
    existing_skills: [],
    skill_gaps: [],
    potential_occupations: [],
  },
  {
    domain_id: "domain-data-ai",
    name: "Data & AI",
    vietnamese_name: "Dữ liệu & AI",
    icon: "BrainCircuit",
    description: "Dữ liệu và trí tuệ nhân tạo",
    status: "idle",
    fit_score: null,
    confidence: null,
    related_courses: [],
    existing_skills: [],
    skill_gaps: [],
    potential_occupations: [],
  },
];

const COMPLETED_SE_DOMAIN: CareerDomainAnalysis = {
  ...IDLE_DOMAINS[0],
  status: "completed",
  fit_score: 84,
  confidence: 90,
  reasoning: "Hoàn thành tốt CTDL & Giải thuật với điểm 3.5/4.0.",
  related_courses: VALID_PROFILE.completed_courses,
  existing_skills: ["Thuật toán", "OOP"],
  skill_gaps: ["Hệ thống phân tán"],
  potential_occupations: [
    { occupation_id: "occ-backend", name: "Backend Developer", vietnamese_name: "Lập trình viên Backend", status: "idle" },
    { occupation_id: "occ-frontend", name: "Frontend Developer", vietnamese_name: "Lập trình viên Frontend", status: "idle" },
  ],
};

const COMPLETED_BACKEND_OCC: CareerOccupationAnalysis = {
  occupation_id: "occ-backend",
  domain_id: "domain-se",
  name: "Backend Developer",
  vietnamese_name: "Lập trình viên Backend",
  description: "Xây dựng API và kiến trúc máy chủ.",
  status: "completed",
  fit_score: 88,
  confidence: 87,
  reasoning: "Mạnh về giải thuật và CSDL.",
  required_skills: ["REST API", "PostgreSQL"],
  existing_skills: ["OOP", "SQL"],
  skill_gaps: ["Docker", "Redis"],
  related_courses: VALID_PROFILE.completed_courses,
  suggested_learning_path: [{ step: 1, title: "Học FastAPI", detail: "Xây dựng API chuẩn REST." }],
  potential_specializations: [
    {
      specialization_id: "spec-python-backend",
      name: "Python Backend Developer",
      vietnamese_name: "Lập trình viên Python Backend",
      status: "idle",
    },
  ],
};

const COMPLETED_PYTHON_SPEC: CareerSpecializationAnalysis = {
  specialization_id: "spec-python-backend",
  domain_id: "domain-se",
  occupation_id: "occ-backend",
  name: "Python Backend Developer",
  vietnamese_name: "Lập trình viên Python Backend",
  description: "Phát triển API hiệu năng cao với FastAPI.",
  status: "completed",
  fit_score: 81,
  confidence: 85,
  reasoning: "Phù hợp định hướng AI & Backend.",
  required_technologies: ["Python 3.12", "FastAPI", "PostgreSQL"],
  required_skills: ["Asyncio", "API Design"],
  skill_gaps: ["Celery"],
  suggested_projects: [
    {
      title: "UAI Career API",
      description: "Xây dựng dịch vụ định hướng nghề nghiệp.",
      difficulty: "intermediate",
      tech_stack: ["FastAPI", "PostgreSQL"],
    },
  ],
  learning_roadmap: [{ phase: "Tháng 1–2", focus: "FastAPI & SQLAlchemy Async" }],
  recommended_resources: [{ title: "FastAPI Docs", type: "docs", note: "Async & Security" }],
};

function createMockCareerApi(overrides?: Partial<ICareerApiClient>): ICareerApiClient {
  return {
    getLatestProfile: vi.fn().mockResolvedValue({ profile: null, cached_domains: [] }),
    analyzeAcademicProfile: vi.fn().mockResolvedValue(VALID_PROFILE),
    generateDomainAnalysis: vi.fn().mockImplementation(async (req) => {
      if (!req.domain_id) {
        return {
          status: "completed",
          academic_profile_id: req.academic_profile_id,
          domains: IDLE_DOMAINS,
        };
      }
      return {
        status: "completed",
        academic_profile_id: req.academic_profile_id,
        domains: [COMPLETED_SE_DOMAIN],
      };
    }),
    generateOccupationAnalysis: vi.fn().mockResolvedValue({
      status: "completed",
      academic_profile_id: "prof-user-1",
      domain_id: "domain-se",
      occupations: [COMPLETED_BACKEND_OCC],
    }),
    generateSpecializationAnalysis: vi.fn().mockResolvedValue({
      status: "completed",
      academic_profile_id: "prof-user-1",
      domain_id: "domain-se",
      occupation_id: "occ-backend",
      specializations: [COMPLETED_PYTHON_SPEC],
    }),
    getJobStatus: vi.fn(),
    ...overrides,
  };
}

function renderCareerPage() {
  return render(
    <MemoryRouter initialEntries={["/chat/career-universe"]}>
      <Routes>
        <Route path="/chat/career-universe" element={<CareerUniversePage />} />
      </Routes>
    </MemoryRouter>,
  );
}

async function uploadAndAnalyzeSamplePdf(user: ReturnType<typeof userEvent.setup>) {
  const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
  const pdfFile = new File(["%PDF-1.4"], "BangDiem.pdf", { type: "application/pdf" });
  await user.upload(fileInput, pdfFile);
  await user.click(screen.getByRole("button", { name: /^Phân tích$/i }));
}

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  mockAuth = {
    user: { id: "user-1", email: "sv1@pduni.edu.vn", display_name: "Sinh Viên 1", role: "student" },
    isAuthenticated: true,
    isAdmin: false,
    isLoading: false,
    logout: vi.fn().mockResolvedValue(undefined),
  };
});

afterEach(() => {
  cleanup();
  resetCareerApiClient();
});

describe("UAI Career Tree — Progressive AI Orientation", () => {
  it("1. Uploads a valid transcript, displays real completion stats & GPA, and unlocks Level 2 domains", async () => {
    const user = userEvent.setup();
    const api = createMockCareerApi();
    setCareerApiClient(api);

    renderCareerPage();
    await uploadAndAnalyzeSamplePdf(user);

    await waitFor(() => {
      expect(documentApi.uploadDocument).toHaveBeenCalledTimes(1);
      expect(api.analyzeAcademicProfile).toHaveBeenCalledWith(
        expect.objectContaining({ document_id: "doc-transcript-1" }),
        expect.any(Object),
      );
    });

    // Root node shows real BE stats (NOT hardcoded 6/52 or 3.25)
    expect(await screen.findByText(/32\/52 môn/i)).toBeInTheDocument();
    expect(screen.getByText(/GPA 3\.42/i)).toBeInTheDocument();

    // Level 2 domain nodes are unlocked (idle) and have no fake fit score yet
    const seNode = screen.getByTestId("career-node-domain-se");
    expect(seNode).toHaveAttribute("data-node-status", "idle");
    expect(seNode).not.toHaveTextContent(/Fit:/);
  });

  it("2. Halts analysis and locks tree exploration when Knowledge Base lacks CTĐT (KNOWLEDGE_NOT_AVAILABLE)", async () => {
    const user = userEvent.setup();
    const api = createMockCareerApi({
      analyzeAcademicProfile: vi.fn().mockResolvedValue({
        ...VALID_PROFILE,
        status: "knowledge_not_available",
        error_code: "KNOWLEDGE_NOT_AVAILABLE",
        error_message: KNOWLEDGE_NOT_AVAILABLE_MESSAGE_VI,
        curriculum: null,
      }),
    });
    setCareerApiClient(api);

    renderCareerPage();
    await uploadAndAnalyzeSamplePdf(user);

    const banner = await screen.findByTestId("career-knowledge-blocked-banner");
    expect(banner).toHaveTextContent(KNOWLEDGE_NOT_AVAILABLE_MESSAGE_VI);

    // Must NOT call Level 2/3/4 AI APIs
    expect(api.generateDomainAnalysis).not.toHaveBeenCalled();
    expect(api.generateOccupationAnalysis).not.toHaveBeenCalled();
    expect(api.generateSpecializationAnalysis).not.toHaveBeenCalled();

    // Domain selector and domain nodes remain strictly locked
    const domainSelect = document.getElementById("domain-select") as HTMLSelectElement;
    expect(domainSelect).toBeDisabled();
    expect(screen.getByTestId("career-node-domain-se")).toHaveAttribute("data-node-status", "locked");
  });

  it("3. Handles transcript extraction failure cleanly without fabricating scores", async () => {
    const user = userEvent.setup();
    const api = createMockCareerApi({
      analyzeAcademicProfile: vi
        .fn()
        .mockRejectedValue(
          new CareerApiError(
            "Không thể trích xuất dữ liệu từ bảng điểm này.",
            "TRANSCRIPT_EXTRACTION_FAILED",
            422,
          ),
        ),
    });
    setCareerApiClient(api);

    renderCareerPage();
    await uploadAndAnalyzeSamplePdf(user);

    expect(await screen.findByText(/Không thể trích xuất dữ liệu từ bảng điểm này/i)).toBeInTheDocument();
    expect(screen.getByTestId("career-node-bachelor-root")).toHaveAttribute("data-node-status", "error");
    expect(api.generateDomainAnalysis).not.toHaveBeenCalled();
  });

  it("4–7. Progressively generates Domain -> Occupation -> Specialization and reuses cached results without re-calling AI", async () => {
    const user = userEvent.setup();
    const api = createMockCareerApi();
    setCareerApiClient(api);

    renderCareerPage();
    await uploadAndAnalyzeSamplePdf(user);
    await screen.findByText(/32\/52 môn/i);

    // Level 2: Select Domain -> triggers lazy domain generation
    fireEvent.click(screen.getByTestId("career-node-domain-se"));
    await waitFor(() => {
      expect(api.generateDomainAnalysis).toHaveBeenCalledWith(
        expect.objectContaining({
          academic_profile_id: "prof-user-1",
          domain_id: "domain-se",
        }),
        expect.any(Object),
      );
    });
    expect(await screen.findByText("Fit: 84%")).toBeInTheDocument();
    expect(screen.getByTestId("career-node-occ-backend")).toHaveAttribute("data-node-status", "idle");

    // Level 3: Select Occupation -> triggers lazy occupation generation
    fireEvent.click(screen.getByTestId("career-node-occ-backend"));
    await waitFor(() => {
      expect(api.generateOccupationAnalysis).toHaveBeenCalledTimes(1);
    });
    await waitFor(() => {
      expect(screen.getByTestId("career-node-occ-backend")).toHaveAttribute("data-node-status", "completed");
    });
    expect(screen.getByTestId("career-node-spec-python-backend")).toHaveAttribute("data-node-status", "idle");

    // Level 4: Select Specialization -> triggers lazy specialization generation
    fireEvent.click(screen.getByTestId("career-node-spec-python-backend"));
    await waitFor(() => {
      expect(api.generateSpecializationAnalysis).toHaveBeenCalledTimes(1);
    });
    await waitFor(() => {
      expect(screen.getByTestId("career-node-spec-python-backend")).toHaveAttribute("data-node-status", "completed");
    });

    // Re-selecting already analyzed Domain / Occupation / Specialization must NOT re-call AI (cache hit!)
    fireEvent.click(screen.getByTestId("career-node-occ-backend"));
    fireEvent.click(screen.getByTestId("career-node-spec-python-backend"));
    expect(api.generateOccupationAnalysis).toHaveBeenCalledTimes(1);
    expect(api.generateSpecializationAnalysis).toHaveBeenCalledTimes(1);
  });

  it("8. Isolates node failure and allows per-node retry without affecting other completed nodes", async () => {
    const user = userEvent.setup();
    const generateOccMock = vi
      .fn()
      .mockRejectedValueOnce(new CareerApiError("AI timeout", "AI_TIMEOUT", 504))
      .mockResolvedValueOnce({
        status: "completed",
        academic_profile_id: "prof-user-1",
        domain_id: "domain-se",
        occupations: [COMPLETED_BACKEND_OCC],
      });

    const api = createMockCareerApi({ generateOccupationAnalysis: generateOccMock });
    setCareerApiClient(api);

    renderCareerPage();
    await uploadAndAnalyzeSamplePdf(user);
    await screen.findByText(/32\/52 môn/i);

    // Analyze Domain first (succeeds)
    fireEvent.click(screen.getByTestId("career-node-domain-se"));
    await screen.findByText("Fit: 84%");

    // First click on Occupation fails
    fireEvent.click(screen.getByTestId("career-node-occ-backend"));
    await waitFor(() => {
      expect(screen.getByTestId("career-node-occ-backend")).toHaveAttribute("data-node-status", "error");
    });

    // Domain node stays unaffected (`completed`)
    expect(screen.getByTestId("career-node-domain-se")).toHaveAttribute("data-node-status", "completed");

    // Clicking the failed Occupation node retries it and succeeds
    fireEvent.click(screen.getByTestId("career-node-occ-backend"));
    await waitFor(() => {
      expect(generateOccMock).toHaveBeenCalledTimes(2);
      expect(screen.getByTestId("career-node-occ-backend")).toHaveAttribute("data-node-status", "completed");
    });
  });

  it("9. Strictly isolates academic profiles between two different users on the same browser", async () => {
    const user = userEvent.setup();
    const apiUser1 = createMockCareerApi();
    setCareerApiClient(apiUser1);

    // User 1 analyzes their transcript
    const { unmount } = renderCareerPage();
    await uploadAndAnalyzeSamplePdf(user);
    expect(await screen.findByText(/32\/52 môn/i)).toBeInTheDocument();
    unmount();

    // Switch to User 2 (no profile yet)
    mockAuth = {
      user: { id: "user-2", email: "sv2@pduni.edu.vn", display_name: "Sinh Viên 2", role: "student" },
      isAuthenticated: true,
      isAdmin: false,
      isLoading: false,
      logout: vi.fn().mockResolvedValue(undefined),
    };
    const apiUser2 = createMockCareerApi({
      getLatestProfile: vi.fn().mockResolvedValue({ profile: null, cached_domains: [] }),
    });
    setCareerApiClient(apiUser2);

    renderCareerPage();

    // User 2 must NEVER see User 1's 32/52 progress or GPA
    expect(screen.queryByText(/32\/52 môn/i)).not.toBeInTheDocument();
    expect(screen.getByTestId("career-node-bachelor-root")).toHaveAttribute("data-node-status", "idle");
  });
});
