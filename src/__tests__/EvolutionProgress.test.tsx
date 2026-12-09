import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { LanguageProvider } from "../contexts/LanguageContext";
import { ROADMAP_MILESTONES } from "../data/visionaryData";
import {
  EVOLUTION_CONFIG,
  advanceSymbolicGrowthState,
  computeActiveDevelopmentDuration,
  computeRealEvolutionSummary,
  computeRoadmapProgress,
  createInitialSymbolicGrowthState,
  type EvolutionEvent,
} from "../lib/evolutionEngine";
import { RoadmapTimeline } from "../components/visionary/RoadmapTimeline";
import { EvolutionProgressSection } from "../components/visionary/EvolutionProgressSection";
import { VisionaryPage } from "../pages/VisionaryPage";

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockReturnValue({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Centralized Roadmap Status & Dynamic Progress Calculation", () => {
  it("matches exact completed and planned feature statuses without auto-completing partial versions", () => {
    const byVersion = Object.fromEntries(
      ROADMAP_MILESTONES.map((m) => [m.version, m]),
    );

    const completedOf = (version: string) =>
      byVersion[version].features
        .filter((f) => f.status === "completed")
        .map((f) => f.label);
    const plannedOf = (version: string) =>
      byVersion[version].features
        .filter((f) => f.status === "planned")
        .map((f) => f.label);

    expect(completedOf("V1.0")).toEqual([
      "Generative AI Chat",
      "University RAG",
      "Source Citation",
      "Document Understanding",
      "Auth & RBAC",
    ]);
    expect(plannedOf("V1.0")).toEqual([]);

    expect(completedOf("V1.5")).toEqual([
      "Procedure Navigator",
      "Form Finder",
      "AI Draft Generation",
      "Structured Output",
    ]);
    expect(plannedOf("V1.5")).toEqual([]);

    expect(completedOf("V2.0")).toEqual([
      "Study & Code Assistant",
      "Word / Excel / PDF",
    ]);
    expect(plannedOf("V2.0")).toEqual(["Writing & Research", "Data Assistant"]);
    // V2.0 must NOT be marked completed just because 2 of its 4 features are completed
    expect(byVersion["V2.0"].status).toBe("planned");

    expect(completedOf("V2.5")).toEqual([]);
    expect(plannedOf("V2.5")).toEqual([
      "Task Planning",
      "Tool Calling",
      "Context & Memory",
      "Human Approval",
    ]);

    expect(completedOf("V3.0")).toEqual([]);
    expect(plannedOf("V3.0")).toEqual([
      "Multi-Agent Orchestration",
      "Shared Knowledge",
      "Cross-system Integration",
      "Governance & Audit",
    ]);

    const metrics = computeRoadmapProgress(ROADMAP_MILESTONES);
    expect(metrics.completedFeatures).toBe(11);
    expect(metrics.totalFeatures).toBe(21);
    expect(metrics.percentage).toBe(52.4);
  });

  it("renders legend and distinct completed vs planned pills in RoadmapTimeline", () => {
    render(
      <LanguageProvider>
        <RoadmapTimeline />
      </LanguageProvider>,
    );

    expect(screen.getByText("Đã hoàn thành")).toBeInTheDocument();
    expect(screen.getByText("Đang hoạch định")).toBeInTheDocument();

    const v2Card = document.getElementById("milestone-v2-0");
    expect(v2Card).not.toBeNull();

    const completedItems = v2Card!.querySelectorAll('[data-feature-status="completed"]');
    const plannedItems = v2Card!.querySelectorAll('[data-feature-status="planned"]');
    expect(completedItems).toHaveLength(2);
    expect(plannedItems).toHaveLength(2);
  });
});

