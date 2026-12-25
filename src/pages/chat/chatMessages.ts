import { ApiError } from "../../api/client";
import type { ChatMessage } from "../../api/types";

export function assistantPlaceholder(id: string): ChatMessage {
  return { id, role: "assistant", content: "", status: "idle" };
}

/** IDs for an optimistic turn. The assistant ID is drawn first, as callers have always done. */
export function newTurnIds() {
  const assistantMsgId = crypto.randomUUID();
  const userMsgId = crypto.randomUUID();
  return { assistantMsgId, userMsgId };
}

export function optimisticTurn(
  ids: { assistantMsgId: string; userMsgId: string },
  content: string,
  files: string[],
): ChatMessage[] {
  return [{ id: ids.userMsgId, role: "user", content, files }, assistantPlaceholder(ids.assistantMsgId)];
}

export function patchMessage(
  msgs: ChatMessage[],
  id: string,
  patch: (msg: ChatMessage) => ChatMessage,
): ChatMessage[] {
  return msgs.map((msg) => (msg.id === id ? patch(msg) : msg));
}

export function withoutMessages(msgs: ChatMessage[], ...ids: (string | undefined)[]): ChatMessage[] {
  return msgs.filter((msg) => !ids.includes(msg.id));
}

/** Tell the sidebar the chat list changed. */
export function notifyChatsUpdated(detail?: { conversationId?: string; prompt: string }) {
  window.dispatchEvent(
    detail ? new CustomEvent("chats:updated", { detail }) : new CustomEvent("chats:updated"),
  );
}

export function isNotFound(err: unknown): boolean {
  return err instanceof ApiError && err.status === 404;
}
