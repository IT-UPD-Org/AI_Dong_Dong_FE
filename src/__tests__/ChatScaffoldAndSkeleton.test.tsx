import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ConversationMessagesSkeleton } from "../components/chat/ConversationMessagesSkeleton";
import { ChatPageScaffold } from "../components/chat/ChatPageScaffold";
import { ProtectedRoute } from "../components/auth/ProtectedRoute";
import { ChatPage } from "../pages/ChatPage";
import { LanguageProvider } from "../contexts/LanguageContext";

const mockAuth = {
  user: { id: "1", display_name: "Nguyễn Dương", email: "user@pduni.edu.vn", role: "student", state: "active" },
  isAuthenticated: true,
  isAdmin: false,
  isLoading: false,
  logout: vi.fn(),
};

vi.mock("../contexts/AuthContext", () => ({
  useAuth: () => mockAuth,
}));

vi.mock("../api/document.api", () => ({
  documentApi: {
    listDocuments: vi.fn().mockResolvedValue({ items: [], total: 0 }),
    subscribe: vi.fn().mockReturnValue(() => {}),
    getDocument: vi.fn(),
  },
}));

vi.mock("../api/wayfinding.api", () => ({
  wayfindingApi: { query: vi.fn().mockResolvedValue({ status: "not_wayfinding" }) },
}));

const mockGetConversationState = vi.fn();
vi.mock("../services/chat.service", () => ({
  getConversationState: (...args: unknown[]) => mockGetConversationState(...args),
  streamChatMessage: vi.fn(),
}));

vi.mock("../api/chat.api", () => ({
  chatApi: {
    getConversations: vi.fn().mockResolvedValue({ items: [], total: 0 }),
    getConversation: vi.fn(),
    patchTitle: vi.fn(),
  },
}));

beforeEach(() => {
  vi.clearAllMocks();
  HTMLElement.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal("ResizeObserver", class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
});

describe("ConversationMessagesSkeleton", () => {
  it("renders with status role, accessible copy, and motion-reduce:animate-none", () => {
    const { container } = render(
      <LanguageProvider>
        <ConversationMessagesSkeleton />
      </LanguageProvider>
    );

    const statusEl = screen.getByRole("status", { name: "Đang tải cuộc trò chuyện..." });
    expect(statusEl).toBeInTheDocument();
    expect(screen.getByText("Đang tải cuộc trò chuyện...")).toBeInTheDocument();

    const animatedElements = container.querySelectorAll(".animate-pulse");
    expect(animatedElements.length).toBeGreaterThan(0);
    animatedElements.forEach((el) => {
      expect(el.className).toContain("motion-reduce:animate-none");
    });
  });
});

describe("ChatPageScaffold", () => {
  it("renders the chat scaffold for new chat (/chat) with empty greeting", () => {
    render(
      <MemoryRouter initialEntries={["/chat"]}>
        <LanguageProvider>
          <ChatPageScaffold />
        </LanguageProvider>
      </MemoryRouter>
    );

    expect(screen.getByRole("status", { name: "Đang chuẩn bị không gian trò chuyện..." })).toBeInTheDocument();
    expect(screen.getByText("Hãy hỏi bất cứ điều gì")).toBeInTheDocument();
    expect(screen.getByText("Cuộc trò chuyện mới")).toBeInTheDocument();
  });

  it("renders the chat scaffold for existing chat (/c/123) with conversation skeleton", () => {
    render(
      <MemoryRouter initialEntries={["/c/123"]}>
        <LanguageProvider>
          <ChatPageScaffold />
        </LanguageProvider>
      </MemoryRouter>
    );

    expect(screen.getByRole("status", { name: "Đang tải cuộc trò chuyện..." })).toBeInTheDocument();
    expect(screen.queryByText("Hãy hỏi bất cứ điều gì")).not.toBeInTheDocument();
  });
});

describe("ProtectedRoute scaffold gating", () => {
  it("shows ChatPageScaffold when isLoading is true on /chat", () => {
    mockAuth.isLoading = true;

    render(
      <MemoryRouter initialEntries={["/chat"]}>
        <LanguageProvider>
          <Routes>
            <Route element={<ProtectedRoute />}>
              <Route path="/chat" element={<div>real chat</div>} />
            </Route>
          </Routes>
        </LanguageProvider>
      </MemoryRouter>
    );

    expect(screen.getByRole("status", { name: "Đang chuẩn bị không gian trò chuyện..." })).toBeInTheDocument();
    expect(screen.queryByText("real chat")).not.toBeInTheDocument();
  });

  it("shows ChatPageScaffold when isLoading is true on /c/abc", () => {
    mockAuth.isLoading = true;

    render(
      <MemoryRouter initialEntries={["/c/abc"]}>
        <LanguageProvider>
          <Routes>
            <Route element={<ProtectedRoute />}>
              <Route path="/c/:id" element={<div>real chat</div>} />
            </Route>
          </Routes>
        </LanguageProvider>
      </MemoryRouter>
    );

    expect(screen.getByRole("status", { name: "Đang chuẩn bị không gian trò chuyện..." })).toBeInTheDocument();
    expect(screen.queryByText("real chat")).not.toBeInTheDocument();
  });

  it("does NOT show ChatPageScaffold on non-chat paths like /documents when isLoading is true", () => {
    mockAuth.isLoading = true;

    const { container } = render(
      <MemoryRouter initialEntries={["/documents"]}>
        <LanguageProvider>
          <Routes>
            <Route element={<ProtectedRoute />}>
              <Route path="/documents" element={<div>real documents</div>} />
            </Route>
          </Routes>
        </LanguageProvider>
      </MemoryRouter>
    );

    expect(screen.queryByRole("status", { name: "Đang chuẩn bị không gian trò chuyện..." })).not.toBeInTheDocument();
    expect(screen.queryByText("real documents")).not.toBeInTheDocument();
    expect(container.firstChild).toBeNull();
  });
});

describe("ChatPage existing conversation loading", () => {
  it("does not flash welcome hero on initial load of /c/conv-123 and transitions to messages", async () => {
    mockAuth.isLoading = false;
    let resolveConv: (val: { messages: unknown[]; asyncStatus: string }) => void = () => {};
    mockGetConversationState.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveConv = resolve;
        })
    );

    render(
      <MemoryRouter initialEntries={["/c/conv-123"]}>
        <LanguageProvider>
          <Routes>
            <Route path="/c/:id" element={<ChatPage />} />
          </Routes>
        </LanguageProvider>
      </MemoryRouter>
    );

    // Initial render: ConversationMessagesSkeleton is rendered immediately
    expect(screen.getByRole("status", { name: "Đang tải cuộc trò chuyện..." })).toBeInTheDocument();
    // Welcome hero must NOT be in the document
    expect(screen.queryByRole("heading", { name: "Hãy hỏi bất cứ điều gì" })).not.toBeInTheDocument();

    // Now resolve the conversation
    resolveConv({
      messages: [
        { id: "msg-1", role: "user", content: "Xin chào Phương Đông" },
        { id: "msg-2", role: "assistant", content: "Chào bạn! Tôi có thể giúp gì?", status: "completed" },
      ],
      asyncStatus: "none",
    });

    await waitFor(() => {
      expect(screen.getByText("Xin chào Phương Đông")).toBeInTheDocument();
      expect(screen.getByText("Chào bạn! Tôi có thể giúp gì?")).toBeInTheDocument();
    });

    expect(screen.queryByRole("status", { name: "Đang tải cuộc trò chuyện..." })).not.toBeInTheDocument();
  });
});
