import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { adminApi } from "../../api/admin.api";
import { useDeleteChat } from "../../lib/deleteChat";
import { formatSnowflakeDate } from "../../lib/snowflake";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../components/ui/table";
import { ListState, Pager, adminTabUrl, usePagedList } from "./shared";

// Matches the fixed page size of GET /admin/chats on the backend.
const CHATS_PAGE_SIZE = 10;

const STATUS_LABEL = { none: "Nhàn rỗi", pending: "Đang chờ", in_progress: "Đang chạy" } as const;

export function ChatsTab() {
  // `user_id` in the URL filters the list to one user, so the view can be linked from the Users tab.
  const [params, setParams] = useSearchParams();
  const userId = params.get("user_id");
  const load = useCallback((page: number) => adminApi.getAllChats(page, userId), [userId]);
  const list = usePagedList(load, CHATS_PAGE_SIZE, userId);
  // Only runs after the server confirmed the delete, so the row stays until then. Reload the current page
  // (keeping the user filter); if that was the last row of a later page, step back to the previous page instead.
  const { requestDelete, dialog: deleteDialog } = useDeleteChat(() => {
    toast.success("Đã xoá cuộc trò chuyện.");
    if (list.page > 1 && list.items.length <= 1) list.setPage(list.page - 1);
    else list.reload();
  });
  // Look the filtered user up directly so the name is right even when they have no chats.
  const [filterUser, setFilterUser] = useState<{ id: string; name: string | null } | null>(null);
  useEffect(() => {
    if (!userId) return;
    let current = true;
    adminApi
      .getUsers(1, userId)
      .then((found) => current && setFilterUser({ id: userId, name: found.items[0]?.display_name ?? null }))
      .catch(() => current && setFilterUser({ id: userId, name: null }));
    return () => {
      current = false;
    };
  }, [userId]);
  const loaded = filterUser?.id === userId;
  const filterName = !loaded ? "…" : (filterUser.name ?? "Người dùng đã xoá");

  return (
    <section className="min-w-0">
      <p className="mb-4 text-sm text-muted-foreground">Cuộc trò chuyện của mọi người dùng.</p>
      {userId && (
        <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
          <span className="inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-full border border-border bg-brand-soft py-1 pl-3 pr-1.5 text-brand-text">
            <span>
              Đang lọc theo người dùng: <strong className="font-semibold break-words">{filterName}</strong>
            </span>
            <button
              type="button"
              aria-label="Xoá bộ lọc người dùng"
              onClick={() => setParams({ tab: "chats" }, { replace: true })}
              className="flex size-7 cursor-pointer items-center justify-center rounded-full hover:bg-hover"
            >
              <X size={14} />
            </button>
          </span>
        </div>
      )}
      <ListState
        loading={list.loading}
        error={list.error}
        empty={list.items.length === 0}
        emptyText={userId ? "Người dùng này chưa có cuộc trò chuyện nào." : "Chưa có cuộc trò chuyện nào."}
      >
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <Table className="min-w-[720px]">
            <TableHeader>
              <TableRow>
                <TableHead className="px-3 sm:px-4">Tiêu đề</TableHead>
                <TableHead className="px-3">Người dùng</TableHead>
                <TableHead className="px-3">Tạo lúc</TableHead>
                <TableHead className="px-3">Agent</TableHead>
                <TableHead className="px-3">Trạng thái</TableHead>
                <TableHead className="px-3 sm:px-4" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.items.map((chat) => (
                <TableRow key={chat.id}>
                  <TableCell className="max-w-80 truncate px-3 sm:px-4 font-medium text-foreground">{chat.title}</TableCell>
                  <TableCell className="px-3">
                    {chat.userName ? (
                      <Link
                        to={adminTabUrl("users", chat.userId)}
                        className="text-foreground underline-offset-2 hover:text-brand-text hover:underline"
                      >
                        {chat.userName}
                      </Link>
                    ) : (
                      <span className="text-muted-foreground">Người dùng đã xoá</span>
                    )}
                  </TableCell>
                  <TableCell className="px-3 text-muted-foreground">{formatSnowflakeDate(chat.id) ?? "—"}</TableCell>
                  <TableCell className="px-3 text-foreground">{STATUS_LABEL[chat.asyncStatus ?? "none"]}</TableCell>
                  <TableCell className="px-3">
                    {chat.disabled ? (
                      <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">Bị khoá</span>
                    ) : (
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">Bình thường</span>
                    )}
                  </TableCell>
                  <TableCell className="px-3 sm:px-4 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Link
                        to={`/c/${chat.id}`}
                        className="inline-flex min-h-9 items-center gap-1 px-2 text-xs font-medium text-brand-text hover:underline"
                      >
                        Xem <ArrowRight size={13} />
                      </Link>
                      <button
                        type="button"
                        title="Xoá cuộc trò chuyện"
                        aria-label={`Xoá cuộc trò chuyện ${chat.title}`}
                        onClick={() => requestDelete(chat.id, chat.title)}
                        className="inline-flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListState>
      <Pager page={list.page} totalPages={list.totalPages} loading={list.loading} onChange={list.setPage} />
      {deleteDialog}
    </section>
  );
}
