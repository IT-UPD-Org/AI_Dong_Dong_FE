import type { Dispatch, MutableRefObject, SetStateAction } from "react";
import type { Location, NavigateFunction } from "react-router-dom";
import { getConversationState, streamChatMessage } from "../../services/chat.service";
import { chatApi } from "../../api/chat.api";
import type { ChatMessage, ChatStreamChunk } from "../../api/types";
import { cachePromptSnippet } from "../../lib/chatTitle";
import type { AgentLevel } from "../../components/chat/ModifiedPromptInput";
import { mergeFinalMessage, mergeStreamChunk } from "./streamMerge";
import type { StreamRun } from "./useStreamRun";
import {
  assistantPlaceholder,
  isNotFound,
  notifyChatsUpdated,
  patchMessage,
  withoutMessages,
} from "./chatMessages";

export interface SendPayload {
  message: string;
  conversationId?: string;
  attachmentIds?: string[];
  mentionedDocumentIds?: string[];
  userMsgId?: string;
  editMessageId?: string;
}

interface ReplyStreamDeps {
  level: AgentLevel;
  navigate: NavigateFunction;
  location: Location;
  conversationIdRef: MutableRefObject<string | undefined>;
  pendingCreatedIdRef: MutableRefObject<string | undefined>;
  stream: {
    controllerRef: MutableRefObject<AbortController | null>;
    begin: () => StreamRun;
    end: () => void;
  };
  setMsgs: Dispatch<SetStateAction<ChatMessage[]>>;
  setInput: Dispatch<SetStateAction<string>>;
  setError: Dispatch<SetStateAction<string>>;
  setLoading: Dispatch<SetStateAction<boolean>>;
  setRunningElsewhere: Dispatch<SetStateAction<boolean>>;
  markNearBottom: () => void;
}

const RECEIVE_ERROR = "Không thể nhận câu trả lời. Vui lòng thử lại.";
const RELOAD_ERROR = "Không thể tải lại cuộc trò chuyện. Vui lòng tải lại trang.";

/**
 * Reads reply streams into the message list: a new or edited message
 * (`sendReply`) or a reply already running on the server (`followRunningReply`).
 */
