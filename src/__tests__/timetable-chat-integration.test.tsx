import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ChatMessage } from "../api/types";
import { MessageBubble } from "../components/chat/MessageBubble";
import { LanguageProvider } from "../contexts/LanguageContext";
import { WorkspaceLayoutProvider } from "../contexts/WorkspaceLayoutContext";
import { TimetableContextPanel } from "../features/timetable/chat/TimetableContextPanel";
import { ChatPage } from "../pages/ChatPage";

const { auth, stream } = vi.hoisted(() => ({
  auth: {
    user: {
      display_name: "Nguyễn Dương",
      email: "duong@phuongdong.edu.vn",
      role: "student",
    },
  },
  stream: vi.fn(),
}));

vi.mock("../contexts/AuthContext", () => ({ useAuth: () => auth }));
vi.mock("../api/document.api", () => ({
  documentApi: {
    listDocuments: vi.fn().mockResolvedValue({ items: [], total: 0 }),
    subscribe: vi.fn().mockReturnValue(() => {}),
  },
}));
vi.mock("../api/wayfinding.api", () => ({
  wayfindingApi: { query: vi.fn().mockResolvedValue({ status: "not_wayfinding" }) },
}));
vi.mock("../services/chat.service", () => ({
  getConversationState: vi.fn(),
  streamChatMessage: stream,
}));

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  HTMLElement.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  stream.mockReset();
  stream.mockImplementation(async (_payload, _onChunk, onFinish) => {
    onFinish({
      id: "general-reply-1",
      role: "assistant",
      content: "Đây là câu trả lời từ General AI Assistant.",
      status: "completed",
    });
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("Chat-Native Timetable UI Providers, Trust Metadata & Resilience", () => {
  it("renders Daily, Weekly (highlighting today), Exam, Room Availability, Changes, and Lecturer cards with Trust Footer", () => {
    const richMessage: ChatMessage = {
      id: "msg-multi-1",
      role: "assistant",
      content: "Dưới đây là thông tin thời khóa biểu được tổng hợp từ hệ thống:",
      status: "completed",
      ui_blocks: [
        {
          type: "timetable_daily",
          data: {
            date: "2026-12-15",
            day_of_week: 3,
            campus: "HUNGKY",
            class_code: "7254801B01",
            sessions: [
              {
                id: "d1",
                subject_name: "Cơ sở dữ liệu",
                start_time: "07:30",
                end_time: "09:30",
                room: "A201",
                room_type: "COMPUTER_LAB",
                raw_class_code: "7254801B01",
                lecturer_name: "ThS. Giảng Viên A",
              },
            ],
            trust: {
              verification_status: "official",
              data_source: "TKB_HK1_Tuan20.xlsx",
              last_updated: "2026-12-14T08:00:00Z",
              academic_context: "Tuần 20 · HK1 2026-2027",
            },
          },
        },
        {
          type: "timetable_weekly",
          data: {
            week: 20,
            week_start: "2026-12-14",
            week_end: "2026-12-20",
            today_date: "2026-12-15",
            campus: "HUNGKY",
            sessions: [
              {
                id: "w1",
                subject_name: "Trí tuệ nhân tạo",
                date: "2026-12-15",
                day_of_week: 3,
                start_time: "13:30",
                end_time: "15:30",
                room: "A202",
              },
              {
                id: "w2",
                subject_name: "Mạng máy tính",
                date: "2026-12-16",
                day_of_week: 4,
                start_time: "07:30",
                end_time: "09:30",
                room: "A204",
              },
            ],
          },
        },
        {
          type: "timetable_exam",
          data: {
            week: 21,
            campus: "HUNGKY",
            exams: [
              {
                id: "e1",
                subject_name: "Cấu trúc dữ liệu",
                exam_date: "2026-12-22",
                start_time: "08:00",
                end_time: "09:30",
                room: "A301",
                exam_format: "Trắc nghiệm trên máy",
                notes: "Có mặt trước 15 phút",
              },
            ],
            trust: { verification_status: "pending_verification" },
          },
        },
        {
          type: "timetable_room_availability",
          data: {
            date: "2026-12-15",
            campus: "HUNGKY",
            rooms: [
              {
                room_code: "A201",
                room_type: "COMPUTER_LAB",
                capacity: 45,
                is_available: true,
                available_slots: ["Ca chiều (13:30 – 17:00)"],
              },
            ],
            trust: { verification_status: "updated" },
          },
        },
        {
          type: "timetable_changes",
          data: {
            week: 20,
            from_version: 1,
            to_version: 2,
            effective_date: "2026-12-16",
            changes: [
              {
                change_id: "c1",
                change_type: "MODIFIED",
                subject_name: "Lập trình Web",
                previous_schedule: "Thứ 4 · 07:30 – 09:30 · A201",
                new_schedule: "Thứ 4 · 07:30 – 09:30 · A302",
                reason: "Bảo trì phòng máy A201",
              },
            ],
          },
        },
        {
          type: "timetable_lecturer",
          data: {
            week: 20,
            campus: "HUNGKY",
            show_contact_guidance: true,
            lecturer: {
              title: "TS.",
              name: "Giảng Viên Bảo Mật",
              department: "Khoa CNTT",
              phone: "0900000000",
              can_view_contact: false,
              subjects: ["Trí tuệ nhân tạo"],
              classes: ["7254801B01"],
              sessions: [
                {
                  id: "l1",
                  subject_name: "Trí tuệ nhân tạo",
                  date: "2026-12-15",
                  start_time: "13:30",
                  end_time: "15:30",
                  room: "A202",
                },
              ],
            },
          },
        },
        {
          type: "campus_map",
          campus_id: "MINH_KHAI",
          view_mode: "building",
          building_id: "A",
          floor_level: 2,
          room_id: "16",
        },
      ],
    };

    render(
      <LanguageProvider>
        <MemoryRouter>
          <MessageBubble message={richMessage} />
        </MemoryRouter>
      </LanguageProvider>,
    );

    // Normal AI text preserved
    expect(screen.getByText(/thông tin thời khóa biểu được tổng hợp/)).toBeInTheDocument();

    // Daily card + Trust Footer
    const daily = screen.getByTestId("timetable-daily-card");
    expect(daily).toHaveTextContent("Cơ sở dữ liệu");
    expect(daily).toHaveTextContent("Chính thức");
    expect(daily).toHaveTextContent("TKB_HK1_Tuan20.xlsx");

    // Weekly card highlights today's group
    const todayGroup = screen.getByTestId("timetable-weekly-today-group");
    expect(todayGroup).toHaveAttribute("data-today", "true");
    expect(todayGroup).toHaveTextContent("Hôm nay");
    expect(todayGroup).toHaveTextContent("Trí tuệ nhân tạo");

    // Exam card
    const exam = screen.getByTestId("timetable-exam-card");
    expect(exam).toHaveTextContent("Cấu trúc dữ liệu");
    expect(exam).toHaveTextContent("Trắc nghiệm trên máy");
    expect(exam).toHaveTextContent("Có mặt trước 15 phút");
    expect(exam).toHaveTextContent("Chờ xác nhận");

    // Room availability card
    const roomCard = screen.getByTestId("timetable-room-availability-card");
    expect(roomCard).toHaveTextContent("A201");
    expect(roomCard).toHaveTextContent("45 chỗ");
    expect(roomCard).toHaveTextContent("Còn trống");
    expect(roomCard).toHaveTextContent("Đã cập nhật");

    // Timetable changes card
    const changeCard = screen.getByTestId("timetable-changes-card");
    expect(changeCard).toHaveTextContent("Lập trình Web");
    expect(changeCard).toHaveTextContent("Bảo trì phòng máy A201");

    // Lecturer card hides private phone when can_view_contact === false
    const lecCard = screen.getByTestId("timetable-lecturer-card");
    expect(lecCard).toHaveTextContent("TS. Giảng Viên Bảo Mật");
    expect(lecCard).not.toHaveTextContent("0900000000");
    expect(lecCard).toHaveTextContent(/quyền riêng tư|phân quyền/i);

    // Existing Campus Map card preserved side-by-side
    expect(screen.getByTestId("chat-map-card")).toBeInTheDocument();
  });

  it("omits unsupported verification claims when trust metadata is absent and never crashes on malformed blocks", () => {
    const msg: ChatMessage = {
      id: "msg-malformed",
      role: "assistant",
      content: "Nội dung trước thẻ.",
      status: "completed",
      ui_blocks: [
        {
          type: "timetable_session",
          data: {
            entry: {
              subject_name: "Giải tích 1",
              start_time: "07:30",
              end_time: "09:30",
              room: "A101",
            },
          },
        },
        // Malformed & unknown payloads cast as any to simulate unexpected backend data
        { type: "timetable_daily", data: null } as never,
        { type: "timetable_weekly", data: { sessions: "broken" } } as never,
        { type: "unknown_custom_block", payload: 42 } as never,
      ],
    };

    render(
      <LanguageProvider>
        <MemoryRouter>
          <MessageBubble
            message={msg}
            steps={[
              { id: "s1", content: "Đoạn mở đầu trước thẻ.", toolCalls: [], ui_blocks: msg.ui_blocks },
              { id: "s2", content: "Đoạn kết luận sau thẻ.", toolCalls: [] },
            ]}
          />
        </MemoryRouter>
      </LanguageProvider>,
    );

    // Preserves normal AI text BEFORE and AFTER structured cards
    expect(screen.getByText("Đoạn mở đầu trước thẻ.")).toBeInTheDocument();
    expect(screen.getByText("Đoạn kết luận sau thẻ.")).toBeInTheDocument();

    const sessionCard = screen.getByTestId("timetable-session-card");
    expect(sessionCard).toHaveTextContent("Giải tích 1");
    // Must NEVER fabricate "Chính thức" badge when backend did not send verification_status
    expect(screen.queryByTestId("timetable-verification-badge")).not.toBeInTheDocument();
  });
});

describe("Simplified Chat Context Panel & Task F Button Cleanup", () => {
  it("renders ONLY Subjects and Rooms inside an independently scrollable container, with concise empty state", () => {
    const { rerender } = render(
      <MemoryRouter>
        <TimetableContextPanel context={{ subjects: [], rooms: [] }} onClose={vi.fn()} />
      </MemoryRouter>,
    );

    expect(screen.getByTestId("timetable-context-empty")).toBeInTheDocument();
    expect(screen.getByTestId("timetable-context-scroll-area")).toHaveClass("overflow-y-auto");
    // No dashboard clutter / entity tabs / admin links
    expect(screen.queryByText(/Mở trang Thời khóa biểu/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Câu hỏi TKB gợi ý/)).not.toBeInTheDocument();

    rerender(
      <MemoryRouter>
        <TimetableContextPanel
          context={{
            date: "2026-12-15",
            subjects: [
              { id: "s1", subject_name: "Cơ sở dữ liệu", time_range: "07:30 – 09:30", room: "A201" },
              { id: "s2", subject_name: "Trí tuệ nhân tạo", time_range: "13:30 – 15:30", room: "A202" },
            ],
            rooms: [
              { room_code: "A201", campus: "HUNGKY", room_type: "COMPUTER_LAB" },
              { room_code: "A202", campus: "HUNGKY", room_type: "LECTURE_HALL" },
            ],
          }}
          onClose={vi.fn()}
        />
      </MemoryRouter>,
    );

    expect(screen.getByText("MÔN HỌC")).toBeInTheDocument();
    expect(screen.getByText("PHÒNG HỌC")).toBeInTheDocument();
    expect(screen.getByText("Cơ sở dữ liệu")).toBeInTheDocument();
    expect(screen.getByText("Trí tuệ nhân tạo")).toBeInTheDocument();
    expect(screen.getByText("Phòng máy")).toBeInTheDocument();
    expect(screen.getByText("Lý thuyết")).toBeInTheDocument();
  });

  it("removes redundant Timetable toolbar & quick action buttons while keeping Context toggle and General Chat SSE intact", async () => {
    stream.mockImplementationOnce(async (_payload, _onChunk, onFinish) => {
      onFinish({
        id: "reply-with-tt",
        role: "assistant",
        content: "Hôm nay bạn có 1 môn học:",
        status: "completed",
        ui_blocks: [
          {
            type: "timetable_daily",
            data: {
              date: "2026-12-15",
              campus: "HUNGKY",
              sessions: [
                {
                  id: "live-1",
                  subject_name: "Cơ sở dữ liệu",
                  start_time: "07:30",
                  end_time: "09:30",
                  room: "A201",
                  room_type: "COMPUTER_LAB",
                },
              ],
            },
          },
        ],
      });
    });

    render(
      <LanguageProvider>
        <MemoryRouter>
          <WorkspaceLayoutProvider>
            <ChatPage />
          </WorkspaceLayoutProvider>
        </MemoryRouter>
      </LanguageProvider>,
    );

    // Task F: No standalone Timetable link in Chat toolbar and no Timetable Quick Action card
    expect(screen.queryByRole("link", { name: /Thời khóa biểu/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Tra cứu Thời khóa biểu/i })).not.toBeInTheDocument();

    // Unrelated quick actions remain intact
    expect(screen.getByText(/Gợi ý hôm nay/i)).toBeInTheDocument();

    // Send a timetable question -> uses real General AI SSE pipeline (NO mock interception!)
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "Hôm nay tôi học môn gì?" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Gửi" }));

    await waitFor(() => expect(stream).toHaveBeenCalledTimes(1));
    expect(await screen.findByTestId("timetable-daily-card")).toHaveTextContent("Cơ sở dữ liệu");

    // Open Context Panel -> automatically populates Subjects & Rooms from conversation ui_blocks
    fireEvent.click(screen.getByRole("button", { name: "Mở bảng ngữ cảnh" }));
    const panel = await screen.findByTestId("timetable-context-panel");
    expect(panel).toHaveTextContent("MÔN HỌC");
    expect(panel).toHaveTextContent("PHÒNG HỌC");
    expect(panel).toHaveTextContent("Cơ sở dữ liệu");
    expect(panel).toHaveTextContent("A201");
  });
});
