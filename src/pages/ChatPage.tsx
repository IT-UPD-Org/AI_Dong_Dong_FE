import { Fragment, Suspense, lazy, useCallback, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { ConversationMessagesSkeleton } from "../components/chat/ConversationMessagesSkeleton";
import {
  AgentLevel,
  ModifiedPromptInput,
} from "../components/chat/ModifiedPromptInput";
import { ScrollToLatestButton } from "../components/chat/ScrollToLatestButton";
import { ConversationScrollbar } from "../components/chat/ConversationScrollbar";
import { groupMessages } from "../lib/groupMessages";
import { MessageFeedbackPanel } from "../components/chat/MessageFeedbackPanel";
import { AnswerReportModal } from "../components/chat/AnswerReportModal";
import { useAnswerFeedback } from "../hooks/useAnswerFeedback";
import {
  TrialNoticeModal,
  markTrialNoticeSeen,
  shouldShowTrialNotice,
} from "../components/chat/TrialNoticeModal";
import { type PreviewFile } from "../lib/filePreviewUtils";
import { useLanguage } from "../contexts/LanguageContext";
import { useAuth } from "../contexts/AuthContext";
import { ChatQuickActions } from "../components/chat/quick-actions/ChatQuickActions";
import { resolveQuickActionIntent } from "../services/timetable/chatIntentAdapter";
import type { QuickActionIntent } from "../services/timetable/timetableTypes";
import { ChatLayoutControls } from "../features/timetable/chat/ChatLayoutControls";
import { TimetableContextPanel } from "../features/timetable/chat/TimetableContextPanel";
import {
  TimetableChatProvider,
  extractContextFromTimetableBlocks,
} from "../features/timetable/chat/TimetableChatProvider";
import { MemoizedMessageRow } from "./chat/MemoizedMessageRow";
import { EmptyStatePrompt } from "./chat/EmptyStatePrompt";
import { useChatSession } from "./chat/useChatSession";
import { useChatDocuments } from "./chat/useChatDocuments";
import { useWorkspacePanels } from "./chat/useWorkspacePanels";
import { useMessageRowActions } from "./chat/useMessageRowActions";

const FilePreviewPanel = lazy(() =>
  import("../components/chat/FilePreviewPanel").then((m) => ({ default: m.FilePreviewPanel })),
);

const TimetableDetailPanel = lazy(() =>
  import("../features/timetable/components/schedule/TimetableDetailPanel").then((m) => ({
    default: m.TimetableDetailPanel,
  })),
);

export function ChatPage() {
  const { t, language } = useLanguage();
  const { user } = useAuth();
  const displayName = user?.display_name?.trim();
  const { id: routeId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const conversationId = routeId || undefined;
  const newChatKey = (location.state as { newChatKey?: string } | null)?.newChatKey;

  const [level, setLevel] = useState<AgentLevel>("L2");
  const [trialNoticeMode, setTrialNoticeMode] = useState<"mandatory" | "review" | null>(() =>
    shouldShowTrialNotice() ? "mandatory" : null,
  );

  const handleCloseTrialNotice = useCallback(() => {
    markTrialNoticeSeen(true);
    setTrialNoticeMode(null);
  }, []);

  const {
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
  } = useChatSession({ conversationId, newChatKey, level, t, navigate, location });

  // Per-message Answer Rating & Report state (Module 01 + Module 02)
  const {
    feedbackByMessageId,
    activeReportContext,
    isSubmittingReport,
    submitRating,
    openReportModal,
    closeReportModal,
    submitReport,
    getReportDraft,
    saveReportDraft,
  } = useAnswerFeedback({
    conversationId,
    user,
    resetKey: newChatKey,
    language,
  });

  const {
    workspaceLayout,
    rightPanel,
    previewFile,
    isPreviewExpanded,
    selectedTimetableEntry,
    setSelectedTimetableEntry,
    openFilePreview,
    closeFilePreview,
    toggleFilePreviewExpanded,
    closeTimetableContext,
    handleToggleTimetablePanel,
    stableSelectTimetableEntry,
  } = useWorkspacePanels();

  // Derive minimalist Context Panel data strictly from real `timetable_*` UI blocks in this conversation.
  const conversationTimetableContext = useMemo(
    () =>
      extractContextFromTimetableBlocks(
        msgs.flatMap((m) => (m.role === "assistant" && !m.hidden ? (m.ui_blocks ?? []) : [])),
      ),
    [msgs],
  );
  const contextItemCount =
    conversationTimetableContext.subjects.length + conversationTimetableContext.rooms.length;

  const attachedFilesByMessageId = useChatDocuments(msgs);

  const groupedItems = useMemo(() => {
    const items = groupMessages(msgs);
    let lastUserPrompt: string | undefined;
    return items.map((item) => {
      if (item.message.role === "user") {
        lastUserPrompt = item.message.content;
        return { item, precedingUserPrompt: undefined as string | undefined };
      }
      if (item.message.role === "system" || item.message.hidden) {
        lastUserPrompt = undefined;
      }
      return { item, precedingUserPrompt: lastUserPrompt };
    });
  }, [msgs]);

  const isEmpty = msgs.length === 0;

  function handleQuickActionIntent(intent: QuickActionIntent) {
    if (loading || streamControllerRef.current) return;
    const resolved = resolveQuickActionIntent(intent);
    if (resolved.mode === "noop" || !resolved.prompt) return;

    if (resolved.mode === "prefill") {
      setInput(resolved.prompt);
      requestAnimationFrame(() => {
        document.querySelector<HTMLTextAreaElement>(".chat-composer-textarea")?.focus();
      });
      return;
    }

    sendPrompt(resolved.prompt);
  }

  const {
    reactions,
    feedbackFor,
    setFeedbackFor,
    stableReact,
    stableRegenerate,
    stableEdit,
    stableReport,
    stableConfirmRating,
    stableOpenReportModal,
  } = useMessageRowActions({
    conversationIdRef,
    conversationId,
    handleEdit,
    handleRegenerate,
    openReportModal,
    submitRating,
  });

  const stablePreviewFile = useCallback(
    (file: PreviewFile) => {
      openFilePreview(file);
    },
    [openFilePreview],
  );

  const isFileRightPanelOpen = rightPanel === "file-preview" && Boolean(previewFile);
  const isTimetableRightPanelOpen = rightPanel === "timetable";

  return (
    <TimetableChatProvider
      onSelectEntry={stableSelectTimetableEntry}
      activeContext={conversationTimetableContext}
    >
    <div className="chat-workspace relative flex h-full min-h-0 w-full min-w-0 flex-row overflow-hidden bg-background text-foreground transition-colors">
      {/* Chat Column */}
      <div
        className={`relative flex h-full min-h-0 min-w-0 flex-col overflow-hidden ${
          isFileRightPanelOpen
            ? isPreviewExpanded
              ? "w-full lg:w-[35%] lg:shrink-0 lg:border-r lg:border-border transition-all duration-200"
              : "w-full lg:w-[58%] xl:w-[60%] lg:shrink-0 lg:border-r lg:border-border transition-all duration-200"
            : "flex-1"
        }`}
      >
        <ChatLayoutControls
          canToggleLeft={Boolean(workspaceLayout)}
          isLeftCollapsed={workspaceLayout?.isLeftSidebarCollapsed ?? false}
          onToggleLeft={workspaceLayout?.toggleLeftSidebar}
          isRightOpen={isTimetableRightPanelOpen}
          onToggleRight={handleToggleTimetablePanel}
          contextItemCount={contextItemCount}
          isFullscreen={workspaceLayout?.isFullscreenChat}
          onToggleFullscreen={workspaceLayout?.toggleFullscreenChat}
          onResetLayout={workspaceLayout?.resetWorkspaceLayout}
          showReset={Boolean(
            workspaceLayout &&
              (workspaceLayout.isLeftSidebarCollapsed || workspaceLayout.rightPanel !== "none"),
          )}
          onOpenTrialNotice={() => setTrialNoticeMode("review")}
        />

        {/* Scrollable message area — flex-1 above the shrink-0 bottom prompt dock */}
        <div className="relative min-h-0 flex-1 overflow-hidden">
          <div
            ref={scrollRef}
            onScroll={handleScroll}
            className="h-full w-full overflow-y-auto overflow-x-hidden scroll-smooth pt-4 sm:pt-6 md:pt-8 pb-16 sm:pb-14 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            <div
              className={`mx-auto w-full min-w-0 px-3 sm:px-4 md:px-6 md:pr-10 transition-all ${
                isFileRightPanelOpen
                  ? "max-w-2xl"
                  : "max-w-3xl lg:max-w-4xl"
              }`}
            >
              <div className="flex min-w-0 flex-col gap-4 sm:gap-5">
                {loading && msgs.length === 0 && conversationId && (
                  <ConversationMessagesSkeleton />
                )}

                {/* Hero Greeting & Smart Chat Options when conversation is empty */}
                {isEmpty && !loading && (
                  <div className="flex flex-col items-center gap-5 py-4 sm:py-6 animate-in fade-in duration-500">
                    <div className="chat-welcome flex min-h-[24dvh] sm:min-h-[28dvh] flex-col items-center justify-center px-3 sm:px-4 pt-4 pb-1 text-center select-none">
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
                      <h2 className="font-display text-[30px] sm:text-[44px] md:text-[52px] font-normal leading-[1.1] text-foreground">
                        {t("askAnythingTitle")}
                      </h2>
                      <p className="mt-2 text-xs sm:text-sm text-muted-foreground max-w-md leading-relaxed">
                        {t("askAnythingSubtitle")}
                      </p>
                    </div>

                    <ChatQuickActions onIntent={handleQuickActionIntent} />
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
                      answerFeedback={feedbackByMessageId[message.id]}
                      regenerateDisabled={loading}
                      attachedFiles={attachedFilesByMessageId.get(message.id)}
                      registerMessageRef={registerMessageRef}
                      onReact={stableReact}
                      onRegenerate={stableRegenerate}
                      onEdit={stableEdit}
                      onReport={stableReport}
                      onConfirmRating={stableConfirmRating}
                      onOpenReportModal={stableOpenReportModal}
                      onPreviewFile={stablePreviewFile}
                      onSelectTimetableEntry={stableSelectTimetableEntry}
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

      {/* Shared Right Workspace Slot — strictly one active panel at a time (File Preview OR Chat Context) */}
      {isFileRightPanelOpen && previewFile && (
        <div
          className={`fixed inset-0 z-50 flex h-[100dvh] w-full flex-col bg-surface lg:static lg:z-auto lg:h-full lg:min-w-0 lg:border-l lg:border-border transition-all duration-200 ${
            isPreviewExpanded ? "lg:w-[65%]" : "lg:flex-1"
          }`}
        >
          <Suspense fallback={null}>
            <FilePreviewPanel
              file={previewFile}
              onClose={closeFilePreview}
              isExpanded={isPreviewExpanded}
              onToggleExpand={toggleFilePreviewExpanded}
            />
          </Suspense>
        </div>
      )}

      {/* Responsive backdrop for tablet/mobile sheet (< xl) */}
      {isTimetableRightPanelOpen && (
        <div
          className="fixed inset-0 z-40 bg-overlay backdrop-blur-[2px] animate-in fade-in duration-200 xl:hidden"
          onClick={closeTimetableContext}
          aria-hidden="true"
        />
      )}

      {/* Right Context Panel:
          - Mobile/Tablet (< xl): slides in from right edge as a sheet
          - Desktop (>= xl): docked right slot that smoothly expands 0 -> 320px from the right edge, pushing the chat workspace over without overlapping */}
      <div
        aria-hidden={!isTimetableRightPanelOpen}
        className={`fixed inset-y-0 right-0 z-50 flex h-[100dvh] w-full max-w-[340px] flex-col overflow-hidden bg-card shadow-2xl transition-[transform,width,border-color] duration-300 ease-out xl:static xl:z-auto xl:h-full xl:max-w-none xl:shrink-0 xl:translate-x-0 xl:shadow-none ${
          isTimetableRightPanelOpen
            ? "translate-x-0 border-l border-border xl:w-[320px]"
            : "translate-x-full border-l border-transparent pointer-events-none xl:w-0"
        }`}
      >
        <div className="h-full w-full xl:w-[320px] shrink-0">
          {isTimetableRightPanelOpen && (
            <TimetableContextPanel
              context={conversationTimetableContext}
              onClose={closeTimetableContext}
              onSelectEntry={stableSelectTimetableEntry}
            />
          )}
        </div>
      </div>

      {/* Reusable Timetable Session Detail Panel */}
      {selectedTimetableEntry && (
        <Suspense fallback={null}>
          <TimetableDetailPanel
            entry={selectedTimetableEntry}
            open={Boolean(selectedTimetableEntry)}
            onClose={() => setSelectedTimetableEntry(null)}
            allowAdminLinks={false}
          />
        </Suspense>
      )}

      {/* Answer Report & Feedback Modal (Module 02) */}
      <AnswerReportModal
        context={activeReportContext}
        isSubmitting={isSubmittingReport}
        initialDraft={
          activeReportContext
            ? getReportDraft(activeReportContext.messageId)
            : undefined
        }
        onDraftChange={saveReportDraft}
        onClose={closeReportModal}
        onSubmit={submitReport}
      />

      {/* Internal DEMO Trial Announcement Modal */}
      <TrialNoticeModal
        isOpen={trialNoticeMode !== null}
        requireScrollToEnd={trialNoticeMode === "mandatory"}
        onClose={handleCloseTrialNotice}
      />
    </div>
    </TimetableChatProvider>
  );
}
