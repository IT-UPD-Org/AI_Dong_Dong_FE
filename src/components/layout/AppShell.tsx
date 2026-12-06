import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useMatch, useNavigate } from "react-router-dom";
import {
  BookOpen as BookOpenIcon,
  ChevronDown as ChevronDownIcon,
  ChevronUp as ChevronUpIcon,
  Compass as CompassIcon,
  FileText as FileTextIcon,
  History as HistoryIcon,
  LogOut as LogOutIcon,
  MapPin as MapPinIcon,
  Menu,
  MoreHorizontal as MoreHorizontalIcon,
  Orbit as OrbitIcon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus as PlusIcon,
  Settings as SettingsIcon,
  ShieldCheck as ShieldCheckIcon,
  SquarePen,
  Trash2 as Trash2Icon,
  Users as UsersIcon,
  X,
} from "lucide-react";

import { useAuth } from "../../contexts/AuthContext";
import { BrandLogo } from "../brand/BrandLogo";
import { chatApi } from "../../api/chat.api";
import type { Conversation } from "../../api/types";
import {
  cachePromptSnippet,
  getCachedPromptSnippet,
  isGenericTitle,
  resolveConversationTitle,
} from "../../lib/chatTitle";
import { useDeleteChat } from "../../lib/deleteChat";
import { DocumentProcessingNotifications } from "./DocumentProcessingNotifications";
import { useLanguage } from "../../contexts/LanguageContext";

const SIDEBAR_COLLAPSED_KEY = "app_sidebar_collapsed";

const MORE_NAV_PATHS = [
  "/map",
  "/chat/contributors",
  "/academic",
  "/admin",
  "/admin/academic",
  "/knowledge",
  "/chat/career-universe",
  "/visionary",
] as const;

