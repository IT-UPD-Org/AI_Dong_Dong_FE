import { memo, useCallback, useMemo } from "react";
import { MessageBubble } from "../../components/chat/MessageBubble";
import { replyText, type ReplyStep } from "../../lib/groupMessages";
import { snowflakeDate } from "../../lib/snowflake";
import type { PreviewFile } from "../../lib/filePreviewUtils";
import type { ChatMessage } from "../../api/types";
import type { FeedbackMessageContext } from "../../hooks/useAnswerFeedback";
import type {
  MessageFeedbackState,
  ReportModalTriggerSource,
} from "../../types/feedback";
import type { TimetableEntry } from "../../features/timetable/types/timetable.types";
import type { Reaction } from "./types";

interface MessageRowProps {
  message: ChatMessage;
  steps?: ReplyStep[];
  userPrompt?: string;
  idx: number;
  reaction?: Reaction;
  answerFeedback?: MessageFeedbackState;
  regenerateDisabled: boolean;
  attachedFiles?: PreviewFile[];
  registerMessageRef: (id: string) => (el: HTMLDivElement | null) => void;
  onReact: (id: string, type: Reaction) => void;
  onRegenerate: (index: number) => void;
  onEdit: (index: number, newContent: string) => void;
  onReport: (ctx: Omit<FeedbackMessageContext, "conversationId">) => void;
  onConfirmRating: (
    ctx: Omit<FeedbackMessageContext, "conversationId">,
    score: number,
  ) => void;
  onOpenReportModal: (
    ctx: Omit<FeedbackMessageContext, "conversationId">,
    score: number | null,
    source: ReportModalTriggerSource,
  ) => void;
  onPreviewFile: (file: PreviewFile) => void;
  onSelectTimetableEntry: (entry: TimetableEntry) => void;
}

export const MemoizedMessageRow = memo(function MemoizedMessageRow({
  message,
  steps,
  userPrompt,
  idx,
  reaction,
  answerFeedback,
  regenerateDisabled,
  attachedFiles,
  registerMessageRef,
  onReact,
  onRegenerate,
  onEdit,
  onReport,
  onConfirmRating,
  onOpenReportModal,
  onPreviewFile,
  onSelectTimetableEntry,
}: MessageRowProps) {
  const isUser = message.role === "user";
  const handleLike = useCallback(() => onReact(message.id, "like"), [onReact, message.id]);
  const handleDislike = useCallback(() => onReact(message.id, "dislike"), [onReact, message.id]);
  const handleRegen = useCallback(() => onRegenerate(idx), [onRegenerate, idx]);
  const handleEditMsg = useCallback((content: string) => onEdit(idx, content), [onEdit, idx]);

  const feedbackContext = useMemo<Omit<FeedbackMessageContext, "conversationId">>(
    () => ({
      messageId: message.id,
      originalQuestion: userPrompt ?? "",
      aiAnswer: steps ? replyText(steps) : message.content,
      responseTimestamp:
        message.createdAt ?? snowflakeDate(message.id)?.toISOString() ?? null,
    }),
    [message.id, message.content, message.createdAt, steps, userPrompt],
  );

  const handleReportMsg = useCallback(
    () => onReport(feedbackContext),
    [onReport, feedbackContext],
  );
  const handleConfirmRating = useCallback(
    (score: number) => onConfirmRating(feedbackContext, score),
    [onConfirmRating, feedbackContext],
  );
  const handleOpenReport = useCallback(
    (score: number | null) =>
      onOpenReportModal(feedbackContext, score, "manual_button"),
    [onOpenReportModal, feedbackContext],
  );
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
      answerFeedback={!isUser ? answerFeedback : undefined}
      onLike={!isUser ? handleLike : undefined}
      onDislike={!isUser ? handleDislike : undefined}
      onRegenerate={!isUser ? handleRegen : undefined}
      onEdit={isUser ? handleEditMsg : undefined}
      onReport={!isUser ? handleReportMsg : undefined}
      onConfirmRating={!isUser ? handleConfirmRating : undefined}
      onOpenReportModal={!isUser ? handleOpenReport : undefined}
      regenerateDisabled={regenerateDisabled}
      onPreviewFile={onPreviewFile}
      attachedFiles={attachedFiles}
      onSelectTimetableEntry={onSelectTimetableEntry}
    />
  );
});
