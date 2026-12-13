import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AcademicAnalyticsPage } from "../pages/admin/academic/AcademicAnalyticsPage";
import {
  StudentManagementWorkspace,
  type StudentManagementServices,
} from "../components/academic-analytics/StudentManagementWorkspace";
import { teacherService } from "../services/teacher.service";
import type {
  ConversationAnalysisResponse,
  NarrativeAnalysisResponse,
} from "../types/academic-analytics";

const mockUseAuth = vi.fn();

vi.mock("../contexts/AuthContext", () => ({
  useAuth: () => mockUseAuth(),
}));

vi.mock("../api/academic.api", () => ({
  academicApi: {
    getAdminOverview: vi.fn().mockResolvedValue({
      total_students: 10,
      students_uploaded: 4,
      students_not_uploaded: 6,
      transcripts_processing: 0,
      transcripts_needs_review: 1,
      students_completed_assessment: 3,
      transcripts_failed: 0,
      upload_rate_percent: 40,
      non_upload_rate_percent: 60,
      processing_rate_percent: 0,
      assessment_completion_rate_percent: 30,
      by_major: [],
      by_faculty: [],
      by_cohort: [],
    }),
    listAdminCurriculumVersions: vi.fn().mockResolvedValue({ items: [], total: 0 }),
  },
}));