describe("Real Evolution Event Tracking (Idempotent & Monotonic)", () => {
  it("deduplicates repeated event IDs and never decreases total points", () => {
    const duplicateEvents: EvolutionEvent[] = [
      {
        id: "evt-unique-1",
        type: "feature_completed",
        description: { vi: "A", en: "A" },
        points: 100,
        timestamp: "2026-01-01T00:00:00Z",
        module: "Core",
      },
      {
        id: "evt-unique-1",
        type: "feature_completed",
        description: { vi: "Duplicate", en: "Duplicate" },
        points: 100,
        timestamp: "2026-01-02T00:00:00Z",
        module: "Core",
      },
      {
        id: "evt-unique-2",
        type: "workflow_deployed",
        description: { vi: "B", en: "B" },
        points: 50,
        timestamp: "2026-01-03T00:00:00Z",
        module: "Workflow",
      },
    ];

    const summary = computeRealEvolutionSummary(duplicateEvents);
    expect(summary.eventCount).toBe(2);
    expect(summary.totalPoints).toBe(150);

    // Monotonic guard: passing higher previousTotal never decreases counter
    const monotonic = computeRealEvolutionSummary(duplicateEvents, [], 500);
    expect(monotonic.totalPoints).toBe(500);
  });

  it("calculates active development duration from configurable project start date", () => {
    const start = "2026-01-01T00:00:00Z";
    const now = Date.parse("2026-01-03T04:05:09Z"); // 2d 4h 5m 9s
    const dur = computeActiveDevelopmentDuration(start, now);
    expect(dur).toEqual({
      days: 2,
      hours: 4,
      minutes: 5,
      seconds: 9,
      totalSeconds: 2 * 86400 + 4 * 3600 + 5 * 60 + 9,
    });
  });
});

describe("Optional Symbolic Growth Counter & Idempotent Daily Rollover", () => {
  it("awards exactly +1 point every 10 seconds based on timestamps (resilient to inactive tabs)", () => {
    const startMs = new Date(2026, 11, 9, 10, 0, 0, 0).getTime();
    const initial = createInitialSymbolicGrowthState(startMs);

    // 35 seconds elapsed -> exactly 3 points (5s remainder kept until next interval within same day)
    const step1 = advanceSymbolicGrowthState(initial, startMs + 35_000);
    expect(step1.dailyPoints).toBe(3);
    expect(step1.state.lifetimePoints).toBe(3);
    expect(step1.msUntilNextPoint).toBe(5_000);

    // Simulate inactive tab for 10 minutes (600s = +60 pts -> total 635s = 63 pts)
    const step2 = advanceSymbolicGrowthState(step1.state, startMs + 635_000);
    expect(step2.dailyPoints).toBe(63);
    expect(step2.state.lifetimePoints).toBe(63);
  });

  it("applies B(n+1) = B(n) + 0.10 * G(n) idempotently at local midnight and discards unfinished interval remainder", () => {
    // Day 1 starts at 23:58:15 local time -> 105 seconds before midnight -> G(1) = floor(105/10) = 10 (5s remainder discarded!)
    const day1Start = new Date(2026, 11, 8, 23, 58, 15, 0).getTime();
    const init = createInitialSymbolicGrowthState(day1Start);

    // Advance within Day 1 to 23:59:00 (45s -> 4 pts so far)
    const midDay1 = advanceSymbolicGrowthState(
      init,
      new Date(2026, 11, 8, 23, 59, 0, 0).getTime(),
    );
    expect(midDay1.dailyPoints).toBe(4);
    expect(midDay1.state.lifetimePoints).toBe(4);

    // Cross local midnight into Day 2 at 00:00:25 (25s into Day 2 -> G(2) = 2)
    const day2Time = new Date(2026, 11, 9, 0, 0, 25, 0).getTime();
    const afterRollover = advanceSymbolicGrowthState(midDay1.state, day2Time);

    // G(1) = 10 -> B(2) = 0 + 0.10 * 10 = 1.0
    expect(afterRollover.rolledOver).toBe(true);
    expect(afterRollover.state.baseline).toBe(1);
    expect(afterRollover.dailyPoints).toBe(2);
    // Lifetime preserves all completed Day 1 points (10) + Day 2 points (2) = 12 (Day 1's 5s remainder discarded)
    expect(afterRollover.state.lifetimePoints).toBe(12);
    expect(afterRollover.state.dayKey).toBe("2026-12-09");

    // Idempotency check: refreshing/reopening multiple times on Day 2 MUST NOT reapply Day 1 bonus
    const refresh1 = advanceSymbolicGrowthState(afterRollover.state, day2Time);
    const refresh2 = advanceSymbolicGrowthState(refresh1.state, day2Time + 4_000);
    expect(refresh1.rolledOver).toBe(false);
    expect(refresh1.state.baseline).toBe(1);
    expect(refresh1.state.lifetimePoints).toBe(12);
    expect(refresh2.state.baseline).toBe(1);
    expect(refresh2.state.lifetimePoints).toBe(12);
  });
});

