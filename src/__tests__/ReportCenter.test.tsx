import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ReportCenterPage } from "../pages/ReportCenterPage";
import type { ReportCategory } from "../api/reports.api";

const { mockUseAuth, mockListReports, mockCreateReport, mockGetReportDetail, mockTransition, TEN_CATEGORIES } =
  vi.hoisted(() => {
    const categories: ReportCategory[] = [
      { id: "student_affairs", name: "Báo cáo công tác sinh viên", short_name: "Công tác sinh viên", description: "CTS", icon: "users", display_order: 1, required_permissions: ["view"], responsible_unit: "Phòng CTSV", available_templates: ["Mẫu CTSV"], implementation_status: "active", data_origin: "user_created", sensitive: false, accessible: true },
      { id: "examination", name: "Báo cáo công tác khảo thí", short_name: "Công tác khảo thí", description: "KT", icon: "clipboard-check", display_order: 2, required_permissions: ["view"], responsible_unit: "Phòng KT", available_templates: [], implementation_status: "active", data_origin: "user_created", sensitive: true, accessible: true },
      { id: "events", name: "Báo cáo công tác sự kiện", short_name: "Công tác sự kiện", description: "SK", icon: "calendar-check", display_order: 3, required_permissions: ["view"], responsible_unit: "Phòng TT", available_templates: [], implementation_status: "active", data_origin: "user_created", sensitive: false, accessible: true },
      { id: "scientific_research", name: "Báo cáo công tác nghiên cứu khoa học", short_name: "Nghiên cứu khoa học", description: "NCKH", icon: "flask-conical", display_order: 4, required_permissions: ["view"], responsible_unit: "Phòng QLKH", available_templates: [], implementation_status: "active", data_origin: "user_created", sensitive: false, accessible: true },
      { id: "office_operations", name: "Báo cáo nghiệp vụ phòng", short_name: "Nghiệp vụ phòng", description: "NVP", icon: "building-2", display_order: 5, required_permissions: ["view"], responsible_unit: "Phòng chức năng", available_templates: [], implementation_status: "active", data_origin: "user_created", sensitive: false, accessible: true },
      { id: "faculty_operations", name: "Báo cáo nghiệp vụ khoa", short_name: "Nghiệp vụ khoa", description: "NVK", icon: "school", display_order: 6, required_permissions: ["view"], responsible_unit: "Khoa", available_templates: [], implementation_status: "active", data_origin: "user_created", sensitive: false, accessible: true },
      { id: "upcoming_events", name: "Báo cáo sự kiện sắp diễn ra", short_name: "Sự kiện sắp diễn ra", description: "SKS", icon: "calendar-clock", display_order: 7, required_permissions: ["view"], responsible_unit: "Văn phòng", available_templates: [], implementation_status: "active", data_origin: "user_created", sensitive: false, accessible: true },
      { id: "work_progress", name: "Báo cáo tiến độ công việc", short_name: "Tiến độ công việc", description: "TDCV", icon: "list-checks", display_order: 8, required_permissions: ["view"], responsible_unit: "Ban ĐH", available_templates: [], implementation_status: "active", data_origin: "user_created", sensitive: false, accessible: true },
      { id: "training_analytics", name: "Báo cáo phân tích đào tạo", short_name: "Phân tích đào tạo", description: "PTĐT", icon: "graduation-cap", display_order: 9, required_permissions: ["view"], responsible_unit: "Phòng ĐT", available_templates: [], implementation_status: "active", data_origin: "verified_service", sensitive: true, accessible: true },
      { id: "executive_summary", name: "Báo cáo tổng hợp điều hành", short_name: "Tổng hợp điều hành", description: "THĐH", icon: "layout-dashboard", display_order: 10, required_permissions: ["view"], responsible_unit: "BGH", available_templates: [], implementation_status: "active", data_origin: "verified_service", sensitive: true, accessible: true },
    ];
    return {
      mockUseAuth: vi.fn(),
      mockListReports: vi.fn(),
      mockCreateReport: vi.fn(),
      mockGetReportDetail: vi.fn(),
      mockTransition: vi.fn(),
      TEN_CATEGORIES: categories,
    };
  });

vi.mock("../contexts/AuthContext", () => ({
  useAuth: () => mockUseAuth(),
}));