beforeEach(() => {
  mockUseAuth.mockReturnValue({
    user: {
      id: "u-gv-001",
      email: "dung.nm@phuongdong.edu.vn",
      display_name: "Nguyễn Mạnh Dũng",
      role: "admin",
      state: "active",
    },
    isAuthenticated: true,
    isAdmin: true,
    isLoading: false,
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("TeacherService — Config Class Assignment & Auth Name Priority", () => {
  it("reads assigned classes from teacher-classes.json and prioritizes logged-in display_name", async () => {
    const profile = await teacherService.resolveCurrentTeacher({
      id: "u-1",
      email: "dung.nm@phuongdong.edu.vn",
      display_name: "TS. Nguyễn Mạnh Dũng",
      role: "teacher",
    });

    expect(profile.teacher_id).toBe("GV001");
    expect(profile.display_name).toBe("TS. Nguyễn Mạnh Dũng");
    expect(profile.classes.map((c) => c.class_id)).toEqual([
      "7254801B01",
      "7254801B02",
    ]);
  });
});

describe("Quản lý Sinh viên — Zero Mock Data Default & 2/6 + 4/6 Layout", () => {
  it("renders 2/6 & 4/6 layout, keeps teacher-classes.json selector, shows Not Connected / Empty states with ZERO mock data", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/admin/academic?tab=students"]}>
        <Routes>
          <Route path="/admin/academic" element={<AcademicAnalyticsPage />} />
        </Routes>
      </MemoryRouter>,
    );

    // Tab label renamed; sibling tabs preserved
    expect(screen.getByRole("button", { name: "Quản lý Sinh viên" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Sinh viên & Khuyến nghị" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Phân tích tổng quan" })).toBeInTheDocument();

    // 2/6 left & 4/6 right desktop grid
    const grid = await screen.findByTestId("student-management-grid");
    expect(grid.className).toContain("lg:grid-cols-6");
    expect(grid.children[0].className).toContain("lg:col-span-2");
    expect(grid.children[1].className).toContain("lg:col-span-4");

    // Left panel: zero mock students; clean not_connected empty state
    expect(await screen.findByText("Chưa có dữ liệu sinh viên")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Thông tin sinh viên sẽ được đồng bộ từ hệ thống quản lý đào tạo của Nhà trường.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText("Nguyễn Văn An")).not.toBeInTheDocument();
    expect(screen.queryByText(/5254801001/)).not.toBeInTheDocument();

    // Class selector loaded from teacher-classes.json
    const selector = screen.getByLabelText("Lớp đang quản lý") as HTMLSelectElement;
    expect(selector.value).toBe("7254801B01");
    expect(within(selector).getByRole("option", { name: "7254801B02" })).toBeInTheDocument();

    // Right panel heading & exclusive dual modes
    expect(
      screen.getByRole("heading", { name: "Phân tích học tập & vấn đề sinh viên" }),
    ).toBeInTheDocument();
    const convTab = screen.getByRole("tab", { name: "Phân tích hội thoại" });
    const narrativeTab = screen.getByRole("tab", { name: "Phân tích bằng lời" });
    expect(convTab).toHaveAttribute("aria-selected", "true");
    expect(narrativeTab).toHaveAttribute("aria-selected", "false");

    // Mode A idle state -> clicking action reports Not Connected (never fabricates fake issues)
    expect(screen.getByText("Chưa có bản phân tích nào.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Phân tích hội thoại" }));
    expect(
      await screen.findByText("Chưa kết nối API phân tích hội thoại"),
    ).toBeInTheDocument();

    // Switch to Mode B -> clicking action reports Not Connected (never fabricates fake report)
    await user.click(narrativeTab);
    expect(narrativeTab).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByText("Chưa kết nối API phân tích hội thoại")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Tạo bản phân tích" }));
    expect(
      await screen.findByText("Chưa kết nối API phân tích bằng lời"),
    ).toBeInTheDocument();
  });
});

describe("Quản lý Sinh viên — Dual-Mode AI Analytics & Lifecycle States (Injected API Contracts)", () => {
  it("renders Mode A Issue Cards and Mode B Narrative Report exclusively when Backend returns data", async () => {
    const user = userEvent.setup();

    const sampleConvResponse: ConversationAnalysisResponse = {
      analysis_id: "anl_1",
      class_id: "7254801B01",
      period: { type: "week", start_date: "2026-12-07", end_date: "2026-12-13" },
      generated_at: "2026-12-13T16:30:00Z",
      total_students: 2,
      students_with_conversations: 2,
      total_conversations: 3,
      total_issues: 1,
      issues: [
        {
          issue_id: "ISSUE_001",
          title: "Đăng ký học phần",
          summary: "Sinh viên hỏi về điều kiện tiên quyết và trùng lịch ca thực hành.",
          detailed_analysis: "Tập trung chủ yếu vào nhóm môn chuyên ngành HK2.",
          student_count: 2,
          resolved_count: 1,
          unresolved_count: 1,
          status: "attention_required",
          students: [
            {
              student_id: "S_01",
              student_code: "2201020001",
              full_name: "Trần Minh Quân",
              resolution_status: "unresolved",
              conversation_ids: ["CHAT_101"],
            },
            {
              student_id: "S_02",
              student_code: "2201020002",
              full_name: "Phạm Lan Hương",
              resolution_status: "resolved",
              conversation_ids: ["CHAT_102"],
            },
          ],
        },
      ],
    };

    const sampleNarrativeResponse: NarrativeAnalysisResponse = {
      report_id: "rpt_1",
      class_id: "7254801B01",
      class_name: "7254801B01",
      period: { type: "week", start_date: "2026-12-07", end_date: "2026-12-13" },
      generated_at: "2026-12-13T16:35:00Z",
      title: "Tổng hợp tình hình lớp 7254801B01",
      narrative_text: "Tổng quan tình hình lớp trong tuần.",
      sections: [
        {
          key: "overview",
          heading: "Tổng quan tình hình",
          content: "Sinh viên tập trung hỏi về kế hoạch đăng ký học phần học kỳ tới.",
        },
        {
          key: "recommendations",
          heading: "Đề xuất hướng hỗ trợ cho giảng viên",
          content: "GVCN nên gửi thông báo lịch đăng ký và điều kiện tiên quyết.",
          highlights: ["Rà soát danh sách sinh viên trùng lịch thực hành."],
        },
      ],
      metadata: {
        total_students: 2,
        students_with_conversations: 2,
        total_conversations: 3,
      },
    };

    const services: StudentManagementServices = {
      student: {
        listStudentsByClass: vi.fn().mockResolvedValue({
          status: "ready",
          data: {
            items: [
              {
                id: "S_01",
                student_code: "2201020001",
                full_name: "Trần Minh Quân",
                class_id: "7254801B01",
                status: "active",
                conversation_count: 2,
              },
              {
                id: "S_02",
                student_code: "2201020002",
                full_name: "Phạm Lan Hương",
                class_id: "7254801B01",
                status: "active",
                conversation_count: 1,
              },
            ],
            total: 2,
            page: 1,
            limit: 50,
          },
        }),
        getStudentDetail: vi.fn(),
      },
      analytics: {
        analyzeConversations: vi.fn().mockResolvedValue({
          status: "ready",
          data: sampleConvResponse,
        }),
        generateNarrativeReport: vi.fn().mockResolvedValue({
          status: "ready",
          data: sampleNarrativeResponse,
        }),
      },
    };

    render(<StudentManagementWorkspace services={services} />);

    // Compact left list shows Name + Student Code + chat count, WITHOUT internal Student ID clutter
    expect(await screen.findByText("Trần Minh Quân")).toBeInTheDocument();
    expect(screen.getByText("2201020001")).toBeInTheDocument();
    expect(screen.queryByText("S_01")).not.toBeInTheDocument();
    expect(screen.getByText("2 SV")).toBeInTheDocument();

    // AI must NOT auto-run
    expect(services.analytics!.analyzeConversations).not.toHaveBeenCalled();

    // Run Mode A
    await user.click(screen.getByRole("button", { name: "Phân tích hội thoại" }));
    expect(await screen.findByText("Đăng ký học phần")).toBeInTheDocument();
    expect(screen.getByText(/sinh viên đề cập/i)).toBeInTheDocument();

    // Open Issue Detail
    await user.click(screen.getByRole("button", { name: /Xem chi tiết/i }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("CHAT_101")).toBeInTheDocument();
    await user.keyboard("{Escape}");

    // Switch to Mode B -> Mode A cards disappear; Narrative Report generated on click
    await user.click(screen.getByRole("tab", { name: "Phân tích bằng lời" }));
    expect(screen.queryByText("Đăng ký học phần")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Tạo bản phân tích" }));
    expect(await screen.findByText("NHẬN ĐỊNH TÌNH HÌNH SINH VIÊN")).toBeInTheDocument();
    expect(
      screen.getByText("Sinh viên tập trung hỏi về kế hoạch đăng ký học phần học kỳ tới."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Sao chép/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Tạo lại/i })).toBeInTheDocument();
  });

  it("handles Empty and Error states cleanly without fabricating data", async () => {
    const user = userEvent.setup();
    const services: StudentManagementServices = {
      student: {
        listStudentsByClass: vi
          .fn()
          .mockRejectedValueOnce(new Error("SIS timeout"))
          .mockResolvedValueOnce({ status: "empty" }),
        getStudentDetail: vi.fn(),
      },
      analytics: {
        analyzeConversations: vi.fn().mockResolvedValue({
          status: "empty",
          message: "Chưa có dữ liệu hội thoại trong khoảng thời gian này.",
        }),
        generateNarrativeReport: vi
          .fn()
          .mockRejectedValue(new Error("AI upstream 503")),
      },
    };

    render(<StudentManagementWorkspace services={services} />);

    // Student list Error -> Retry -> Empty
    expect(await screen.findByText("SIS timeout")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByText("Chưa có dữ liệu sinh viên")).toBeInTheDocument();

    // Mode A Empty state
    await user.click(screen.getByRole("button", { name: "Phân tích hội thoại" }));
    expect(
      await screen.findByText("Chưa có dữ liệu hội thoại trong khoảng thời gian này."),
    ).toBeInTheDocument();

    // Mode B Error state with Retry button
    await user.click(screen.getByRole("tab", { name: "Phân tích bằng lời" }));
    await user.click(screen.getByRole("button", { name: "Tạo bản phân tích" }));
    expect(await screen.findByText("AI upstream 503")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Thử lại" })).toBeInTheDocument();
  });
});
