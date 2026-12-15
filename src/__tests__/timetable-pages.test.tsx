import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../api/client";
import { AdminRoute } from "../components/auth/AdminRoute";
import { TimetableLayout } from "../features/timetable/components/layout/TimetableLayout";
import { TimetableChangesPage } from "../features/timetable/pages/TimetableChangesPage";
import { TimetableClassesPage } from "../features/timetable/pages/TimetableClassesPage";
import { TimetableExamsPage } from "../features/timetable/pages/TimetableExamsPage";
import { TimetableLecturersPage } from "../features/timetable/pages/TimetableLecturersPage";
import { TimetableOverviewPage } from "../features/timetable/pages/TimetableOverviewPage";
import { TimetableRoomsPage } from "../features/timetable/pages/TimetableRoomsPage";
import { TimetableSourcesPage } from "../features/timetable/pages/TimetableSourcesPage";
import { TimetableSyncPage } from "../features/timetable/pages/TimetableSyncPage";
import type { TimetableApi } from "../features/timetable/services/timetableApi.interface";
import { setTimetableApiOverride } from "../features/timetable/services/timetableService";
import type { TimetableEntry } from "../features/timetable/types/timetable.types";
import type { TimetableCapabilitiesResponse } from "../features/timetable/types/timetable-permissions.types";

const { authState } = vi.hoisted(() => ({
  authState: {
    user: { id: "u1", email: "admin@phuongdong.edu.vn", role: "admin", display_name: "Admin" },
    isAuthenticated: true,
    isAdmin: true,
    isLoading: false,
  },
}));

vi.mock("../contexts/AuthContext", () => ({
  useAuth: () => authState,
}));

// Isolated test-only fixtures (strictly separated from application runtime)
const TEST_ADMIN_CAPABILITIES: TimetableCapabilitiesResponse = {
  user_role: "Admin",
  default_campus: "HUNGKY",
  available_campuses: [
    { code: "HUNGKY", name: "Cơ sở Hưng Ký", aliases: ["HUNGKY", "MINH_KHAI", "CS1"] },
  ],
  permissions: {
    can_view_overview: true,
    can_view_classes: true,
    can_view_lecturers: true,
    can_view_lecturer_phone: true,
    can_view_rooms: true,
    can_view_exams: true,
    can_view_exam_student_count: true,
    can_view_changes: true,
    can_view_sources: true,
    can_view_sync_logs: true,
    can_approve_sync: true,
    can_use_ai_timetable_query: true,
  },
};

const TEST_CLASS_ENTRY: TimetableEntry = {
  id: "test-entry-1",
  entry_type: "CLASS",
  session_category: "REGULAR",
  campus: "HUNGKY",
  academic_year: "2026-2027",
  semester: "HK1",
  week: 20,
  date: "2026-12-15",
  day_of_week: 3,
  room: "A204",
  room_type: "LECTURE_HALL",
  map_room_id: "16",
  subject_code: "IT301",
  subject_name: "Trí tuệ nhân tạo ứng dụng",
  raw_class_code: "7253201B03+B04",
  class_codes: ["7253201B03", "7253201B04"],
  group: "LT",
  lecturers: [
    { lecturer_id: "L1", title: "TS.", name: "Nguyễn Văn Kiểm Thử", group_tag: "LT" },
  ],
  raw_lecturer: "TS. Nguyễn Văn Kiểm Thử",
  start_period: 11,
  end_period: 13,
  start_time: "17:45",
  end_time: "20:15",
  metadata: {
    source_file: "TKB_Test_T20.xlsx",
    source_type: "XLSX",
    fingerprint: "test-fp-1",
    confidence: 1,
    warnings: [],
  },
};