export function AppShell() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  // The shell sits above the routes, so it reads the chat ID from the path itself.
  const currentChatId = useMatch("/c/:id")?.params.id ?? null;
  const { user, isAdmin, logout } = useAuth();
  const canManageKnowledge = user?.role === "teacher" || user?.role === "admin";
  const [recentChats, setRecentChats] = useState<Conversation[]>([]);
  const [loadingRecentChats, setLoadingRecentChats] = useState(true);
  const [promptSnippets, setPromptSnippets] = useState<Record<string, string>>(
    {},
  );
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "1";
    } catch {
      return false;
    }
  });
  const mobileMenuTriggerRef = useRef<HTMLButtonElement>(null);
  const loadGenRef = useRef(0);

  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_COLLAPSED_KEY, next ? "1" : "0");
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const loadRecentChats = useCallback(async () => {
    const gen = ++loadGenRef.current;
    try {
      const { items: chats } = await chatApi.getConversations(1);
      if (gen !== loadGenRef.current) return;
      setRecentChats(chats);

      // Batch locally cached first-prompt snippets in one state update; backfill generic titles.
      const cachedUpdates: Record<string, string> = {};
      chats.forEach((chat) => {
        const cached = getCachedPromptSnippet(chat.id);
        if (cached) {
          cachedUpdates[chat.id] = cached;
        } else if (isGenericTitle(chat.title)) {
          chatApi
            .getConversation(chat.id)
            .then((detail) => {
              if (gen !== loadGenRef.current) return;
              const userMsg = detail.messages?.find((m) => {
                const msg = m as { role?: string; type?: string; content?: string };
                return (msg.type === "user" || msg.role === "user") && Boolean(msg.content);
              });
              if (userMsg?.content) {
                const snippet = cachePromptSnippet(chat.id, userMsg.content);
                if (!snippet) return;
                setPromptSnippets((prev) => ({ ...prev, [chat.id]: snippet }));
                chatApi.patchTitle(chat.id, snippet).catch(() => {});
              }
            })
            .catch(() => {});
        }
      });
      if (Object.keys(cachedUpdates).length > 0) {
        setPromptSnippets((prev) => ({ ...prev, ...cachedUpdates }));
      }
    } catch {
      if (gen === loadGenRef.current) setRecentChats([]);
    } finally {
      if (gen === loadGenRef.current) setLoadingRecentChats(false);
    }
  }, []);

  useEffect(() => {
    void loadRecentChats();

    const handleChatsUpdated = (e: Event) => {
      const custom = e as CustomEvent<{
        conversationId?: string;
        prompt?: string;
      }>;
      if (custom.detail?.conversationId && custom.detail?.prompt) {
        const snippet = cachePromptSnippet(custom.detail.conversationId, custom.detail.prompt);
        if (snippet) {
          setPromptSnippets((prev) => ({
            ...prev,
            [custom.detail!.conversationId!]: snippet,
          }));
        }
      }
      void loadRecentChats();
    };

    window.addEventListener("chats:updated", handleChatsUpdated);
    return () => {
      loadGenRef.current++;
      window.removeEventListener("chats:updated", handleChatsUpdated);
    };
  }, [loadRecentChats]);

  const location = useLocation();
  const isMapRoute = location.pathname === "/map";
  const isViewportLockedRoute =
    location.pathname === "/chat" ||
    location.pathname.startsWith("/c/") ||
    location.pathname === "/chat/career-universe" ||
    isMapRoute;

  const isMoreActive = MORE_NAV_PATHS.some(
    (path) => location.pathname === path || location.pathname.startsWith(`${path}/`),
  );

  // "Thêm..." expands the extra nav items in place; it opens by itself on one of their pages.
  const [isMoreOpen, setIsMoreOpen] = useState(() => isMoreActive);

  useEffect(() => {
    if (isMoreActive) {
      setIsMoreOpen(true);
    }
  }, [location.pathname, isMoreActive]);

  // Close mobile drawer automatically on route change.
  useEffect(() => {
    setMobileDrawerOpen(false);
  }, [location.pathname]);

  // Close mobile drawer on Escape and restore focus to the trigger button.
  useEffect(() => {
    if (!mobileDrawerOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setMobileDrawerOpen(false);
        mobileMenuTriggerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileDrawerOpen]);

  const handleLogout = async () => {
    setMobileDrawerOpen(false);
    await logout();
    navigate("/login", { replace: true });
  };

  const handleNewChat = () => {
    setMobileDrawerOpen(false);
    navigate("/chat", { state: { newChatKey: crypto.randomUUID() } });
  };

  const { requestDelete: handleDeleteChat, dialog: deleteChatDialog } =
    useDeleteChat((id) => {
      // Leaving a chat that no longer exists.
      if (currentChatId === id)
        navigate("/chat", { state: { newChatKey: crypto.randomUUID() } });
    });

  /** Shared look of the sidebar links, adapting smoothly when desktop rail is collapsed. */
  const sideNavClass = ({ isActive }: { isActive: boolean }) =>
    `flex min-h-11 md:min-h-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${
      sidebarCollapsed ? "md:justify-center md:px-0" : ""
    } ${
      isActive
        ? "bg-brand-soft font-semibold text-brand-text"
        : "text-fg-secondary hover:bg-brand-soft hover:text-brand-text"
    }`;

  // Resolve active chat title or localized route title for the compact mobile top bar.
  const activeConversation = currentChatId
    ? recentChats.find((c) => c.id === currentChatId)
    : undefined;
  const activeChatTitle = currentChatId
    ? promptSnippets[currentChatId] ||
      (activeConversation && !isGenericTitle(activeConversation.title)
        ? activeConversation.title
        : undefined)
    : undefined;

  const mobilePageTitle = (() => {
    if (location.pathname === "/chat/career-universe") return t("navCareerUniverse");
    if (location.pathname === "/map") return t("navMap");
    if (location.pathname === "/history") return t("navHistory");
    if (location.pathname === "/documents") return t("navDocuments");
    if (location.pathname === "/knowledge") return t("navKnowledge");
    if (location.pathname === "/chat/contributors") return t("navContributors");
    if (location.pathname === "/visionary") return t("navVisionary");
    if (location.pathname === "/academic") return "Học vụ";
    if (location.pathname.startsWith("/admin/academic")) return "Quản trị Học vụ";
    if (location.pathname.startsWith("/admin")) return t("navAdmin");
    if (location.pathname === "/profile") return t("profile");
    if (location.pathname === "/settings") return t("settings");
    if (activeChatTitle) return activeChatTitle;
    return null;
  })();

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-background text-foreground transition-colors md:flex-row">
      {/* Mobile Top Bar (< md): pushes navigation & sidebar trigger to the top so the bottom stays clear for the AI prompt dock */}
      <header className="relative z-30 flex shrink-0 flex-col border-b border-border bg-surface/95 backdrop-blur-md safe-top md:hidden transition-colors">
        <div className="flex h-14 w-full min-w-0 items-center justify-between gap-2 px-2">
          <button
            ref={mobileMenuTriggerRef}
            type="button"
            onClick={() => setMobileDrawerOpen((prev) => !prev)}
            aria-label={mobileDrawerOpen ? t("closeMenu") : t("openMenu")}
            aria-expanded={mobileDrawerOpen}
            aria-controls="app-sidebar-drawer"
            className="flex size-11 shrink-0 items-center justify-center rounded-xl text-fg-secondary transition-colors hover:bg-hover hover:text-foreground active:bg-active cursor-pointer"
          >
            <Menu size={20} aria-hidden="true" />
          </button>

          <div className="flex min-w-0 flex-1 items-center justify-center px-1">
            {mobilePageTitle ? (
              <span className="truncate text-sm font-bold tracking-tight text-foreground">
                {mobilePageTitle}
              </span>
            ) : (
              <NavLink
                to="/"
                aria-label="UAI"
                className="flex min-w-0 items-center gap-2 text-foreground"
              >
                <BrandLogo compact className="[&_img]:size-6" />
                <span className="font-display text-[25px] font-normal leading-none">UAI</span>
              </NavLink>
            )}
          </div>

          <button
            type="button"
            onClick={handleNewChat}
            aria-label={t("newChat")}
            title={t("newChat")}
            className="flex size-11 shrink-0 items-center justify-center rounded-xl text-fg-secondary transition-colors hover:bg-brand-soft hover:text-brand-text active:bg-active cursor-pointer"
          >
            <SquarePen size={19} aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Mobile Drawer Backdrop (< md only) */}
      {mobileDrawerOpen && (
        <div
          data-testid="mobile-sidebar-backdrop"
          className="fixed inset-0 z-40 bg-overlay backdrop-blur-[2px] md:hidden animate-in fade-in duration-200"
          onClick={() => setMobileDrawerOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Unified Sidebar: Off-canvas slide-over drawer on mobile (< md), collapsible rail on desktop (>= md) */}
      <aside
        id="app-sidebar-drawer"
        aria-label="Điều hướng chính"
        className={`fixed inset-y-0 left-0 z-40 flex h-[100dvh] w-[min(20rem,86vw)] max-w-[320px] shrink-0 flex-col border-r border-border bg-surface px-4 pt-[calc(env(safe-area-inset-top,0px)_+_1.5rem)] pb-[calc(env(safe-area-inset-bottom,0px)_+_1.25rem)] shadow-2xl transition-[transform,width,padding] duration-200 ease-out md:static md:z-auto md:h-full md:max-w-none md:translate-x-0 md:pt-7 md:pb-5 md:shadow-none ${
          mobileDrawerOpen
            ? "translate-x-0 visible pointer-events-auto"
            : "-translate-x-full invisible pointer-events-none md:visible md:pointer-events-auto"
        } ${sidebarCollapsed ? "md:w-[4.5rem] md:px-2.5" : "md:w-64 md:px-4"}`}
      >
        {/* Sidebar Header: Brand + Mobile Close / Desktop Collapse */}
        <div
          className={`mb-5 flex shrink-0 items-center gap-2 pt-1 ${
            sidebarCollapsed ? "md:flex-col md:justify-center" : "justify-between"
          }`}
        >
          <NavLink
            to="/"
            onClick={() => setMobileDrawerOpen(false)}
            title="UAI"
            aria-label="UAI"
            className="flex min-w-0 shrink-0 items-center gap-2.5 text-foreground"
          >
            <BrandLogo compact className="[&_img]:size-7" />
            <span className={`pt-0.5 font-display text-[26px] font-normal leading-tight ${sidebarCollapsed ? "md:hidden" : ""}`}>
              UAI
            </span>
          </NavLink>

          {/* Mobile Close Button (>= 44x44px touch target) */}
          <button
            type="button"
            onClick={() => {
              setMobileDrawerOpen(false);
              mobileMenuTriggerRef.current?.focus();
            }}
            aria-label={t("closeMenu")}
            className="flex size-11 shrink-0 items-center justify-center rounded-xl text-fg-secondary transition-colors hover:bg-hover hover:text-foreground md:hidden cursor-pointer"
          >
            <X size={20} aria-hidden="true" />
          </button>

          {/* Desktop Collapse / Expand Toggle */}
          <button
            type="button"
            onClick={toggleSidebarCollapsed}
            aria-label={sidebarCollapsed ? "Mở rộng thanh bên" : "Thu gọn thanh bên"}
            aria-expanded={!sidebarCollapsed}
            title={sidebarCollapsed ? "Mở rộng thanh bên" : "Thu gọn thanh bên"}
            className="hidden size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-hover hover:text-foreground md:flex cursor-pointer"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen size={16} aria-hidden="true" />
            ) : (
              <PanelLeftClose size={16} aria-hidden="true" />
            )}
          </button>
        </div>

        {/* New Chat CTA */}
        <button
          type="button"
          onClick={handleNewChat}
          title={t("newChat")}
          className={`mb-4 flex min-h-11 md:min-h-0 w-full shrink-0 items-center gap-2 rounded-full bg-foreground px-3 py-2.5 text-left text-sm font-medium text-background transition-all hover:bg-brand hover:text-brand-foreground shadow-xs cursor-pointer ${
            sidebarCollapsed ? "md:justify-center md:px-0" : ""
          }`}
        >
          <PlusIcon size={16} strokeWidth={2} className="shrink-0" />
          <span className={`truncate ${sidebarCollapsed ? "md:hidden" : ""}`}>
            {t("newChat")}
          </span>
        </button>

        {/* Primary Navigation */}
        <nav className="flex shrink-0 flex-col gap-1">
          {/* Lịch sử */}
          <NavLink
            to="/history"
            title={t("navHistory")}
            onClick={() => setMobileDrawerOpen(false)}
            className={sideNavClass}
          >
            <HistoryIcon size={17} className="shrink-0" />
            <span className={`truncate ${sidebarCollapsed ? "md:hidden" : ""}`}>
              {t("navHistory")}
            </span>
          </NavLink>

          {/* Tài liệu */}
          <NavLink
            to="/documents"
            title={t("navDocuments")}
            onClick={() => setMobileDrawerOpen(false)}
            className={sideNavClass}
          >
            <FileTextIcon size={17} className="shrink-0" />
            <span className={`truncate ${sidebarCollapsed ? "md:hidden" : ""}`}>
              {t("navDocuments")}
            </span>
          </NavLink>

          {/* Thêm...: expands the extra items in this same list; a small "Ẩn" at the end folds them back. */}
          {isMoreOpen ? (
            <>
              <NavLink
                to="/map"
                title={t("navMap")}
                onClick={() => setMobileDrawerOpen(false)}
                className={sideNavClass}
              >
                <MapPinIcon size={17} className="shrink-0" />
                <span className={`truncate ${sidebarCollapsed ? "md:hidden" : ""}`}>
                  {t("navMap")}
                </span>
              </NavLink>

              {canManageKnowledge && (
                <NavLink
                  to="/knowledge"
                  title={t("navKnowledge")}
                  onClick={() => setMobileDrawerOpen(false)}
                  className={sideNavClass}
                >
                  <BookOpenIcon size={17} className="shrink-0" />
                  <span className={`truncate ${sidebarCollapsed ? "md:hidden" : ""}`}>
                    {t("navKnowledge")}
                  </span>
                </NavLink>
              )}

              <NavLink
                to="/chat/career-universe"
                onClick={() => setMobileDrawerOpen(false)}
                className={sideNavClass}
                title="Khám phá tiềm năng nghề nghiệp của bạn"
              >
                <OrbitIcon size={17} className="shrink-0" />
                <span className={`truncate ${sidebarCollapsed ? "md:hidden" : ""}`}>
                  {t("navCareerUniverse")}
                </span>
              </NavLink>

              <NavLink
                to="/chat/contributors"
                title={t("navContributors")}
                onClick={() => setMobileDrawerOpen(false)}
                className={sideNavClass}
              >
                <UsersIcon size={17} className="shrink-0" />
                <span className={`truncate ${sidebarCollapsed ? "md:hidden" : ""}`}>
                  {t("navContributors")}
                </span>
              </NavLink>

              <NavLink
                to="/visionary"
                title={t("navVisionary")}
                onClick={() => setMobileDrawerOpen(false)}
                className={sideNavClass}
              >
                <CompassIcon size={17} className="shrink-0" />
                <span className={`truncate ${sidebarCollapsed ? "md:hidden" : ""}`}>
                  {t("navVisionary")}
                </span>
              </NavLink>

              {user?.role !== "teacher" && (
                <NavLink
                  to="/academic"
                  title="Đánh giá học vụ"
                  onClick={() => setMobileDrawerOpen(false)}
                  className={sideNavClass}
                >
                  <BookOpenIcon size={17} className="shrink-0" />
                  <span className={`truncate ${sidebarCollapsed ? "md:hidden" : ""}`}>
                    Đánh giá học vụ
                  </span>
                </NavLink>
              )}

              {isAdmin && (
                <>
                  <NavLink
                    to="/admin"
                    title={t("navAdmin")}
                    onClick={() => setMobileDrawerOpen(false)}
                    className={sideNavClass}
                  >
                    <ShieldCheckIcon size={17} className="shrink-0" />
                    <span className={`truncate ${sidebarCollapsed ? "md:hidden" : ""}`}>
                      {t("navAdmin")}
                    </span>
                  </NavLink>
                  <NavLink
                    to="/admin/academic"
                    title="Quản trị Học vụ"
                    onClick={() => setMobileDrawerOpen(false)}
                    className={sideNavClass}
                  >
                    <ShieldCheckIcon size={17} className="shrink-0" />
                    <span className={`truncate ${sidebarCollapsed ? "md:hidden" : ""}`}>
                      Quản trị Học vụ
                    </span>
                  </NavLink>
                </>
              )}

              <button
                type="button"
                onClick={() => setIsMoreOpen(false)}
                aria-expanded="true"
                title={t("navLess")}
                className={`ml-auto flex min-h-9 md:min-h-0 items-center gap-1 rounded-md px-2 py-1 text-[11px] text-muted-foreground transition-colors hover:text-brand-text focus-visible:ring-2 focus-visible:ring-ring cursor-pointer outline-none ${
                  sidebarCollapsed ? "md:mx-auto" : ""
                }`}
              >
                <ChevronUpIcon size={12} />
                <span className={sidebarCollapsed ? "md:hidden" : ""}>
                  {t("navLess")}
                </span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setIsMoreOpen(true)}
              aria-expanded="false"
              title={t("navMore")}
              className={`flex min-h-11 md:min-h-0 w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm transition-colors cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                sidebarCollapsed ? "md:justify-center md:px-0" : ""
              } ${
                isMoreActive
                  ? "bg-brand-soft font-semibold text-brand-text"
                  : "text-fg-secondary hover:bg-brand-soft hover:text-brand-text"
              }`}
            >
              <div className="flex min-w-0 items-center gap-3">
                <MoreHorizontalIcon size={17} className="shrink-0" />
                <span className={`truncate ${sidebarCollapsed ? "md:hidden" : ""}`}>
                  {t("navMore")}
                </span>
              </div>
              <ChevronDownIcon
                size={14}
                className={`opacity-60 shrink-0 ${sidebarCollapsed ? "md:hidden" : ""}`}
              />
            </button>
          )}
        </nav>

        {/* Section: GẦN ĐÂY (Recent) — hidden on collapsed desktop rail, always shown on mobile drawer */}
        <div
          className={`mt-5 flex min-h-0 flex-1 flex-col ${
            sidebarCollapsed ? "md:hidden" : ""
          }`}
        >
          <p className="mb-2 shrink-0 px-2 text-[10px] uppercase text-muted-foreground font-medium">
            {t("recent")}
          </p>

          <div className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto [scrollbar-width:thin]">
            {loadingRecentChats ? (
              <div
                className="flex flex-col gap-1 px-1 py-1"
                role="status"
                aria-label={t("loadingRecentChats")}
              >
                <span className="sr-only">{t("loadingRecentChats")}</span>
                {[90, 75, 82, 60].map((widthPercent, i) => (
                  <div
                    key={i}
                    className="flex min-h-9 items-center gap-2.5 rounded-xl px-2.5 py-2 animate-pulse motion-reduce:animate-none"
                  >
                    <div className="size-3.5 shrink-0 rounded bg-muted/50" />
                    <div
                      className="h-3 rounded bg-muted/50"
                      style={{ width: `${widthPercent}%` }}
                    />
                  </div>
                ))}
              </div>
            ) : recentChats.length === 0 ? (
              <p className="px-2 py-3 text-xs text-muted-foreground italic">
                {t("noRecentChats")}
              </p>
            ) : (
              recentChats.map((conversation) => {
                const isCurrent = currentChatId === conversation.id;
                const displayTitle = resolveConversationTitle(
                  conversation.id,
                  conversation.title,
                  t("newChat"),
                  promptSnippets[conversation.id],
                );

                return (
                  <div key={conversation.id} className="group relative">
                    <NavLink
                      to={`/c/${conversation.id}`}
                      onClick={() => setMobileDrawerOpen(false)}
                      title={displayTitle}
                      className={`flex min-h-11 md:min-h-0 w-full min-w-0 items-center truncate rounded-lg py-2 pl-2.5 pr-10 md:pr-8 text-left text-xs transition-colors ${
                        isCurrent
                          ? "bg-brand-soft font-semibold text-brand-text"
                          : "text-fg-secondary hover:bg-brand-soft hover:text-brand-text"
                      }`}
                    >
                      <span className="truncate">{displayTitle}</span>
                    </NavLink>
                    <button
                      type="button"
                      aria-label={`${t("delete")} ${displayTitle}`}
                      title={t("delete")}
                      onClick={() =>
                        handleDeleteChat(conversation.id, displayTitle)
                      }
                      className="absolute right-1 top-1/2 flex size-9 md:size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground opacity-70 transition-opacity hover:bg-destructive/10 hover:text-destructive focus:opacity-100 md:opacity-0 md:group-hover:opacity-100 cursor-pointer"
                    >
                      <Trash2Icon size={13} />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Spacer when desktop rail is collapsed so user controls stay pinned at the bottom */}
        {sidebarCollapsed && <div className="hidden flex-1 md:block" />}

        {/* Account row: profile card (direct link), Settings gear, compact logout */}
        <div
          className={`mt-3 flex shrink-0 items-center gap-1 border-t border-border pt-3 ${
            sidebarCollapsed ? "md:flex-col md:gap-1.5" : ""
          }`}
        >
          {user && (
            <NavLink
              to="/profile"
              onClick={() => setMobileDrawerOpen(false)}
              title={t("profile")}
              aria-label={`${t("profile")}: ${user.display_name || user.email}`}
              className={({ isActive }) =>
                `flex min-h-11 md:min-h-0 min-w-0 flex-1 items-center gap-2.5 rounded-xl px-2 py-1.5 text-left outline-none transition-colors hover:bg-brand-soft focus-visible:ring-2 focus-visible:ring-ring ${
                  isActive ? "bg-brand-soft" : "bg-muted"
                } ${
                  sidebarCollapsed
                    ? "md:size-9 md:flex-none md:justify-center md:p-0"
                    : ""
                }`
              }
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-text font-bold text-xs">
                {(user.display_name || user.email).charAt(0).toUpperCase()}
              </div>
              <div
                className={`flex min-w-0 flex-1 flex-col ${
                  sidebarCollapsed ? "md:hidden" : ""
                }`}
              >
                <span className="truncate text-xs font-semibold text-foreground">
                  {user.display_name || user.email}
                </span>
                <span className="truncate text-[10px] text-muted-foreground">
                  {user.role === "teacher"
                    ? t("roleTeacher")
                    : user.role === "admin"
                      ? t("roleAdmin")
                      : t("roleStudent")}
                </span>
              </div>
            </NavLink>
          )}

          <NavLink
            to="/settings"
            onClick={() => setMobileDrawerOpen(false)}
            title={t("settings")}
            aria-label={t("settings")}
            className={({ isActive }) =>
              `flex size-11 md:size-9 shrink-0 items-center justify-center rounded-lg transition-colors ${
                isActive
                  ? "bg-brand-soft text-brand-text"
                  : "text-fg-secondary hover:bg-hover hover:text-foreground"
              }`
            }
          >
            <SettingsIcon size={16} />
          </NavLink>
          <button
            type="button"
            onClick={handleLogout}
            className="flex size-11 md:size-9 shrink-0 items-center justify-center rounded-lg text-fg-secondary transition-colors hover:bg-destructive/10 hover:text-destructive cursor-pointer"
            title={t("logout")}
            aria-label={t("logout")}
          >
            <LogOutIcon size={16} />
          </button>
        </div>
      </aside>

      {/* Main Viewport: clean flex-1 min-h-0 min-w-0 so child pages fill exact remaining height */}
      <div className="flex flex-1 flex-col min-h-0 min-w-0 overflow-hidden">
        <main
          className={
            isViewportLockedRoute
              ? "relative flex flex-1 min-h-0 min-w-0 flex-col overflow-hidden"
              : "relative flex-1 min-h-0 min-w-0 overflow-y-auto overflow-x-hidden safe-bottom"
          }
        >
          <Suspense fallback={null}>
            {isMapRoute ? (
              <div className="h-full min-h-0 w-full min-w-0 p-0 md:p-2">
                <Outlet />
              </div>
            ) : (
              <Outlet />
            )}
          </Suspense>
        </main>
      </div>

      <DocumentProcessingNotifications />
      {deleteChatDialog}
    </div>
  );
}
