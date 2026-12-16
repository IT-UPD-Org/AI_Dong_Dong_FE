import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  TRIAL_NOTICE_DISMISSED_KEY,
  TRIAL_NOTICE_SESSION_KEY,
  TrialNoticeModal,
  markTrialNoticeSeen,
  shouldShowTrialNotice,
} from "../components/chat/TrialNoticeModal";

function setScrollMetrics(
  el: HTMLElement,
  { scrollTop, scrollHeight, clientHeight }: { scrollTop: number; scrollHeight: number; clientHeight: number },
) {
  Object.defineProperty(el, "scrollTop", { value: scrollTop, configurable: true, writable: true });
  Object.defineProperty(el, "scrollHeight", { value: scrollHeight, configurable: true });
  Object.defineProperty(el, "clientHeight", { value: clientHeight, configurable: true });
}

describe("TrialNoticeModal", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it("renders the full trial announcement content when open", () => {
    render(<TrialNoticeModal isOpen onClose={vi.fn()} />);

    expect(
      screen.getByRole("heading", { name: "ĐÔNG ĐÔNG AI – THÔNG BÁO THỬ NGHIỆM" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Chào mừng bạn đến với Đông Đông AI!")).toBeInTheDocument();
    expect(screen.getByText(/300 sinh viên/)).toBeInTheDocument();
    expect(screen.getByText(/Về phạm vi kiến thức/)).toBeInTheDocument();
    expect(
      screen.getByText(/Thương mại điện tử \(TMĐT\), Truyền thông đa phương tiện \(TTĐPT\)/),
    ).toBeInTheDocument();
    expect(screen.getByText(/Chúng tôi rất cần sự đóng góp của bạn!/)).toBeInTheDocument();
    expect(screen.getByText(/Flag \/ Báo cáo/)).toBeInTheDocument();
    expect(
      screen.getByText("Cảm ơn bạn đã đồng hành cùng Đông Đông AI!"),
    ).toBeInTheDocument();
  });

  it("returns null when closed", () => {
    render(<TrialNoticeModal isOpen={false} onClose={vi.fn()} />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("blocks closing until the user scrolls to the bottom of the notice", () => {
    const onClose = vi.fn();
    render(<TrialNoticeModal isOpen requireScrollToEnd onClose={onClose} />);

    const closeBtn = screen.getByRole("button", { name: "Đóng thông báo" });
    const confirmBtn = screen.getByRole("button", { name: "Đọc hết để tiếp tục" });
    const scrollBody = screen.getByTestId("trial-notice-scroll-body");

    // Locked initially
    expect(closeBtn).toBeDisabled();
    expect(confirmBtn).toBeDisabled();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();

    // Partial scroll keeps modal locked
    setScrollMetrics(scrollBody, { scrollTop: 120, scrollHeight: 700, clientHeight: 340 });
    fireEvent.scroll(scrollBody);
    expect(closeBtn).toBeDisabled();
    expect(confirmBtn).toBeDisabled();

    // Scroll to bottom unlocks closing
    setScrollMetrics(scrollBody, { scrollTop: 360, scrollHeight: 700, clientHeight: 340 });
    fireEvent.scroll(scrollBody);

    const unlockedConfirmBtn = screen.getByRole("button", { name: "Tôi đã đọc và hiểu" });
    expect(closeBtn).toBeEnabled();
    expect(unlockedConfirmBtn).toBeEnabled();
    expect(screen.getByText(/Đã đọc hết thông báo/)).toBeInTheDocument();

    fireEvent.click(unlockedConfirmBtn);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("allows closing immediately when reopened in review mode (requireScrollToEnd=false)", () => {
    const onClose = vi.fn();
    render(<TrialNoticeModal isOpen requireScrollToEnd={false} onClose={onClose} />);

    expect(screen.getByRole("button", { name: "Đóng thông báo" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Đóng" })).toBeEnabled();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("permanently suppresses auto-opening once marked as seen", () => {
    expect(shouldShowTrialNotice()).toBe(true);

    markTrialNoticeSeen(true);
    expect(window.sessionStorage.getItem(TRIAL_NOTICE_SESSION_KEY)).toBe("1");
    expect(window.localStorage.getItem(TRIAL_NOTICE_DISMISSED_KEY)).toBe("1");
    expect(shouldShowTrialNotice()).toBe(false);

    // Even in a brand-new browser session, it stays dismissed
    window.sessionStorage.clear();
    expect(shouldShowTrialNotice()).toBe(false);
  });
});
