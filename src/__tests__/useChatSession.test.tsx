import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Location } from "react-router-dom";
import type { ChatMessage, ChatStreamChunk } from "../api/types";

const service = vi.hoisted(() => ({
  getConversationState: vi.fn(),
  streamChatMessage: vi.fn(),
}));
const api = vi.hoisted(() => ({
  stopReply: vi.fn(),
  resumeReply: vi.fn(),
  patchTitle: vi.fn(),
}));
const nav = vi.hoisted(() => ({ markNearBottom: vi.fn() }));

vi.mock("../services/chat.service", () => service);
vi.mock("../api/chat.api", () => ({ chatApi: api }));
vi.mock("../lib/chatTitle", () => ({ cachePromptSnippet: (_id: string, text: string) => text.slice(0, 50) }));
vi.mock("../components/chat/useConversationNav", () => ({
  useConversationNav: () => ({
    scrollRef: { current: null },
    bottomRef: { current: null },
    registerMessageRef: vi.fn(),
    showJumpToLatest: false,
    navItems: [],
    activeId: null,
    handleScroll: vi.fn(),
    scrollToBottom: vi.fn(),
    scrollToMessage: vi.fn(),
    markNearBottom: nav.markNearBottom,
  }),
}));

import { ApiError } from "../api/client";
import { useChatSession } from "../pages/chat/useChatSession";

type OnChunk = (chunk: ChatStreamChunk) => void;
type OnFinish = (msg: ChatMessage) => void;

/** A stream the test drives by hand. */
function controllableStream() {
  let onChunk: OnChunk = () => {};
  let onFinish: OnFinish = () => {};
  let signal: AbortSignal | undefined;
  let resolve: () => void = () => {};
  let reject: (e: unknown) => void = () => {};
  const impl = (_p: unknown, c: OnChunk, f: OnFinish, _e: unknown, s?: AbortSignal) => {
    onChunk = c;
    onFinish = f;
    signal = s;
    return new Promise<void>((res, rej) => {
      resolve = res;
      reject = rej;
    });
  };
  return {
    impl,
    chunk: (c: ChatStreamChunk) => act(() => onChunk(c)),
    finish: async (m: ChatMessage) => {
      await act(async () => {
        onFinish(m);
        resolve();
      });
    },
    fail: async (e: unknown) => {
      await act(async () => reject(e));
    },
    get signal() {
      return signal;
    },
  };
}

const t = (k: string) => k;
let navigate: ReturnType<typeof vi.fn>;
let uuid = 0;

function setup(props: { conversationId?: string; newChatKey?: string; state?: unknown } = {}) {
  return renderHook(
    (p: typeof props) =>
      useChatSession({
        conversationId: p.conversationId,
        newChatKey: p.newChatKey,
        level: "L2" as never,
        t,
        navigate: navigate as never,
        location: { state: p.state ?? null } as Location,
      }),
    { initialProps: props },
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  uuid = 0;
  vi.spyOn(crypto, "randomUUID").mockImplementation(() => `uuid-${++uuid}` as `${string}-${string}-${string}-${string}-${string}`);
  navigate = vi.fn();
  api.patchTitle.mockResolvedValue(undefined);
  api.stopReply.mockResolvedValue(undefined);
  service.getConversationState.mockResolvedValue({ messages: [], asyncStatus: "none" });
});

const saved: ChatMessage[] = [
  { id: "101", role: "user", content: "hi" },
  { id: "102", role: "assistant", content: "hello" },
];

