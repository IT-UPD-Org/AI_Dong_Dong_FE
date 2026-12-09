/**
 * Lightweight client-side in-flight request deduplication + short-TTL cache.
 *
 * Prevents duplicate API calls during SPA navigation (e.g. AppShell + HistoryPage
 * both requesting `/api/chats?page=1`, or ChatPage + DocumentsPage requesting `/api/files`)
 * and automatically invalidates on mutations, `chats:updated`, and session logout.
 */

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const DEFAULT_TTL_MS = 30_000;

const responseCache = new Map<string, CacheEntry<unknown>>();
const inFlightRequests = new Map<string, Promise<unknown>>();
let eventsBound = false;

function bindCacheEvents(): void {
  if (eventsBound || typeof window === "undefined") return;
  eventsBound = true;

  window.addEventListener("auth:unauthorized", () => {
    clearAllRequestCaches();
  });

  window.addEventListener("chats:updated", () => {
    invalidateCachePrefix("chats:");
  });
}

/**
 * Deduplicate concurrent requests for the same key and serve fresh cached results
 * within `ttlMs` to eliminate redundant API requests across SPA route transitions.
 */
export async function cachedRequest<T>(
  key: string,
  fetcher: () => Promise<T>,
  ttlMs: number = DEFAULT_TTL_MS,
): Promise<T> {
  bindCacheEvents();

  const now = Date.now();
  const cached = responseCache.get(key) as CacheEntry<T> | undefined;
  if (cached && cached.expiresAt > now) {
    return cached.value;
  }

  const existing = inFlightRequests.get(key) as Promise<T> | undefined;
  if (existing) {
    return existing;
  }

  const promise = fetcher()
    .then((result) => {
      if (ttlMs > 0) {
        responseCache.set(key, { value: result, expiresAt: Date.now() + ttlMs });
      }
      return result;
    })
    .finally(() => {
      inFlightRequests.delete(key);
    });

  inFlightRequests.set(key, promise);
  return promise;
}

export function invalidateCacheKey(key: string): void {
  responseCache.delete(key);
}

export function invalidateCachePrefix(prefix: string): void {
  for (const key of responseCache.keys()) {
    if (key.startsWith(prefix)) {
      responseCache.delete(key);
    }
  }
}

export function clearAllRequestCaches(): void {
  responseCache.clear();
  inFlightRequests.clear();
}
