import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ChatPage } from "../pages/ChatPage";
import { ModifiedPromptInput } from "../components/chat/ModifiedPromptInput";
import { TRIAL_NOTICE_SESSION_KEY } from "../components/chat/TrialNoticeModal";

const { auth, stream } = vi.hoisted(() => ({
  auth: { user: { display_name: "Nguyễn Dương", email: "private@pduni.edu.vn" } },
  stream: vi.fn(),
}));

vi.mock("../contexts/AuthContext", () => ({ useAuth: () => auth }));
vi.mock("../api/document.api", () => ({
  documentApi: {
    listDocuments: vi.fn().mockResolvedValue({ items: [], total: 0 }),
    subscribe: vi.fn().mockReturnValue(() => {}),
  },
}));
vi.mock("../services/chat.service", () => ({
  getConversationState: vi.fn(),
  streamChatMessage: stream,
}));

beforeEach(() => {
  window.sessionStorage.setItem(TRIAL_NOTICE_SESSION_KEY, "1");
  HTMLElement.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal("ResizeObserver", class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
  auth.user.display_name = "Nguyễn Dương";
  stream.mockReset();
  stream.mockImplementation(async (_payload, _onChunk, onFinish) => {
    onFinish({ id: "reply", role: "assistant", content: "Câu trả lời thực tế", status: "completed" });
  });
});

const renderChat = () => render(<MemoryRouter><ChatPage /></MemoryRouter>);

describe("Redesigned chat presentation", () => {
  it("uses the real display name and local brand mark, never the email in the greeting", () => {
    renderChat();
    const heading = screen.getByRole("heading", { name: "Hãy hỏi bất cứ điều gì" });
    expect(heading).toHaveClass("font-display", "font-normal");
    expect(screen.getByText("Chào Nguyễn Dương")).toBeInTheDocument();
    expect(screen.queryByText(/private@pduni/)).not.toBeInTheDocument();
    expect(heading.parentElement?.querySelector("img")).toHaveAttribute("src", "/assets/brand/upd-mark-3d.png");
  });

  it("falls back to a generic welcome without exposing an email when display_name is absent", () => {
    auth.user.display_name = "";
    renderChat();
    expect(screen.getByRole("heading", { name: "Hãy hỏi bất cứ điều gì" })).toBeInTheDocument();
    expect(screen.queryByText(/Chào|private@pduni/)).not.toBeInTheDocument();
  });

  it("keeps the real submit/stream flow and removes the empty welcome after sending", async () => {
    renderChat();
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Giải thích BFS" } });
    fireEvent.click(screen.getByRole("button", { name: "Gửi" }));
    await waitFor(() => expect(stream).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByText("Câu trả lời thực tế")).toBeInTheDocument());
    expect(screen.queryByRole("heading", { name: "Hãy hỏi bất cứ điều gì" })).not.toBeInTheDocument();
    expect(screen.queryByText("Chào Nguyễn Dương")).not.toBeInTheDocument();
  });

  it.each([
    'gửi cho tôi thông tin chi tiết map cơ sở 3 và tên các phòng',
    'Chỉ đường từ thang máy đến phòng E01 tại Keangnam',
    'Phòng A05 ở đâu?',
    'Phòng C07 ở đâu?',
    'Giải thích BFS',
  ])('sends %s unchanged to the chat agent', async (prompt) => {
    renderChat();
    fireEvent.change(screen.getByRole('textbox'), { target: { value: prompt } });
    fireEvent.click(screen.getByRole('button', { name: 'Gửi' }));
    await waitFor(() => expect(stream).toHaveBeenCalledTimes(1));
    expect(stream.mock.calls[0][0]).toMatchObject({ message: prompt });
    expect(screen.queryByTestId('chat-map-card')).not.toBeInTheDocument();
  });

  it("keeps effort controls outside the responsive form container", async () => {
    const onLevelChange = vi.fn();
    const { container } = render(<ModifiedPromptInput value="" onChange={vi.fn()} onSubmit={vi.fn()} level="L2" onLevelChange={onLevelChange} />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Standard/ }));
    });
    const dialog = screen.getByRole("dialog");
    expect(container.querySelector("form")).not.toContainElement(dialog);
    expect(screen.getByRole("heading", { name: "Cấu hình Agent Effort" })).toHaveClass("font-display");
    const slider = screen.getByRole("slider", { name: "Cấu hình Agent Effort" });
    expect(slider).toHaveAttribute("aria-valuenow", "1");
    expect(slider).toHaveAttribute("aria-valuetext", "Standard");
    fireEvent.keyDown(slider, { key: "ArrowRight" });
    expect(onLevelChange).toHaveBeenCalledWith("L3");
    // Dragging changes level only after passing the 50% point between two levels.
    slider.getBoundingClientRect = () => ({ left: 0, width: 200, top: 0, height: 44, right: 200, bottom: 44, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
    slider.setPointerCapture = vi.fn();
    onLevelChange.mockClear();
    fireEvent.pointerDown(slider, { button: 0, pointerId: 1, clientX: 100 });
    fireEvent.pointerMove(slider, { pointerId: 1, clientX: 145 });
    expect(onLevelChange).not.toHaveBeenCalled();
    fireEvent.pointerMove(slider, { pointerId: 1, clientX: 155 });
    expect(onLevelChange).toHaveBeenCalledWith("L3");
    fireEvent.pointerUp(slider, { pointerId: 1 });
    fireEvent.click(screen.getByRole("button", { name: "Instant" }));
    expect(onLevelChange).toHaveBeenCalledWith("L1");
    expect(screen.queryByText(/Sub-agents|Mô hình quản lý/)).not.toBeInTheDocument();
  });
});