export function useReplyStream(deps: ReplyStreamDeps) {
  const {
    level,
    navigate,
    location,
    conversationIdRef,
    pendingCreatedIdRef,
    stream,
    setMsgs,
    setInput,
    setError,
    setLoading,
    setRunningElsewhere,
    markNearBottom,
  } = deps;

  function startRun(): StreamRun {
    const run = stream.begin();
    markNearBottom();
    setError("");
    setLoading(true);
    return run;
  }

  function finishRun() {
    setLoading(false);
    stream.end();
  }

  /** The first chunk of a new chat carries its ID: adopt it, name the chat and move to its URL. */
  function adoptCreatedConversation(id: string, prompt: string) {
    conversationIdRef.current = id;
    pendingCreatedIdRef.current = id;
    if (prompt) {
      const snippet = cachePromptSnippet(id, prompt, 50);
      if (snippet) chatApi.patchTitle(id, snippet).catch(() => {});
    }
    navigate(`/c/${id}`, { replace: true, state: location.state });
    notifyChatsUpdated({ conversationId: id, prompt });
  }

  /** Remove the unsaved optimistic turn and give the text back for a retry. */
  function dropUnsavedTurn(payload: SendPayload, assistantMsgId: string) {
    setMsgs((prev) => withoutMessages(prev, assistantMsgId, payload.userMsgId));
    if (payload.message) setInput(payload.message);
  }

  function handleSendChunk(chunk: ChatStreamChunk, payload: SendPayload, assistantMsgId: string) {
    if (payload.editMessageId && chunk.error) setError(chunk.error);
    if (chunk.userMessageId && payload.userMsgId) {
      const savedUserId = chunk.userMessageId;
      setMsgs((prev) => patchMessage(prev, payload.userMsgId!, (msg) => ({ ...msg, id: savedUserId })));
    }
    if (chunk.runInProgress) {
      // Not saved because another reply is running.
      dropUnsavedTurn(payload, assistantMsgId);
      setRunningElsewhere(true);
      return;
    }
    if (chunk.violation) {
      // Rejected by moderation and not saved: show why.
      dropUnsavedTurn(payload, assistantMsgId);
      setError(chunk.violation);
      return;
    }
    if (chunk.conversationId && !conversationIdRef.current) {
      adoptCreatedConversation(chunk.conversationId, payload.message);
    }
    setMsgs((prev) => patchMessage(prev, assistantMsgId, (msg) => mergeStreamChunk(msg, chunk)));
  }

  /** The edit may have committed even if streaming failed: reload the saved branch. */
  async function reloadEditedBranch(conversationId: string, isCurrent: () => boolean) {
    try {
      const saved = await getConversationState(conversationId);
      if (isCurrent()) setMsgs(saved.messages);
    } catch (err: unknown) {
      if (!isCurrent()) return;
      if (isNotFound(err)) {
        navigate("/chat", { replace: true });
        notifyChatsUpdated();
      } else {
        setError(RELOAD_ERROR);
      }
    }
  }

  async function sendReply(payload: SendPayload, assistantMsgId: string) {
    const { signal, isCurrent } = startRun();
    try {
      await streamChatMessage(
        {
          message: payload.message,
          conversationId: payload.conversationId,
          // The backend has a single attachment list; mentioned documents are attachments too.
          attachmentIds: Array.from(
            new Set([...(payload.attachmentIds ?? []), ...(payload.mentionedDocumentIds ?? [])]),
          ),
          modelLevel: level,
          editMessageId: payload.editMessageId,
        },
        (chunk) => {
          if (isCurrent()) handleSendChunk(chunk, payload, assistantMsgId);
        },
        (finalMsg) => {
          if (!isCurrent()) return;
          setMsgs((prev) =>
            patchMessage(prev, assistantMsgId, (msg) => mergeFinalMessage(msg, finalMsg, assistantMsgId)),
          );
          notifyChatsUpdated({ conversationId: conversationIdRef.current, prompt: payload.message });
        },
        undefined,
        signal,
      );
    } catch {
      if (!isCurrent()) return;
      setError(RECEIVE_ERROR);
      setMsgs((prev) =>
        patchMessage(prev, assistantMsgId, (msg) => ({
          ...msg,
          content: msg.content || RECEIVE_ERROR,
          status: "error",
        })),
      );
    } finally {
      if (isCurrent() && payload.editMessageId && payload.conversationId) {
        await reloadEditedBranch(payload.conversationId, isCurrent);
      }
      if (isCurrent()) finishRun();
    }
  }

  /** Follow the reply that is queued or running: on opening the chat, or when the user asks to. */
  async function followRunningReply() {
    const id = conversationIdRef.current;
    if (!id || stream.controllerRef.current) return;
    setRunningElsewhere(false);
    const assistantMsgId = crypto.randomUUID();
    setMsgs((m) => [...m, assistantPlaceholder(assistantMsgId)]);

    const { signal, isCurrent } = startRun();
    const update = (patch: (msg: ChatMessage) => ChatMessage) =>
      setMsgs((prev) => patchMessage(prev, assistantMsgId, patch));
    try {
      await chatApi.resumeReply(
        id,
        (chunk) => {
          if (!isCurrent()) return;
          if (chunk.violation) {
            setMsgs((prev) => withoutMessages(prev, assistantMsgId));
            setError(chunk.violation);
            return;
          }
          update((msg) => mergeStreamChunk(msg, chunk));
        },
        (finalMsg) => {
          if (!isCurrent()) return;
          update((msg) => mergeFinalMessage(msg, finalMsg, assistantMsgId));
          notifyChatsUpdated();
        },
        undefined,
        signal,
      );
    } catch (err) {
      if (!isCurrent()) return;
      // 400/409: the reply finished before we connected. Drop the placeholder.
      setMsgs((prev) => withoutMessages(prev, assistantMsgId));
      setError((err as Error).message || "Không thể theo dõi câu trả lời.");
    } finally {
      if (isCurrent()) finishRun();
    }
  }

  return { sendReply, followRunningReply };
}
