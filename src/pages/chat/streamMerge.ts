import { snowflakeDate } from "../../lib/snowflake";
import type { ChatMessage, ChatStreamChunk } from "../../api/types";

export function mergeStreamChunk(msg: ChatMessage, chunk: ChatStreamChunk): ChatMessage {
  return {
    ...msg,
    content:
      chunk.error !== undefined
        ? msg.content || `⚠️ ${chunk.error}`
        : chunk.delta !== undefined
          ? msg.content + chunk.delta
          : msg.content,
    status: chunk.status || msg.status,
    toolCalls: chunk.toolCalls ?? msg.toolCalls,
    steps: chunk.steps ?? msg.steps,
    ui_blocks: chunk.ui_blocks ?? msg.ui_blocks,
  };
}

export function mergeFinalMessage(
  msg: ChatMessage,
  finalMsg: ChatMessage,
  fallbackId: string,
): ChatMessage {
  const resolvedId = finalMsg.id || fallbackId;
  return {
    ...msg,
    id: resolvedId,
    content: finalMsg.content,
    createdAt:
      finalMsg.createdAt ??
      msg.createdAt ??
      snowflakeDate(resolvedId)?.toISOString() ??
      new Date().toISOString(),
    sources: finalMsg.sources,
    toolCalls: finalMsg.toolCalls,
    status: finalMsg.status,
    hidden: finalMsg.hidden,
    steps: finalMsg.steps,
    ui_blocks: finalMsg.ui_blocks ?? msg.ui_blocks,
  };
}
