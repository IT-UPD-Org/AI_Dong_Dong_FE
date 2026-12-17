import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ChatPage } from "../pages/ChatPage";
import { MessageBubble } from "../components/chat/MessageBubble";
import { TRIAL_NOTICE_SESSION_KEY } from "../components/chat/TrialNoticeModal";
import { REPORT_SUCCESS_MESSAGE_VI } from "../types/feedback";
import type { ChatMessage } from "../api/types";

const {
  mockAuth,
  mockStreamChatMessage,
  mockGetConversationState,
  mockFeedbackApi,
  mockToast,
} = vi.hoisted(() => ({
  mockAuth: {
    user: {
      id: "usr_2026_001",
      display_name: "Nguyễn Minh Anh",
      email: "minhanh@phuongdong.edu.vn",
      role: "student" as const,
      credits: 100,
      storage_used: 0,
      storage_limit: 1000,
      first_use: null,
      state: "active" as const,
    },
  },
  mockStreamChatMessage: vi.fn(),
  mockGetConversationState: vi.fn(),
  mockFeedbackApi: {
    submitRating: vi.fn(),
    submitReport: vi.fn(),
    getReportStatus: vi.fn(),
    getConversationFeedback: vi.fn(),
    uploadReportAttachment: vi.fn(),
  },
  mockToast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

vi.mock("../contexts/AuthContext", () => ({
  useAuth: () => mockAuth,
}));

vi.mock("sonner", () => ({
  toast: mockToast,
}));

vi.mock("../api/document.api", () => ({
  documentApi: {
    listDocuments: vi.fn().mockResolvedValue({ items: [], total: 0 }),
    getDocument: vi.fn(),
    subscribe: vi.fn().mockReturnValue(() => {}),
  },
}));

vi.mock("../api/wayfinding.api", () => ({
  wayfindingApi: {
    query: vi.fn().mockResolvedValue({ status: "not_wayfinding" }),
  },
}));

vi.mock("../services/chat.service", () => ({
  getConversationState: mockGetConversationState,
  streamChatMessage: mockStreamChatMessage,
}));

vi.mock("../api/feedback.api", () => ({
  feedbackApi: mockFeedbackApi,
}));

function renderChatRoute(initialPath = "/c/conv_1001") {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route path="/chat" element={<ChatPage />} />
        <Route path="/c/:id" element={<ChatPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  window.sessionStorage.clear();
  window.sessionStorage.setItem(TRIAL_NOTICE_SESSION_KEY, "1");
  HTMLElement.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );

  mockToast.success.mockReset();
  mockToast.error.mockReset();
  mockToast.info.mockReset();

  mockFeedbackApi.submitRating.mockReset();
  mockFeedbackApi.submitReport.mockReset();
  mockFeedbackApi.getConversationFeedback.mockReset();
  mockFeedbackApi.getConversationFeedback.mockResolvedValue({
    conversation_id: "conv_1001",
    ratings: [],
    reports: [],
  });
  mockFeedbackApi.submitRating.mockImplementation(async (payload) => ({
    rating_id: `rat_${payload.message_id}`,
    user_id: mockAuth.user.id,
    conversation_id: payload.conversation_id,
    message_id: payload.message_id,
    rating_score: payload.rating_score,
    created_at: "2026-12-17T07:30:00Z",
  }));
  mockFeedbackApi.submitReport.mockImplementation(async (payload) => ({
    report_id: `rpt_${payload.message_id}`,
    user_id: mockAuth.user.id,
    user_role: mockAuth.user.role,
    ...payload,
    status: "open",
    created_at: "2026-12-17T07:31:00Z",
  }));

  mockStreamChatMessage.mockReset();
  mockGetConversationState.mockReset();
  mockGetConversationState.mockResolvedValue({
    asyncStatus: "none",
    messages: [
      {
        id: "1001",
        role: "user",
        content: "Quy định học bổng khuyến khích học tập của trường là gì?",
        status: "idle",
      },
      {
        id: "1002",
        role: "assistant",
        content:
          "Sinh viên đạt điểm trung bình học kỳ từ 3.2 trở lên và điểm rèn luyện loại Tốt có thể được xét học bổng khuyến khích học tập.",
        createdAt: "2026-12-17T07:25:00Z",
        status: "completed",
      },
    ] satisfies ChatMessage[],
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("Module 01 – Answer Rating visibility & default state", () => {
  it("does NOT display Answer Rating while AI message is streaming or incomplete", () => {
    const incompleteStatuses: ChatMessage["status"][] = [
      "idle",
      "thinking",
      "searching",
      "generating",
      "stopped",
      "error",
    ];

    for (const status of incompleteStatuses) {
      const { unmount } = render(
        <MessageBubble
          message={{
            id: `msg-${status}`,
            role: "assistant",
            content: "Đang xử lý...",
            status,
          }}
          onConfirmRating={vi.fn()}
          onOpenReportModal={vi.fn()}
        />,
      );
      expect(
        screen.queryByText("Độ đạt yêu cầu của câu trả lời"),
      ).not.toBeInTheDocument();
      unmount();
    }
  });

  it("does NOT display Answer Rating under user messages", () => {
    render(
      <MessageBubble
        message={{
          id: "u-1",
          role: "user",
          content: "Xin chào Đông Đông AI",
          status: "completed",
        }}
        onConfirmRating={vi.fn()}
        onOpenReportModal={vi.fn()}
      />,
    );
    expect(
      screen.queryByText("Độ đạt yêu cầu của câu trả lời"),
    ).not.toBeInTheDocument();
  });

  it("displays Answer Rating below Message Actions only when AI reply is completed and starts Unrated (never auto-100%)", async () => {
    renderChatRoute("/c/conv_1001");

    const ratingSection = await screen.findByTestId("answer-rating-1002");
    expect(ratingSection).toBeInTheDocument();
    expect(ratingSection).toHaveAttribute("data-rating-status", "unrated");
    expect(
      within(ratingSection).getByText("Độ đạt yêu cầu của câu trả lời"),
    ).toBeInTheDocument();
    expect(within(ratingSection).getByText("Chưa đánh giá")).toBeInTheDocument();
    expect(within(ratingSection).queryByText("Giá trị hiện tại: 100%")).not.toBeInTheDocument();

    const slider = within(ratingSection).getByRole("slider", {
      name: "Độ đạt yêu cầu của câu trả lời",
    });
    expect(slider).toHaveAttribute("min", "0");
    expect(slider).toHaveAttribute("max", "100");
    expect(slider).toHaveAttribute("aria-valuetext", "Chưa đánh giá");
  });
});

describe("Module 01 & 02 – Rating threshold rules (< 50% vs >= 50%)", () => {
  it.each([0, 30, 49])(
    "opens Report & Feedback Modal automatically when user confirms rating = %i%% (< 50%%)",
    async (score) => {
      renderChatRoute("/c/conv_1001");
      const ratingSection = await screen.findByTestId("answer-rating-1002");

      if (score === 0) {
        fireEvent.click(within(ratingSection).getByRole("button", { name: "Chọn mức 0%" }));
      } else {
        const slider = within(ratingSection).getByRole("slider", {
          name: "Độ đạt yêu cầu của câu trả lời",
        });
        fireEvent.change(slider, { target: { value: String(score) } });
      }

      expect(within(ratingSection).getByText(`Đã chọn: ${score}%`)).toBeInTheDocument();
      expect(ratingSection).toHaveAttribute("data-rating-status", "rated");

      fireEvent.click(
        within(ratingSection).getByRole("button", { name: "Xác nhận đánh giá" }),
      );

      await waitFor(() => {
        expect(mockFeedbackApi.submitRating).toHaveBeenCalledWith(
          {
            conversation_id: "conv_1001",
            message_id: "1002",
            rating_score: score,
          },
          expect.anything(),
        );
      });

      const dialog = await screen.findByRole("dialog");
      expect(within(dialog).getByText("Báo cáo & Góp ý")).toBeInTheDocument();
      expect(
        within(dialog).getByText(
          "Đông Đông luôn muốn cải thiện chất lượng câu trả lời. Hãy cho chúng tôi biết vấn đề bạn gặp phải để đội ngũ phát triển có thể hỗ trợ tốt hơn.",
        ),
      ).toBeInTheDocument();
      expect(within(dialog).getAllByText(`${score}%`).length).toBeGreaterThan(0);
    },
  );

  it.each([50, 80, 100])(
    "does NOT open Report Modal when user confirms rating = %i%% (>= 50%%) and saves rating",
    async (score) => {
      renderChatRoute("/c/conv_1001");
      const ratingSection = await screen.findByTestId("answer-rating-1002");

      if (score === 100) {
        fireEvent.click(within(ratingSection).getByRole("button", { name: "Chọn mức 100%" }));
      } else {
        const slider = within(ratingSection).getByRole("slider", {
          name: "Độ đạt yêu cầu của câu trả lời",
        });
        fireEvent.change(slider, { target: { value: String(score) } });
      }

      fireEvent.click(
        within(ratingSection).getByRole("button", { name: "Xác nhận đánh giá" }),
      );

      await waitFor(() => {
        expect(mockFeedbackApi.submitRating).toHaveBeenCalledWith(
          {
            conversation_id: "conv_1001",
            message_id: "1002",
            rating_score: score,
          },
          expect.anything(),
        );
      });

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      await waitFor(() => {
        expect(ratingSection).toHaveAttribute("data-rating-status", "submitted");
        expect(
          within(ratingSection).getByText(`Đã ghi nhận · ${score}%`),
        ).toBeInTheDocument();
      });
    },
  );
});

describe("Module 02 – Report & Feedback Modal validation, context, submit & error handling", () => {
  async function openReportModalAtScore(score = 35) {
    renderChatRoute("/c/conv_1001");
    const ratingSection = await screen.findByTestId("answer-rating-1002");
    const slider = within(ratingSection).getByRole("slider", {
      name: "Độ đạt yêu cầu của câu trả lời",
    });
    fireEvent.change(slider, { target: { value: String(score) } });
    fireEvent.click(
      within(ratingSection).getByRole("button", { name: "Xác nhận đánh giá" }),
    );
    return screen.findByRole("dialog");
  }

  it("shows extra description input when 'Khác' is checked and hides it when unchecked", async () => {
    const dialog = await openReportModalAtScore(30);

    expect(
      within(dialog).queryByLabelText("Mô tả bổ sung cho mục Khác"),
    ).not.toBeInTheDocument();

    const otherCheckbox = within(dialog).getByLabelText("Khác");
    fireEvent.click(otherCheckbox);
    expect(
      within(dialog).getByLabelText("Mô tả bổ sung cho mục Khác"),
    ).toBeInTheDocument();

    fireEvent.click(otherCheckbox);
    expect(
      within(dialog).queryByLabelText("Mô tả bổ sung cho mục Khác"),
    ).not.toBeInTheDocument();
  });

  it("blocks submission when no issue category is selected", async () => {
    const dialog = await openReportModalAtScore(25);

    fireEvent.change(
      within(dialog).getByPlaceholderText(
        "Hãy mô tả điều chưa chính xác trong câu trả lời...",
      ),
      { target: { value: "Thông tin điểm GPA chưa chính xác." } },
    );

    fireEvent.click(within(dialog).getByRole("button", { name: "Gửi báo cáo" }));

    expect(mockFeedbackApi.submitReport).not.toHaveBeenCalled();
    expect(
      within(dialog).getByText("Vui lòng chọn ít nhất một phân loại vấn đề."),
    ).toBeInTheDocument();
  });

  it("blocks submission when issue description is empty", async () => {
    const dialog = await openReportModalAtScore(25);

    fireEvent.click(within(dialog).getByLabelText("Sai thông tin"));
    fireEvent.click(within(dialog).getByRole("button", { name: "Gửi báo cáo" }));

    expect(mockFeedbackApi.submitReport).not.toHaveBeenCalled();
    expect(
      within(dialog).getByText("Vui lòng nhập mô tả vấn đề trước khi gửi báo cáo."),
    ).toBeInTheDocument();
  });

  it("toggles collapsible context panel showing original question, AI answer, rating score, and response time", async () => {
    const dialog = await openReportModalAtScore(40);

    const toggleBtn = within(dialog).getByRole("button", {
      name: /Thông tin câu trả lời đang được báo cáo/i,
    });
    expect(toggleBtn).toHaveAttribute("aria-expanded", "false");
    expect(
      within(dialog).queryByText("Quy định học bổng khuyến khích học tập của trường là gì?"),
    ).not.toBeInTheDocument();

    fireEvent.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute("aria-expanded", "true");
    expect(
      within(dialog).getByText("Quy định học bổng khuyến khích học tập của trường là gì?"),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(/Sinh viên đạt điểm trung bình học kỳ từ 3\.2/),
    ).toBeInTheDocument();
  });

  it("submits report successfully, shows exact success toast, closes modal, and blocks duplicate reports", async () => {
    const dialog = await openReportModalAtScore(20);

    fireEvent.click(within(dialog).getByLabelText("Sai thông tin"));
    fireEvent.click(within(dialog).getByLabelText("Thiếu thông tin"));
    fireEvent.click(within(dialog).getByLabelText(/Critical/i));

    fireEvent.change(
      within(dialog).getByPlaceholderText(
        "Hãy mô tả điều chưa chính xác trong câu trả lời...",
      ),
      { target: { value: "Mức điểm GPA áp dụng cho kỳ mới đã thay đổi." } },
    );
    fireEvent.change(
      within(dialog).getByPlaceholderText("Theo bạn, Đông Đông nên trả lời như thế nào?"),
      { target: { value: "Cần trích dẫn quyết định học bổng năm học 2026-2027." } },
    );
    fireEvent.change(
      within(dialog).getByPlaceholderText(
        "Đường dẫn tài liệu, văn bản hoặc thông tin tham khảo (không bắt buộc).",
      ),
      { target: { value: "https://phuongdong.edu.vn/quy-che-hoc-bong" } },
    );

    fireEvent.click(within(dialog).getByRole("button", { name: "Gửi báo cáo" }));

    await waitFor(() => {
      expect(mockFeedbackApi.submitReport).toHaveBeenCalledWith(
        expect.objectContaining({
          conversation_id: "conv_1001",
          message_id: "1002",
          original_question:
            "Quy định học bổng khuyến khích học tập của trường là gì?",
          ai_answer: expect.stringContaining("Sinh viên đạt điểm trung bình học kỳ"),
          rating_score: 20,
          issue_types: ["incorrect_information", "incomplete_answer"],
          severity: "critical",
          description: "Mức điểm GPA áp dụng cho kỳ mới đã thay đổi.",
          expected_answer: "Cần trích dẫn quyết định học bổng năm học 2026-2027.",
          evidence: "https://phuongdong.edu.vn/quy-che-hoc-bong",
        }),
        expect.anything(),
      );
    });

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    expect(mockToast.success).toHaveBeenCalledWith(REPORT_SUCCESS_MESSAGE_VI);

    const ratingSection = screen.getByTestId("answer-rating-1002");
    expect(within(ratingSection).getByText("Đã báo cáo")).toBeInTheDocument();

    // Updating rating to another < 50% score must NOT re-open a duplicate report modal
    const slider = within(ratingSection).getByRole("slider", {
      name: "Độ đạt yêu cầu của câu trả lời",
    });
    fireEvent.change(slider, { target: { value: "15" } });
    fireEvent.click(
      within(ratingSection).getByRole("button", { name: "Cập nhật đánh giá" }),
    );
    await waitFor(() => {
      expect(mockFeedbackApi.submitRating).toHaveBeenCalledWith(
        expect.objectContaining({ message_id: "1002", rating_score: 15 }),
        expect.anything(),
      );
    });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    // Clicking the Flag action button must also refuse creating a duplicate report
    fireEvent.click(screen.getByRole("button", { name: "Báo cáo vấn đề" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(mockToast.info).toHaveBeenCalled();
  });

  it("preserves all modal inputs when report submission fails so the user can retry", async () => {
    mockFeedbackApi.submitReport.mockRejectedValueOnce(
      new Error("Mất kết nối máy chủ"),
    );

    const dialog = await openReportModalAtScore(30);

    fireEvent.click(within(dialog).getByLabelText("Khác"));
    fireEvent.change(within(dialog).getByLabelText("Mô tả bổ sung cho mục Khác"), {
      target: { value: "Thiếu biểu mẫu đính kèm" },
    });
    fireEvent.change(
      within(dialog).getByPlaceholderText(
        "Hãy mô tả điều chưa chính xác trong câu trả lời...",
      ),
      { target: { value: "Nội dung chưa cập nhật theo năm học mới." } },
    );

    fireEvent.click(within(dialog).getByRole("button", { name: "Gửi báo cáo" }));

    await waitFor(() => {
      expect(within(dialog).getByText("Mất kết nối máy chủ")).toBeInTheDocument();
    });

    // Modal stays open and all entered fields remain intact
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Khác")).toBeChecked();
    expect(
      within(dialog).getByLabelText("Mô tả bổ sung cho mục Khác"),
    ).toHaveValue("Thiếu biểu mẫu đính kèm");
    expect(
      within(dialog).getByPlaceholderText(
        "Hãy mô tả điều chưa chính xác trong câu trả lời...",
      ),
    ).toHaveValue("Nội dung chưa cập nhật theo năm học mới.");
  });

  it("preserves rating score and provides Retry when rating API fails", async () => {
    mockFeedbackApi.submitRating.mockRejectedValueOnce(
      new Error("Lỗi máy chủ 500"),
    );

    renderChatRoute("/c/conv_1001");
    const ratingSection = await screen.findByTestId("answer-rating-1002");
    const slider = within(ratingSection).getByRole("slider", {
      name: "Độ đạt yêu cầu của câu trả lời",
    });

    fireEvent.change(slider, { target: { value: "75" } });
    fireEvent.click(
      within(ratingSection).getByRole("button", { name: "Xác nhận đánh giá" }),
    );

    await waitFor(() => {
      expect(ratingSection).toHaveAttribute("data-rating-status", "error");
      expect(within(ratingSection).getByText("Lỗi máy chủ 500")).toBeInTheDocument();
      expect(within(ratingSection).getByText("75%")).toBeInTheDocument();
    });

    // Retry succeeds with the preserved 75% score
    fireEvent.click(within(ratingSection).getByRole("button", { name: "Thử lại" }));
    await waitFor(() => {
      expect(ratingSection).toHaveAttribute("data-rating-status", "submitted");
      expect(within(ratingSection).getByText("Đã ghi nhận · 75%")).toBeInTheDocument();
    });
  });
});

describe("Conversation reopen restoration & independent per-message state", () => {
  it("restores saved ratings & reports when reopening a conversation without auto-opening Report Modal", async () => {
    mockGetConversationState.mockResolvedValueOnce({
      asyncStatus: "none",
      messages: [
        { id: "2001", role: "user", content: "Câu hỏi 1", status: "idle" },
        {
          id: "2002",
          role: "assistant",
          content: "Câu trả lời AI số 1",
          status: "completed",
        },
        { id: "2003", role: "user", content: "Câu hỏi 2", status: "idle" },
        {
          id: "2004",
          role: "assistant",
          content: "Câu trả lời AI số 2",
          status: "completed",
        },
      ],
    });

    mockFeedbackApi.getConversationFeedback.mockResolvedValueOnce({
      conversation_id: "conv_reopen",
      ratings: [
        {
          rating_id: "rat_2002",
          user_id: mockAuth.user.id,
          conversation_id: "conv_reopen",
          message_id: "2002",
          rating_score: 35,
          created_at: "2026-12-17T07:00:00Z",
        },
        {
          rating_id: "rat_2004",
          user_id: mockAuth.user.id,
          conversation_id: "conv_reopen",
          message_id: "2004",
          rating_score: 90,
          created_at: "2026-12-17T07:05:00Z",
        },
      ],
      reports: [
        {
          report_id: "rpt_2002",
          message_id: "2002",
          rating_score: 35,
          severity: "high",
          status: "open",
          created_at: "2026-12-17T07:01:00Z",
        },
      ],
    });

    renderChatRoute("/c/conv_reopen");

    const rating1 = await screen.findByTestId("answer-rating-2002");
    const rating2 = await screen.findByTestId("answer-rating-2004");

    await waitFor(() => {
      expect(rating1).toHaveAttribute("data-rating-status", "submitted");
      expect(within(rating1).getByText("Đã ghi nhận · 35%")).toBeInTheDocument();
      expect(within(rating1).getByText("Đã báo cáo")).toBeInTheDocument();

      expect(rating2).toHaveAttribute("data-rating-status", "submitted");
      expect(within(rating2).getByText("Đã ghi nhận · 90%")).toBeInTheDocument();
      expect(within(rating2).queryByText("Đã báo cáo")).not.toBeInTheDocument();
    });

    // Must NOT auto-open Report Modal upon reopening/re-rendering even though message 2002 was 35%
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("keeps existing Copy, Like, Dislike, and Regenerate message actions intact", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });

    renderChatRoute("/c/conv_1001");
    await screen.findByTestId("answer-rating-1002");

    // Copy works
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Sao chép câu trả lời" }));
    });
    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining("Sinh viên đạt điểm trung bình học kỳ"),
    );

    // Like & Dislike buttons remain functional
    const likeBtn = screen.getByRole("button", { name: "Hài lòng" });
    const dislikeBtn = screen.getByRole("button", { name: "Chưa hài lòng" });
    const regenBtn = screen.getByRole("button", { name: "Tạo lại câu trả lời" });
    expect(likeBtn).toBeInTheDocument();
    expect(dislikeBtn).toBeInTheDocument();
    expect(regenBtn).toBeInTheDocument();

    fireEvent.click(likeBtn);
    expect(likeBtn.className).toContain("text-brand-text");
  });
});
