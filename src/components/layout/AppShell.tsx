import { memo, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useMatch, useNavigate } from "react-router-dom";
import {
  BarChart3 as BarChart3Icon,
  CalendarDays as CalendarDaysIcon,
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
import {
  WorkspaceLayoutProvider,
  useOptionalWorkspaceLayout,
} from "../../contexts/WorkspaceLayoutContext";

const SIDEBAR_MORE_OPEN_KEY = "uai_sidebar_more_open";

const SECONDARY_NAV_PATHS = [
  "/map",
  "/chat/career-universe",
  "/chat/contributors",
  "/development",
  "/visionary",
] as const;

interface RecentChatsListProps {
  loading: boolean;
  recentChats: Conversation[];
  currentChatId: string | null;
  promptSnippets: Record<string, string>;
  onSelectChat: () => void;
  onDeleteChat: (id: string, title: string) => void;
  t: (key: string, fallback?: string) => string;
}

const RecentChatsList = memo(function RecentChatsList({
  loading,
  recentChats,
  currentChatId,
  promptSnippets,
  onSelectChat,
  onDeleteChat,
  t,
}: RecentChatsListProps) {
  if (loading) {
    return (
      <div
        className="flex flex-col gap-1 py-1"
        role="status"
        aria-label={t("loadingRecentChats")}
      >
        <span className="sr-only">{t("loadingRecentChats")}</span>
        {[90, 75, 82, 60].map((widthPercent, i) => (
          <div
            key={i}
            className="flex min-h-7 items-center gap-2 rounded-md px-2 py-1 animate-pulse motion-reduce:animate-none"
          >
            <div className="size-3 shrink-0 rounded bg-muted/50" />
            <div
              className="h-2.5 rounded bg-muted/50"
              style={{ width: `${widthPercent}%` }}
            />
          </div>
        ))}
      </div>
    );
  }

  if (recentChats.length === 0) {
    return (
      <p className="px-2 py-2 text-xs text-muted-foreground italic">
        {t("noRecentChats")}
      </p>
    );
  }

  return (
    <>
      {recentChats.map((conversation) => {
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
              onClick={onSelectChat}
              title={displayTitle}
              className={`flex min-h-9 md:min-h-0 w-full min-w-0 items-center truncate rounded-md py-1.5 pl-2 pr-8 text-left text-xs transition-colors ${
                isCurrent
                  ? "bg-brand-soft/60 font-medium text-brand-text"
                  : "text-fg-secondary hover:bg-hover hover:text-foreground"
              }`}
            >
              <span className="truncate">{displayTitle}</span>
            </NavLink>
            <button
              type="button"
              aria-label={`${t("delete")} ${displayTitle}`}
              title={t("delete")}
              onClick={() => onDeleteChat(conversation.id, displayTitle)}
              className="absolute right-1 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded text-muted-foreground opacity-70 hover:text-destructive focus:opacity-100 md:opacity-0 md:group-hover:opacity-100 cursor-pointer"
            >
              <Trash2Icon size={12} />
            </button>
          </div>
        );
      })}
    </>
  );
});

export function AppShell() {
  return (
    <WorkspaceLayoutProvider>
      <AppShellInner />
    </WorkspaceLayoutProvider>
  );
}

