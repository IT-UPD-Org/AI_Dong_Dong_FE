import { useEffect, useState } from "react";
import { RefreshCw, ShieldCheck } from "lucide-react";
import { formatDateTimeVi } from "../../lib/periodUtils";
import { conversationService } from "../../services/conversation.service";
import type {
  AnalysisPeriod,
  DataLoadStatus,
} from "../../types/academic-analytics";
import type {
  ConversationDetail,
  ConversationSummaryItem,
} from "../../types/student";
import { ConversationHistorySkeleton } from "./AnalyticsSkeletons";

export const SUMMARY_ONLY_NOTICE =
  "Chỉ hiển thị tóm tắt để bảo vệ quyền riêng tư";
export const UNANALYZED_SUMMARY_PLACEHOLDER =
  "Chưa có tóm tắt. Nhấn Phân tích hội thoại để AI tạo tóm tắt cho khoảng thời gian này.";

export function resolutionLabel(
  status: ConversationSummaryItem["resolution_status"],
): string {
  if (status === "resolved") return "Đã giải quyết";
  if (status === "unresolved") return "Chưa giải quyết";
  return "Chưa xác định";
}

interface StudentChatHistoryProps {
  conversations: ConversationSummaryItem[];
  period: AnalysisPeriod;
  listStatus: DataLoadStatus;
  listMessage: string | null;
  initialSelectedChatId?: string | null;
  onRetryList?: () => void;
}

export function StudentChatHistory({
  conversations,
  period,
  listStatus,
  listMessage,
  initialSelectedChatId = null,
  onRetryList,
}: StudentChatHistoryProps) {
  const [activeChatId, setActiveChatId] = useState<string | null>(
    initialSelectedChatId,
  );
  const [detailStatus, setDetailStatus] = useState<DataLoadStatus>("idle");
  const [detail, setDetail] = useState<ConversationDetail | null>(null);
  const [detailMessage, setDetailMessage] = useState<string | null>(null);

  useEffect(() => {
    if (initialSelectedChatId) {
      setActiveChatId(initialSelectedChatId);
    } else if (conversations.length > 0) {
      setActiveChatId((prev) =>
        prev && conversations.some((c) => c.conversation_id === prev)
          ? prev
          : conversations[0].conversation_id,
      );
    } else {
      setActiveChatId(null);
    }
  }, [initialSelectedChatId, conversations]);

  // Loading the detail only reads the stored summary; it never triggers AI generation.
  useEffect(() => {
    if (!activeChatId) {
      setDetail(null);
      setDetailStatus("idle");
      return;
    }

    const controller = new AbortController();
    setDetailStatus("loading");
    setDetailMessage(null);

    conversationService
      .getConversationDetail(activeChatId, period, {
        signal: controller.signal,
      })
      .then((res) => {
        if (controller.signal.aborted) return;
        if (res.status === "ready") {
          setDetail(res.data);
          setDetailStatus("ready");
        } else if (res.status === "not_connected") {
          setDetail(null);
          setDetailStatus("not_connected");
          setDetailMessage(res.message);
        } else {
          setDetail(null);
          setDetailStatus("empty");
          setDetailMessage(res.message ?? null);
        }
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setDetail(null);
        setDetailStatus("error");
        setDetailMessage(
          err instanceof Error ? err.message : "Không thể tải tóm tắt hội thoại.",
        );
      });

    return () => controller.abort();
  }, [activeChatId, period]);

  if (listStatus === "loading") {
    return <ConversationHistorySkeleton />;
  }

  if (listStatus === "error") {
    return (
      <div
        role="alert"
        className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-center space-y-2"
      >
        <p className="text-xs text-destructive">
          {listMessage || "Không thể tải lịch sử hội thoại."}
        </p>
        {onRetryList && (
          <button
            type="button"
            onClick={onRetryList}
            className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-card px-2.5 text-xs text-foreground hover:border-brand cursor-pointer"
          >
            <RefreshCw size={11} aria-hidden="true" />
            Thử lại
          </button>
        )}
      </div>
    );
  }

  if (listStatus === "not_connected") {
    return (
      <div className="rounded-xl border border-dashed border-border bg-surface/35 px-4 py-6 text-center space-y-1">
        <p className="text-xs font-medium text-foreground">
          Chưa kết nối lịch sử hội thoại
        </p>
        <p className="text-xs text-muted-foreground">
          {listMessage || "Không thể tải danh sách hội thoại."}
        </p>
      </div>
    );
  }

  if (listStatus === "empty" || conversations.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-surface/35 px-4 py-6 text-center space-y-1">
        <p className="text-xs font-medium text-foreground">
          Chưa có dữ liệu hội thoại trong khoảng thời gian này.
        </p>
        <p className="text-[11px] text-muted-foreground">
          Sinh viên chưa phát sinh trao đổi nào với Đông Đông AI trong kỳ đang chọn.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="flex items-center gap-1.5 rounded-lg bg-surface/60 px-3 py-2 text-[11px] text-muted-foreground">
        <ShieldCheck size={13} aria-hidden="true" className="shrink-0 text-brand-text" />
        {SUMMARY_ONLY_NOTICE}
      </p>

      <div className="space-y-2">
        <p className="text-xs font-medium text-muted-foreground">
          Lịch sử hội thoại ({conversations.length})
        </p>
        <div className="flex flex-wrap gap-1.5">
          {conversations.map((chat) => {
            const isSelected = chat.conversation_id === activeChatId;
            return (
              <button
                key={chat.conversation_id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setActiveChatId(chat.conversation_id)}
                className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] transition-colors cursor-pointer ${
                  isSelected
                    ? "border-brand bg-brand-soft font-semibold text-brand-text"
                    : "border-border-subtle bg-card text-fg-secondary hover:border-brand/50 hover:text-foreground"
                }`}
              >
                {chat.conversation_id}
              </button>
            );
          })}
        </div>
      </div>

      {/* Summary Detail (never original messages) */}
      {detailStatus === "loading" ? (
        <ConversationHistorySkeleton count={1} />
      ) : detailStatus === "not_connected" ? (
        <p className="rounded-lg border border-dashed border-border p-4 text-xs text-muted-foreground">
          {detailMessage || "Không thể tải tóm tắt hội thoại."}
        </p>
      ) : detailStatus === "error" ? (
        <p className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-xs text-destructive">
          {detailMessage || "Không thể tải tóm tắt hội thoại."}
        </p>
      ) : detail ? (
        <div className="rounded-xl border border-border-subtle bg-surface/40 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-mono font-semibold text-foreground">
              {detail.conversation_id}
            </span>
            <span className="font-mono text-[11px] text-muted-foreground">
              {formatDateTimeVi(detail.created_at)}
            </span>
          </div>

          {detail.title?.trim() && (
            <p className="text-xs font-medium text-foreground">{detail.title}</p>
          )}

          {detail.summary?.trim() ? (
            <p className="text-xs leading-relaxed text-fg-secondary">
              {detail.summary}
            </p>
          ) : (
            <p className="text-xs italic leading-relaxed text-muted-foreground">
              {UNANALYZED_SUMMARY_PLACEHOLDER}
            </p>
          )}

          <p className="text-[11px] text-muted-foreground">
            Mức độ giải quyết:{" "}
            <span className="font-medium text-foreground">
              {resolutionLabel(detail.resolution_status)}
            </span>
          </p>
        </div>
      ) : null}
    </div>
  );
}
