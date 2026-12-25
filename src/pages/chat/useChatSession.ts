import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Location, NavigateFunction } from "react-router-dom";
import { getConversationState, streamChatMessage } from "../../services/chat.service";
import { ApiError } from "../../api/client";
import { chatApi } from "../../api/chat.api";
import type { ChatMessage, ChatStreamChunk } from "../../api/types";
import { cachePromptSnippet } from "../../lib/chatTitle";
import type { AgentLevel } from "../../components/chat/ModifiedPromptInput";
import { useConversationNav } from "../../components/chat/useConversationNav";
import { mergeFinalMessage, mergeStreamChunk } from "./streamMerge";

interface UseChatSessionParams {
  conversationId?: string;
  newChatKey?: string;
  level: AgentLevel;
  t: (key: string) => string;
  navigate: NavigateFunction;
  location: Location;
}

/**
 * Owns the conversation's messages, the send/stream/abort lifecycle (including
 * following a reply already running elsewhere), conversation history loading,
 * the initial-prompt-from-navigation flow, and the message scroll navigation
 * that depends on the same `msgs`/`loading` state.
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
  const streamControllerRef = useRef<AbortController | null>(null);
  const sessionRef = useRef(0);

  const [composerKey, setComposerKey] = useState(0);
  const [error, setError] = useState("");
  // Set when the backend says a reply is already running. The user chooses
  // whether to follow it; it is never resumed automatically.
  const [runningElsewhere, setRunningElsewhere] = useState(false);
  // True while this page is reading a reply stream (send or resume); shows the Stop button.
  const [streaming, setStreaming] = useState(false);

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
    streamControllerRef.current?.abort();
    streamControllerRef.current = null;
    setStreaming(false);
    sessionRef.current += 1;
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
          if (err instanceof ApiError && err.status === 404) {
            navigate("/chat", { replace: true });
            window.dispatchEvent(new CustomEvent("chats:updated"));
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

  useEffect(() => {
    return () => {
      streamControllerRef.current?.abort();
      sessionRef.current += 1;
    };
  }, []);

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

  async function processStream(
    payload: {
      message: string;
      conversationId?: string;
      attachmentIds?: string[];
      mentionedDocumentIds?: string[];
      userMsgId?: string;
      editMessageId?: string;
    },
    assistantMsgId: string,
  ) {
    const controller = new AbortController();
    streamControllerRef.current = controller;
    setStreaming(true);
    const session = ++sessionRef.current;
    const isCurrent = () => session === sessionRef.current && !controller.signal.aborted;

    markNearBottom();
    setError("");
    setLoading(true);

    try {
      await streamChatMessage(
        {
          message: payload.message,
          conversationId: payload.conversationId,
          // The backend has a single attachment list; mentioned documents are attachments too.
          attachmentIds: Array.from(
            new Set([
              ...(payload.attachmentIds ?? []),
              ...(payload.mentionedDocumentIds ?? []),
            ]),
          ),
          modelLevel: level,
          editMessageId: payload.editMessageId,
        },
        (chunk: ChatStreamChunk) => {
          if (!isCurrent()) return;
          if (payload.editMessageId && chunk.error) setError(chunk.error);
          if (chunk.userMessageId && payload.userMsgId) {
            const savedUserId = chunk.userMessageId;
            setMsgs((prev) => prev.map((msg) => msg.id === payload.userMsgId ? { ...msg, id: savedUserId } : msg));
          }
          if (chunk.runInProgress) {
            // The message was not saved: drop the optimistic user message and
            // the empty reply placeholder, keep the text for a retry.
            setMsgs((prev) => prev.filter((msg) => msg.id !== assistantMsgId && msg.id !== payload.userMsgId));
            if (payload.message) setInput(payload.message);
            setRunningElsewhere(true);
            return;
          }
          if (chunk.violation) {
            // Rejected by moderation and not saved: drop the optimistic messages,
            // keep the text so the user can edit it, and show why.
            setMsgs((prev) => prev.filter((msg) => msg.id !== assistantMsgId && msg.id !== payload.userMsgId));
            if (payload.message) setInput(payload.message);
            setError(chunk.violation);
            return;
          }
          if (chunk.conversationId && !conversationIdRef.current) {
            conversationIdRef.current = chunk.conversationId;
            pendingCreatedIdRef.current = chunk.conversationId;
            const promptText = payload.message;
            if (promptText) {
              const snippet = cachePromptSnippet(chunk.conversationId, promptText, 50);
              if (snippet) chatApi.patchTitle(chunk.conversationId, snippet).catch(() => {});
            }
            navigate(`/c/${chunk.conversationId}`, { replace: true, state: location.state });
            window.dispatchEvent(
              new CustomEvent("chats:updated", {
                detail: { conversationId: chunk.conversationId, prompt: payload.message },
              }),
            );
          }

          setMsgs((prev) =>
            prev.map((msg) => (msg.id === assistantMsgId ? mergeStreamChunk(msg, chunk) : msg)),
          );
        },
        (finalMsg) => {
          if (!isCurrent()) return;
          setMsgs((prev) =>
            prev.map((msg) =>
              msg.id === assistantMsgId ? mergeFinalMessage(msg, finalMsg, assistantMsgId) : msg,
            ),
          );
          window.dispatchEvent(
            new CustomEvent("chats:updated", {
              detail: { conversationId: conversationIdRef.current, prompt: payload.message },
            }),
          );
        },
        undefined,
        controller.signal,
      );
    } catch {
      if (!isCurrent()) return;
      const message = "Không thể nhận câu trả lời. Vui lòng thử lại.";
      setError(message);
      setMsgs((current) =>
        current.map((item) =>
          item.id === assistantMsgId
            ? { ...item, content: item.content || message, status: "error" }
            : item,
        ),
      );
    } finally {
      if (isCurrent()) {
        if (payload.editMessageId && payload.conversationId) {
          // The edit may have committed even if streaming/indexing failed.
          // Reload Mongo's branch instead of restoring a stale optimistic tail.
          try {
            const saved = await getConversationState(payload.conversationId);
            if (isCurrent()) setMsgs(saved.messages);
          } catch (err: unknown) {
            if (isCurrent()) {
              if (err instanceof ApiError && err.status === 404) {
                navigate("/chat", { replace: true });
                window.dispatchEvent(new CustomEvent("chats:updated"));
              } else {
                setError("Không thể tải lại cuộc trò chuyện. Vui lòng tải lại trang.");
              }
            }
          }
        }
        if (isCurrent()) {
          setLoading(false);
          streamControllerRef.current = null;
          setStreaming(false);
        }
      }
    }
  }

  async function submit(e?: FormEvent) {
    e?.preventDefault();
    if (
      (!input.trim() && attachmentIds.length === 0 && mentionedDocumentIds.length === 0) ||
      loading ||
      streamControllerRef.current
    ) {
      return;
    }

    const text = input.trim();
    setInput("");

    const currentAttachments = [...attachmentIds];
    const currentMentions = [...mentionedDocumentIds];
    setAttachmentIds([]);
    setMentionedDocumentIds([]);

    const assistantMsgId = crypto.randomUUID();
    const userMsgId = crypto.randomUUID();

    setMsgs((m) => [
      ...m,
      {
        id: userMsgId,
        role: "user",
        content: text,
        files: Array.from(new Set([...currentAttachments, ...currentMentions])),
      },
      { id: assistantMsgId, role: "assistant", content: "", status: "idle" },
    ]);

    await processStream(
      {
        message: text,
        conversationId: conversationIdRef.current,
        attachmentIds: currentAttachments,
        mentionedDocumentIds: currentMentions,
        userMsgId,
      },
      assistantMsgId,
    );
  }

  function sendPrompt(prompt: string) {
    if (loading || streamControllerRef.current) return;
    setInput("");
    setAttachmentIds([]);
    setMentionedDocumentIds([]);

    const assistantMsgId = crypto.randomUUID();
    const userMsgId = crypto.randomUUID();

    setMsgs((m) => [
      ...m,
      { id: userMsgId, role: "user", content: prompt, files: [] },
      { id: assistantMsgId, role: "assistant", content: "", status: "idle" },
    ]);

    void processStream(
      {
        message: prompt,
        conversationId: conversationIdRef.current,
        attachmentIds: [],
        mentionedDocumentIds: [],
        userMsgId,
      },
      assistantMsgId,
    );
  }

  // Handle incoming initial prompt and attachments
  useEffect(() => {
    const navState = location.state as {
      initialPrompt?: string;
      initialAttachmentIds?: string[];
    } | null;

    if (!conversationId && navState?.initialPrompt) {
      const prompt = navState.initialPrompt;
      const attachments = navState.initialAttachmentIds ?? [];

      window.history.replaceState({}, document.title);

      const assistantMsgId = crypto.randomUUID();
      const userMsgId = crypto.randomUUID();

      setMsgs([
        {
          id: userMsgId,
          role: "user",
          content: prompt,
          files: attachments,
        },
        { id: assistantMsgId, role: "assistant", content: "", status: "idle" },
      ]);

      void processStream(
        {
          message: prompt,
          attachmentIds: attachments,
          userMsgId,
        },
        assistantMsgId,
      );
    }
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

  /** Follow the reply that is queued or running: on opening the chat, or when the user asks to. */
  async function followRunningReply() {
    const id = conversationIdRef.current;
    if (!id || streamControllerRef.current) return;
    setRunningElsewhere(false);
    const assistantMsgId = crypto.randomUUID();
    setMsgs((m) => [...m, { id: assistantMsgId, role: "assistant", content: "", status: "idle" }]);

    const controller = new AbortController();
    streamControllerRef.current = controller;
    setStreaming(true);
    const session = ++sessionRef.current;
    const isCurrent = () => session === sessionRef.current && !controller.signal.aborted;
    markNearBottom();
    setError("");
    setLoading(true);
    const update = (patch: (msg: ChatMessage) => ChatMessage) =>
      setMsgs((prev) => prev.map((msg) => (msg.id === assistantMsgId ? patch(msg) : msg)));
    try {
      await chatApi.resumeReply(
        id,
        (chunk) => {
          if (!isCurrent()) return;
          if (chunk.violation) {
            setMsgs((prev) => prev.filter((msg) => msg.id !== assistantMsgId));
            setError(chunk.violation);
            return;
          }
          update((msg) => mergeStreamChunk(msg, chunk));
        },
        (finalMsg) => {
          if (!isCurrent()) return;
          update((msg) => mergeFinalMessage(msg, finalMsg, assistantMsgId));
          window.dispatchEvent(new CustomEvent("chats:updated"));
        },
        undefined,
        controller.signal,
      );
    } catch (err) {
      if (!isCurrent()) return;
      // 400/409: the reply finished before we connected. Drop the placeholder.
      setMsgs((prev) => prev.filter((msg) => msg.id !== assistantMsgId));
      setError((err as Error).message || "Không thể theo dõi câu trả lời.");
    } finally {
      if (isCurrent()) {
        setLoading(false);
        streamControllerRef.current = null;
        setStreaming(false);
      }
    }
  }

  async function handleEdit(index: number, newContent: string) {
    if (loading || streamControllerRef.current) return;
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
      { id: assistantMsgId, role: "assistant", content: "", status: "idle" },
    ]);

    await processStream(
      {
        message: newContent,
        conversationId: savedConversation,
        editMessageId: target.id,
      },
      assistantMsgId,
    );
  }

  async function handleRegenerate(index: number) {
    if (loading || streamControllerRef.current) return;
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
    streaming,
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

