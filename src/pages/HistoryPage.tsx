import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { MessageSquare, ArrowRight, Clock, Trash2, Search, X } from "lucide-react";
import { chatApi } from "../api/chat.api";
import type { Conversation } from "../api/types";
import { resolveConversationTitle } from "../lib/chatTitle";
import { useDeleteChat } from "../lib/deleteChat";
import { formatSnowflakeDate } from "../lib/snowflake";
import { useLanguage } from "../contexts/LanguageContext";

export function HistoryPage() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const { t, language } = useLanguage();

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const { items: chats } = await chatApi.getConversations(1);
        if (!cancelled) setConversations(chats);
      } catch (err) {
        if (!cancelled) console.error("Failed to load history:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const { requestDelete: handleDelete, dialog: deleteDialog } = useDeleteChat((id) =>
    setConversations((current) => current.filter((c) => c.id !== id)),
  );

  const conversationRows = useMemo(
    () =>
      conversations.map((conversation) => ({
        conversation,
        displayTitle: resolveConversationTitle(conversation.id, conversation.title, t("newChat")),
        createdAt: formatSnowflakeDate(conversation.id),
      })),
    [conversations, t],
  );

  const deferredSearchTerm = useDeferredValue(searchTerm);

  const filteredConversations = useMemo(() => {
    const term = deferredSearchTerm.trim().toLowerCase();
    if (!term) return conversationRows;

    return conversationRows.filter(
      ({ conversation, displayTitle, createdAt }) =>
        displayTitle.toLowerCase().includes(term) ||
        (conversation.title || "").toLowerCase().includes(term) ||
        (createdAt ? createdAt.toLowerCase().includes(term) : false),
    );
  }, [conversationRows, deferredSearchTerm]);

  return (
    <main className="px-4 py-6 sm:px-6 sm:py-8 text-foreground transition-colors">
      <div className="max-w-4xl mx-auto">
        <p className="font-mono text-xs uppercase tracking-[.18em] text-brand-text font-semibold">
          {language === "vi" ? "Lịch sử trò chuyện" : "Chat History"}
        </p>
        <h1 className="mt-2 mb-6 text-3xl sm:text-4xl font-bold tracking-tight">
          {t("navHistory")}
        </h1>

        {/* Input tìm kiếm trong phần Lịch sử */}
        {!loading && conversations.length > 0 && (
          <div className="relative mb-6">
            <Search
              className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
              size={18}
            />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t("searchHistoryPlaceholder")}
              className="w-full rounded-2xl border border-border bg-field pl-11 pr-11 py-3 text-sm text-foreground placeholder:text-muted-foreground outline-none focus:border-brand-bright focus:ring-2 focus:ring-brand/20 shadow-xs transition-all"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                aria-label={t("close")}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground hover:text-foreground hover:bg-hover transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            )}
          </div>
        )}

        {loading ? (
          <div className="flex flex-col gap-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-16 w-full animate-pulse rounded-2xl bg-muted"
              />
            ))}
          </div>
        ) : conversations.length === 0 ? (
          <div className="rounded-3xl border border-border bg-card p-12 text-center transition-colors">
            <MessageSquare className="mx-auto text-muted-foreground" size={36} />
            <h2 className="mt-4 font-semibold text-foreground">
              {t("noRecentChats")}
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {language === "vi"
                ? "Hãy bắt đầu cuộc trò chuyện mới để khám phá trợ lý AI của bạn."
                : "Start a new conversation to explore your AI assistant."}
            </p>
            <Link
              to="/chat"
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-brand-foreground hover:bg-brand-hover transition-colors"
            >
              {language === "vi" ? "Bắt đầu trò chuyện" : "Start chatting"}
              <ArrowRight size={16} />
            </Link>
          </div>
        ) : filteredConversations.length === 0 ? (
          <div className="rounded-3xl border border-border bg-card p-10 text-center transition-colors">
            <Search className="mx-auto text-muted-foreground" size={32} />
            <h2 className="mt-4 font-semibold text-foreground">
              {t("noSearchResults")}
            </h2>
            <p className="mt-1.5 text-xs text-muted-foreground">
              {language === "vi"
                ? `Không có cuộc trò chuyện nào khớp với "${searchTerm}". Hãy thử từ khoá khác.`
                : `No conversations match "${searchTerm}". Try another keyword.`}
            </p>
            <button
              type="button"
              onClick={() => setSearchTerm("")}
              className="mt-4 text-xs font-semibold text-brand-text hover:underline cursor-pointer"
            >
              {language === "vi" ? "Xoá bộ lọc tìm kiếm" : "Clear search"}
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {filteredConversations.map(({ conversation: c, displayTitle, createdAt }) => (
                <Link
                  key={c.id}
                  to={`/c/${c.id}`}
                  className="group flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 sm:p-5 transition-all hover:border-brand/40 hover:bg-hover hover:shadow-xs"
                >
                  <div className="flex items-center gap-3 sm:gap-3.5 min-w-0 flex-1">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand-text transition-colors group-hover:bg-brand group-hover:text-brand-foreground">
                      <MessageSquare size={18} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="truncate font-semibold text-foreground group-hover:text-brand-text block text-sm">
                        {displayTitle}
                      </span>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        {createdAt && (
                          <span className="flex items-center gap-1 text-xs text-muted-foreground sm:hidden">
                            <Clock size={12} />
                            {createdAt}
                          </span>
                        )}
                        {c.disabled && (
                          <span className="text-xs text-destructive">
                            {language === "vi" ? "Đã bị khoá" : "Disabled"}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-muted-foreground group-hover:text-brand-text shrink-0">
                    {createdAt && (
                      <span className="hidden sm:flex items-center gap-1">
                        <Clock size={12} />
                        {createdAt}
                      </span>
                    )}
                    <button
                      type="button"
                      aria-label={`${t("delete")} ${displayTitle}`}
                      title={t("delete")}
                      onClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        handleDelete(c.id, displayTitle);
                      }}
                      className="flex h-11 w-11 items-center justify-center rounded-xl text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors cursor-pointer"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </Link>
              ))}
          </div>
        )}
      </div>
      {deleteDialog}
    </main>
  );
}