describe("useChatSession: conversation load", () => {
  it("starts loading and fills messages from the server", async () => {
    service.getConversationState.mockResolvedValue({ messages: saved, asyncStatus: "none" });
    const { result } = setup({ conversationId: "c1" });
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(service.getConversationState).toHaveBeenCalledWith("c1");
    expect(result.current.msgs).toEqual(saved);
    expect(result.current.conversationIdRef.current).toBe("c1");
  });

  it("a new chat does not load and is not loading", () => {
    const { result } = setup();
    expect(result.current.loading).toBe(false);
    expect(service.getConversationState).not.toHaveBeenCalled();
  });

  it("redirects to /chat on 404", async () => {
    service.getConversationState.mockRejectedValue(new ApiError("nf", 404));
    const events: string[] = [];
    const listener = () => events.push("updated");
    window.addEventListener("chats:updated", listener);
    const { result } = setup({ conversationId: "gone" });
    await waitFor(() => expect(result.current.loading).toBe(false));
    window.removeEventListener("chats:updated", listener);
    expect(navigate).toHaveBeenCalledWith("/chat", { replace: true });
    expect(events).toEqual(["updated"]);
    expect(result.current.error).toBe("");
  });

  it("shows loadError on other failures", async () => {
    service.getConversationState.mockRejectedValue(new Error("x"));
    const { result } = setup({ conversationId: "c1" });
    await waitFor(() => expect(result.current.error).toBe("loadError"));
    expect(result.current.loading).toBe(false);
  });

  it("follows a running reply when asyncStatus is not none", async () => {
    const stream = controllableStream();
    api.resumeReply.mockImplementation((_id: string, c: OnChunk, f: OnFinish, e: unknown, s?: AbortSignal) =>
      stream.impl(undefined, c, f, e, s),
    );
    service.getConversationState.mockResolvedValue({ messages: saved, asyncStatus: "running" });
    const { result } = setup({ conversationId: "c1" });
    await waitFor(() => expect(api.resumeReply).toHaveBeenCalled());
    expect(api.resumeReply.mock.calls[0][0]).toBe("c1");
    expect(result.current.streaming).toBe(true);
    stream.chunk({ delta: "abc" });
    expect(result.current.msgs.at(-1)).toMatchObject({ role: "assistant", content: "abc" });
    await stream.finish({ id: "103", role: "assistant", content: "abc!" });
    expect(result.current.msgs).toHaveLength(3);
    expect(result.current.msgs[2]).toMatchObject({ id: "103", content: "abc!" });
    expect(result.current.streaming).toBe(false);
    expect(result.current.loading).toBe(false);
  });

  it("resets state when switching conversation", async () => {
    service.getConversationState.mockResolvedValue({ messages: saved, asyncStatus: "none" });
    const { result, rerender } = setup({ conversationId: "c1" });
    await waitFor(() => expect(result.current.msgs).toEqual(saved));
    act(() => result.current.setInput("draft"));
    const key = result.current.composerKey;
    service.getConversationState.mockResolvedValue({ messages: [saved[0]], asyncStatus: "none" });
    rerender({ conversationId: "c2" });
    expect(result.current.input).toBe("");
    expect(result.current.composerKey).toBe(key + 1);
    await waitFor(() => expect(result.current.msgs).toEqual([saved[0]]));
  });
});

