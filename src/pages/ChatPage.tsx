import { FormEvent, Fragment, Suspense, lazy, memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
  streamChatMessage,
  getConversationState,
} from "../services/chat.service";
import { ConversationMessagesSkeleton } from "../components/chat/ConversationMessagesSkeleton";
import {
  AgentLevel,
  ModifiedPromptInput,
} from "../components/chat/ModifiedPromptInput";
import { ScrollToLatestButton } from "../components/chat/ScrollToLatestButton";
import { ConversationScrollbar } from "../components/chat/ConversationScrollbar";
import { useConversationNav } from "../components/chat/useConversationNav";
import { groupMessages } from "../lib/groupMessages";
import { cachePromptSnippet } from "../lib/chatTitle";
import { MessageBubble } from "../components/chat/MessageBubble";
import { MessageFeedbackPanel, type FeedbackMode } from "../components/chat/MessageFeedbackPanel";
import { type PreviewFile, getFileExtension } from "../lib/filePreviewUtils";
import { ApiError, buildApiUrl } from "../api/client";
import { documentApi } from "../api/document.api";
import { chatApi } from "../api/chat.api";
import { wayfindingApi } from "../api/wayfinding.api";
import type { ChatMessage, ChatStreamChunk, Document, WayfindingCandidate } from "../api/types";
import { useLanguage } from "../contexts/LanguageContext";
import { useAuth } from "../contexts/AuthContext";

const FilePreviewPanel = lazy(() =>
  import("../components/chat/FilePreviewPanel").then((m) => ({ default: m.FilePreviewPanel })),
);

function mergeStreamChunk(msg: ChatMessage, chunk: ChatStreamChunk): ChatMessage {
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

function mergeFinalMessage(
  msg: ChatMessage,
  finalMsg: ChatMessage,
  fallbackId: string,
): ChatMessage {
  return {
    ...msg,
    id: finalMsg.id || fallbackId,
    content: finalMsg.content,
    sources: finalMsg.sources,
    toolCalls: finalMsg.toolCalls,
    status: finalMsg.status,
    hidden: finalMsg.hidden,
    steps: finalMsg.steps,
    ui_blocks: finalMsg.ui_blocks ?? msg.ui_blocks,
  };
}

type Reaction = "like" | "dislike";

interface MessageRowProps {
  message: ChatMessage;
  steps?: import("../lib/groupMessages").ReplyStep[];
  userPrompt?: string;
  idx: number;
  reaction?: Reaction;
  regenerateDisabled: boolean;
  attachedFiles?: PreviewFile[];
  registerMessageRef: (id: string) => (el: HTMLDivElement | null) => void;
  onReact: (id: string, type: Reaction) => void;
  onRegenerate: (index: number) => void;
  onEdit: (index: number, newContent: string) => void;
  onReport: (id: string) => void;
  onPreviewFile: (file: PreviewFile) => void;
  onSelectWayfindingCandidate: (candidate: WayfindingCandidate) => void;
}

const MemoizedMessageRow = memo(function MemoizedMessageRow({
  message,
  steps,
  userPrompt,
  idx,
  reaction,
  regenerateDisabled,
  attachedFiles,
  registerMessageRef,
  onReact,
  onRegenerate,
  onEdit,
  onReport,
  onPreviewFile,
  onSelectWayfindingCandidate,
}: MessageRowProps) {
  const isUser = message.role === "user";
  const handleLike = useCallback(() => onReact(message.id, "like"), [onReact, message.id]);
  const handleDislike = useCallback(() => onReact(message.id, "dislike"), [onReact, message.id]);
  const handleRegen = useCallback(() => onRegenerate(idx), [onRegenerate, idx]);
  const handleEditMsg = useCallback((content: string) => onEdit(idx, content), [onEdit, idx]);
  const handleReportMsg = useCallback(() => onReport(message.id), [onReport, message.id]);
  const refCb = useMemo(
    () => (isUser ? registerMessageRef(message.id) : undefined),
    [isUser, registerMessageRef, message.id],
  );

  return (
    <MessageBubble
      message={message}
      steps={steps}
      userPrompt={userPrompt}
      ref={refCb}
      reaction={reaction}
      onLike={!isUser ? handleLike : undefined}
      onDislike={!isUser ? handleDislike : undefined}
      onRegenerate={!isUser ? handleRegen : undefined}
      onEdit={isUser ? handleEditMsg : undefined}
      onReport={!isUser ? handleReportMsg : undefined}
      regenerateDisabled={regenerateDisabled}
      onPreviewFile={onPreviewFile}
      attachedFiles={attachedFiles}
      onSelectWayfindingCandidate={onSelectWayfindingCandidate}
    />
  );
});

function EmptyStatePrompt() {
  const { t } = useLanguage();
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <div className="flex justify-center px-2 pb-2">
      <div
        className={`rounded-full border border-border bg-elevated/90 px-4 py-1.5 text-xs sm:text-sm font-semibold text-foreground shadow-sm backdrop-blur-md transition-all duration-500 ease-out ${
          shown ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0"
        }`}
      >
        <span className="flex items-center gap-2">
          <span className="size-2 rounded-full bg-brand-bright animate-pulse" />
          {t("askAnythingTitle")}
        </span>
      </div>
    </div>
  );
}

