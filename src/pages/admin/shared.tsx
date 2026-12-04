import { useCallback, useEffect, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { adminApi } from "../../api/admin.api";
import type { User } from "../../api/types";

export { usePagedList } from "../../hooks/usePagedList";

export type UserLookupStatus = "idle" | "loading" | "missing" | "error";

/** Resolve a single admin user by ID (used when filtering UsersTab / ChatsTab by `user_id`). */
export function useAdminUserLookup(userId: string | null) {
  const [state, setState] = useState<{
    id: string | null;
    user: User | null;
    status: UserLookupStatus;
  }>({ id: null, user: null, status: "idle" });

  useEffect(() => {
    if (!userId) {
      setState({ id: null, user: null, status: "idle" });
      return;
    }
    let current = true;
    setState({ id: userId, user: null, status: "loading" });
    adminApi
      .getUsers(1, userId)
      .then((found) => {
        if (!current) return;
        const user = found.items[0] ?? null;
        setState({ id: userId, user, status: user ? "idle" : "missing" });
      })
      .catch(() => {
        if (current) setState({ id: userId, user: null, status: "error" });
      });
    return () => {
      current = false;
    };
  }, [userId]);

  const setUser = useCallback((updater: (prev: User | null) => User | null) => {
    setState((prev) => ({ ...prev, user: updater(prev.user) }));
  }, []);

  const matches = state.id === userId;
  return {
    user: matches ? state.user : null,
    status: !userId ? ("idle" as const) : matches ? state.status : ("loading" as const),
    setUser,
  };
}

/** Link to an admin tab, optionally about one user (`user_id` means "this user" on the users and chats tabs). */
export function adminTabUrl(tab: string, userId?: string | null): string {
  const query = new URLSearchParams({ tab });
  if (userId) query.set("user_id", userId);
  return `/admin?${query}`;
}

export function Pager({
  page,
  totalPages,
  loading = false,
  onChange,
}: {
  page: number;
  totalPages: number | null;
  loading?: boolean;
  onChange: (page: number) => void;
}) {
  return (
    <div className="mt-4 flex flex-wrap items-center justify-end gap-2 text-sm">
      <button
        type="button"
        onClick={() => onChange(page - 1)}
        disabled={loading || page <= 1}
        className="flex min-h-10 items-center gap-1 rounded-lg border border-border px-3.5 py-1.5 text-foreground hover:bg-hover disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
      >
        <ChevronLeft size={15} /> Trước
      </button>
      <span className="px-2 text-muted-foreground" aria-live="polite">Trang {page}/{loading ? "—" : (totalPages ?? "—")}</span>
      <button
        type="button"
        onClick={() => onChange(page + 1)}
        disabled={loading || totalPages === null || page >= totalPages}
        className="flex min-h-10 items-center gap-1 rounded-lg border border-border px-3.5 py-1.5 text-foreground hover:bg-hover disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
      >
        Sau <ChevronRight size={15} />
      </button>
    </div>
  );
}

export function ListState({
  loading,
  error,
  empty,
  emptyText,
  children,
}: {
  loading: boolean;
  error: string;
  empty: boolean;
  emptyText: string;
  children: ReactNode;
}) {
  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="animate-spin text-brand-text" size={26} />
      </div>
    );
  }
  if (error) {
    return <p className="rounded-xl border border-rose-200 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/40 p-4 text-sm text-rose-700 dark:text-rose-300">{error}</p>;
  }
  if (empty) {
    return <p className="py-12 text-center text-sm text-muted-foreground">{emptyText}</p>;
  }
  return <>{children}</>;
}

export const inputClass =
  "w-full rounded-lg border border-border bg-field px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-brand-bright focus:ring-1 focus:ring-brand-bright";

export const primaryButtonClass =
  "inline-flex min-h-10 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-foreground px-4 py-2 text-sm font-semibold text-background hover:bg-brand hover:text-brand-foreground disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed";

export const secondaryButtonClass =
  "inline-flex min-h-10 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium text-foreground hover:bg-hover cursor-pointer";

export function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${parseFloat((bytes / 1024 ** i).toFixed(1))} ${units[i]}`;
}
