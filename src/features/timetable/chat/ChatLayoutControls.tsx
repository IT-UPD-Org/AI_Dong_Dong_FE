import {
  Info,
  Maximize2,
  Minimize2,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  RotateCcw,
} from "lucide-react";

interface ChatLayoutControlsProps {
  canToggleLeft: boolean;
  isLeftCollapsed: boolean;
  onToggleLeft?: () => void;
  isRightOpen: boolean;
  onToggleRight: () => void;
  contextItemCount?: number;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  onResetLayout?: () => void;
  showReset?: boolean;
  onOpenTrialNotice?: () => void;
}

/**
 * Compact utility bar for Three-Panel Chat controls (Desktop & Tablet).
 * Keeps General AI Chat minimal and removes standalone Timetable shortcuts (Task F).
 */
export function ChatLayoutControls({
  canToggleLeft,
  isLeftCollapsed,
  onToggleLeft,
  isRightOpen,
  onToggleRight,
  contextItemCount = 0,
  isFullscreen = false,
  onToggleFullscreen,
  onResetLayout,
  showReset = false,
  onOpenTrialNotice,
}: ChatLayoutControlsProps) {
  return (
    <div
      data-testid="chat-three-panel-controls"
      className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-border/60 bg-background/90 px-3 sm:px-4 backdrop-blur-xs"
    >
      <div className="flex items-center gap-1.5">
        {canToggleLeft && onToggleLeft && (
          <button
            type="button"
            onClick={onToggleLeft}
            aria-label={isLeftCollapsed ? "Mở thanh điều hướng trái" : "Thu gọn thanh điều hướng trái"}
            title={isLeftCollapsed ? "Mở thanh điều hướng trái" : "Thu gọn thanh điều hướng trái"}
            className="hidden md:inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-hover hover:text-foreground cursor-pointer"
          >
            {isLeftCollapsed ? (
              <PanelLeftOpen size={15} aria-hidden="true" />
            ) : (
              <PanelLeftClose size={15} aria-hidden="true" />
            )}
          </button>
        )}
        {onOpenTrialNotice && (
          <button
            type="button"
            onClick={onOpenTrialNotice}
            title="Xem thông báo phiên bản thử nghiệm Đông Đông AI"
            className="inline-flex h-7 max-w-full items-center gap-1.5 rounded-full border border-brand/25 bg-brand-soft/70 px-2.5 text-[11px] font-medium text-brand-text transition-colors hover:bg-brand-soft cursor-pointer"
          >
            <Info size={12} className="shrink-0" aria-hidden="true" />
            <span className="truncate">
              DEMO<span className="hidden sm:inline"> · Thông báo thử nghiệm</span>
            </span>
          </button>
        )}
      </div>

      <div className="flex items-center gap-1">
        {showReset && onResetLayout && (
          <button
            type="button"
            onClick={onResetLayout}
            aria-label="Đặt lại bố cục"
            title="Đặt lại bố cục"
            className="hidden sm:inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-hover hover:text-foreground cursor-pointer"
          >
            <RotateCcw size={13} aria-hidden="true" />
          </button>
        )}

        {onToggleFullscreen && (
          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? "Thoát chế độ toàn màn hình chat" : "Toàn màn hình trò chuyện"}
            title={isFullscreen ? "Thoát toàn màn hình" : "Toàn màn hình trò chuyện"}
            className="hidden md:inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-hover hover:text-foreground cursor-pointer"
          >
            {isFullscreen ? (
              <Minimize2 size={14} aria-hidden="true" />
            ) : (
              <Maximize2 size={14} aria-hidden="true" />
            )}
          </button>
        )}

        <button
          type="button"
          onClick={onToggleRight}
          aria-pressed={isRightOpen}
          aria-label={isRightOpen ? "Đóng bảng ngữ cảnh" : "Mở bảng ngữ cảnh"}
          title={isRightOpen ? "Đóng bảng ngữ cảnh" : "Mở bảng ngữ cảnh"}
          className={`inline-flex h-7 items-center gap-1.5 rounded-md border px-2.5 text-[11px] font-medium transition-colors cursor-pointer ${
            isRightOpen
              ? "border-brand/40 bg-brand-soft text-brand-text"
              : "border-border bg-surface/60 text-fg-secondary hover:bg-hover hover:text-foreground"
          }`}
        >
          {isRightOpen ? (
            <PanelRightClose size={13} aria-hidden="true" />
          ) : (
            <PanelRightOpen size={13} aria-hidden="true" />
          )}
          <span className="hidden sm:inline">Ngữ cảnh</span>
          {contextItemCount > 0 && (
            <span className="inline-flex min-w-4 items-center justify-center rounded-full bg-brand/15 px-1 text-[10px] font-semibold text-brand-text">
              {contextItemCount}
            </span>
          )}
        </button>
      </div>
    </div>
  );
}
