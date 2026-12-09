import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { LanguageProvider } from "../contexts/LanguageContext";
import { LandingPage } from "../pages/LandingPage";
import { AICoreScene } from "../components/visionary/3d/AICoreScene";
import {
  _resetLandingInitForTests,
  isLandingInitialized,
  runOneTimeLandingInit,
} from "../lib/appInit";
import {
  cachedRequest,
  clearAllRequestCaches,
  invalidateCachePrefix,
} from "../lib/requestCache";

vi.mock("../contexts/AuthContext", () => ({
  useAuth: () => ({
    user: null,
    isAuthenticated: false,
    isAdmin: false,
    isLoading: false,
    logout: vi.fn(),
  }),
}));

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  clearAllRequestCaches();
  _resetLandingInitForTests();
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockReturnValue({
      matches: true, // reduced motion for deterministic synchronous modal transitions in tests
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Landing Page CTA & Interactive 3D Light-Theme Modal", () => {
  it("keeps Landing Page focused with a CTA to /development and omits embedded roadmap/3D models", () => {
    render(
      <MemoryRouter>
        <LanguageProvider>
          <LandingPage />
        </LanguageProvider>
      </MemoryRouter>,
    );

    // Focused CTA navigating to independent /development page
    const ctaLink = screen.getByRole("link", {
      name: /Khám phá định hướng phát triển UAI/i,
    });
    expect(ctaLink).toHaveAttribute("href", "/development");

    // Original Landing Page content remains intact
    expect(
      screen.getByRole("heading", { name: /Trợ lý Trò chuyện & Tạo nội dung/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /Kho Tri Thức Số/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /Tra cứu & Hỗ trợ Hành chính Nội bộ/i }),
    ).toBeInTheDocument();

    // Complete Development Direction sections, 3D models & Evolution Dashboard are NOT embedded on Landing Page
    expect(screen.queryByText("UAI - VISIONARY")).not.toBeInTheDocument();
    expect(screen.queryByText("03 · Sự tiến hóa của UAI")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("figure", { name: "Model 01: AI Core 3D wireframe" }),
    ).not.toBeInTheDocument();
  });

  it("opens interactive 3D modal on click, supports Rotate/Move mode toggle, and closes on Escape", async () => {
    const user = userEvent.setup();
    render(
      <LanguageProvider>
        <AICoreScene />
      </LanguageProvider>,
    );

    const expandBtn = screen.getByRole("button", { name: /Mở rộng mô hình/i });
    await user.click(expandBtn);

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(screen.getByText("Lõi Trí Tuệ Nhân Tạo UAI")).toBeInTheDocument();

    // Switch between Rotate and Move modes inside modal
    const moveBtn = screen.getByRole("button", { name: /Di chuyển/i });
    await user.click(moveBtn);
    expect(moveBtn).toHaveAttribute("aria-pressed", "true");

    // Pressing Escape closes the modal cleanly
    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("does not trigger click-to-expand when the user drags across the 3D canvas", () => {
    render(
      <LanguageProvider>
        <AICoreScene />
      </LanguageProvider>,
    );

    const figure = screen.getByRole("figure", { name: "Model 01: AI Core 3D wireframe" });
    const surface = figure.querySelector("[style*='touch-action']") as HTMLElement;
    expect(surface).not.toBeNull();

    // Stub pointer capture APIs in JSDOM
    surface.setPointerCapture = vi.fn();
    surface.hasPointerCapture = vi.fn().mockReturnValue(true);
    surface.releasePointerCapture = vi.fn();

    fireEvent.pointerDown(surface, { pointerId: 1, button: 0, isPrimary: true, clientX: 50, clientY: 50 });
    fireEvent.pointerMove(surface, { pointerId: 1, button: 0, isPrimary: true, clientX: 120, clientY: 95 });
    fireEvent.pointerUp(surface, { pointerId: 1, button: 0, isPrimary: true, clientX: 120, clientY: 95 });

    // Drag distance > 6px must NOT open the modal
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("One-Time Initialization & Request Cache", () => {
  it("runs Landing Page initialization once per session with sessionStorage guard", () => {
    expect(isLandingInitialized()).toBe(false);
    runOneTimeLandingInit();
    expect(isLandingInitialized()).toBe(true);
    expect(sessionStorage.getItem("uai_landing_initialized_v1")).toBe("1");

    // Repeated calls remain idempotent
    runOneTimeLandingInit();
    expect(isLandingInitialized()).toBe(true);
  });

  it("deduplicates concurrent requests, caches SPA responses, and invalidates by prefix", async () => {
    const fetcher = vi.fn(async () => ({ items: [{ id: "1" }] }));

    // Two concurrent requests share one network call
    const [a, b] = await Promise.all([
      cachedRequest("chats:list:1", fetcher, 30_000),
      cachedRequest("chats:list:1", fetcher, 30_000),
    ]);
    expect(a).toEqual(b);
    expect(fetcher).toHaveBeenCalledTimes(1);

    // Subsequent SPA navigation reads from cache without another network call
    const c = await cachedRequest("chats:list:1", fetcher, 30_000);
    expect(c).toEqual(a);
    expect(fetcher).toHaveBeenCalledTimes(1);

    // Prefix invalidation triggers fresh fetch on next read
    invalidateCachePrefix("chats:");
    await cachedRequest("chats:list:1", fetcher, 30_000);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});