describe("useChatSession: send", () => {
  it("submit streams into the placeholder, assigns the new conversation and finalizes", async () => {
    const stream = controllableStream();
    service.streamChatMessage.mockImplementation(stream.impl);
    const events: unknown[] = [];
    const listener = (e: Event) => events.push((e as CustomEvent).detail);
    window.addEventListener("chats:updated", listener);
    const { result } = setup();

    act(() => {
      result.current.setInput("  hello  ");
      result.current.setAttachmentIds(["f1"]);
      result.current.setMentionedDocumentIds(["f1", "d2"]);
    });
    let done!: Promise<void>;
    act(() => {
      done = result.current.submit();
    });

    expect(service.streamChatMessage.mock.calls[0][0]).toEqual({
      message: "hello",
      conversationId: undefined,
      attachmentIds: ["f1", "d2"],
      modelLevel: "L2",
      editMessageId: undefined,
    });
    expect(result.current.input).toBe("");
    expect(result.current.attachmentIds).toEqual([]);
    expect(result.current.streaming).toBe(true);
    expect(result.current.loading).toBe(true);
    expect(nav.markNearBottom).toHaveBeenCalled();
    expect(result.current.msgs).toEqual([
      { id: "uuid-2", role: "user", content: "hello", files: ["f1", "d2"] },
      { id: "uuid-1", role: "assistant", content: "", status: "idle" },
    ]);

    stream.chunk({ conversationId: "900", userMessageId: "901" });
    expect(navigate).toHaveBeenCalledWith("/c/900", { replace: true, state: null });
    expect(api.patchTitle).toHaveBeenCalledWith("900", "hello");
    expect(result.current.conversationIdRef.current).toBe("900");
    expect(result.current.msgs[0].id).toBe("901");

    stream.chunk({ delta: "Hi" });
    stream.chunk({ delta: " there", status: "generating" as never });
    expect(result.current.msgs[1]).toMatchObject({ content: "Hi there", status: "generating" });

    await stream.finish({ id: "902", role: "assistant", content: "Hi there!", createdAt: "2026-01-01T00:00:00.000Z" });
    await act(() => done);
    window.removeEventListener("chats:updated", listener);

    expect(result.current.msgs[1]).toMatchObject({ id: "902", content: "Hi there!" });
    expect(result.current.streaming).toBe(false);
    expect(result.current.loading).toBe(false);
    expect(result.current.streamControllerRef.current).toBeNull();
    expect(events).toEqual([
      { conversationId: "900", prompt: "hello" },
      { conversationId: "900", prompt: "hello" },
    ]);
  });

  it("the route change to the created conversation does not reload history", async () => {
    const stream = controllableStream();
    service.streamChatMessage.mockImplementation(stream.impl);
    const { result, rerender } = setup();
    act(() => result.current.setInput("q"));
    act(() => {
      void result.current.submit();
    });
    stream.chunk({ conversationId: "900" });
    rerender({ conversationId: "900" });
    expect(service.getConversationState).not.toHaveBeenCalled();
    expect(result.current.msgs).toHaveLength(2);
    expect(result.current.streaming).toBe(true);
  });

  it("ignores empty input and sends while busy", async () => {
    const stream = controllableStream();
    service.streamChatMessage.mockImplementation(stream.impl);
    const { result } = setup();
    await act(() => result.current.submit());
    expect(service.streamChatMessage).not.toHaveBeenCalled();
    act(() => result.current.sendPrompt("one"));
    act(() => result.current.sendPrompt("two"));
    expect(service.streamChatMessage).toHaveBeenCalledTimes(1);
    expect(service.streamChatMessage.mock.calls[0][0]).toMatchObject({ message: "one", attachmentIds: [] });
  });

  it("error chunk shows inline warning; thrown stream marks error", async () => {
    const stream = controllableStream();
    service.streamChatMessage.mockImplementation(stream.impl);
    const { result } = setup();
    act(() => result.current.sendPrompt("q"));
    stream.chunk({ error: "boom" });
    expect(result.current.msgs[1].content).toBe("⚠️ boom");
    expect(result.current.error).toBe("");
    await stream.fail(new Error("net"));
    expect(result.current.error).toBe("Không thể nhận câu trả lời. Vui lòng thử lại.");
    expect(result.current.msgs[1]).toMatchObject({ content: "⚠️ boom", status: "error" });
    expect(result.current.streaming).toBe(false);
    expect(result.current.loading).toBe(false);
  });

  it("runInProgress drops optimistic messages, restores input and flags running elsewhere", async () => {
    const stream = controllableStream();
    service.streamChatMessage.mockImplementation(stream.impl);
    const { result } = setup();
    act(() => result.current.sendPrompt("again"));
    stream.chunk({ runInProgress: true });
    expect(result.current.msgs).toEqual([]);
    expect(result.current.input).toBe("again");
    expect(result.current.runningElsewhere).toBe(true);
  });

  it("violation drops optimistic messages and shows the reason", async () => {
    const stream = controllableStream();
    service.streamChatMessage.mockImplementation(stream.impl);
    const { result } = setup();
    act(() => result.current.sendPrompt("bad"));
    stream.chunk({ violation: "nope" });
    expect(result.current.msgs).toEqual([]);
    expect(result.current.input).toBe("bad");
    expect(result.current.error).toBe("nope");
  });
});

