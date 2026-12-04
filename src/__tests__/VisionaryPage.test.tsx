import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { LanguageProvider } from "../contexts/LanguageContext";
import { VisionaryPage } from "../pages/VisionaryPage";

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

describe("UAI VisionaryPage", () => {
  it("renders all five strategic sections with accurate UAI philosophy", () => {
    renderVisionary();

    // Section A: Hero
    expect(
      screen.getByRole("heading", { level: 1, name: "THE FUTURE OF UAI" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("From Generative AI to Agentic AI."),
    ).toBeInTheDocument();

    // Section B: Vision Pillars
    expect(screen.getByRole("heading", { name: "INTELLIGENCE" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "KNOWLEDGE" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "ACTION" })).toBeInTheDocument();

    // Section C: All 5 Roadmap Milestones
    expect(screen.getByRole("heading", { name: "Generative AI Foundation" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Intelligent Workflow AI" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Academic AI Copilot" })).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { name: "Agentic AI" })).toHaveLength(2);
    expect(screen.getByRole("heading", { name: "Multi-Agent University Ecosystem" })).toBeInTheDocument();

    // Section D: AI Evolution
    expect(screen.getByRole("heading", { name: "Generative AI" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Workflow AI" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Multi-Agent AI" })).toBeInTheDocument();

    // Section E: Long-Term Vision
    expect(
      screen.getByRole("heading", {
        name: "ONE UNIVERSITY. ONE INTELLIGENT AI ECOSYSTEM.",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("UAI INTELLIGENCE LAYER")).toBeInTheDocument();
  });

  it("expands V1.0 by default and allows exploring future milestones on click", async () => {
    const user = userEvent.setup();
    renderVisionary();

    const v1Button = getMilestoneButton("v1-0");
    const v25Button = getMilestoneButton("v2-5");
    const v3Button = getMilestoneButton("v3-0");

    expect(v1Button).toHaveAttribute("aria-expanded", "true");
    expect(v25Button).toHaveAttribute("aria-expanded", "false");
    expect(v3Button).toHaveAttribute("aria-expanded", "false");

    // Expand V2.5 and verify example & governance note appear
    await user.click(v25Button);
    expect(v25Button).toHaveAttribute("aria-expanded", "true");
    expect(
      screen.getByText(/Ví dụ minh họa: Người dùng yêu cầu xây dựng báo cáo nghiên cứu/),
    ).toBeInTheDocument();

    // Expand V3.0 and verify potential specialized agents appear
    await user.click(v3Button);
    expect(v3Button).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(/Academic Agent/)).toBeInTheDocument();
    expect(screen.getByText(/Student Service Agent/)).toBeInTheDocument();

    // Collapse V1.0
    await user.click(v1Button);
    expect(v1Button).toHaveAttribute("aria-expanded", "false");
  });

  it("supports expanding all milestones and collapsing future stages", async () => {
    const user = userEvent.setup();
    renderVisionary();

    await user.click(screen.getByRole("button", { name: "Mở rộng tất cả" }));

    const v15Button = getMilestoneButton("v1-5");
    const v2Button = getMilestoneButton("v2-0");
    expect(v15Button).toHaveAttribute("aria-expanded", "true");
    expect(v2Button).toHaveAttribute("aria-expanded", "true");

    await user.click(screen.getByRole("button", { name: "Thu gọn giai đoạn sau" }));
    expect(v15Button).toHaveAttribute("aria-expanded", "false");
    expect(v2Button).toHaveAttribute("aria-expanded", "false");
  });
});
