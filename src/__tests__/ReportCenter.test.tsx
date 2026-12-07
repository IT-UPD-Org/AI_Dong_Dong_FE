import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../api/client";
import { NOTIFICATION_CATEGORIES } from "../components/reports/notificationConfig";
import { AppShell } from "../components/layout/AppShell";
import { AdminAcademicPage } from "../pages/admin/AdminAcademicPage";

const { mockUseAuth, mockReportsApi, mockAcademicApi } = vi.hoisted(() => ({
  mockUseAuth: vi.fn(),
  mockReportsApi: {
    getMyPermissions: vi.fn(),
    listCategories: vi.fn(),
    listReports: vi.fn(),
    getReportDetail: vi.fn(),
    createReport: vi.fn(),
    transition: vi.fn(),
    generateAISummary: vi.fn(),
    exportReport: vi.fn(),
  },
  mockAcademicApi: {
    getAdminOverview: vi.fn(),
    listAdminStudents: vi.fn(),
    listAdminCurriculumVersions: vi.fn(),
  },
}));

vi.mock("../contexts/AuthContext", () => ({
  useAuth: () => mockUseAuth(),
}));

vi.mock("../contexts/LanguageContext", () => ({
  useLanguage: () => ({
    t: (k: string) => k,
    language: "vi",
    setLanguage: vi.fn(),
  }),
}));

vi.mock("../api/chat.api", () => ({
  chatApi: {
    getConversations: vi.fn().mockResolvedValue({ items: [] }),
    getConversation: vi.fn(),
    patchTitle: vi.fn(),
  },
}));

vi.mock("../components/layout/DocumentProcessingNotifications", () => ({
  DocumentProcessingNotifications: () => null,
}));

vi.mock("../lib/deleteChat", () => ({
  useDeleteChat: () => ({ requestDelete: vi.fn(), dialog: null }),
}));

vi.mock("../api/reports.api", () => ({
  reportsApi: mockReportsApi,
}));

vi.mock("../api/academic.api", () => ({
  academicApi: mockAcademicApi,
}));

const SAMPLE_REPORTS = [
  {
    id: "rep-1",
    report_definition_id: null,
    category_id: "student_affairs",
    title: "Thông báo tổng hợp điểm rèn luyện HK1",
    reporting_period: "HK1-2026",
    organizational_unit: "Phòng Công tác Sinh viên",
    created_by: "u-1",
    created_by_name: "Nguyễn Văn A",
    summary: "Hoàn thành 92% đánh giá điểm rèn luyện toàn trường.",
    data_origin: "user_created",
    status: "published",
    submitted_at: "2026-12-01T08:00:00Z",
    approved_at: "2026-12-02T08:00:00Z",
    published_at: "2026-12-03T08:00:00Z",
    created_at: "2026-12-01T08:00:00Z",
    updated_at: "2026-12-03T08:00:00Z",
  },
  {
    id: "rep-2",
    report_definition_id: null,
    category_id: "training_analytics",
    title: "Báo cáo phân tích đào tạo ngành CNTT",
    reporting_period: "HK1-2026",
    organizational_unit: "Khoa Công nghệ Thông tin",
    created_by: "u-2",
    created_by_name: "Trần Thị B",
    summary: "Đánh giá tỷ lệ đạt học phần và tiến độ tín chỉ khóa K2023.",
    data_origin: "verified_service",
    status: "under_review",
    submitted_at: "2026-12-02T08:00:00Z",
    approved_at: null,
    published_at: null,
    created_at: "2026-12-02T08:00:00Z",
    updated_at: "2026-12-04T08:00:00Z",
  },
  {
    id: "rep-3",
    report_definition_id: null,
    category_id: "upcoming_events",
    title: "Ngày hội Việc làm CNTT 2026",
    reporting_period: "2026-12-20",
    organizational_unit: "Ban Tổ chức Sự kiện",
    created_by: "u-3",
    created_by_name: "Lê Văn C",
    summary: "Chuẩn bị gian hàng doanh nghiệp và kịch bản khai mạc.",
    data_origin: "user_created",
    status: "submitted",
    submitted_at: "2026-12-05T08:00:00Z",
    approved_at: null,
    published_at: null,
    created_at: "2026-12-05T08:00:00Z",
    updated_at: "2026-12-06T08:00:00Z",
  },
  {
    id: "rep-exec-removed",
    report_definition_id: null,
    category_id: "executive_summary",
    title: "Báo cáo tổng hợp điều hành cần ẩn",
    reporting_period: "HK1-2026",
    organizational_unit: "Ban Giám hiệu",
    created_by: "u-4",
    created_by_name: "Admin",
    summary: "Bản ghi này không được phép hiển thị.",
    data_origin: "user_created",
    status: "published",
    submitted_at: null,
    approved_at: null,
    published_at: null,
    created_at: "2026-12-06T08:00:00Z",
    updated_at: "2026-12-06T08:00:00Z",
  },
];