describe("useChatSession: stop and stale sessions", () => {
  it("stopReply on a new chat aborts the local stream; late chunks are ignored", async () => {
    const stream = controllableStream();
    service.streamChatMessage.mockImplementation(stream.impl);
    const { result } = setup();
    act(() => result.current.sendPrompt("q"));
    await act(() => result.current.stopReply());
    expect(stream.signal?.aborted).toBe(true);
    expect(api.stopReply).not.toHaveBeenCalled();
    stream.chunk({ delta: "late" });
    expect(result.current.msgs[1].content).toBe("");
    // Aborted session: finally does not reset, as before.
    await stream.fail(new Error("aborted"));
    expect(result.current.streaming).toBe(true);
  });

  it("stopReply on a saved chat asks the backend and swallows errors", async () => {
    const { result } = setup({ conversationId: "c1" });
    await waitFor(() => expect(result.current.loading).toBe(false));
    api.stopReply.mockRejectedValue(new Error("409"));
    await act(() => result.current.stopReply());
    expect(api.stopReply).toHaveBeenCalledWith("c1");
  });

  it("switching conversation mid-stream aborts it and keeps late chunks out", async () => {
    const stream = controllableStream();
    service.streamChatMessage.mockImplementation(stream.impl);
    service.getConversationState.mockResolvedValue({ messages: saved, asyncStatus: "none" });
    const { result, rerender } = setup({ conversationId: "c1" });
    await waitFor(() => expect(result.current.loading).toBe(false));
    act(() => result.current.sendPrompt("q"));
    service.getConversationState.mockResolvedValue({ messages: [saved[0]], asyncStatus: "none" });
    rerender({ conversationId: "c2" });
    expect(stream.signal?.aborted).toBe(true);
    expect(result.current.streaming).toBe(false);
    await waitFor(() => expect(result.current.msgs).toEqual([saved[0]]));
    stream.chunk({ delta: "late" });
    await stream.finish({ id: "x", role: "assistant", content: "late" });
    expect(result.current.msgs).toEqual([saved[0]]);
  });

  it("unmount aborts the stream", () => {
    const stream = controllableStream();
    service.streamChatMessage.mockImplementation(stream.impl);
    const { result, unmount } = setup();
    act(() => result.current.sendPrompt("q"));
    unmount();
    expect(stream.signal?.aborted).toBe(true);
  });
});

describe("useChatSession: follow running reply", () => {
  it("violation removes the placeholder; failure shows the error", async () => {
    const { result } = setup({ conversationId: "c1" });
    await waitFor(() => expect(result.current.loading).toBe(false));

    const stream = controllableStream();
    api.resumeReply.mockImplementation((_id: string, c: OnChunk, f: OnFinish, e: unknown, s?: AbortSignal) =>
      stream.impl(undefined, c, f, e, s),
    );
    act(() => {
      void result.current.followRunningReply();
    });
    expect(result.current.msgs).toHaveLength(1);
    stream.chunk({ violation: "v" });
    expect(result.current.msgs).toEqual([]);
    expect(result.current.error).toBe("v");
    await stream.finish({ id: "z", role: "assistant", content: "" });

    api.resumeReply.mockRejectedValue(new Error("finished"));
    await act(() => result.current.followRunningReply());
    expect(result.current.msgs).toEqual([]);
    expect(result.current.error).toBe("finished");
    expect(result.current.streaming).toBe(false);
  });

  it("does nothing without a conversation", async () => {
    const { result } = setup();
    await act(() => result.current.followRunningReply());
    expect(api.resumeReply).not.toHaveBeenCalled();
    expect(result.current.msgs).toEqual([]);
  });
});