export function ChatPage() {
  const { t, language } = useLanguage();
  const { user } = useAuth();
  const displayName = user?.display_name?.trim();
  const { id: routeId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const conversationId = routeId || undefined;
  const newChatKey = (location.state as { newChatKey?: string } | null)?.newChatKey;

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
  const [level, setLevel] = useState<AgentLevel>("L2");
  const [reactions, setReactions] = useState<Record<string, Reaction>>({});
  // The reply whose feedback panel is open, and which tab: opened by like/dislike or report, never on its own.
  const [feedbackFor, setFeedbackFor] = useState<{ id: string; mode: FeedbackMode } | null>(null);

  const [attachmentIds, setAttachmentIds] = useState<string[]>([]);
  const [mentionedDocumentIds, setMentionedDocumentIds] = useState<string[]>([]);

  // File Preview Workspace state
  const [previewFile, setPreviewFile] = useState<PreviewFile | null>(null);
  const [isPreviewExpanded, setIsPreviewExpanded] = useState(false);
  const [docsMap, setDocsMap] = useState<Record<string, Document>>({});
  const fetchedDocIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    let mounted = true;
    documentApi
      .listDocuments(1, 100)
      .then(({ items: docs }) => {
        if (!mounted) return;
        setDocsMap((prev) => {
          const next = { ...prev };
          for (const d of docs) next[d.document_id] = d;
          return next;
        });
      })
      .catch(() => {});

    const unsub = documentApi.subscribe(({ doc }) => {
      setDocsMap((prev) => ({ ...prev, [doc.document_id]: doc }));
    });

    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  useEffect(() => {
    const unknownIds = new Set<string>();
    for (const msg of msgs) {
      for (const fid of msg.files || []) {
        if (!docsMap[fid] && !fetchedDocIdsRef.current.has(fid)) {
          unknownIds.add(fid);
        }
      }
    }
    if (unknownIds.size === 0) return;

    let cancelled = false;
    for (const fid of unknownIds) {
      fetchedDocIdsRef.current.add(fid);
      documentApi
        .getDocument(fid)
        .then((doc) => {
          if (!cancelled) {
            setDocsMap((prev) => ({ ...prev, [doc.document_id]: doc }));
          }
        })
        .catch(() => {});
    }

    return () => {
      cancelled = true;
    };
  }, [msgs, docsMap]);

  const groupedItems = useMemo(() => {
    const items = groupMessages(msgs);
    let lastUserPrompt: string | undefined;
    return items.map((item) => {
      if (item.message.role === "user") {
        lastUserPrompt = item.message.content;
        return { item, precedingUserPrompt: undefined as string | undefined };
      }
      return { item, precedingUserPrompt: lastUserPrompt };
    });
  }, [msgs]);

  const attachedFilesByMessageId = useMemo(() => {
    const result = new Map<string, PreviewFile[]>();
    for (const message of msgs) {
      const hasFiles = Boolean(message.files && message.files.length > 0);
      const hasSources = Boolean(message.sources && message.sources.length > 0);
      if (!hasFiles && !hasSources) continue;

      const files: PreviewFile[] = [];
      const seen = new Set<string>();

      for (const fid of message.files ?? []) {
        if (seen.has(fid)) continue;
        seen.add(fid);
        const doc = docsMap[fid];
        if (doc) {
          files.push({
            id: doc.document_id,
            name: doc.filename || doc.title,
            url: doc.file_url || buildApiUrl(`/api/files/${doc.document_id}`),
            extension: getFileExtension(doc.filename),
            size: doc.size_bytes,
            source: "attachment",
          });
        } else {
          files.push({
            id: fid,
            name: `Tài liệu đính kèm`,
            url: buildApiUrl(`/api/files/${fid}`),
            extension: "pdf",
            source: "attachment",
          });
        }
      }

      for (const src of message.sources ?? []) {
        const id = src.document_id || src.url || src.title;
        if (seen.has(id)) continue;
        seen.add(id);

        const url = src.url || (src.document_id ? buildApiUrl(`/api/files/${src.document_id}`) : "");
        if (url) {
          files.push({
            id: src.document_id,
            name: src.title || "Tài liệu nguồn",
            url,
            extension: getFileExtension(src.title || url) || "pdf",
            source: "source",
          });
        }
      }

      if (files.length > 0) result.set(message.id, files);
    }
    return result;
  }, [msgs, docsMap]);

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
    setReactions({});
    setFeedbackFor(null);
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
  }, [conversationId, newChatKey]);

  useEffect(() => {
    return () => {
      streamControllerRef.current?.abort();
      sessionRef.current += 1;
    };
  }, []);

  const isEmpty = msgs.length === 0;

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

  async function runUserQuery(
    payload: {
      message: string;
      conversationId?: string;
      attachmentIds?: string[];
      mentionedDocumentIds?: string[];
      userMsgId?: string;
    },
    assistantMsgId: string,
  ) {
    const hasFiles = Boolean(payload.attachmentIds?.length || payload.mentionedDocumentIds?.length);
    if (!hasFiles && payload.message.trim()) {
      setLoading(true);
      setError("");
      try {
        const wayfinding = await wayfindingApi.query({
          content: payload.message,
          modelLevel: level,
        });
        if (wayfinding.status !== "not_wayfinding") {
          setMsgs((prev) =>
            prev.map((msg) =>
              msg.id === assistantMsgId
                ? {
                    ...msg,
                    content: wayfinding.answer,
                    status: "completed",
                    wayfinding,
                  }
                : msg,
            ),
          );
          setLoading(false);
          markNearBottom();
          return;
        }
      } catch {
        // Fallback seamlessly to the standard chat stream if wayfinding is unavailable.
      }
      setLoading(false);
    }

    await processStream(payload, assistantMsgId);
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

    await runUserQuery(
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

  async function handleSelectWayfindingCandidate(candidate: WayfindingCandidate) {
    if (loading || streamControllerRef.current) return;
    const label = candidate.code || candidate.name;
    const clarifiedQuery = `Đường đi tới ${label} (${candidate.floor_name}, ${candidate.area_name})`;
    const assistantMsgId = crypto.randomUUID();
    const userMsgId = crypto.randomUUID();

    setMsgs((m) => [
      ...m,
      { id: userMsgId, role: "user", content: clarifiedQuery },
      { id: assistantMsgId, role: "assistant", content: "", status: "idle" },
    ]);

    await runUserQuery(
      {
        message: clarifiedQuery,
        conversationId: conversationIdRef.current,
        userMsgId,
      },
      assistantMsgId,
    );
  }

  // Handle incoming initial prompt or attachments (e.g. from Career Universe transcript analysis)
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

  function handleReaction(id: string, type: Reaction) {
    const removing = reactions[id] === type;
    setReactions((prev) => {
      if (prev[id] === type) {
        const next = { ...prev };
        delete next[id];
        return next;
      }
      return { ...prev, [id]: type };
    });
    // Ask for details once the user has given a thumbs up or down; un-reacting closes it.
    setFeedbackFor(removing ? null : { id, mode: "suggestion" });
  }

  function handleReport(id: string) {
    setFeedbackFor({ id, mode: "issue" });
  }

  // Keep latest handlers in a ref so memoized message rows never re-render while typing.
  const handlersRef = useRef({
    handleReaction,
    handleRegenerate,
    handleEdit,
    handleReport,
    handleSelectWayfindingCandidate,
  });
  handlersRef.current = {
    handleReaction,
    handleRegenerate,
    handleEdit,
    handleReport,
    handleSelectWayfindingCandidate,
  };

  const stableReact = useCallback((id: string, type: Reaction) => {
    handlersRef.current.handleReaction(id, type);
  }, []);
  const stableRegenerate = useCallback((index: number) => {
    void handlersRef.current.handleRegenerate(index);
  }, []);
  const stableEdit = useCallback((index: number, newContent: string) => {
    void handlersRef.current.handleEdit(index, newContent);
  }, []);
  const stableReport = useCallback((id: string) => {
    handlersRef.current.handleReport(id);
  }, []);
  const stableSelectWayfinding = useCallback((candidate: WayfindingCandidate) => {
    void handlersRef.current.handleSelectWayfindingCandidate(candidate);
  }, []);
  const stablePreviewFile = useCallback((file: PreviewFile) => {
    setPreviewFile(file);
  }, []);

  return (
    <div className="chat-workspace relative flex h-full min-h-0 w-full min-w-0 flex-row overflow-hidden bg-background text-foreground transition-colors">
      {/* Chat Column */}
      <div
        className={`relative flex h-full min-h-0 min-w-0 flex-col overflow-hidden transition-all duration-200 ${
          previewFile
            ? isPreviewExpanded
              ? "w-full lg:w-[35%] lg:shrink-0 lg:border-r lg:border-border"
              : "w-full lg:w-[58%] xl:w-[60%] lg:shrink-0 lg:border-r lg:border-border"
            : "w-full"
        }`}
      >
        {/* Scrollable message area — flex-1 above the shrink-0 bottom prompt dock */}
        <div className="relative min-h-0 flex-1 overflow-hidden">
          <div
            ref={scrollRef}
            onScroll={handleScroll}
            className="h-full w-full overflow-y-auto overflow-x-hidden scroll-smooth pt-4 sm:pt-6 md:pt-8 pb-16 sm:pb-14 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            <div
              className={`mx-auto w-full min-w-0 px-3 sm:px-4 md:px-6 md:pr-10 transition-all ${
                previewFile ? "max-w-2xl" : "max-w-3xl lg:max-w-4xl"
              }`}
            >
              <div className="flex min-w-0 flex-col gap-4 sm:gap-5">
                {loading && msgs.length === 0 && conversationId && (
                  <ConversationMessagesSkeleton />
                )}

                {/* Hero Greeting when conversation is empty */}
                {isEmpty && !loading && (
                  <div className="chat-welcome flex min-h-[36dvh] sm:min-h-[42dvh] flex-col items-center justify-center px-3 sm:px-4 py-8 text-center select-none animate-in fade-in duration-500">
                    <img
                      src="/assets/brand/upd-mark-3d.png"
                      alt=""
                      width={64}
                      height={64}
                      className="mb-5 size-16 object-contain"
                    />
                    {displayName && (
                      <p className="mb-2 max-w-full text-sm text-fg-secondary [overflow-wrap:anywhere]">
                        {language === "vi" ? `Chào ${displayName}` : `Hello, ${displayName}`}
                      </p>
                    )}
                    <h2 className="font-display text-[40px] sm:text-[52px] font-normal leading-[1.1] text-foreground">
                      {t("askAnythingTitle")}
                    </h2>
                    <p className="mt-2 text-xs sm:text-sm text-muted-foreground max-w-md leading-relaxed">
                      {t("askAnythingSubtitle")}
                    </p>
                  </div>
                )}

                {groupedItems.map(({ item, precedingUserPrompt }) => {
                  const { message } = item;
                  // Regenerating a reply replaces all of it, from its first message.
                  const idx = item.kind === "reply" ? item.firstIndex : item.index;
                  return (
                  <Fragment key={message.id}>
                    <MemoizedMessageRow
                      message={message}
                      steps={item.kind === "reply" ? item.steps : undefined}
                      userPrompt={precedingUserPrompt}
                      idx={idx}
                      reaction={reactions[message.id]}
                      regenerateDisabled={loading}
                      attachedFiles={attachedFilesByMessageId.get(message.id)}
                      registerMessageRef={registerMessageRef}
                      onReact={stableReact}
                      onRegenerate={stableRegenerate}
                      onEdit={stableEdit}
                      onReport={stableReport}
                      onPreviewFile={stablePreviewFile}
                      onSelectWayfindingCandidate={stableSelectWayfinding}
                    />

                    {/* Feedback panel: opens under a reply after like/dislike or report */}
                    {feedbackFor?.id === message.id && (
                      <MessageFeedbackPanel
                        key={`${message.id}-${feedbackFor.mode}`}
                        initialMode={feedbackFor.mode}
                        onClose={() => setFeedbackFor(null)}
                      />
                    )}
                  </Fragment>
                  );
                })}
                <div ref={bottomRef} className="h-1 shrink-0" />
              </div>
            </div>
          </div>
          {!isEmpty && (
            <>
              <ConversationScrollbar
                items={navItems}
                activeId={activeId}
                onSelect={scrollToMessage}
              />
              <ScrollToLatestButton
                visible={showJumpToLatest}
                onClick={() => scrollToBottom()}
              />
            </>
          )}
        </div>

        {/* Bottom AI Prompt Input Dock — anchored cleanly at bottom of flex column */}
        <div
          className="chat-prompt-dock relative z-20 shrink-0 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
        >
          {/* Status banners above the input */}
          {error && (
            <p role="alert" className="mx-auto max-w-3xl lg:max-w-4xl px-3 sm:px-4 pb-2 text-xs sm:text-sm text-destructive text-center font-medium [overflow-wrap:anywhere]">
              {error}
            </p>
          )}

          {runningElsewhere && (
            <div className="mx-auto mb-2 w-full max-w-3xl lg:max-w-4xl px-3 sm:px-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-card/95 px-3.5 py-2 text-xs sm:text-sm shadow-sm backdrop-blur-md">
                <span className="min-w-0 flex-1 text-fg-secondary">{t("replyRunningElsewhere")}</span>
                <button
                  type="button"
                  onClick={followRunningReply}
                  className="min-h-[40px] sm:min-h-[34px] shrink-0 rounded-full border border-border bg-elevated px-3.5 py-1.5 text-xs font-medium text-brand-text hover:bg-brand-soft cursor-pointer"
                >
                  {t("followReply")}
                </button>
              </div>
            </div>
          )}

          {/* Yêu cầu 1: Đưa phần "Hãy hỏi bất cứ điều gì" lên TRÊN input prompt, sau khi chat câu đầu tiên thì biến mất */}
          {isEmpty && !loading && (
            <div>
              <EmptyStatePrompt />
            </div>
          )}

          <ModifiedPromptInput
            key={composerKey}
            value={input}
            onChange={setInput}
            onSubmit={submit}
            loading={loading}
            streaming={streaming}
            onStop={stopReply}
            level={level}
            onLevelChange={setLevel}
            attachmentIds={attachmentIds}
            onAttachmentChange={setAttachmentIds}
            mentionedDocumentIds={mentionedDocumentIds}
            onMentionChange={setMentionedDocumentIds}
            onUploadError={setError}
          />
        </div>
      </div>

      {/* File Preview Workspace — full-viewport overlay sheet on < lg, split-pane on lg+ */}
      {previewFile && (
        <div
          className={`fixed inset-0 z-50 flex h-[100dvh] w-full flex-col bg-surface lg:static lg:z-auto lg:h-full lg:min-w-0 transition-all duration-200 ${
            isPreviewExpanded ? "lg:w-[65%]" : "lg:flex-1"
          }`}
        >
          <Suspense fallback={null}>
            <FilePreviewPanel
              file={previewFile}
              onClose={() => setPreviewFile(null)}
              isExpanded={isPreviewExpanded}
              onToggleExpand={() => setIsPreviewExpanded((v) => !v)}
            />
          </Suspense>
        </div>
      )}
    </div>
  );
}
