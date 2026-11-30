import { memo } from "react";
import { useLanguage } from "../../contexts/LanguageContext";

export const ConversationMessagesSkeleton = memo(function ConversationMessagesSkeleton() {
  const { t } = useLanguage();

  return (
    <div
      role="status"
      aria-label={t("loadingConversation")}
      className="flex min-w-0 flex-col gap-5 sm:gap-6 py-2 select-none"
    >
      <span className="sr-only">{t("loadingConversation")}</span>

      {/* Turn 1: User question skeleton */}
      <div className="flex w-full justify-end animate-pulse motion-reduce:animate-none">
        <div className="w-full max-w-[85%] sm:max-w-[70%] rounded-2xl rounded-br-sm bg-muted/70 px-4 py-3 sm:px-4.5 sm:py-3.5 shadow-xs">
          <div className="h-3.5 w-11/12 rounded bg-muted-foreground/25" />
          <div className="mt-2 h-3.5 w-3/5 rounded bg-muted-foreground/20" />
        </div>
      </div>

      {/* Turn 1: AI reply skeleton */}
      <div className="flex w-full justify-start animate-pulse motion-reduce:animate-none">
        <div className="w-full max-w-full sm:max-w-[92%] py-1">
          {/* AI Header indicator */}
          <div className="mb-3 flex items-center gap-2">
            <div className="size-5 sm:size-6 rounded-full bg-brand-soft flex items-center justify-center">
              <div className="size-2 rounded-full bg-brand-text/50" />
            </div>
            <div className="h-3 w-16 rounded bg-muted/60" />
          </div>

          {/* Paragraph 1 */}
          <div className="space-y-2">
            <div className="h-3.5 w-full rounded bg-muted/50" />
            <div className="h-3.5 w-11/12 rounded bg-muted/45" />
            <div className="h-3.5 w-4/5 rounded bg-muted/40" />
          </div>

          {/* Structured card/code preview skeleton */}
          <div className="my-3.5 rounded-xl border border-border/60 bg-surface/50 p-3.5 shadow-xs">
            <div className="h-3 w-28 rounded bg-muted/60" />
            <div className="mt-2.5 space-y-1.5">
              <div className="h-2.5 w-full rounded bg-muted/40" />
              <div className="h-2.5 w-4/5 rounded bg-muted/35" />
              <div className="h-2.5 w-2/3 rounded bg-muted/30" />
            </div>
          </div>

          {/* Paragraph 2 */}
          <div className="space-y-2">
            <div className="h-3.5 w-5/6 rounded bg-muted/45" />
            <div className="h-3.5 w-3/5 rounded bg-muted/40" />
          </div>
        </div>
      </div>

      {/* Turn 2: Follow-up user question skeleton */}
      <div className="flex w-full justify-end animate-pulse motion-reduce:animate-none">
        <div className="w-full max-w-[75%] sm:max-w-[50%] rounded-2xl rounded-br-sm bg-muted/70 px-4 py-3 shadow-xs">
          <div className="h-3.5 w-full rounded bg-muted-foreground/25" />
        </div>
      </div>

      {/* Turn 2: AI reply snippet */}
      <div className="flex w-full justify-start animate-pulse motion-reduce:animate-none">
        <div className="w-full max-w-full sm:max-w-[92%] py-1">
          <div className="mb-3 flex items-center gap-2">
            <div className="size-5 sm:size-6 rounded-full bg-brand-soft flex items-center justify-center">
              <div className="size-2 rounded-full bg-brand-text/50" />
            </div>
            <div className="h-3 w-16 rounded bg-muted/60" />
          </div>
          <div className="space-y-2">
            <div className="h-3.5 w-10/12 rounded bg-muted/50" />
            <div className="h-3.5 w-2/3 rounded bg-muted/40" />
          </div>
        </div>
      </div>
    </div>
  );
});
