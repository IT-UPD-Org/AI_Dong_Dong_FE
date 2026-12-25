import { describe, expect, it } from "vitest";
import { mergeFinalMessage, mergeStreamChunk } from "../pages/chat/streamMerge";
import type { ChatMessage, ChatStreamChunk } from "../api/types";

function baseMsg(overrides: Partial<ChatMessage> = {}): ChatMessage {
  return {
    id: "assistant-1",
    role: "assistant",
    content: "",
    status: "idle",
    ...overrides,
  };
}

describe("mergeStreamChunk", () => {
  it("appends delta text to existing content", () => {
    const msg = baseMsg({ content: "Hello" });
    const chunk: ChatStreamChunk = { delta: " world" };
    const result = mergeStreamChunk(msg, chunk);
    expect(result.content).toBe("Hello world");
  });

  it("leaves content unchanged when chunk has neither delta nor error", () => {
    const msg = baseMsg({ content: "Hello" });
    const chunk: ChatStreamChunk = { status: "thinking" };
    const result = mergeStreamChunk(msg, chunk);
    expect(result.content).toBe("Hello");
  });

  it("shows a fallback error marker when content is still empty", () => {
    const msg = baseMsg({ content: "" });
    const chunk: ChatStreamChunk = { error: "boom" };
    const result = mergeStreamChunk(msg, chunk);
    expect(result.content).toBe("⚠️ boom");
  });

  it("keeps existing content when an error arrives after partial content", () => {
    const msg = baseMsg({ content: "Partial answer" });
    const chunk: ChatStreamChunk = { error: "boom" };
    const result = mergeStreamChunk(msg, chunk);
    expect(result.content).toBe("Partial answer");
  });

  it("falls back to the message status when the chunk has none", () => {
    const msg = baseMsg({ status: "generating" });
    const result = mergeStreamChunk(msg, {});
    expect(result.status).toBe("generating");
  });

  it("overrides status, toolCalls, steps and ui_blocks when the chunk provides them", () => {
    const msg = baseMsg({
      status: "idle",
      toolCalls: [{ name: "old" } as never],
      steps: [{ text: "old-step" } as never],
      ui_blocks: [{ type: "old" } as never],
    });
    const chunk: ChatStreamChunk = {
      status: "generating",
      toolCalls: [{ name: "new" } as never],
      steps: [{ text: "new-step" } as never],
      ui_blocks: [{ type: "new" } as never],
    };
    const result = mergeStreamChunk(msg, chunk);
    expect(result.status).toBe("generating");
    expect(result.toolCalls).toEqual([{ name: "new" }]);
    expect(result.steps).toEqual([{ text: "new-step" }]);
    expect(result.ui_blocks).toEqual([{ type: "new" }]);
  });

  it("keeps existing toolCalls/steps/ui_blocks when the chunk omits them", () => {
    const msg = baseMsg({
      toolCalls: [{ name: "old" } as never],
      steps: [{ text: "old-step" } as never],
      ui_blocks: [{ type: "old" } as never],
    });
    const result = mergeStreamChunk(msg, {});
    expect(result.toolCalls).toEqual([{ name: "old" }]);
    expect(result.steps).toEqual([{ text: "old-step" }]);
    expect(result.ui_blocks).toEqual([{ type: "old" }]);
  });
});

describe("mergeFinalMessage", () => {
  it("uses finalMsg.id when present, otherwise the fallback id", () => {
    const msg = baseMsg({ id: "temp-id" });
    const withId = mergeFinalMessage(msg, baseMsg({ id: "real-id", content: "done" }), "fallback-id");
    expect(withId.id).toBe("real-id");

    const withoutId = mergeFinalMessage(msg, baseMsg({ id: "", content: "done" }), "fallback-id");
    expect(withoutId.id).toBe("fallback-id");
  });

  it("replaces content with the final message content", () => {
    const msg = baseMsg({ content: "streaming..." });
    const result = mergeFinalMessage(msg, baseMsg({ content: "final answer" }), "fallback-id");
    expect(result.content).toBe("final answer");
  });

  it("prefers finalMsg.createdAt over everything else", () => {
    const msg = baseMsg({ createdAt: "2024-01-01T00:00:00.000Z" });
    const finalMsg = baseMsg({ createdAt: "2024-02-02T00:00:00.000Z" });
    const result = mergeFinalMessage(msg, finalMsg, "fallback-id");
    expect(result.createdAt).toBe("2024-02-02T00:00:00.000Z");
  });

  it("falls back to msg.createdAt when finalMsg has none", () => {
    const msg = baseMsg({ createdAt: "2024-01-01T00:00:00.000Z" });
    const finalMsg = baseMsg({ createdAt: undefined });
    const result = mergeFinalMessage(msg, finalMsg, "fallback-id");
    expect(result.createdAt).toBe("2024-01-01T00:00:00.000Z");
  });

  it("falls back to a date derived from the resolved snowflake id when no createdAt is available", () => {
    // Snowflake id for a known relative-ms offset from SINCE_EPOCH (2026-01-01T00:00:00Z).
    const relativeMs = 5000n;
    const snowflakeId = (relativeMs << 8n).toString();
    const msg = baseMsg({ createdAt: undefined });
    const finalMsg = baseMsg({ id: snowflakeId, createdAt: undefined });
    const result = mergeFinalMessage(msg, finalMsg, "fallback-id");
    expect(result.createdAt).toBe(new Date(1767200400 * 1000 + 5000).toISOString());
  });

  it("copies sources, toolCalls, status and hidden from finalMsg", () => {
    const msg = baseMsg();
    const finalMsg = baseMsg({
      sources: [{ title: "src" }],
      toolCalls: [{ name: "tool" } as never],
      status: "completed",
      hidden: true,
      steps: [{ text: "step" } as never],
    });
    const result = mergeFinalMessage(msg, finalMsg, "fallback-id");
    expect(result.sources).toEqual([{ title: "src" }]);
    expect(result.toolCalls).toEqual([{ name: "tool" }]);
    expect(result.status).toBe("completed");
    expect(result.hidden).toBe(true);
    expect(result.steps).toEqual([{ text: "step" }]);
  });

  it("keeps msg.ui_blocks when finalMsg has none, else uses finalMsg.ui_blocks", () => {
    const msg = baseMsg({ ui_blocks: [{ type: "old" } as never] });

    const keepsOld = mergeFinalMessage(msg, baseMsg({ ui_blocks: undefined }), "fallback-id");
    expect(keepsOld.ui_blocks).toEqual([{ type: "old" }]);

    const usesNew = mergeFinalMessage(msg, baseMsg({ ui_blocks: [{ type: "new" } as never] }), "fallback-id");
    expect(usesNew.ui_blocks).toEqual([{ type: "new" }]);
  });
});