describe("Notification Center inside Phân tích đào tạo", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();

    mockUseAuth.mockReturnValue({
      user: {
        id: "admin-1",
        role: "admin",
        email: "admin@phuongdong.edu.vn",
        display_name: "Quản trị viên",
        state: "active",
      },
      isAuthenticated: true,
      isAdmin: true,
      isLoading: false,
      logout: vi.fn(),
    });

    mockAcademicApi.getAdminOverview.mockResolvedValue({
      total_students: 10,
      students_uploaded: 4,
      students_not_uploaded: 6,
      transcripts_processing: 0,
      transcripts_needs_review: 0,
      students_completed_assessment: 3,
      transcripts_failed: 0,
      upload_rate_percent: 40,
      non_upload_rate_percent: 60,
      processing_rate_percent: 0,
      assessment_completion_rate_percent: 30,
      by_major: [],
      by_faculty: [],
      by_cohort: [],
    });
    mockAcademicApi.listAdminStudents.mockResolvedValue({ items: [], total: 0 });
    mockAcademicApi.listAdminCurriculumVersions.mockResolvedValue({ items: [], total: 0 });

    mockReportsApi.getMyPermissions.mockResolvedValue({
      role: "admin",
      organizational_unit: "Ban Giám hiệu",
      unit_type: "office",
      position: "Quản trị viên",
      data_scope: "university",
      allowed_categories: NOTIFICATION_CATEGORIES.map((c) => c.id),
      actions: ["view", "create", "edit", "submit", "approve", "export", "manage"],
      can_approve: true,
    });
    mockReportsApi.listCategories.mockResolvedValue([]);
    mockReportsApi.listReports.mockResolvedValue({
      items: SAMPLE_REPORTS,
      total: SAMPLE_REPORTS.length,
      page: 1,
      limit: 100,
    });
    mockReportsApi.getReportDetail.mockResolvedValue({
      ...SAMPLE_REPORTS[0],
      assigned_to: null,
      report_data: { conduct_score_completion_rate: "92%" },
      ai_assisted_summary: null,
      workflow_history: [],
      reviewed_at: null,
      archived_at: null,
    });
  });

  it("removes standalone 'Trung tâm Báo cáo' from AppShell sidebar", async () => {
    render(
      <MemoryRouter initialEntries={["/admin/academic"]}>
        <AppShell />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.queryByText(/Trung tâm Báo cáo/i)).not.toBeInTheDocument();
    });
  });

  it("preserves 4 existing primary tabs and adds 5th tab 'Thông báo' with 4 subnav sections", async () => {
    render(
      <MemoryRouter initialEntries={["/admin/academic"]}>
        <AdminAcademicPage />
      </MemoryRouter>,
    );

    expect(await screen.findByRole("button", { name: "Phân tích tổng quan" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sinh viên & Khuyến nghị" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Quản lý CTĐT" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Đánh giá học vụ" })).toBeInTheDocument();
    const notificationsTab = screen.getByRole("button", { name: "Thông báo" });
    expect(notificationsTab).toBeInTheDocument();

    fireEvent.click(notificationsTab);

    const subnav = await screen.findByRole("navigation", { name: "Phân mục thông báo" });
    expect(within(subnav).getByRole("button", { name: /Tổng quan/i })).toBeInTheDocument();
    expect(within(subnav).getByRole("button", { name: /Phòng Ban/i })).toBeInTheDocument();
    expect(within(subnav).getByRole("button", { name: /Khoa Ngành/i })).toBeInTheDocument();
    expect(within(subnav).getByRole("button", { name: /Sự Kiện/i })).toBeInTheDocument();
  });

  it("renders unified 4-column card grid in Tổng quan and excludes Executive Summary", async () => {
    render(
      <MemoryRouter initialEntries={["/admin/academic?tab=notifications"]}>
        <AdminAcademicPage />
      </MemoryRouter>,
    );

    const grid = await screen.findByTestId("notification-card-grid");
    expect(grid.className).toContain("grid-cols-1");
    expect(grid.className).toContain("md:grid-cols-2");
    expect(grid.className).toContain("xl:grid-cols-4");

    expect(screen.getByText("Thông báo tổng hợp điểm rèn luyện HK1")).toBeInTheDocument();
    expect(screen.getByText("Báo cáo phân tích đào tạo ngành CNTT")).toBeInTheDocument();
    expect(screen.getByText("Ngày hội Việc làm CNTT 2026")).toBeInTheDocument();

    // Executive Summary must never appear
    expect(screen.queryByText(/Báo cáo tổng hợp điều hành/i)).not.toBeInTheDocument();
    expect(NOTIFICATION_CATEGORIES).toHaveLength(9);
  });

  it("organizes exactly 5 Phòng Ban, 2 Khoa Ngành, and 2 Sự Kiện categories and preserves 6-pillar Training Intelligence", async () => {
    render(
      <MemoryRouter initialEntries={["/admin/academic?tab=notifications"]}>
        <AdminAcademicPage />
      </MemoryRouter>,
    );

    await screen.findByTestId("notification-card-grid");

    // Phòng Ban (5)
    fireEvent.click(screen.getByRole("button", { name: /Phòng Ban/i }));
    expect(screen.getByText("Báo cáo công tác sinh viên")).toBeInTheDocument();
    expect(screen.getByText("Báo cáo công tác khảo thí")).toBeInTheDocument();
    expect(screen.getByText("Báo cáo công tác nghiên cứu khoa học")).toBeInTheDocument();
    expect(screen.getByText("Báo cáo nghiệp vụ phòng")).toBeInTheDocument();
    expect(screen.getByText("Báo cáo tiến độ công việc chung")).toBeInTheDocument();

    // Khoa Ngành (2) + drill into Training Analytics
    fireEvent.click(screen.getByRole("button", { name: /Khoa Ngành/i }));
    expect(screen.getByText("Báo cáo nghiệp vụ khoa")).toBeInTheDocument();
    const trainingCard = screen.getByText("Báo cáo phân tích đào tạo");
    expect(trainingCard).toBeInTheDocument();

    fireEvent.click(trainingCard);
    expect(await screen.findByText(/6 Trụ cột Phân tích Đào tạo/i)).toBeInTheDocument();
    expect(screen.getByText("Dự báo tốt nghiệp & tồn đọng học phần")).toBeInTheDocument();

    // Sự Kiện (2)
    fireEvent.click(screen.getByRole("button", { name: /Sự Kiện/i }));
    expect(screen.getByText("Báo cáo công tác sự kiện")).toBeInTheDocument();
    expect(screen.getByText("Báo cáo sự kiện sắp diễn ra")).toBeInTheDocument();
  });

  it("opens detail dialog on card click and shows honest 404 state without fake records", async () => {
    const { unmount } = render(
      <MemoryRouter initialEntries={["/admin/academic?tab=notifications"]}>
        <AdminAcademicPage />
      </MemoryRouter>,
    );

    const detailButtons = await screen.findAllByRole("button", { name: /Xem chi tiết/i });
    fireEvent.click(detailButtons[0]);

    expect(await screen.findByText("Dữ liệu báo cáo có cấu trúc")).toBeInTheDocument();
    unmount();

    // Verify 404 handling
    mockReportsApi.listReports.mockRejectedValueOnce(new ApiError("Not Found", 404));
    render(
      <MemoryRouter initialEntries={["/admin/academic?tab=notifications"]}>
        <AdminAcademicPage />
      </MemoryRouter>,
    );

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toMatch(/404 Not Found/i);
    expect(screen.queryByTestId("notification-card-grid")).not.toBeInTheDocument();
  });
});
