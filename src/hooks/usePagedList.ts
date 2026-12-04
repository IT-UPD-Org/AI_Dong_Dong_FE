import { useCallback, useEffect, useRef, useState } from "react";
import type { PageResponse } from "../api/pagination";

/** Load one page and its server-filtered total; stale requests cannot replace newer results. */
export function usePagedList<T>(
  load: (page: number) => Promise<PageResponse<T>>,
  pageSize: number,
  resetKey?: string | null,
  enabled = true,
) {
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState<number | null>(null);
  // Reset counts alongside the page so another filter's total is never displayed.
  const [seenKey, setSeenKey] = useState(resetKey);
  if (seenKey !== resetKey) {
    setSeenKey(resetKey);
    setPage(1);
    setTotal(null);
  }
  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState("");

  // Only the newest request may write results, so a slow older response can't overwrite a newer one.
  const latest = useRef(0);

  const reload = useCallback(async () => {
    if (!enabled) {
      setItems([]);
      setTotal(null);
      setLoading(false);
      return;
    }
    const request = ++latest.current;
    setLoading(true);
    try {
      const result = await load(page);
      if (request !== latest.current) return;
      const lastPage = Math.max(1, Math.ceil(result.total / pageSize));
      setTotal(result.total);
      setError("");
      if (page > lastPage) {
        setPage(lastPage);
        return;
      }
      setItems(result.items);
    } catch (err) {
      if (request !== latest.current) return;
      setError((err as Error).message);
      setItems([]);
      setTotal(null);
    } finally {
      if (request === latest.current) setLoading(false);
    }
  }, [enabled, load, page, pageSize]);

  useEffect(() => {
    void reload();
    return () => {
      latest.current++;
    };
  }, [reload]);

  return {
    page,
    setPage,
    items,
    setItems,
    loading,
    error,
    reload,
    total,
    totalPages: total === null ? null : Math.max(1, Math.ceil(total / pageSize)),
  };
}
