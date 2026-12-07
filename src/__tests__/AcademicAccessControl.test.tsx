import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { AdminRoute } from "../components/auth/AdminRoute";
import { AcademicDashboardPage } from "../pages/AcademicDashboardPage";
import { AdminAcademicPage } from "../pages/admin/AdminAcademicPage";

const mockUseAuth = vi.fn();

vi.mock("../contexts/AuthContext", () => ({
  useAuth: () => mockUseAuth(),
}));

vi.mock("../api/academic.api", () => ({
  academicApi: {
    getProfile: vi.fn().mockResolvedValue({
      id: "1",
      student_email: "sv.001@pduni.edu.vn",
      student_code: null,
      faculty: null,
      major_code: "7480201",
      cohort: null,
      curriculum_version_id: null,
      active_transcript_id: null,
      latest_assessment_id: null,
      last_transcript_status: null,
      updated_at: new Date().toISOString(),
    }),
    listNotifications: vi.fn().mockResolvedValue([]),
    listAvailableFiles: vi.fn().mockResolvedValue([]),
    getAssessment: vi.fn().mockRejectedValue(new Error("not found")),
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
    listAdminStudents: vi.fn().mockResolvedValue({ items: [], total: 0 }),
    listAdminCurriculumVersions: vi.fn().mockResolvedValue({ items: [], total: 0 }),
  },
}));

describe("Academic Access Control (RBAC)", () => {
  it("blocks student direct navigation to /admin/academic and redirects to /chat", () => {
    mockUseAuth.mockReturnValue({
      user: { id: "1", role: "student", email: "nam.2023001@pduni.edu.vn", display_name: "Nam", state: "active" },
      isAuthenticated: true,
      isAdmin: false,
      isLoading: false,
    });

    render(
      <MemoryRouter initialEntries={["/admin/academic"]}>
        <Routes>
          <Route path="/chat" element={<div>Redirected Chat</div>} />
          <Route element={<AdminRoute />}>
            <Route path="/admin/academic" element={<AdminAcademicPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText("Redirected Chat")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /Phân tích đào tạo/i })).not.toBeInTheDocument();
  });

  it("blocks ordinary teacher (@phuongdong.edu.vn) from /admin/academic", () => {
    mockUseAuth.mockReturnValue({
      user: { id: "2", role: "teacher", email: "giangvien.a@phuongdong.edu.vn", display_name: "GV A", state: "active" },
      isAuthenticated: true,
      isAdmin: false,
      isLoading: false,
    });

    render(
      <MemoryRouter initialEntries={["/admin/academic"]}>
        <Routes>
          <Route path="/chat" element={<div>Redirected Chat</div>} />
          <Route element={<AdminRoute />}>
            <Route path="/admin/academic" element={<AdminAcademicPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText("Redirected Chat")).toBeInTheDocument();
  });

  it("allows authorized admin to open /admin/academic", async () => {
    mockUseAuth.mockReturnValue({
      user: { id: "3", role: "admin", email: "admin.it@phuongdong.edu.vn", display_name: "Admin", state: "active" },
      isAuthenticated: true,
      isAdmin: true,
      isLoading: false,
    });

    render(
      <MemoryRouter initialEntries={["/admin/academic"]}>
        <Routes>
          <Route element={<AdminRoute />}>
            <Route path="/admin/academic" element={<AdminAcademicPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByRole("heading", { name: /Phân tích đào tạo/i })).toBeInTheDocument();
    // Unsupported backend metrics must show explicit empty states, never fabricated numbers
    expect(screen.getAllByText(/Chưa có dữ liệu từ hệ thống/i).length).toBeGreaterThan(0);
    // Empty faculty/major/cohort arrays must show "Chưa có thông tin"
    expect(screen.getAllByText(/Chưa có thông tin/i).length).toBeGreaterThan(0);
  });

  it("denies ordinary teacher access to student /academic dashboard", () => {
    mockUseAuth.mockReturnValue({
      user: { id: "2", role: "teacher", email: "giangvien.a@phuongdong.edu.vn", display_name: "GV A", state: "active" },
      isAuthenticated: true,
      isAdmin: false,
      isLoading: false,
    });

    render(
      <MemoryRouter initialEntries={["/academic"]}>
        <AcademicDashboardPage />
      </MemoryRouter>
    );

    expect(screen.getByText(/Không có quyền truy cập bảng điều khiển sinh viên/i)).toBeInTheDocument();
  });
});