function AppShellInner() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const workspaceLayout = useOptionalWorkspaceLayout();
  // The shell sits above the routes, so it reads the chat ID from the path itself.
  const currentChatId = useMatch("/c/:id")?.params.id ?? null;
  const { user, isAdmin, logout } = useAuth();
  const canAccessAcademic = isAdmin || user?.role !== "teacher";
  const academicRoute = isAdmin ? "/admin/academic" : "/academic";
  const canAccessTeacherStudents = isAdmin || user?.role === "teacher";
  const [recentChats, setRecentChats] = useState<Conversation[]>([]);
  const [loadingRecentChats, setLoadingRecentChats] = useState(true);
  const [promptSnippets, setPromptSnippets] = useState<Record<string, string>>(
    {},
  );
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const sidebarCollapsed = workspaceLayout?.isLeftSidebarCollapsed ?? false;
  const mobileMenuTriggerRef = useRef<HTMLButtonElement>(null);
  const loadGenRef = useRef(0);

  const toggleSidebarCollapsed = () => {
    workspaceLayout?.toggleLeftSidebar();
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

  const isSecondaryRouteActive = SECONDARY_NAV_PATHS.some(
    (path) => location.pathname === path || location.pathname.startsWith(`${path}/`),
  );

  // "Thêm..." controls visibility of secondary navigation, persists per session, and auto-expands on any secondary route.
  const [isMoreOpen, setIsMoreOpen] = useState<boolean>(() => {
    if (isSecondaryRouteActive) return true;
    try {
      return sessionStorage.getItem(SIDEBAR_MORE_OPEN_KEY) === "1";
    } catch {
      return false;
    }
  });

  const toggleMoreOpen = useCallback(() => {
    setIsMoreOpen((prev) => {
      const next = !prev;
      try {
        sessionStorage.setItem(SIDEBAR_MORE_OPEN_KEY, next ? "1" : "0");
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  useEffect(() => {
    if (isSecondaryRouteActive) {
      setIsMoreOpen(true);
    }
  }, [location.pathname, isSecondaryRouteActive]);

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

  const closeMobileDrawer = useCallback(() => {
    setMobileDrawerOpen(false);
  }, []);

  const handleLogout = useCallback(async () => {
    setMobileDrawerOpen(false);
    await logout();
    navigate("/login", { replace: true });
  }, [logout, navigate]);

  const handleNewChat = useCallback(() => {
    setMobileDrawerOpen(false);
    navigate("/chat", { state: { newChatKey: crypto.randomUUID() } });
  }, [navigate]);

  const { requestDelete: handleDeleteChat, dialog: deleteChatDialog } =
    useDeleteChat((id) => {
      // Leaving a chat that no longer exists.
      if (currentChatId === id)
        navigate("/chat", { state: { newChatKey: crypto.randomUUID() } });
    });

  /** Unified sidebar nav item: identical left alignment, padding, icon/text positioning, and hover/active states. */
  const sideNavClass = useCallback(
    ({ isActive }: { isActive: boolean }) =>
      `flex min-h-9 md:min-h-0 w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-[13px] leading-5 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring ${
        sidebarCollapsed ? "md:justify-center md:px-0" : ""
      } ${
        isActive
          ? "bg-brand-soft/60 font-medium text-brand-text"
          : "text-fg-secondary hover:bg-hover hover:text-foreground"
      }`,
    [sidebarCollapsed],
  );

  // Resolve active chat title or localized route title for the compact mobile top bar.
  const activeChatTitle = useMemo(() => {
    if (!currentChatId) return undefined;
    if (promptSnippets[currentChatId]) return promptSnippets[currentChatId];
    const activeConversation = recentChats.find((c) => c.id === currentChatId);
    if (activeConversation && !isGenericTitle(activeConversation.title)) {
      return activeConversation.title;
    }
    return undefined;
  }, [currentChatId, promptSnippets, recentChats]);

  const mobilePageTitle = useMemo(() => {
    if (location.pathname === "/chat/career-universe") return t("navCareerUniverse");
    if (location.pathname === "/map") return t("navMap");
    if (location.pathname === "/history") return t("navHistory");
    if (location.pathname === "/documents") return t("navDocuments");
    if (location.pathname === "/knowledge") return t("navKnowledge");
    if (location.pathname === "/chat/contributors") return t("navContributors");
    if (location.pathname === "/development" || location.pathname === "/visionary") return t("navVisionary");
    if (location.pathname === "/academic") return t("navAcademicAnalytics");
    if (location.pathname.startsWith("/teacher/students")) return t("navTeacherStudents");
    if (location.pathname.startsWith("/admin/academic")) return t("navAcademicAnalytics");
    if (location.pathname.startsWith("/admin/timetable")) return t("navTimetableAdmin");
    if (location.pathname.startsWith("/admin")) return t("navAdmin");
    if (location.pathname === "/profile") return t("profile");
    if (location.pathname === "/settings") return t("settings");
    if (activeChatTitle) return activeChatTitle;
    return null;
  }, [location.pathname, activeChatTitle, t]);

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
        className={`fixed inset-y-0 left-0 z-40 flex h-[100dvh] w-[min(19rem,84vw)] max-w-[300px] shrink-0 flex-col border-r border-border bg-surface px-3 pt-[calc(env(safe-area-inset-top,0px)_+_1rem)] pb-[calc(env(safe-area-inset-bottom,0px)_+_0.75rem)] shadow-2xl transition-[transform,width,padding] duration-200 ease-out md:static md:z-auto md:h-full md:max-w-none md:translate-x-0 md:pt-4 md:pb-3 md:shadow-none ${
          mobileDrawerOpen
            ? "translate-x-0 visible pointer-events-auto"
            : "-translate-x-full invisible pointer-events-none md:visible md:pointer-events-auto"
        } ${sidebarCollapsed ? "md:w-[3.75rem] md:px-2" : "md:w-60 md:px-3"}`}
      >
        {/* Sidebar Header: Brand + Mobile Close / Desktop Collapse */}
        <div
          className={`mb-3 flex shrink-0 items-center gap-2 ${
            sidebarCollapsed ? "md:flex-col md:justify-center" : "justify-between"
          }`}
        >
          <NavLink
            to="/"
            onClick={() => setMobileDrawerOpen(false)}
            title="UAI"
            aria-label="UAI"
            className="flex min-w-0 shrink-0 items-center gap-2 text-foreground transition-none"
          >
            <BrandLogo compact className="[&_img]:size-6" />
            <span className={`pt-0.5 font-display text-[22px] font-normal leading-none ${sidebarCollapsed ? "md:hidden" : ""}`}>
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
            className="flex size-10 shrink-0 items-center justify-center rounded-md text-fg-secondary hover:text-foreground md:hidden cursor-pointer"
          >
            <X size={18} aria-hidden="true" />
          </button>

          {/* Desktop Collapse / Expand Toggle */}
          <button
            type="button"
            onClick={toggleSidebarCollapsed}
            aria-label={sidebarCollapsed ? "Mở rộng thanh bên" : "Thu gọn thanh bên"}
            aria-expanded={!sidebarCollapsed}
            title={sidebarCollapsed ? "Mở rộng thanh bên" : "Thu gọn thanh bên"}
            className="hidden size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:text-foreground md:flex cursor-pointer"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen size={15} aria-hidden="true" />
            ) : (
              <PanelLeftClose size={15} aria-hidden="true" />
            )}
          </button>
        </div>

        {/* New Chat CTA — aligned on the exact same left rail as every nav item */}
        <button
          type="button"
          onClick={handleNewChat}
          title={t("newChat")}
          className={`mb-3 flex min-h-9 md:min-h-0 w-full shrink-0 items-center gap-2.5 rounded-lg bg-foreground px-2 py-1.5 text-left text-[13px] font-medium text-background transition-opacity hover:opacity-90 cursor-pointer ${
            sidebarCollapsed ? "md:justify-center md:px-0" : ""
          }`}
        >
          <PlusIcon size={15} strokeWidth={2} className="shrink-0" />
          <span className={`truncate ${sidebarCollapsed ? "md:hidden" : ""}`}>
            {t("newChat")}
          </span>
        </button>

        {/* Primary Navigation — zero nested indentation; every item shares exact left alignment */}
        <nav aria-label="Điều hướng" className="flex shrink-0 flex-col gap-0.5">
          {/* Lịch sử */}
          <NavLink
            to="/history"
            title={t("navHistory")}
            onClick={closeMobileDrawer}
            className={sideNavClass}
          >
            <HistoryIcon size={15} strokeWidth={1.75} className="shrink-0" />
            <span className={`truncate ${sidebarCollapsed ? "md:hidden" : ""}`}>
              {t("navHistory")}
            </span>
          </NavLink>

          {/* Tài liệu */}
          <NavLink
            to="/documents"
            title={t("navDocuments")}
            onClick={closeMobileDrawer}
            className={sideNavClass}
          >
            <FileTextIcon size={15} strokeWidth={1.75} className="shrink-0" />
            <span className={`truncate ${sidebarCollapsed ? "md:hidden" : ""}`}>
              {t("navDocuments")}
            </span>
          </NavLink>

          {/* Collapsible "Thêm..." trigger for secondary navigation */}
          <button
            type="button"
            onClick={toggleMoreOpen}
            aria-expanded={isMoreOpen}
            aria-controls="sidebar-secondary-nav"
            title={t("navMore")}
            className={`flex min-h-9 md:min-h-0 w-full items-center justify-between rounded-md px-2 py-1.5 text-[13px] leading-5 transition-colors cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              sidebarCollapsed ? "md:justify-center md:px-0" : ""
            } ${
              !isMoreOpen && isSecondaryRouteActive
                ? "bg-brand-soft/60 font-medium text-brand-text"
                : "text-fg-secondary hover:bg-hover hover:text-foreground"
            }`}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <MoreHorizontalIcon size={15} strokeWidth={1.75} className="shrink-0" />
              <span className={`truncate ${sidebarCollapsed ? "md:hidden" : ""}`}>
                {t("navMore")}
              </span>
            </span>
            {!sidebarCollapsed && (
              isMoreOpen ? (
                <ChevronUpIcon size={13} className="shrink-0 opacity-60" aria-hidden="true" />
              ) : (
                <ChevronDownIcon size={13} className="shrink-0 opacity-60" aria-hidden="true" />
              )
            )}
          </button>

          {/* Secondary Navigation — strictly flat alignment with main nav (NO nested indent) */}
          {isMoreOpen && (
            <div
              id="sidebar-secondary-nav"
              className="flex flex-col gap-0.5"
            >
              {/* Bản đồ trường */}
              <NavLink
                to="/map"
                title={t("navMap")}
                onClick={closeMobileDrawer}
                className={sideNavClass}
              >
                <MapPinIcon size={15} strokeWidth={1.75} className="shrink-0" />
                <span className={`truncate ${sidebarCollapsed ? "md:hidden" : ""}`}>
                  {t("navMap")}
                </span>
              </NavLink>

              {/* Cây Nghề Nghiệp */}
              <NavLink
                to="/chat/career-universe"
                onClick={closeMobileDrawer}
                className={sideNavClass}
                title="Khám phá tiềm năng nghề nghiệp của bạn"
              >
                <OrbitIcon size={15} strokeWidth={1.75} className="shrink-0" />
                <span className={`truncate ${sidebarCollapsed ? "md:hidden" : ""}`}>
                  {t("navCareerUniverse")}
                </span>
              </NavLink>

              {/* Người đóng góp */}
              <NavLink
                to="/chat/contributors"
                title={t("navContributors")}
                onClick={closeMobileDrawer}
                className={sideNavClass}
              >
                <UsersIcon size={15} strokeWidth={1.75} className="shrink-0" />
                <span className={`truncate ${sidebarCollapsed ? "md:hidden" : ""}`}>
                  {t("navContributors")}
                </span>
              </NavLink>

              {/* Định hướng phát triển */}
              <NavLink
                to="/development"
                title={t("navVisionary")}
                onClick={closeMobileDrawer}
                className={sideNavClass}
              >
                <CompassIcon size={15} strokeWidth={1.75} className="shrink-0" />
                <span className={`truncate ${sidebarCollapsed ? "md:hidden" : ""}`}>
                  {t("navVisionary")}
                </span>
              </NavLink>
            </div>
          )}
        </nav>

        {/* Administration / Academic Group */}
        {(isAdmin || canAccessAcademic || canAccessTeacherStudents) && (
          <div className="mt-2.5 shrink-0 border-t border-border/70 pt-2.5">
            <p
              className={`mb-1 px-2 text-[10px] font-medium uppercase tracking-wider text-muted-foreground ${
                sidebarCollapsed ? "md:hidden" : ""
              }`}
            >
              {isAdmin ? t("navAdminSection") : t("navAcademicSection")}
            </p>
            <nav
              aria-label={isAdmin ? t("navAdminSection") : t("navAcademicSection")}
              className="flex flex-col gap-0.5"
            >
              {isAdmin && (
                <NavLink
                  to="/admin"
                  end
                  title={t("navAdmin")}
                  onClick={closeMobileDrawer}
                  className={sideNavClass}
                >
                  <ShieldCheckIcon size={15} strokeWidth={1.75} className="shrink-0" />
                  <span className={`truncate ${sidebarCollapsed ? "md:hidden" : ""}`}>
                    {t("navAdmin")}
                  </span>
                </NavLink>
              )}
              {canAccessAcademic && (
                <NavLink
                  to={academicRoute}
                  title={t("navAcademicAnalytics")}
                  onClick={closeMobileDrawer}
                  className={sideNavClass}
                >
                  <BarChart3Icon size={15} strokeWidth={1.75} className="shrink-0" />
                  <span className={`truncate ${sidebarCollapsed ? "md:hidden" : ""}`}>
                    {t("navAcademicAnalytics")}
                  </span>
                </NavLink>
              )}
              {canAccessTeacherStudents && (
                <NavLink
                  to="/teacher/students"
                  title={t("navTeacherStudents")}
                  onClick={closeMobileDrawer}
                  className={sideNavClass}
                >
                  <UsersIcon size={15} strokeWidth={1.75} className="shrink-0" />
                  <span className={`truncate ${sidebarCollapsed ? "md:hidden" : ""}`}>
                    {t("navTeacherStudents")}
                  </span>
                </NavLink>
              )}
              {isAdmin && (
                <NavLink
                  to="/admin/timetable"
                  title={t("navTimetableAdmin")}
                  onClick={closeMobileDrawer}
                  className={sideNavClass}
                >
                  <CalendarDaysIcon size={15} strokeWidth={1.75} className="shrink-0" />
                  <span className={`truncate ${sidebarCollapsed ? "md:hidden" : ""}`}>
                    {t("navTimetableAdmin")}
                  </span>
                </NavLink>
              )}
            </nav>
          </div>
        )}

        {/* Section: GẦN ĐÂY (Recent) — hidden on collapsed desktop rail, always shown on mobile drawer */}
        <div
          className={`mt-2.5 flex min-h-0 flex-1 flex-col border-t border-border/70 pt-2.5 ${
            sidebarCollapsed ? "md:hidden" : ""
          }`}
        >
          <p className="mb-1 shrink-0 px-2 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            {t("recent")}
          </p>

          <div className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto [scrollbar-width:thin]">
            <RecentChatsList
              loading={loadingRecentChats}
              recentChats={recentChats}
              currentChatId={currentChatId}
              promptSnippets={promptSnippets}
              onSelectChat={closeMobileDrawer}
              onDeleteChat={handleDeleteChat}
              t={t}
            />
          </div>
        </div>

        {/* Spacer when desktop rail is collapsed so user controls stay pinned at the bottom */}
        {sidebarCollapsed && <div className="hidden flex-1 md:block" />}

        {/* Account row: profile link, Settings gear, compact logout */}
        <div
          className={`mt-2 flex shrink-0 items-center gap-1 border-t border-border pt-2 ${
            sidebarCollapsed ? "md:flex-col md:gap-1" : ""
          }`}
        >
          {user && (
            <NavLink
              to="/profile"
              onClick={() => setMobileDrawerOpen(false)}
              title={t("profile")}
              aria-label={`${t("profile")}: ${user.display_name || user.email}`}
              className={({ isActive }) =>
                `flex min-h-9 md:min-h-0 min-w-0 flex-1 items-center gap-2 rounded-md px-1.5 py-1 text-left outline-none transition-none focus-visible:ring-2 focus-visible:ring-ring ${
                  isActive ? "bg-brand-soft/60" : "hover:opacity-90"
                } ${
                  sidebarCollapsed
                    ? "md:size-8 md:flex-none md:justify-center md:p-0"
                    : ""
                }`
              }
            >
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-text font-semibold text-xs">
                {(user.display_name || user.email).charAt(0).toUpperCase()}
              </div>
              <div
                className={`flex min-w-0 flex-1 flex-col ${
                  sidebarCollapsed ? "md:hidden" : ""
                }`}
              >
                <span className="truncate text-xs font-medium text-foreground">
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
              `flex size-9 md:size-8 shrink-0 items-center justify-center rounded-md transition-none ${
                isActive
                  ? "bg-brand-soft/60 text-brand-text"
                  : "text-fg-secondary hover:text-foreground"
              }`
            }
          >
            <SettingsIcon size={15} />
          </NavLink>
          <button
            type="button"
            onClick={handleLogout}
            className="flex size-9 md:size-8 shrink-0 items-center justify-center rounded-md text-fg-secondary hover:text-destructive cursor-pointer"
            title={t("logout")}
            aria-label={t("logout")}
          >
            <LogOutIcon size={15} />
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