vi.mock("../api/reports.api", () => ({
  reportsApi: {
    getMyPermissions: vi.fn().mockResolvedValue({
      role: "admin",
      organizational_unit: "Toàn trường",
      unit_type: "university",
      position: "admin",
      data_scope: "university",
      allowed_categories: TEN_CATEGORIES.map((c) => c.id),
      actions: ["view", "create", "edit", "submit", "approve", "export", "manage"],
      can_approve: true,
    }),
    listCategories: vi.fn().mockResolvedValue(TEN_CATEGORIES),
    getAnalyticsOverview: vi.fn().mockResolvedValue({
      total_reports: 2,
      draft_count: 1,
      submitted_count: 1,
      under_review_count: 0,
      revision_required_count: 0,
      approved_count: 0,
      published_count: 0,
      archived_count: 0,
      data_origin: "verified_service",
    }),
    getAnalyticsByCategory: vi.fn().mockResolvedValue([]),
    getAnalyticsByUnit: vi.fn().mockResolvedValue([]),
    listReports: (...args: unknown[]) => mockListReports(...args),
    createReport: (...args: unknown[]) => mockCreateReport(...args),
    getReportDetail: (...args: unknown[]) => mockGetReportDetail(...args),
    transition: (...args: unknown[]) => mockTransition(...args),
    exportReport: vi.fn(),
    deleteReport: vi.fn(),
  },
}));

describe("ReportCenterPage (10 Tabs & RBAC)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockListReports.mockResolvedValue({ items: [], total: 0 });
  });

  it("blocks student accounts from accessing Reporting Center", () => {
    mockUseAuth.mockReturnValue({
      user: { id: "10", role: "student", email: "sv.001@pduni.edu.vn", display_name: "SV", state: "active" },
      isAuthenticated: true,
      isAdmin: false,
      isLoading: false,
    });

    render(
      <MemoryRouter initialEntries={["/reports"]}>
        <ReportCenterPage />
      </MemoryRouter>
    );

    expect(screen.getByText(/403 — Không có quyền truy cập Trung tâm Báo cáo/i)).toBeInTheDocument();
  });

  it("renders all 10 report category tabs and switches to Tab 9 Training Intelligence", async () => {
    mockUseAuth.mockReturnValue({
      user: { id: "1", role: "admin", email: "admin@phuongdong.edu.vn", display_name: "Admin", state: "active" },
      isAuthenticated: true,
      isAdmin: true,
      isLoading: false,
    });

    render(
      <MemoryRouter initialEntries={["/reports"]}>
        <ReportCenterPage />
      </MemoryRouter>
    );

    const tabs = await screen.findAllByRole("tab");
    expect(tabs).toHaveLength(10);

    fireEvent.click(screen.getByRole("tab", { name: /Phân tích đào tạo/i }));
    expect(await screen.findByText("Course Performance")).toBeInTheDocument();
    expect(screen.getByText("Cohort & Class Analytics")).toBeInTheDocument();
    expect(screen.getByText("Curriculum Effectiveness")).toBeInTheDocument();
  });

  it("opens Create Report dialog and submits new draft report", async () => {
    mockUseAuth.mockReturnValue({
      user: { id: "1", role: "admin", email: "admin@phuongdong.edu.vn", display_name: "Admin", state: "active" },
      isAuthenticated: true,
      isAdmin: true,
      isLoading: false,
    });

    mockCreateReport.mockResolvedValue({
      id: "999",
      report_definition_id: null,
      category_id: "student_affairs",
      title: "Báo cáo ĐRL HK1",
      reporting_period: "HK1-2026",
      organizational_unit: "Phòng CTSV",
      created_by: "1",
      created_by_name: "Admin",
      assigned_to: null,
      summary: "Tóm tắt",
      data_origin: "user_created",
      status: "draft",
      report_data: {},
      ai_assisted_summary: null,
      workflow_history: [],
      submitted_at: null,
      reviewed_at: null,
      approved_at: null,
      published_at: null,
      archived_at: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    render(
      <MemoryRouter initialEntries={["/reports"]}>
        <ReportCenterPage />
      </MemoryRouter>
    );

    const createBtn = await screen.findByRole("button", { name: /Tạo báo cáo mới/i });
    fireEvent.click(createBtn);

    const titleInput = screen.getByPlaceholderText(/vd: Mẫu CTSV/i);
    fireEvent.change(titleInput, { target: { value: "Báo cáo ĐRL HK1" } });
    fireEvent.click(screen.getByRole("button", { name: /Lưu bản nháp/i }));

    expect(mockCreateReport).toHaveBeenCalledTimes(1);
    expect(await screen.findByText("Báo cáo ĐRL HK1")).toBeInTheDocument();
  });
});
