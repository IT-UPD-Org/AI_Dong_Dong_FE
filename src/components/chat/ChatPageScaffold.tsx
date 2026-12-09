import { memo } from "react";
import { useLocation } from "react-router-dom";
import { BrandLogo } from "../brand/BrandLogo";
import { ConversationMessagesSkeleton } from "./ConversationMessagesSkeleton";
import { useLanguage } from "../../contexts/LanguageContext";

export const ChatPageScaffold = memo(function ChatPageScaffold() {
  const { t } = useLanguage();
  const location = useLocation();
  const isExistingConversation = location.pathname.startsWith("/c/");

  return (
    <div
      role="status"
      aria-label={t("preparingChat")}
      className="flex h-[100dvh] w-full flex-col overflow-hidden bg-background text-foreground transition-colors md:flex-row select-none"
    >
      <span className="sr-only">{t("preparingChat")}</span>

      {/* Mobile Top Bar (< md) */}
      <header className="relative z-30 flex shrink-0 flex-col border-b border-border bg-surface/95 backdrop-blur-md safe-top md:hidden">
        <div className="flex h-14 w-full min-w-0 items-center justify-between gap-2 px-2">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl text-fg-secondary">
            <div className="size-5 rounded bg-muted/60" />
          </div>
          <div className="flex min-w-0 flex-1 items-center justify-center px-1">
            <div className="flex items-center gap-2">
              <BrandLogo compact className="[&_img]:size-6" />
              <span className="font-display text-[25px] font-normal leading-none text-foreground">
                UAI
              </span>
            </div>
          </div>
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl text-fg-secondary">
            <div className="size-5 rounded bg-muted/60" />
          </div>
        </div>
      </header>

      {/* Desktop Sidebar (>= md) */}
      <aside
        aria-label={t("navMore")}
        className="hidden md:flex md:w-60 md:px-3 md:pt-4 md:pb-3 shrink-0 flex-col border-r border-border bg-surface"
      >
        <div className="mb-3 flex shrink-0 items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BrandLogo compact className="shrink-0 [&_img]:size-6" />
            <span className="pt-0.5 font-display text-[22px] font-normal leading-none tracking-tight text-foreground">
              UAI
            </span>
          </div>
        </div>

        {/* New Chat CTA Skeleton */}
        <div className="mb-3 flex min-h-9 md:min-h-0 w-full shrink-0 items-center gap-2.5 rounded-lg bg-foreground/90 px-2 py-1.5 text-[13px] font-medium text-background opacity-90">
          <div className="size-3.5 rounded-full bg-background/40" />
          <span className="truncate">{t("newChat")}</span>
        </div>

        {/* Primary Nav Skeleton */}
        <nav className="flex shrink-0 flex-col gap-0.5">
          <div className="flex min-h-9 md:min-h-0 items-center gap-2.5 rounded-md px-2 py-1.5 text-[13px] leading-5 text-fg-secondary">
            <div className="size-3.5 rounded bg-muted/50" />
            <span className="truncate">{t("navHistory")}</span>
          </div>
          <div className="flex min-h-9 md:min-h-0 items-center gap-2.5 rounded-md px-2 py-1.5 text-[13px] leading-5 text-fg-secondary">
            <div className="size-3.5 rounded bg-muted/50" />
            <span className="truncate">{t("navDocuments")}</span>
          </div>
          <div className="flex min-h-9 md:min-h-0 items-center justify-between rounded-md px-2 py-1.5 text-[13px] leading-5 text-fg-secondary">
            <div className="flex items-center gap-2.5">
              <div className="size-3.5 rounded bg-muted/50" />
              <span className="truncate">{t("navMore")}</span>
            </div>
          </div>
        </nav>

        {/* Recent Chats Section Skeleton */}
        <div className="mt-5 flex min-h-0 flex-1 flex-col">
          <p className="mb-2 shrink-0 px-2 text-[10px] uppercase text-muted-foreground font-medium tracking-wider">
            {t("recent")}
          </p>
          <div className="flex flex-col gap-1 px-1 py-1">
            {[90, 75, 82, 60].map((w, i) => (
              <div
                key={i}
                className="flex min-h-9 items-center gap-2.5 rounded-xl px-2.5 py-2 animate-pulse motion-reduce:animate-none"
              >
                <div className="size-3.5 shrink-0 rounded bg-muted/50" />
                <div
                  className="h-3 rounded bg-muted/50"
                  style={{ width: `${w}%` }}
                />
              </div>
            ))}
          </div>
        </div>

        {/* Bottom User Card Skeleton */}
        <div className="mt-auto shrink-0 border-t border-border pt-3">
          <div className="flex min-h-12 w-full items-center gap-3 rounded-xl px-2 py-2 animate-pulse motion-reduce:animate-none">
            <div className="size-8 rounded-full bg-muted/60" />
            <div className="flex flex-1 flex-col gap-1.5">
              <div className="h-3 w-24 rounded bg-muted/60" />
              <div className="h-2.5 w-16 rounded bg-muted/40" />
            </div>
          </div>
        </div>
      </aside>

      {/* Main Workspace */}
      <main className="relative flex flex-1 flex-col min-w-0 overflow-hidden">
        <div className="chat-workspace relative flex h-full min-h-0 w-full min-w-0 flex-col overflow-hidden bg-background text-foreground">
          {/* Scrollable message area */}
          <div className="relative min-h-0 flex-1 overflow-hidden">
            <div className="h-full w-full overflow-y-auto overflow-x-hidden pt-4 sm:pt-6 md:pt-8 pb-16 sm:pb-14 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <div className="mx-auto w-full min-w-0 px-3 sm:px-4 md:px-6 md:pr-10 max-w-3xl lg:max-w-4xl">
                {isExistingConversation ? (
                  <ConversationMessagesSkeleton />
                ) : (
                  <div className="chat-welcome flex min-h-[36dvh] sm:min-h-[42dvh] flex-col items-center justify-center px-3 sm:px-4 py-8 text-center animate-in fade-in duration-300">
                    <img
                      src="/assets/brand/upd-mark-3d.png"
                      alt=""
                      width={64}
                      height={64}
                      className="mb-5 size-16 object-contain"
                    />
                    <h2 className="font-display text-[40px] sm:text-[52px] font-normal leading-[1.1] text-foreground">
                      {t("askAnythingTitle")}
                    </h2>
                    <p className="mt-2 text-xs sm:text-sm text-muted-foreground max-w-md leading-relaxed">
                      {t("askAnythingSubtitle")}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Bottom Prompt Dock Scaffold (usable visual anchor) */}
          <div className="shrink-0 pb-[calc(env(safe-area-inset-bottom,0px)_+_1rem)] sm:pb-5 px-3 sm:px-4 md:px-6">
            <div className="mx-auto w-full max-w-3xl lg:max-w-4xl">
              <div className="relative rounded-2xl border border-border bg-surface/90 p-3 sm:p-3.5 shadow-sm">
                <div className="min-h-12 w-full py-1 text-sm text-muted-foreground/60">
                  {t("inputPlaceholder")}
                </div>
                <div className="mt-2 flex items-center justify-between border-t border-border/40 pt-2">
                  <div className="flex items-center gap-2">
                    <div className="size-8 rounded-lg bg-muted/40 animate-pulse motion-reduce:animate-none" />
                    <div className="h-7 w-20 rounded-full bg-muted/40 animate-pulse motion-reduce:animate-none" />
                  </div>
                  <div className="size-8 rounded-full bg-foreground/30 animate-pulse motion-reduce:animate-none" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
});
