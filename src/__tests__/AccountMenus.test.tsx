import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { PublicLayout } from "../components/layout/PublicLayout";
import { AppShell } from "../components/layout/AppShell";

const mockLogout = vi.fn();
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

const student = {
  id: "1",
  email: "524100098@pduni.edu.vn",
  display_name: "Nguyễn Dương",
  role: "student",
};

beforeEach(() => {
  vi.clearAllMocks();
  mockLogout.mockResolvedValue(undefined);
  mockAuth = {
    user: student,
    isAuthenticated: true,
    isAdmin: false,
    isLoading: false,
    logout: mockLogout,
  };
});

describe("PublicLayout account menu", () => {
  const renderPublic = (path = "/") =>
    render(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route path="/" element={<div>home</div>} />
            <Route path="/chat" element={<div>chat</div>} />
            <Route path="/c/:id" element={<div>chat</div>} />
          </Route>
          <Route path="/login" element={<div>login screen</div>} />
        </Routes>
      </MemoryRouter>
    );

  it("shows a chat button next to the theme toggle", () => {
    renderPublic();
    expect(screen.getByRole("link", { name: /Vào phòng chat/i })).toHaveAttribute("href", "/chat");
  });

  it.each(["/chat", "/c/abc"])("hides the chat button on %s", (path) => {
    renderPublic(path);
    expect(screen.queryByRole("link", { name: /Vào phòng chat/i })).not.toBeInTheDocument();
  });

  it("shows the account name and opens a menu with profile and logout", async () => {
    const user = userEvent.setup();
    renderPublic();

    const trigger = screen.getByRole("button", { name: /Tài khoản Nguyễn Dương/i });
    expect(trigger).toHaveTextContent("Nguyễn Dương");
    expect(screen.queryByRole("menuitem", { name: /Đăng xuất/i })).not.toBeInTheDocument();

    await user.click(trigger);

    expect(await screen.findByRole("menuitem", { name: /Hồ sơ cá nhân/i })).toHaveAttribute("href", "/profile");
    expect(screen.queryByRole("menuitem", { name: /Vào phòng chat/i })).not.toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: /Đăng xuất/i })).toBeInTheDocument();
  });

  it("logs out and goes to the login page", async () => {
    const user = userEvent.setup();
    renderPublic();

    await user.click(screen.getByRole("button", { name: /Tài khoản Nguyễn Dương/i }));
    await user.click(await screen.findByRole("menuitem", { name: /Đăng xuất/i }));

    await waitFor(() => expect(mockLogout).toHaveBeenCalledTimes(1));
    expect(await screen.findByText("login screen")).toBeInTheDocument();
  });

  it("keeps the login link for logged-out visitors", () => {
    mockAuth = { ...mockAuth, user: null, isAuthenticated: false };
    renderPublic();

    expect(screen.getByRole("link", { name: /Đăng nhập/i })).toHaveAttribute("href", "/login");
    expect(screen.queryByRole("button", { name: /Tài khoản/i })).not.toBeInTheDocument();
  });
});