describe("EvolutionProgressSection UI & Landing Page Integration", () => {
  it("renders 03 · Sự tiến hóa của UAI in Real Tracking mode by default and toggles to Symbolic Growth Counter", async () => {
    const user = userEvent.setup();
    render(
      <LanguageProvider>
        <EvolutionProgressSection />
      </LanguageProvider>,
    );

    expect(
      screen.getByRole("heading", { name: "03 · Sự tiến hóa của UAI" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Mỗi cải tiến là một bước tiến trong hành trình phát triển trí tuệ nhân tạo của UAI.",
      ),
    ).toBeInTheDocument();

    // Dynamic roadmap progress percentage (11/21 = 52.4%)
    expect(screen.getByTestId("development-progress-percent")).toHaveTextContent(
      "52.4%",
    );
    const bar = screen.getByRole("progressbar");
    expect(bar).toHaveAttribute("aria-valuenow", "52.4");

    // Default mode is Real Tracking
    const realBtn = screen.getByRole("button", { name: /Theo dõi thực tế/i });
    const symbolicBtn = screen.getByRole("button", { name: /Bộ đếm tăng trưởng/i });
    expect(realBtn).toHaveAttribute("aria-pressed", "true");
    expect(symbolicBtn).toHaveAttribute("aria-pressed", "false");

    const expectedRealPts = computeRealEvolutionSummary(
      EVOLUTION_CONFIG.events,
    ).totalPoints;
    expect(
      screen.getByTestId("real-evolution-points").textContent?.replace(/[.,\s]/g, ""),
    ).toBe(String(expectedRealPts));

    // Open verified event ledger
    await user.click(screen.getByRole("button", { name: /Xem nhật ký sự kiện/i }));
    expect(screen.getByText(/#evt-2025-10-core-chat/)).toBeInTheDocument();

    // Switch to optional Symbolic Growth Counter mode
    await user.click(symbolicBtn);
    expect(symbolicBtn).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText(/Biểu tượng · Không phải Training/i)).toBeInTheDocument();
    expect(screen.getByTestId("symbolic-lifetime-points")).toBeInTheDocument();

    // Active Development Time widget is always present and clearly separate
    expect(screen.getByTestId("active-dev-timer")).toBeInTheDocument();
  });

  it("restores all Development Direction sections plus Roadmap Status and Evolution Progress in light theme on VisionaryPage", () => {
    const { container } = render(
      <MemoryRouter>
        <LanguageProvider>
          <VisionaryPage />
        </LanguageProvider>
      </MemoryRouter>,
    );

    // Light & Dark adaptive root classes + horizontal overflow protection
    expect(container.firstElementChild?.className).toContain("bg-[#F7F9F2]");
    expect(container.firstElementChild?.className).toContain("dark:bg-[#0B0F0C]");
    expect(container.firstElementChild?.className).toContain("overflow-x-clip");

    // Project start date is 01/09/2026 and elapsed duration counts forward
    expect(EVOLUTION_CONFIG.projectStartTimestamp).toBe("2026-09-01T00:00:00+07:00");
    expect(screen.getByTestId("project-start-date")).toHaveTextContent("01/09/2026");

    // Header + Indicators
    expect(screen.getByText(/UAI · ĐỊNH HƯỚNG PHÁT TRIỂN/)).toBeInTheDocument();
    expect(screen.getByText("UAI — University Artificial Intelligence")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "UAI - VISIONARY" })).toBeInTheDocument();
    expect(screen.getByText("From Generative AI to Agentic AI.")).toBeInTheDocument();

    // Section 01 — Foundation & RAG explanation preserved
    expect(screen.getByText("Trí tuệ. Tri thức. Hành động.")).toBeInTheDocument();
    expect(
      screen.getByText(
        "RAG bổ sung ngữ cảnh đại học cho Generative AI — không phải toàn bộ UAI hay một giai đoạn AI riêng biệt.",
      ),
    ).toBeInTheDocument();

    // Section 02 — Roadmap with feature-level completion status (11/21 = 52.4%)
    expect(screen.getByText("02 · Lộ trình phát triển")).toBeInTheDocument();
    const v2Card = document.getElementById("milestone-v2-0");
    expect(v2Card).not.toBeNull();
    expect(
      within(v2Card!).getByText("Word / Excel / PDF").closest("li"),
    ).toHaveAttribute("data-feature-status", "completed");
    expect(
      within(v2Card!).getByText("Writing & Research").closest("li"),
    ).toHaveAttribute("data-feature-status", "planned");

    // Section 03 — Technology Evolution
    expect(
      screen.getByRole("heading", { name: "Từ tạo sinh đến điều phối đa tác tử" }),
    ).toBeInTheDocument();

    // Sections 05, 06, 07 — System Architecture, Agentic AI, Multi-Agent Topology
    expect(
      screen.getByText("Frontend · Backend · API Gateway · Database · AI Layer"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Planning · Tool Calling · Execution · Human Approval"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Orchestration · Specialized Agents · Shared Governance"),
    ).toBeInTheDocument();

    // Section 08 — Long-Term Vision & University Ecosystem Diagram
    expect(
      screen.getByRole("heading", { name: "ONE UNIVERSITY. ONE INTELLIGENT AI ECOSYSTEM." }),
    ).toBeInTheDocument();
    expect(screen.getByText("UAI INTELLIGENCE LAYER")).toBeInTheDocument();
    expect(screen.getByText("Sinh viên")).toBeInTheDocument();
    expect(screen.getByText("Giảng viên")).toBeInTheDocument();
    expect(screen.getByText("Nhà nghiên cứu")).toBeInTheDocument();
    expect(screen.getByText("Khoa & Phòng ban")).toBeInTheDocument();
    expect(screen.getByText("Dịch vụ số Đại học")).toBeInTheDocument();

    // Section 09 — 03 · Sự tiến hóa của UAI (2,900 points, 9 events, 52.4%)
    expect(
      screen.getByRole("heading", { name: "03 · Sự tiến hóa của UAI" }),
    ).toBeInTheDocument();
    expect(screen.getByTestId("development-progress-percent")).toHaveTextContent("52.4%");
    expect(
      screen.getByTestId("real-evolution-points").textContent?.replace(/[.,\s]/g, ""),
    ).toBe("2900");
  });

  it("translates the entire Development Direction page cleanly when English is selected", () => {
    localStorage.setItem("app_language", "en");
    render(
      <MemoryRouter>
        <LanguageProvider>
          <VisionaryPage />
        </LanguageProvider>
      </MemoryRouter>,
    );

    expect(screen.getByText(/UAI · DEVELOPMENT DIRECTION/)).toBeInTheDocument();
    expect(screen.getByText("V1.0 · Current")).toBeInTheDocument();
    expect(screen.getByText("Intelligence. Knowledge. Action.")).toBeInTheDocument();
    expect(screen.getByText("02 · Development Roadmap")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "From Generation to Multi-Agent Coordination" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Six Interactive Architectural Models" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: "System Infrastructure" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Controlled Task Execution" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Distributed Intelligence" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Students")).toBeInTheDocument();
    expect(screen.getByText("Lecturers")).toBeInTheDocument();
    expect(screen.getByText("Researchers")).toBeInTheDocument();
    expect(screen.getByText("Departments")).toBeInTheDocument();
    expect(screen.getByText("Digital Services")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "03 · UAI Evolution Progress" }),
    ).toBeInTheDocument();
    expect(screen.getByTestId("project-start-date")).toHaveTextContent("Sep 01, 2026");
  });
});
