import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Location, NavigateFunction } from "react-router-dom";
import { getConversationState } from "../../services/chat.service";
import { chatApi } from "../../api/chat.api";
import type { ChatMessage } from "../../api/types";
import type { AgentLevel } from "../../components/chat/ModifiedPromptInput";
import { useConversationNav } from "../../components/chat/useConversationNav";
import { useStreamRun } from "./useStreamRun";
import { useReplyStream } from "./useReplyStream";
import {
  assistantPlaceholder,
  isNotFound,
  newTurnIds,
  notifyChatsUpdated,
  optimisticTurn,
} from "./chatMessages";

interface UseChatSessionParams {
  conversationId?: string;
  newChatKey?: string;
  level: AgentLevel;
  t: (key: string) => string;
  navigate: NavigateFunction;
  location: Location;
}

/**
 * Owns the conversation's messages and composer state, conversation history
 * loading, the initial-prompt-from-navigation flow and edit/regenerate.
 * Stream lifecycle lives in `useStreamRun`, reply reading in `useReplyStream`.
 */
export function useChatSession({
  conversationId,
  newChatKey,
  level,
  t,
  navigate,
  location,
}: UseChatSessionParams) {
  const conversationIdRef = useRef<string | undefined>(conversationId);
  const pendingCreatedIdRef = useRef<string | undefined>(undefined);
  const stream = useStreamRun();
  const streamControllerRef = stream.controllerRef;

  const [composerKey, setComposerKey] = useState(0);
  const [error, setError] = useState("");
  // Set when the backend says a reply is already running. The user chooses
  // whether to follow it; it is never resumed automatically.
  const [runningElsewhere, setRunningElsewhere] = useState(false);

  const [msgs, setMsgs] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(() => Boolean(conversationId));

  const [attachmentIds, setAttachmentIds] = useState<string[]>([]);
  const [mentionedDocumentIds, setMentionedDocumentIds] = useState<string[]>([]);

  useEffect(() => {
    // The first SSE event assigns an ID to the chat already visible on screen.
    // Do not reload incomplete server history over the live response.
    if (conversationId && pendingCreatedIdRef.current === conversationId) {
      pendingCreatedIdRef.current = undefined;
      return;
    }

    let cancelled = false;
    stream.cancel();
    conversationIdRef.current = conversationId;
    pendingCreatedIdRef.current = undefined;
    setMsgs([]);
    setInput("");
    setError("");
    setRunningElsewhere(false);
    setLoading(Boolean(conversationId));
    setAttachmentIds([]);
    setMentionedDocumentIds([]);
    setComposerKey((key) => key + 1);

    if (conversationId) {
      getConversationState(conversationId)
        .then(({ messages, asyncStatus }) => {
          if (cancelled) return;
          setMsgs(messages);
          // A reply is queued or being written in the background (for example
          // after a reload, or opening the chat from the sidebar while other
          // chats are busy): follow it so the user sees it arrive.
          if (asyncStatus !== "none") void followRunningReply();
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          if (isNotFound(err)) {
            navigate("/chat", { replace: true });
            notifyChatsUpdated();
            return;
          }
          setError(t("loadError"));
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId, newChatKey]);

  const {
    scrollRef,
    bottomRef,
    registerMessageRef,
    showJumpToLatest,
    navItems,
    activeId,
    handleScroll,
    scrollToBottom,
    scrollToMessage,
    markNearBottom,
  } = useConversationNav(msgs, loading);

  const { sendReply, followRunningReply } = useReplyStream({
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
  });

  const busy = () => loading || streamControllerRef.current !== null;

  /** Show an optimistic user turn plus reply placeholder, then stream the reply. */
  function sendNewTurn(text: string, attachments: string[], mentions: string[]) {
    const ids = newTurnIds();
    const files = Array.from(new Set([...attachments, ...mentions]));
    setMsgs((m) => [...m, ...optimisticTurn(ids, text, files)]);
    return sendReply(
      {
        message: text,
        conversationId: conversationIdRef.current,
        attachmentIds: attachments,
        mentionedDocumentIds: mentions,
        userMsgId: ids.userMsgId,
      },
      ids.assistantMsgId,
    );
  }

  async function submit(e?: FormEvent) {
    e?.preventDefault();
    const empty = !input.trim() && attachmentIds.length === 0 && mentionedDocumentIds.length === 0;
    if (empty || busy()) return;
    const text = input.trim();
    const currentAttachments = [...attachmentIds];
    const currentMentions = [...mentionedDocumentIds];
    setInput("");
    setAttachmentIds([]);
    setMentionedDocumentIds([]);
    await sendNewTurn(text, currentAttachments, currentMentions);
  }

  function sendPrompt(prompt: string) {
    if (busy()) return;
    setInput("");
    setAttachmentIds([]);
    setMentionedDocumentIds([]);
    void sendNewTurn(prompt, [], []);
  }

  // Send the prompt (and attachments) handed over by navigation, once per new chat.
  useEffect(() => {
    const navState = location.state as {
      initialPrompt?: string;
      initialAttachmentIds?: string[];
    } | null;
    if (conversationId || !navState?.initialPrompt) return;
    const prompt = navState.initialPrompt;
    const attachments = navState.initialAttachmentIds ?? [];
    window.history.replaceState({}, document.title);

    const ids = newTurnIds();
    setMsgs(optimisticTurn(ids, prompt, attachments));
    void sendReply(
      { message: prompt, attachmentIds: attachments, userMsgId: ids.userMsgId },
      ids.assistantMsgId,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newChatKey]);

  /** Ask the backend to stop the running reply; the stream then ends with `stopped`. */
  async function stopReply() {
    const id = conversationIdRef.current;
    if (!id) {
      // A new chat whose ID has not arrived yet: just stop reading.
      streamControllerRef.current?.abort();
      return;
    }
    try {
      await chatApi.stopReply(id);
    } catch {
      // 409: it already finished. Nothing to stop.
    }
  }

  async function handleEdit(index: number, newContent: string) {
    if (busy()) return;
    const target = msgs[index];
    const savedConversation = conversationIdRef.current;
    if (!savedConversation || target?.role !== "user" || !/^\d+$/.test(target.id)) {
      setError("Tin nhắn chưa được lưu. Hãy tải lại cuộc trò chuyện trước khi sửa.");
      return;
    }
    const assistantMsgId = crypto.randomUUID();
    setMsgs((m) => [
      ...m.slice(0, index),
      { ...m[index], content: newContent },
      assistantPlaceholder(assistantMsgId),
    ]);
    await sendReply(
      { message: newContent, conversationId: savedConversation, editMessageId: target.id },
      assistantMsgId,
    );
  }

  async function handleRegenerate(index: number) {
    if (busy()) return;
    const userIndex = msgs.slice(0, index).findLastIndex((message) => message.role === "user");
    if (userIndex < 0) return;
    await handleEdit(userIndex, msgs[userIndex].content);
  }

  return {
    conversationIdRef,
    streamControllerRef,
    composerKey,
    error,
    setError,
    runningElsewhere,
    streaming: stream.streaming,
    msgs,
    input,
    setInput,
    loading,
    attachmentIds,
    setAttachmentIds,
    mentionedDocumentIds,
    setMentionedDocumentIds,
    submit,
    sendPrompt,
    stopReply,
    followRunningReply,
    handleEdit,
    handleRegenerate,
    scrollRef,
    bottomRef,
    registerMessageRef,
    showJumpToLatest,
    navItems,
    activeId,
    handleScroll,
    scrollToBottom,
    scrollToMessage,
  };
}
