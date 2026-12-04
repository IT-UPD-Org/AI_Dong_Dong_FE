import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { HeroIntro } from "./HeroIntro";
import { ProductDemoVideo } from "./ProductDemoVideo";
import { PublicLayout } from "../layout/PublicLayout";
import { LandingFooter } from "../layout/LandingFooter";
import { LanguageProvider } from "../../contexts/LanguageContext";
import { ChatShowcaseSection } from "./ChatShowcaseSection";

vi.mock("./AiSphereIllustration", () => ({ AiSphereIllustration: () => <div /> }));

let authenticated = false;
vi.mock("../../contexts/AuthContext", () => ({
  useAuth: () => ({ isAuthenticated: authenticated, isLoading: false, user: null, logout: vi.fn() }),
}));
vi.mock("next-themes", () => ({
  useTheme: () => ({ resolvedTheme: "light", setTheme: vi.fn() }),
}));

beforeEach(() => {
  authenticated = false;
  localStorage.clear();
  vi.stubGlobal("matchMedia", vi.fn().mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const renderPublic = () => render(
  <MemoryRouter>
    <LanguageProvider>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<div>Landing content</div>} />
          <Route path="/donate" element={<div>Donate page</div>} />
        </Route>
      </Routes>
    </LanguageProvider>
  </MemoryRouter>,
);

describe("redesigned landing", () => {
  it("shows the local mascot stage and real guest/account CTA destinations", () => {
    const view = render(<MemoryRouter><HeroIntro /></MemoryRouter>);
    expect(screen.getByRole("heading", { level: 1, name: "UAI" })).toBeInTheDocument();
    expect(screen.getByAltText(/Đông Đông, linh vật/)).toHaveAttribute("src", "/assets/mascot/dongdong-front.png");
    expect(screen.getByRole("link", { name: "Thử Ngay" })).toHaveAttribute("href", "/login");
    expect(screen.getByRole("link", { name: "Cấp phép tài khoản" })).toHaveAttribute("href", "/request");
    authenticated = true;
    view.rerender(<MemoryRouter><HeroIntro /></MemoryRouter>);
    expect(screen.getByRole("link", { name: "Vào phòng chat" })).toHaveAttribute("href", "/chat");
  });

  it("closes the mobile navigation by Escape, backdrop, navigation, and desktop resize", async () => {
    const user = userEvent.setup();
    renderPublic();
    const trigger = screen.getByRole("button", { name: "Mở menu" });
    await user.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    await user.keyboard("{Escape}");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveFocus();

    await user.click(trigger);
    const backdrop = document.querySelector(".fixed.inset-0[aria-hidden='true']");
    expect(backdrop).not.toBeNull();
    fireEvent.click(backdrop!);
    expect(trigger).toHaveAttribute("aria-expanded", "false");

    await user.click(trigger);
    await user.click(within(screen.getByRole("navigation", { name: "Điều hướng di động" })).getByRole("link", { name: "Đóng góp" }));
    expect(screen.getByText("Donate page")).toBeInTheDocument();
    expect(trigger).toHaveAttribute("aria-expanded", "false");

    await user.click(trigger);
    fireEvent.resize(window);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("retains the existing language choices and translated navigation", async () => {
    const user = userEvent.setup();
    renderPublic();
    await user.click(screen.getByRole("button", { name: "Đổi ngôn ngữ" }));
    await user.click(screen.getByRole("button", { name: /English/ }));
    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Campus Map" })).toHaveAttribute("href", "/map");
    expect(screen.getByRole("link", { name: "Contribute" })).toHaveAttribute("href", "/donate");
    expect(screen.getByRole("link", { name: /Sign in/ })).toHaveAttribute("href", "/login");
    expect(document.documentElement.lang).toBe("en");
  });

  it("translates the hero, demo, feature captions, and footer after choosing English", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <LanguageProvider>
          <PublicLayout />
          <HeroIntro />
          <ProductDemoVideo />
          <ChatShowcaseSection />
          <LandingFooter />
        </LanguageProvider>
      </MemoryRouter>,
    );
    await user.click(screen.getByRole("button", { name: "Đổi ngôn ngữ" }));
    await user.click(screen.getByRole("button", { name: /English/ }));
    expect(screen.getByRole("link", { name: "Try it now" })).toHaveAttribute("href", "/login");
    expect(screen.getByText("The AI assistant for Phuong Dong University")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Discover UAI" })).toBeInTheDocument();
    expect(screen.getAllByText(/Natural, accurate responses/)).toHaveLength(2);
    expect(screen.getByText("Knowledge connects.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Request more storage" })).toHaveAttribute("href", "/request?type=storage_increase");
    expect(screen.getByRole("link", { name: "Request more tokens" })).toHaveAttribute("href", "/request?type=token_increase");
  });

  it("preserves footer routes, request types, and migrated university identity", () => {
    render(<MemoryRouter><LandingFooter /></MemoryRouter>);
    expect(screen.getByRole("link", { name: "Yêu cầu tăng dung lượng" })).toHaveAttribute("href", "/request?type=storage_increase");
    expect(screen.getByRole("link", { name: "Tăng token" })).toHaveAttribute("href", "/request?type=token_increase");
    expect(screen.queryByRole("link", { name: "Báo lỗi hệ thống" })).not.toBeInTheDocument();
    for (const link of screen.getAllByRole("link", { name: "Cấp phép tài khoản" })) {
      expect(link).toHaveAttribute("href", "/request");
    }
    expect(screen.getByRole("link", { name: "Kho tri thức số" })).toHaveAttribute("href", "/#knowledge");
    expect(screen.getByAltText("Logo CLB IT UPD")).toHaveAttribute("src", "/assets/brand/clb-it-upd-logo.png");
  });

  it("keeps the real introduction video accessible without IntersectionObserver", () => {
    vi.stubGlobal("IntersectionObserver", undefined);
    // Simulate browsers that do not expose the observer API at all.
    Reflect.deleteProperty(window, "IntersectionObserver");
    render(<ProductDemoVideo />);
    const video = screen.getByLabelText("Video giới thiệu UAI");
    expect(video).toHaveAttribute("controls");
    expect(video.querySelector("source")).toHaveAttribute("src", "/assets/video/present_video.mp4");
    expect(screen.getByRole("heading", { name: "Khám phá UAI" })).toBeInTheDocument();
  });
});