describe("useChatSession: edit and regenerate", () => {
  it("edit truncates, streams with editMessageId and reloads the saved branch", async () => {
    service.getConversationState.mockResolvedValue({ messages: saved, asyncStatus: "none" });
    const { result } = setup({ conversationId: "c1" });
    await waitFor(() => expect(result.current.msgs).toEqual(saved));

    const stream = controllableStream();
    service.streamChatMessage.mockImplementation(stream.impl);
    let done!: Promise<void>;
    act(() => {
      done = result.current.handleEdit(0, "edited");
    });
    expect(result.current.msgs).toEqual([
      { id: "101", role: "user", content: "edited" },
      { id: "uuid-1", role: "assistant", content: "", status: "idle" },
    ]);
    expect(service.streamChatMessage.mock.calls[0][0]).toEqual({
      message: "edited",
      conversationId: "c1",
      attachmentIds: [],
      modelLevel: "L2",
      editMessageId: "101",
    });
    stream.chunk({ error: "warn" });
    expect(result.current.error).toBe("warn");
    const branch: ChatMessage[] = [
      { id: "101", role: "user", content: "edited" },
      { id: "105", role: "assistant", content: "new" },
    ];
    service.getConversationState.mockResolvedValue({ messages: branch, asyncStatus: "none" });
    await stream.finish({ id: "105", role: "assistant", content: "new" });
    await act(() => done);
    expect(result.current.msgs).toEqual(branch);
    expect(result.current.loading).toBe(false);
  });

  it("edit reload 404 redirects; other reload errors show a message", async () => {
    service.getConversationState.mockResolvedValue({ messages: saved, asyncStatus: "none" });
    const { result } = setup({ conversationId: "c1" });
    await waitFor(() => expect(result.current.msgs).toEqual(saved));
    service.streamChatMessage.mockResolvedValue(undefined);

    service.getConversationState.mockRejectedValueOnce(new Error("x"));
    await act(() => result.current.handleEdit(0, "e1"));
    expect(result.current.error).toBe("Không thể tải lại cuộc trò chuyện. Vui lòng tải lại trang.");

    service.getConversationState.mockRejectedValueOnce(new ApiError("nf", 404));
    await act(() => result.current.handleEdit(0, "e2"));
    expect(navigate).toHaveBeenCalledWith("/chat", { replace: true });
  });

  it("refuses to edit an unsaved message", async () => {
    const { result } = setup();
    act(() => result.current.sendPrompt("q"));
    await act(() => result.current.handleEdit(0, "x"));
    // Busy: no-op, no error.
    expect(result.current.error).toBe("");
  });

  it("refuses to edit a message without a numeric id", async () => {
    service.getConversationState.mockResolvedValue({
      messages: [{ id: "tmp", role: "user", content: "a" }],
      asyncStatus: "none",
    });
    const { result } = setup({ conversationId: "c1" });
    await waitFor(() => expect(result.current.msgs).toHaveLength(1));
    await act(() => result.current.handleEdit(0, "x"));
    expect(result.current.error).toBe("Tin nhắn chưa được lưu. Hãy tải lại cuộc trò chuyện trước khi sửa.");
    expect(service.streamChatMessage).not.toHaveBeenCalled();
  });

  it("regenerate resends the previous user message", async () => {
    service.getConversationState.mockResolvedValue({ messages: saved, asyncStatus: "none" });
    const { result } = setup({ conversationId: "c1" });
    await waitFor(() => expect(result.current.msgs).toEqual(saved));
    service.streamChatMessage.mockResolvedValue(undefined);
    await act(() => result.current.handleRegenerate(1));
    expect(service.streamChatMessage.mock.calls[0][0]).toMatchObject({ message: "hi", editMessageId: "101" });
  });
});

describe("useChatSession: initial prompt from navigation", () => {
  it("sends it once for a new chat", () => {
    const stream = controllableStream();
    service.streamChatMessage.mockImplementation(stream.impl);
    const replace = vi.spyOn(window.history, "replaceState");
    const { result, rerender } = setup({ state: { initialPrompt: "from nav", initialAttachmentIds: ["a1"] } });
    expect(replace).toHaveBeenCalledWith({}, document.title);
    expect(result.current.msgs).toEqual([
      { id: "uuid-2", role: "user", content: "from nav", files: ["a1"] },
      { id: "uuid-1", role: "assistant", content: "", status: "idle" },
    ]);
    expect(service.streamChatMessage).toHaveBeenCalledTimes(1);
    expect(service.streamChatMessage.mock.calls[0][0]).toMatchObject({ message: "from nav", attachmentIds: ["a1"] });
    rerender({ state: { initialPrompt: "from nav", initialAttachmentIds: ["a1"] } });
    expect(service.streamChatMessage).toHaveBeenCalledTimes(1);
  });

  it("is ignored when a conversation is open", async () => {
    const { result } = setup({ conversationId: "c1", state: { initialPrompt: "x" } });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(service.streamChatMessage).not.toHaveBeenCalled();
  });
});
