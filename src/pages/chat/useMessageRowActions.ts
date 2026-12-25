import { useCallback, useRef, useState } from "react";
import type { MutableRefObject } from "react";
import type { FeedbackMode } from "../../components/chat/MessageFeedbackPanel";
import type { FeedbackMessageContext } from "../../hooks/useAnswerFeedback";
import type { ReportModalTriggerSource } from "../../types/feedback";
import type { Reaction } from "./types";

interface UseMessageRowActionsParams {
  conversationIdRef: MutableRefObject<string | undefined>;
  conversationId?: string;
  handleEdit: (index: number, newContent: string) => Promise<void>;
  handleRegenerate: (index: number) => Promise<void>;
  openReportModal: (
    ctx: FeedbackMessageContext,
    source: ReportModalTriggerSource,
    score?: number | null,
  ) => void;
  submitRating: (ctx: FeedbackMessageContext, score: number) => unknown;
}

/**
 * Per-message row actions (reactions, edit/regenerate, report/rating) exposed as
 * referentially-stable callbacks, so `MemoizedMessageRow` never re-renders while
 * the composer is typed into. Mirrors the previous inline `handlersRef` pattern.
 */
export function useMessageRowActions({
  conversationIdRef,
  conversationId,
  handleEdit,
  handleRegenerate,
  openReportModal,
  submitRating,
}: UseMessageRowActionsParams) {
  const [reactions, setReactions] = useState<Record<string, Reaction>>({});
  // The reply whose feedback panel is open (opened by like/dislike).
  const [feedbackFor, setFeedbackFor] = useState<{ id: string; mode: FeedbackMode } | null>(null);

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

  function handleReport(ctx: Omit<FeedbackMessageContext, "conversationId">) {
    setFeedbackFor(null);
    openReportModal(
      {
        ...ctx,
        conversationId: conversationIdRef.current ?? conversationId ?? "",
      },
      "flag_action",
    );
  }

  function handleConfirmRating(
    ctx: Omit<FeedbackMessageContext, "conversationId">,
    score: number,
  ) {
    void submitRating(
      {
        ...ctx,
        conversationId: conversationIdRef.current ?? conversationId ?? "",
      },
      score,
    );
  }

  function handleOpenReportModal(
    ctx: Omit<FeedbackMessageContext, "conversationId">,
    score: number | null,
    source: ReportModalTriggerSource,
  ) {
    setFeedbackFor(null);
    openReportModal(
      {
        ...ctx,
        conversationId: conversationIdRef.current ?? conversationId ?? "",
      },
      source,
      score,
    );
  }

  // Keep latest handlers in a ref so memoized message rows never re-render while typing.
  const handlersRef = useRef({
    handleReaction,
    handleRegenerate,
    handleEdit,
    handleReport,
    handleConfirmRating,
    handleOpenReportModal,
  });
  handlersRef.current = {
    handleReaction,
    handleRegenerate,
    handleEdit,
    handleReport,
    handleConfirmRating,
    handleOpenReportModal,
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
  const stableReport = useCallback(
    (ctx: Omit<FeedbackMessageContext, "conversationId">) => {
      handlersRef.current.handleReport(ctx);
    },
    [],
  );
  const stableConfirmRating = useCallback(
    (ctx: Omit<FeedbackMessageContext, "conversationId">, score: number) => {
      handlersRef.current.handleConfirmRating(ctx, score);
    },
    [],
  );
  const stableOpenReportModal = useCallback(
    (
      ctx: Omit<FeedbackMessageContext, "conversationId">,
      score: number | null,
      source: ReportModalTriggerSource,
    ) => {
      handlersRef.current.handleOpenReportModal(ctx, score, source);
    },
    [],
  );

  return {
    reactions,
    feedbackFor,
    setFeedbackFor,
    stableReact,
    stableRegenerate,
    stableEdit,
    stableReport,
    stableConfirmRating,
    stableOpenReportModal,
  };
}
