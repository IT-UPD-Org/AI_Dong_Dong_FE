import { BookOpen, Bot, FolderOpen, Inbox, MailCheck, MessagesSquare, Server, Sparkles, Users } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { AutoApproveTab } from "./AutoApproveTab";
import { ChatsTab } from "./ChatsTab";
import { FilesTab } from "./FilesTab";
import { LibraryTab } from "./LibraryTab";
import { ModelsTab } from "./ModelsTab";
import { ProvidersTab } from "./ProvidersTab";
import { RequestsTab } from "./RequestsTab";
import { SkillsTab } from "./SkillsTab";
import { UsersTab } from "./UsersTab";

const TABS = [
  { id: "users", label: "Người dùng", Icon: Users, Component: UsersTab },
  { id: "requests", label: "Yêu cầu", Icon: Inbox, Component: RequestsTab },
  { id: "auto-approve", label: "Tự động duyệt", Icon: MailCheck, Component: AutoApproveTab },
  { id: "library", label: "Kho tài liệu", Icon: BookOpen, Component: LibraryTab },
  { id: "skills", label: "Skills hệ thống", Icon: Sparkles, Component: SkillsTab },
  { id: "files", label: "Tệp", Icon: FolderOpen, Component: FilesTab },
  { id: "chats", label: "Trò chuyện", Icon: MessagesSquare, Component: ChatsTab },
  { id: "models", label: "Models", Icon: Bot, Component: ModelsTab },
  { id: "providers", label: "Providers", Icon: Server, Component: ProvidersTab },
] as const;

export function AdminPage() {
  // Keep the active tab in the URL so it survives reloads and can be linked.
  const [params, setParams] = useSearchParams();
  const requested = params.get("tab");
  const { id: active, Component } = TABS.find((t) => t.id === requested) ?? TABS[0];

  return (
    <main className="w-full min-w-0 px-4 py-6 sm:px-6 sm:py-8">
      <p className="font-mono text-xs uppercase tracking-[.18em] text-brand-text">Quản trị</p>
      <h1 className="mt-2 sm:mt-3 mb-5 sm:mb-6 text-3xl sm:text-5xl font-bold tracking-[-.07em] text-foreground">Dashboard</h1>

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