function createTestTimetableApi(overrides: Partial<TimetableApi> = {}): TimetableApi {
  return {
    getPermissions: vi.fn().mockResolvedValue(TEST_ADMIN_CAPABILITIES),
    getOverview: vi.fn().mockResolvedValue({
      academic_year: "2026-2027",
      semester: "HK1",
      week: 20,
      week_id: "2026-2027_HK1_W20_HUNGKY",
      week_start_date: "2026-12-14",
      week_end_date: "2026-12-20",
      campus: "HUNGKY",
      version: 1,
      stats: {
        total_sessions: 12,
        total_classes: 4,
        total_lecturers: 5,
        total_rooms_used: 6,
        total_exams: 2,
        makeup_sessions: 1,
      },
      last_sync: null,
      has_data: true,
    }),
    getWeeks: vi.fn().mockResolvedValue({
      items: [
        {
          week_id: "2026-2027_HK1_W20_HUNGKY",
          academic_year: "2026-2027",
          semester: "HK1",
          week: 20,
          campus: "HUNGKY",
          start_date: "2026-12-14",
          end_date: "2026-12-20",
          active_version: 1,
          available_versions: [1],
          status: "PUBLISHED",
          total_sessions: 12,
          total_exams: 2,
          updated_at: "2026-12-14T08:00:00Z",
        },
      ],
      total: 1,
    }),
    getWeekDetail: vi.fn().mockResolvedValue({
      week_id: "2026-2027_HK1_W20_HUNGKY",
      academic_year: "2026-2027",
      semester: "HK1",
      week: 20,
      campus: "HUNGKY",
      start_date: "2026-12-14",
      end_date: "2026-12-20",
      active_version: 1,
      available_versions: [1],
      status: "PUBLISHED",
      total_sessions: 12,
      total_exams: 2,
      updated_at: "2026-12-14T08:00:00Z",
    }),
    getEntries: vi.fn().mockResolvedValue({ items: [TEST_CLASS_ENTRY], total: 1 }),
    getEntry: vi.fn().mockResolvedValue(TEST_CLASS_ENTRY),
    getClassTimetable: vi.fn().mockResolvedValue({
      class_code: "7253201B04",
      merged_with: ["7253201B03"],
      campus: "HUNGKY",
      academic_year: "2026-2027",
      semester: "HK1",
      week: 20,
      week_start_date: "2026-12-14",
      week_end_date: "2026-12-20",
      total_sessions: 1,
      entries: [TEST_CLASS_ENTRY],
    }),
    getAvailableClasses: vi.fn().mockResolvedValue(["7253201B04", "7253201B03"]),
    getLecturers: vi.fn().mockResolvedValue({ items: [], total: 0 }),
    getLecturerTimetable: vi.fn().mockResolvedValue({
      lecturer: {
        lecturer_id: "L1",
        name: "Nguyễn Văn Kiểm Thử",
        campuses: ["HUNGKY"],
        session_count: 1,
        subjects: ["Trí tuệ nhân tạo ứng dụng"],
      },
      week: 20,
      total_sessions: 1,
      entries: [TEST_CLASS_ENTRY],
    }),
    getRooms: vi.fn().mockResolvedValue({ items: [], total: 0 }),
    getRoomTimetable: vi.fn().mockResolvedValue({
      room: {
        room_id: "R1",
        room_code: "A204",
        campus: "HUNGKY",
        room_type: "LECTURE_HALL",
        sessions_in_week: 1,
      },
      entries: [TEST_CLASS_ENTRY],
    }),
    getRoomAvailability: vi.fn().mockResolvedValue({
      campus: "HUNGKY",
      date: "2026-12-15",
      day_of_week: 3,
      rooms: [],
    }),
    getExams: vi.fn().mockResolvedValue({ items: [], total: 0 }),
    getExam: vi.fn().mockResolvedValue(TEST_CLASS_ENTRY),
    getChanges: vi.fn().mockResolvedValue({
      week_id: "2026-2027_HK1_W20_HUNGKY",
      campus: "HUNGKY",
      week: 20,
      from_version: 1,
      to_version: 1,
      compared_at: "2026-12-14T08:00:00Z",
      summary: { added: 0, removed: 0, modified: 0, unchanged: 0 },
      changes: [],
    }),
    getSources: vi.fn().mockResolvedValue({ items: [], total: 0 }),
    getSourceDetail: vi.fn().mockRejectedValue(new ApiError("Not found", 404)),
    getSyncLogs: vi.fn().mockResolvedValue({ items: [], total: 0 }),
    getSyncLogDetail: vi.fn().mockRejectedValue(new ApiError("Not found", 404)),
    approveSync: vi.fn().mockResolvedValue({
      week_id: "2026-2027_HK1_W20_HUNGKY",
      published_version: 1,
      status: "COMPLETED",
      approved_by: "admin",
      approved_at: "2026-12-14T08:00:00Z",
    }),
    rejectSync: vi.fn().mockResolvedValue({
      week_id: "2026-2027_HK1_W20_HUNGKY",
      target_version: 1,
      status: "FAILED",
      rejected_by: "admin",
      rejected_at: "2026-12-14T08:00:00Z",
      reason: "Test",
    }),
    getTimetableContext: vi.fn().mockResolvedValue({ subjects: [], rooms: [] }),
    queryTimetable: vi.fn().mockResolvedValue({
      intent: "NOT_TIMETABLE",
      matched: false,
      answer: "",
      entries: [],
      ui_blocks: [],
      sources: [],
      confidence: 0,
    }),
    ...overrides,
  };
}

