import { BarChart3, BookOpen, Bot, CalendarDays, FolderOpen, GraduationCap, Inbox, MessagesSquare, Server, Settings, Sparkles, Users } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { ChatsTab } from "./ChatsTab";
import { FilesTab } from "./FilesTab";
import { LibraryTab } from "./LibraryTab";
import { ModelsTab } from "./ModelsTab";
import { ProvidersTab } from "./ProvidersTab";
import { RequestsTab } from "./RequestsTab";
import { SettingsTab } from "./SettingsTab";
import { SkillsTab } from "./SkillsTab";
import { TeacherClassesTab } from "./TeacherClassesTab";
import { UsersTab } from "./UsersTab";

const TABS = [
  { id: "users", label: "Người dùng", Icon: Users, Component: UsersTab },
  { id: "requests", label: "Yêu cầu", Icon: Inbox, Component: RequestsTab },
  { id: "library", label: "Kho tài liệu", Icon: BookOpen, Component: LibraryTab },
  { id: "skills", label: "Skills hệ thống", Icon: Sparkles, Component: SkillsTab },
  { id: "files", label: "Tệp", Icon: FolderOpen, Component: FilesTab },
  { id: "chats", label: "Trò chuyện", Icon: MessagesSquare, Component: ChatsTab },
  { id: "teacher-classes", label: "Lớp & phân công", Icon: GraduationCap, Component: TeacherClassesTab },
  { id: "models", label: "Models", Icon: Bot, Component: ModelsTab },
  { id: "providers", label: "Providers", Icon: Server, Component: ProvidersTab },
  { id: "settings", label: "Cài đặt", Icon: Settings, Component: SettingsTab },
] as const;

export function AdminPage() {
  // Keep the active tab in the URL so it survives reloads and can be linked.
  const [params, setParams] = useSearchParams();
  const requested = params.get("tab");
  const { id: active, Component } = TABS.find((t) => t.id === requested) ?? TABS[0];

  return (
    <main className="w-full min-w-0 px-4 py-6 sm:px-6 sm:py-8">
      <p className="font-mono text-xs uppercase tracking-[.18em] text-brand-text">Quản trị</p>
      <div className="mt-2 sm:mt-3 mb-5 sm:mb-6 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-3xl sm:text-5xl font-bold tracking-[-.07em] text-foreground">Dashboard</h1>
        <div
          aria-label="Quản lý đào tạo"
          className="flex flex-wrap items-center gap-2"
        >
          <Link
            to="/admin/academic"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-fg-secondary transition-colors hover:border-brand/40 hover:text-brand-text"
          >
            <BarChart3 size={14} aria-hidden="true" />
            <span>Quản lý đào tạo</span>
          </Link>
          <Link
            to="/admin/timetable"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-brand/30 bg-brand-soft/60 px-3 py-1.5 text-xs font-semibold text-brand-text transition-colors hover:bg-brand hover:text-brand-foreground"
          >
            <CalendarDays size={14} aria-hidden="true" />
            <span>Quản lý Thời khóa biểu</span>
          </Link>
        </div>
      </div>

      <div className="mb-6 -mx-4 px-4 sm:mx-0 sm:px-0 overflow-x-auto border-b border-border">
        <div className="flex w-max min-w-full gap-1">
          {TABS.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setParams({ tab: id }, { replace: true })}
              className={`-mb-px flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3.5 sm:px-4 py-2.5 text-sm transition-colors cursor-pointer ${
                active === id
                  ? "border-brand font-semibold text-brand-text"
                  : "border-transparent text-muted-foreground hover:text-brand-text"
              }`}
            >
              <Icon size={16} className="shrink-0" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Keyed so switching tabs remounts and refetches fresh data. */}
      <Component key={active} />
    </main>
  );
}
