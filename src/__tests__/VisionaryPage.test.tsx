import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "../contexts/LanguageContext";
import { VisionaryPage } from "../pages/VisionaryPage";

vi.mock("next-themes", () => ({
  useTheme: () => ({ resolvedTheme: "dark", setTheme: vi.fn() }),
}));

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const renderVisionary = () =>
  render(
    <LanguageProvider>
      <VisionaryPage />
    </LanguageProvider>,
  );

const getMilestoneButton = (id: string) => {
  const card = document.getElementById(`milestone-${id}`);
  expect(card).not.toBeNull();
  return within(card!).getByRole("button");
};

describe("UAI VisionaryPage (Refined + Three.js Wireframes)", () => {
  it("renders all five concise sections and all six 3D wireframe model slots", () => {
    renderVisionary();

    // Section A: Hero + Model 01
    expect(
      screen.getByRole("heading", { level: 1, name: "THE FUTURE OF UAI" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("From Generative AI to Agentic AI."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("figure", { name: "Model 01: AI Core 3D wireframe" }),
    ).toBeInTheDocument();

    // Section B: Pillars + Model 02 & Model 03
    expect(screen.getByRole("heading", { name: "INTELLIGENCE" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "KNOWLEDGE" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "ACTION" })).toBeInTheDocument();
    expect(
      screen.getByRole("figure", {
        name: "Model 02: Knowledge Database 3D wireframe",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("figure", { name: "Model 03: Vector Space 3D wireframe" }),
    ).toBeInTheDocument();

    // Section C: All 5 compact milestones
    expect(screen.getByRole("heading", { name: "Generative AI Foundation" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Intelligent Workflow AI" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Academic AI Copilot" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Agentic AI" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Multi-Agent Ecosystem" })).toBeInTheDocument();

    // Section D: Technology Evolution + Model 04, Model 05, Model 06
    expect(screen.getByRole("heading", { name: "GENERATIVE AI" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "WORKFLOW AI" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "AGENTIC AI" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "MULTI-AGENT AI" })).toBeInTheDocument();
    expect(
      screen.getByRole("figure", {
        name: "Model 04: System Architecture 3D wireframe",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("figure", { name: "Model 05: Agentic AI 3D wireframe" }),
    ).toBeInTheDocument();

    // Section E: Long-Term Vision + Model 06 centerpiece
    expect(
      screen.getByRole("heading", {
        name: "ONE UNIVERSITY. ONE INTELLIGENT AI ECOSYSTEM.",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("figure", {
        name: "Model 06: Multi-Agent Ecosystem 3D wireframe",
      }),
    ).toHaveLength(2);
  });

  it("selects V1.0 by default and updates the milestone inspector on click", async () => {
    const user = userEvent.setup();
    renderVisionary();

    const v1Button = getMilestoneButton("v1-0");
    const v25Button = getMilestoneButton("v2-5");
    const v3Button = getMilestoneButton("v3-0");

    expect(v1Button).toHaveAttribute("aria-pressed", "true");
    expect(v25Button).toHaveAttribute("aria-pressed", "false");

    await user.click(v25Button);
    expect(v25Button).toHaveAttribute("aria-pressed", "true");
    expect(v1Button).toHaveAttribute("aria-pressed", "false");
    expect(
      screen.getByText(/Định hướng tương lai \(chưa triển khai\)/),
    ).toBeInTheDocument();

    await user.click(v3Button);
    expect(v3Button).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText(/Academic, Student Service/)).toBeInTheDocument();
  });
});