function renderAdminTimetableRoute(initialEntry: string) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/chat" element={<div data-testid="redirected-chat">Chat Home</div>} />
        <Route element={<AdminRoute />}>
          <Route path="/admin/timetable" element={<TimetableLayout />}>
            <Route index element={<TimetableOverviewPage />} />
            <Route path="classes" element={<TimetableClassesPage />} />
            <Route path="lecturers" element={<TimetableLecturersPage />} />
            <Route path="rooms" element={<TimetableRoomsPage />} />
            <Route path="exams" element={<TimetableExamsPage />} />
            <Route path="changes" element={<TimetableChangesPage />} />
            <Route path="sources" element={<TimetableSourcesPage />} />
            <Route path="sync" element={<TimetableSyncPage />} />
          </Route>
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  authState.isAuthenticated = true;
  authState.isAdmin = true;
  authState.isLoading = false;
  setTimetableApiOverride(createTestTimetableApi());
});

afterEach(() => {
  cleanup();
  setTimetableApiOverride(null);
  vi.restoreAllMocks();
});

describe("Administration Timetable Routes, RBAC & Real API States", () => {
  it("redirects non-admin users away from /admin/timetable via AdminRoute", async () => {
    authState.isAdmin = false;
    renderAdminTimetableRoute("/admin/timetable");

    expect(await screen.findByTestId("redirected-chat")).toBeInTheDocument();
    expect(screen.queryByTestId("timetable-layout")).not.toBeInTheDocument();
  });

  it("renders Admin Overview under /admin/timetable with Administration breadcrumbs and ZERO mock banners", async () => {
    renderAdminTimetableRoute("/admin/timetable");

    expect(await screen.findByText("Tổng buổi học")).toBeInTheDocument();
    expect(screen.getByText("Quản trị")).toBeInTheDocument();
    expect(screen.getByText("Quản lý đào tạo")).toBeInTheDocument();
    expect(screen.queryByTestId("timetable-mock-indicator")).not.toBeInTheDocument();
  });

  it("shows Endpoint Unavailable state cleanly when Backend returns 404 (no mock fallback)", async () => {
    setTimetableApiOverride(
      createTestTimetableApi({
        getPermissions: vi
          .fn()
          .mockRejectedValue(new ApiError("Not Found", 404, "/api/timetable/permissions")),
      }),
    );

    renderAdminTimetableRoute("/admin/timetable");
    expect(await screen.findByTestId("timetable-endpoint-unavailable")).toBeInTheDocument();
  });

  it("shows Permission Denied when an authenticated admin lacks can_view_sources on /admin/timetable/sources", async () => {
    setTimetableApiOverride(
      createTestTimetableApi({
        getPermissions: vi.fn().mockResolvedValue({
          ...TEST_ADMIN_CAPABILITIES,
          permissions: {
            ...TEST_ADMIN_CAPABILITIES.permissions,
            can_view_sources: false,
            can_view_sync_logs: false,
          },
        }),
      }),
    );

    renderAdminTimetableRoute("/admin/timetable/sources");
    expect(await screen.findByTestId("timetable-permission-denied")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Tài liệu nguồn" })).not.toBeInTheDocument();
  });

  it("shows Error state with Retry button when Backend returns 500 error", async () => {
    const getOverview = vi
      .fn()
      .mockRejectedValue(new ApiError("Internal Server Error", 500, "/api/timetable/overview"));
    setTimetableApiOverride(createTestTimetableApi({ getOverview }));

    renderAdminTimetableRoute("/admin/timetable");
    const errBox = await screen.findByTestId("timetable-error-state");
    expect(errBox).toHaveTextContent("Internal Server Error");

    fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    await waitFor(() => {
      expect(getOverview).toHaveBeenCalledTimes(2);
    });
  });

  it("renders empty state cleanly when Exams endpoint returns an empty list (no fabricated exams)", async () => {
    renderAdminTimetableRoute("/admin/timetable/exams");
    expect(await screen.findByTestId("timetable-empty-state")).toBeInTheDocument();
  });

  it("renders merged class sessions, List/Week switch, and Detail Panel under /admin/timetable/classes", async () => {
    renderAdminTimetableRoute("/admin/timetable/classes?class_code=7253201B04&week=20");

    expect(await screen.findByText(/Có buổi ghép lớp cùng: 7253201B03/)).toBeInTheDocument();
    expect(screen.getAllByText(/17:45 – 20:15/).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: "Danh sách" }));
    expect(await screen.findByTestId("timetable-list-view")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Trí tuệ nhân tạo ứng dụng"));
    const panel = await screen.findByTestId("timetable-detail-panel");
    expect(panel).toHaveTextContent("TS. Nguyễn Văn Kiểm Thử (LT)");
    expect(panel).toHaveTextContent("Xem vị trí phòng trên bản đồ");

    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByTestId("timetable-detail-panel")).not.toBeInTheDocument();
    });
  });
});
