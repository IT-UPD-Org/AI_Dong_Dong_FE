import { useCallback, useEffect, useId, useRef, useState } from "react";
import { ArrowDown, BookOpen, CheckCircle2, Flag, HeartHandshake, Sparkles, X } from "lucide-react";

export const TRIAL_NOTICE_SESSION_KEY = "dongdong_trial_notice_seen_session_v1";
export const TRIAL_NOTICE_DISMISSED_KEY = "dongdong_trial_notice_dismissed_v1";

const SCROLL_BOTTOM_TOLERANCE_PX = 16;

/**
 * Returns true if the trial notice modal should automatically open on entering Chat.
 * Once the user scrolls to the end and confirms, it is permanently dismissed and never auto-opens again.
 */
export function shouldShowTrialNotice(): boolean {
  try {
    if (window.localStorage.getItem(TRIAL_NOTICE_DISMISSED_KEY) === "1") {
      return false;
    }
    if (window.sessionStorage.getItem(TRIAL_NOTICE_SESSION_KEY) === "1") {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function markTrialNoticeSeen(permanently = true): void {
  try {
    window.sessionStorage.setItem(TRIAL_NOTICE_SESSION_KEY, "1");
    if (permanently) {
      window.localStorage.setItem(TRIAL_NOTICE_DISMISSED_KEY, "1");
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
}

interface TrialNoticeModalProps {
  isOpen: boolean;
  /** When true (first-time mandatory notice), user must scroll to the bottom before closing. */
  requireScrollToEnd?: boolean;
  onClose: () => void;
}

export function TrialNoticeModal({
  isOpen,
  requireScrollToEnd = true,
  onClose,
}: TrialNoticeModalProps) {
  const titleId = useId();
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [hasReachedBottom, setHasReachedBottom] = useState(!requireScrollToEnd);
  const [scrollProgress, setScrollProgress] = useState(requireScrollToEnd ? 0 : 100);

  const canClose = !requireScrollToEnd || hasReachedBottom;

  const updateScrollState = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    const { scrollTop, scrollHeight, clientHeight } = el;
    if (scrollHeight <= 0 || clientHeight <= 0) return;

    const maxScrollable = scrollHeight - clientHeight;
    if (maxScrollable <= SCROLL_BOTTOM_TOLERANCE_PX) {
      setScrollProgress(100);
      setHasReachedBottom(true);
      return;
    }

    const ratio = Math.min(1, Math.max(0, scrollTop / maxScrollable));
    setScrollProgress(Math.round(ratio * 100));

    if (scrollHeight - scrollTop - clientHeight <= SCROLL_BOTTOM_TOLERANCE_PX) {
      setHasReachedBottom(true);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    if (!requireScrollToEnd) {
      setHasReachedBottom(true);
      setScrollProgress(100);
      return;
    }

    setHasReachedBottom(false);
    setScrollProgress(0);
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }

    const frame = window.requestAnimationFrame(updateScrollState);
    window.addEventListener("resize", updateScrollState);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", updateScrollState);
    };
  }, [isOpen, requireScrollToEnd, updateScrollState]);

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && canClose) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, canClose, onClose]);

  if (!isOpen) return null;

  const handleDismiss = () => {
    if (!canClose) return;
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-overlay p-3 sm:p-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-xs animate-in fade-in duration-150"
    >
      {/* Backdrop click only closes once reading requirement is satisfied */}
      <div
        className="absolute inset-0"
        onClick={handleDismiss}
        aria-hidden="true"
      />

      <div className="relative z-10 flex w-full max-w-xl max-h-[88dvh] flex-col overflow-hidden rounded-2xl border border-border bg-elevated text-foreground shadow-2xl transition-colors animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border bg-surface/60 px-5 py-4 sm:px-6">
          <div className="min-w-0 space-y-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-brand-text ring-1 ring-inset ring-brand/20">
              <Sparkles size={12} aria-hidden="true" />
              PHIÊN BẢN DEMO · THỬ NGHIỆM NỘI BỘ
            </span>
            <h2
              id={titleId}
              className="font-display text-xl sm:text-2xl font-normal leading-snug text-foreground"
            >
              ĐÔNG ĐÔNG AI – THÔNG BÁO THỬ NGHIỆM
            </h2>
          </div>

          <button
            type="button"
            onClick={handleDismiss}
            disabled={!canClose}
            aria-label="Đóng thông báo"
            title={
              canClose
                ? "Đóng thông báo"
                : "Vui lòng cuộn và đọc hết thông báo trước khi đóng"
            }
            className="flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-hover hover:text-foreground cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-muted-foreground"
          >
            <X size={18} />
          </button>
        </div>

        {/* Reading Progress Bar */}
        {requireScrollToEnd && (
          <div
            aria-hidden="true"
            className="h-1 w-full bg-border-subtle overflow-hidden"
          >
            <div
              className="h-full bg-brand transition-[width] duration-150 ease-out"
              style={{ width: `${hasReachedBottom ? 100 : scrollProgress}%` }}
            />
          </div>
        )}

        {/* Scrollable Content — capped height so users read through the full notice */}
        <div
          ref={scrollContainerRef}
          onScroll={updateScrollState}
          data-testid="trial-notice-scroll-body"
          className="max-h-[45dvh] sm:max-h-[340px] overflow-y-auto px-5 py-4 sm:px-6 sm:py-5 space-y-4 text-[13.5px] sm:text-sm leading-relaxed text-fg-secondary"
        >
          <div className="space-y-2">
            <p className="text-sm sm:text-[15px] font-semibold text-foreground">
              Chào mừng bạn đến với Đông Đông AI!
            </p>
            <p>
              Đây là phiên bản <strong className="font-semibold text-foreground">DEMO</strong> đang
              trong giai đoạn thử nghiệm nội bộ, với quy mô dự kiến{" "}
              <strong className="font-semibold text-foreground">300 sinh viên</strong> thuộc{" "}
              <strong className="font-semibold text-foreground">
                Khoa Công nghệ số &amp; Truyền thông
              </strong>
              .
            </p>
          </div>

          {/* Scope Section */}
          <section className="rounded-xl border border-border-subtle bg-surface/70 p-3.5 sm:p-4 space-y-2.5">
            <h3 className="flex items-center gap-2 text-xs sm:text-[13px] font-semibold uppercase tracking-wide text-foreground">
              <BookOpen size={15} className="shrink-0 text-brand-text" aria-hidden="true" />
              Về phạm vi kiến thức
            </h3>
            <ul className="space-y-2 pl-4 list-disc marker:text-brand-text">
              <li>
                Sinh viên thuộc các khoa khác vẫn có thể sử dụng Đông Đông AI bình thường. Tuy
                nhiên, do hệ thống hiện ưu tiên xây dựng kho kiến thức cho Khoa Công nghệ số &amp;
                Truyền thông, một số thông tin chuyên ngành và kiến thức đặc thù của các khoa khác
                có thể chưa được cập nhật đầy đủ.
              </li>
              <li>
                Đối với các ngành{" "}
                <strong className="font-medium text-foreground">
                  Thương mại điện tử (TMĐT), Truyền thông đa phương tiện (TTĐPT), Quan hệ công chúng
                  (QHCC), Logistics và Quản lý chuỗi cung ứng
                </strong>
                , hệ thống đang được thử nghiệm song song. Kho kiến thức của các ngành này vẫn đang
                trong quá trình xây dựng và hoàn thiện, chưa đạt mức độ đầy đủ như ngành Công nghệ
                thông tin.
              </li>
            </ul>
          </section>

          {/* Feedback Section */}
          <section className="space-y-2.5">
            <h3 className="flex items-center gap-2 text-xs sm:text-[13px] font-semibold uppercase tracking-wide text-foreground">
              <HeartHandshake size={15} className="shrink-0 text-brand-text" aria-hidden="true" />
              Chúng tôi rất cần sự đóng góp của bạn!
            </h3>
            <p>
              Trong giai đoạn thử nghiệm, mọi ý kiến đóng góp về chất lượng câu trả lời, kiến thức,
              giao diện và các tính năng mong muốn đều có giá trị đối với quá trình phát triển Đông
              Đông AI.
            </p>

            {/* Flag Callout */}
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200/80 bg-amber-50/80 p-3 text-xs sm:text-[13px] text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-100">
              <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400">
                <Flag size={14} aria-hidden="true" />
              </span>
              <p className="leading-relaxed">
                Hãy sử dụng nút <strong className="font-semibold">Flag / Báo cáo</strong> bên dưới
                mỗi câu trả lời để gửi phản hồi trực tiếp cho nhóm phát triển.
              </p>
            </div>

            <p>
              Mỗi góp ý của bạn đều giúp Đông Đông AI trở nên hoàn thiện và hữu ích hơn với cộng
              đồng sinh viên Phương Đông.
            </p>
            <p className="font-semibold text-foreground">
              Cảm ơn bạn đã đồng hành cùng Đông Đông AI!
            </p>
          </section>
        </div>

        {/* Footer */}
        <div className="flex flex-col gap-3 border-t border-border bg-surface/60 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-2 text-xs">
            {canClose ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-brand-text">
                <CheckCircle2 size={15} aria-hidden="true" />
                {requireScrollToEnd
                  ? "Đã đọc hết thông báo · Sẽ không hiển thị lại"
                  : "Thông báo thử nghiệm Đông Đông AI"}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <ArrowDown size={14} className="animate-bounce motion-reduce:animate-none" aria-hidden="true" />
                Vui lòng cuộn xuống cuối để đọc hết thông báo
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={handleDismiss}
            disabled={!canClose}
            className="min-h-[40px] w-full sm:w-auto rounded-xl bg-brand px-5 py-2 text-sm font-semibold text-brand-foreground shadow-sm transition-colors hover:bg-brand-hover cursor-pointer disabled:bg-muted disabled:text-muted-foreground disabled:shadow-none disabled:cursor-not-allowed"
          >
            {canClose
              ? requireScrollToEnd
                ? "Tôi đã đọc và hiểu"
                : "Đóng"
              : "Đọc hết để tiếp tục"}
          </button>
        </div>
      </div>
    </div>
  );
}
