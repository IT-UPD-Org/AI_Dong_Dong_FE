const PROMPT_CACHE_PREFIX = "chat_first_prompt_";

const GENERIC_TITLES = new Set([
  "new conversation",
  "new chat",
  "cuộc trò chuyện mới",
  "cuộc trò chuyện",
  "cuoc tro chuyen moi",
  "untitled",
  "chưa đặt tên",
]);

export function isGenericTitle(title?: string | null): boolean {
  const normalized = (title ?? "").trim().toLowerCase();
  return !normalized || GENERIC_TITLES.has(normalized);
}

export function formatPromptSnippet(text: string, maxLen = 40): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return "";
  return clean.length > maxLen ? `${clean.slice(0, maxLen)}...` : clean;
}

export function getCachedPromptSnippet(conversationId: string): string | null {
  try {
    return localStorage.getItem(`${PROMPT_CACHE_PREFIX}${conversationId}`);
  } catch {
    return null;
  }
}

export function cachePromptSnippet(conversationId: string, text: string, maxLen = 40): string {
  const snippet = formatPromptSnippet(text, maxLen);
  if (!snippet) return "";
  try {
    localStorage.setItem(`${PROMPT_CACHE_PREFIX}${conversationId}`, snippet);
  } catch {
    // ignore storage quota / private mode errors
  }
  return snippet;
}

export function resolveConversationTitle(
  conversationId: string,
  title: string | null | undefined,
  fallback: string,
  cachedSnippet?: string | null,
): string {
  const snippet = cachedSnippet || getCachedPromptSnippet(conversationId);
  if (snippet) return snippet;
  return !isGenericTitle(title) ? title!.trim() : fallback;
}