describe("AppShell sidebar account menu", () => {
  const renderShell = (initialEntries: string[] = ["/chat"]) =>
    render(
      <MemoryRouter initialEntries={initialEntries}>
        <Routes>
          <Route element={<AppShell />}>
            <Route path="/chat" element={<div>chat page</div>} />
            <Route path="/map" element={<div>map page</div>} />
            <Route path="/profile" element={<div>profile page</div>} />
          </Route>
          <Route path="/login" element={<div>login screen</div>} />
        </Routes>
      </MemoryRouter>
    );

  it("shows the profile card, settings and logout directly in the account row", async () => {
    const user = userEvent.setup();
    renderShell();

    // The account row no longer opens a dropdown menu: each control is shown directly.
    const card = screen.getByRole("link", { name: /Hồ sơ cá nhân: Nguyễn Dương/i });
    expect(card).toHaveAttribute("href", "/profile");
    expect(card).toHaveTextContent("Nguyễn Dương");
    expect(card).toHaveTextContent("Sinh viên");
    expect(screen.getByRole("link", { name: /Cài đặt/i })).toHaveAttribute("href", "/settings");
    expect(screen.getByRole("button", { name: /Đăng xuất/i })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem")).not.toBeInTheDocument();

    await user.click(card);
    expect(await screen.findByText("profile page")).toBeInTheDocument();
  });

  it("logs out with the keyboard", async () => {
    const user = userEvent.setup();
    renderShell();

    screen.getByRole("button", { name: /Đăng xuất/i }).focus();
    await user.keyboard("{Enter}");

    await waitFor(() => expect(mockLogout).toHaveBeenCalledTimes(1));
    expect(await screen.findByText("login screen")).toBeInTheDocument();
  });

  describe("Sidebar navigation structure", () => {
    const openShell = (admin = false, initialEntries: string[] = ["/chat"]) => {
      mockAuth = { ...mockAuth, isAdmin: admin };
      renderShell(initialEntries);
      return userEvent.setup();
    };
    // The unified sidebar serves the desktop rail and mobile top-bar drawer.
    const sidebar = () => within(screen.getByRole("complementary"));

    it.each(["student", "teacher", "admin"])("removes Kho tri thức from the sidebar for %s accounts", async (role) => {
      mockAuth = { ...mockAuth, user: { ...student, role }, isAdmin: role === "admin" };
      renderShell();
      await userEvent.setup().click(sidebar().getByRole("button", { name: /Thêm\.\.\./ }));
      expect(sidebar().queryByRole("link", { name: /Kho tri thức/ })).not.toBeInTheDocument();
    });

    it("shows only primary items and Thêm... by default, and toggles secondary items on click", async () => {
      const user = openShell();

      expect(sidebar().getByRole("link", { name: /Lịch sử/ })).toHaveAttribute("href", "/history");
      expect(sidebar().getByRole("link", { name: /Tài liệu/ })).toHaveAttribute("href", "/documents");
      expect(sidebar().queryByRole("link", { name: /Bản đồ trường/ })).not.toBeInTheDocument();
      expect(sidebar().queryByRole("link", { name: /Phân tích đào tạo/ })).not.toBeInTheDocument();
      expect(sidebar().queryByRole("link", { name: /Quản trị/ })).not.toBeInTheDocument();

      const moreBtn = sidebar().getByRole("button", { name: /Thêm\.\.\./ });
      expect(moreBtn).toHaveAttribute("aria-expanded", "false");

      await user.click(moreBtn);
      expect(moreBtn).toHaveAttribute("aria-expanded", "true");
      expect(sidebar().getByRole("link", { name: /Bản đồ trường/ })).toHaveAttribute("href", "/map");
      expect(sidebar().getByRole("link", { name: /Cây Nghề Nghiệp/ })).toHaveAttribute("href", "/chat/career-universe");
      expect(sidebar().getByRole("link", { name: /Người đóng góp/ })).toHaveAttribute("href", "/chat/contributors");
      expect(sidebar().getByRole("link", { name: /Định hướng phát triển/ })).toHaveAttribute("href", "/visionary");
      expect(sidebar().getByRole("link", { name: /Phân tích đào tạo/ })).toHaveAttribute("href", "/academic");
      expect(sidebar().queryByRole("link", { name: /Đánh giá học vụ/ })).not.toBeInTheDocument();

      // Clicking Thêm... again collapses the secondary items
      await user.click(moreBtn);
      expect(moreBtn).toHaveAttribute("aria-expanded", "false");
      expect(sidebar().queryByRole("link", { name: /Bản đồ trường/ })).not.toBeInTheDocument();
    });

    it("auto-expands Thêm... and highlights active secondary route when visiting /map or /chat/contributors", async () => {
      const user = openShell(false, ["/map"]);

      const mapLink = sidebar().getByRole("link", { name: /Bản đồ trường/ });
      expect(mapLink).toHaveAttribute("href", "/map");
      expect(mapLink).toHaveAttribute("aria-current", "page");
      expect(mapLink.className).toContain("bg-brand-soft");

      // Collapsing Thêm... while on /map keeps the subtle active highlight on the trigger
      const moreBtn = sidebar().getByRole("button", { name: /Thêm\.\.\./ });
      await user.click(moreBtn);
      expect(moreBtn.className).toContain("bg-brand-soft");
    });

    it("keeps Administration separate and visible only to admins, and routes Phân tích đào tạo to /admin/academic", async () => {
      const user = openShell(true);

      // Admin section is visible independently even before expanding Thêm...
      expect(sidebar().getByRole("link", { name: /Quản trị/ })).toHaveAttribute("href", "/admin");
      expect(sidebar().queryByRole("link", { name: /Quản trị Học vụ/ })).not.toBeInTheDocument();

      await user.click(sidebar().getByRole("button", { name: /Thêm\.\.\./ }));
      expect(sidebar().getByRole("link", { name: /Phân tích đào tạo/ })).toHaveAttribute("href", "/admin/academic");
    });
  });

  describe("Mobile top-bar drawer & desktop collapse", () => {
    it("hides the mobile drawer by default and opens/closes via button, backdrop, and Escape", async () => {
      const user = userEvent.setup();
      renderShell();

      const aside = screen.getByRole("complementary");
      expect(aside.className).toContain("-translate-x-full");
      expect(screen.queryByTestId("mobile-sidebar-backdrop")).not.toBeInTheDocument();

      // Open via top bar menu button
      const menuBtn = screen.getByRole("button", { name: /Mở menu/i });
      expect(menuBtn).toHaveAttribute("aria-expanded", "false");
      await user.click(menuBtn);

      expect(menuBtn).toHaveAttribute("aria-expanded", "true");
      expect(aside.className).toContain("translate-x-0");
      expect(screen.getByTestId("mobile-sidebar-backdrop")).toBeInTheDocument();

      // Close via backdrop click
      await user.click(screen.getByTestId("mobile-sidebar-backdrop"));
      expect(aside.className).toContain("-translate-x-full");
      expect(screen.queryByTestId("mobile-sidebar-backdrop")).not.toBeInTheDocument();

      // Open again and close via Escape
      await user.click(screen.getByRole("button", { name: /Mở menu/i }));
      expect(screen.getByTestId("mobile-sidebar-backdrop")).toBeInTheDocument();
      await user.keyboard("{Escape}");
      expect(aside.className).toContain("-translate-x-full");

      // Open again and close via drawer close button
      await user.click(screen.getByRole("button", { name: /Mở menu/i }));
      await user.click(within(aside).getByRole("button", { name: /Đóng menu/i }));
      expect(aside.className).toContain("-translate-x-full");
    });

    it("toggles desktop sidebar collapse/expand state", async () => {
      localStorage.removeItem("app_sidebar_collapsed");
      const user = userEvent.setup();
      renderShell();

      const aside = screen.getByRole("complementary");
      const collapseBtn = within(aside).getByRole("button", { name: /Thu gọn thanh bên/i });
      expect(aside.className).toContain("md:w-60");

      await user.click(collapseBtn);
      expect(aside.className).toContain("md:w-[3.75rem]");

      const expandBtn = within(aside).getByRole("button", { name: /Mở rộng thanh bên/i });
      await user.click(expandBtn);
      expect(aside.className).toContain("md:w-60");
    });

    it("applies compact safe-area-aware top padding above the brand header without zeroing safe-top", async () => {
      renderShell();
      const aside = await screen.findByRole("complementary");
      expect(aside.className).not.toContain("safe-top");
      expect(aside.className).toContain("pt-[calc(env(safe-area-inset-top,0px)_+_1rem)]");
      expect(aside.className).toContain("md:pt-4");
    });

    it("keeps Bản đồ trường accessible and active in the collapsed desktop rail on /map", async () => {
      localStorage.setItem("app_sidebar_collapsed", "1");
      try {
        renderShell(["/map"]);

        const aside = await screen.findByRole("complementary");
        expect(aside.className).toContain("md:w-[3.75rem]");
        const mapLink = await within(aside).findByRole("link", { name: /Bản đồ trường/ });
        expect(mapLink).toHaveAttribute("href", "/map");
        expect(mapLink).toHaveAttribute("title", "Bản đồ trường");
        expect(mapLink).toHaveAttribute("aria-current", "page");
        expect(mapLink.className).toContain("md:justify-center");
      } finally {
        localStorage.removeItem("app_sidebar_collapsed");
      }
    });
  });
});