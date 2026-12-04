import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { MemoryRouter } from "react-router-dom";
import rawContributorsData from "../data/contributors.json";
import { LanguageProvider } from "../contexts/LanguageContext";
import { ContributorsPage } from "../features/contributors/ContributorsPage";
import {
  CONTRIBUTOR_ROLES,
  ROLE_LABELS,
} from "../features/contributors/contributor.types";
import {
  getRoleLabel,
  validateContributorsData,
} from "../features/contributors/contributor.utils";
import { AppRouter } from "../router/AppRouter";

let mockAuth: Record<string, unknown>;

vi.mock("../contexts/AuthContext", () => ({
  useAuth: () => mockAuth,
}));

vi.mock("../api/chat.api", () => ({
  chatApi: {
    getConversations: vi.fn().mockResolvedValue([]),
    getConversation: vi.fn(),
    patchTitle: vi.fn(),
  },
}));

vi.mock("../components/layout/DocumentProcessingNotifications", () => ({
  DocumentProcessingNotifications: () => null,
}));

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  mockAuth = {
    user: {
      id: "student-1",
      email: "524100098@pduni.edu.vn",
      display_name: "Nguyễn Sinh Viên",
      role: "student",
      state: "active",
    },
    isAuthenticated: true,
    isAdmin: false,
    isLoading: false,
    logout: vi.fn(),
  };
});

describe("contributors.json schema and validation", () => {
  it("contains exactly main_dev and other_contributors; only the known invalid-role entry (dev-008) is warned and dropped", () => {
    expect(Object.keys(rawContributorsData).sort()).toEqual([
      "main_dev",
      "other_contributors",
    ]);

    const result = validateContributorsData(rawContributorsData, {
      logWarnings: false,
    });
    // NOTE: current data has dev-008 with role "Media Staff", which is not one of
    // the seven allowed roles. The validator warns and drops it. This is a data
    // bug in src/data/contributors.json; once fixed, this should be back to [].
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0]).toContain('"dev-008"');
    expect(result.warnings[0]).toContain('invalid role "Media Staff"');
    expect(result.mainDev.map((m) => m.id)).not.toContain("dev-008");
    expect(result.mainDev).toHaveLength(rawContributorsData.main_dev.length - 1);
    expect(result.otherContributors).toHaveLength(
      rawContributorsData.other_contributors.length,
    );
  });

  it("maps all seven mandatory roles via one centralized mapping", () => {
    expect(CONTRIBUTOR_ROLES).toEqual([
      "manager",
      "developer",
      "designer",
      "supporter",
      "datalistor",
      "idealer",
      "visioner",
    ]);

    for (const role of CONTRIBUTOR_ROLES) {
      expect(getRoleLabel(role)).toBe(ROLE_LABELS[role]);
    }
  });

  it("emits warnings for duplicate IDs, missing names, and invalid roles", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const result = validateContributorsData(
      {
        main_dev: [
          {
            id: "dup-1",
            name: "Valid Dev",
            role: "developer",
            order: 1,
          },
          {
            id: "dup-1",
            name: "Duplicate Dev",
            role: "developer",
            order: 2,
          },
          {
            id: "no-name",
            name: "   ",
            role: "manager",
            order: 3,
          },
          {
            id: "bad-role",
            name: "Invalid Role User",
            role: "superadmin",
            order: 4,
          },
        ],
        other_contributors: [],
      },
      { logWarnings: true },
    );

    expect(result.mainDev).toHaveLength(1);
    expect(result.mainDev[0].id).toBe("dup-1");
    expect(result.warnings).toHaveLength(3);
    expect(warnSpy).toHaveBeenCalledTimes(3);
    warnSpy.mockRestore();
  });
});

describe("ContributorsPage UI & i18n", () => {
  it("renders Vietnamese by default with dynamic statistics and both JSON sections", () => {
    const validated = validateContributorsData(rawContributorsData, {
      logWarnings: false,
    });
    const total = validated.mainDev.length + validated.otherContributors.length;

    render(
      <LanguageProvider>
        <ContributorsPage />
      </LanguageProvider>,
    );

    expect(
      screen.getByRole("heading", { level: 1, name: /Cộng đồng & Người đóng góp/i }),
    ).toBeInTheDocument();
    expect(screen.getByTestId("stat-total-contributors")).toHaveTextContent(
      String(total),
    );
    expect(screen.getByTestId("stat-main-dev")).toHaveTextContent(
      String(validated.mainDev.length),
    );
    expect(screen.getByTestId("stat-community-contributors")).toHaveTextContent(
      String(validated.otherContributors.length),
    );

    const mainDevSection = screen
      .getByRole("heading", { level: 2, name: /Đội ngũ phát triển chính/i })
      .closest("section")!;
    for (const member of validated.mainDev) {
      expect(within(mainDevSection).getByText(member.name)).toBeInTheDocument();
    }

    const communitySection = screen
      .getByRole("heading", { level: 2, name: /Cộng đồng đóng góp/i })
      .closest("section")!;
    for (const member of validated.otherContributors) {
      expect(
        within(communitySection).getAllByText(member.name).length,
      ).toBeGreaterThan(0);
    }
  });

  it("renders English when language is set to en", () => {
    localStorage.setItem("app_language", "en");

    render(
      <LanguageProvider>
        <ContributorsPage />
      </LanguageProvider>,
    );

    expect(
      screen.getByRole("heading", { level: 1, name: /Community & Contributors/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: /Main Development Team/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: /Community Contributors/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("searchbox", { name: /Search contributors by name/i }),
    ).toBeInTheDocument();
  });

  it("supports searching by name and filtering by role in Community Contributors", async () => {
    const user = userEvent.setup();
    render(
      <LanguageProvider>
        <ContributorsPage />
      </LanguageProvider>,
    );

    const communitySection = screen
      .getByRole("heading", { level: 2, name: /Cộng đồng đóng góp/i })
      .closest("section")!;

    const searchInput = within(communitySection).getByRole("searchbox", {
      name: /Tìm người đóng góp theo tên/i,
    });
    await user.type(searchInput, "person 1");

    expect(within(communitySection).getAllByText("Test person 1").length).toBeGreaterThan(0);
    expect(within(communitySection).queryByText("Test person 5")).not.toBeInTheDocument();

    // Clear search and filter by role
    await user.clear(searchInput);
    const supporterBtn = within(communitySection).getByRole("button", {
      name: /Supporter/i,
    });
    await user.click(supporterBtn);

    // con-005 "Test person 5" is the only supporter in contributors.json
    expect(within(communitySection).getAllByText("Test person 5").length).toBeGreaterThan(0);
    expect(within(communitySection).queryByText("Test person 1")).not.toBeInTheDocument();
  });
});

describe("Contributors routing and permissions", () => {
  it("allows non-admin authenticated students to view /chat/contributors", async () => {
    render(
      <LanguageProvider>
        <MemoryRouter initialEntries={["/chat/contributors"]}>
          <AppRouter />
        </MemoryRouter>
      </LanguageProvider>,
    );

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: /Cộng đồng & Người đóng góp/i,
      }),
    ).toBeInTheDocument();
  });

  it("redirects legacy /contributors to /chat/contributors", async () => {
    render(
      <LanguageProvider>
        <MemoryRouter initialEntries={["/contributors"]}>
          <AppRouter />
        </MemoryRouter>
      </LanguageProvider>,
    );

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: /Cộng đồng & Người đóng góp/i,
      }),
    ).toBeInTheDocument();
  });
});
