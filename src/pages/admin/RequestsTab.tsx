import { useCallback, useState } from "react";
import { toast } from "sonner";
import {
  adminApi,
  type AdminAccountRequest,
  type AdminStorageRequest,
  type AdminTokenRequest,
  type RequestKind,
} from "../../api/admin.api";

type AnyRequest = AdminAccountRequest | AdminStorageRequest | AdminTokenRequest;
import type { RequestStatus } from "../../api/approval.api";
import type { PageResponse } from "../../api/pagination";
import { ListState, Pager, usePagedList } from "./shared";

const PAGE_SIZE = 20;
const STATUS_LABEL: Record<RequestStatus, string> = { pending: "Chờ duyệt", approved: "Đã duyệt", rejected: "Từ chối" };
const STATUS_STYLE: Record<RequestStatus, string> = {
  pending: "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
  approved: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300",
  rejected: "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300",
};
const KIND_LABEL: Record<RequestKind, string> = {
  account: "Cấp quyền truy cập",
  token: "Tăng token",
  storage: "Tăng dung lượng",
};

function AccountDetails({ request }: { request: AdminAccountRequest }) {
  const rows: [string, string | null][] = [
    ["Họ tên", request.full_name],
    ["Ngày sinh", request.date_of_birth],
    ["Vai trò", request.student_status === "student" ? "Sinh viên" : "Giảng viên"],
    ["Mã SV", request.student_id],
    ["Lớp", request.class_code],
    ["Ngành", request.major],
    ["Khoa", request.faculty],
    ["SĐT", request.phone_number],
  ];
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
      {rows
        .filter(([, value]) => value)
        .map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="min-w-0 break-words text-foreground">{value}</dd>
          </div>
        ))}
    </dl>
  );
}

function RequestList({ kind, status }: { kind: RequestKind; status: RequestStatus | null }) {
  const load = useCallback(
    (page: number): Promise<PageResponse<AnyRequest>> =>
      kind === "account"
        ? adminApi.getAccountRequests(status, page)
        : kind === "token"
          ? adminApi.getTokenRequests(status, page)
          : adminApi.getStorageRequests(status, page),
    [kind, status],
  );
  const list = usePagedList(load, PAGE_SIZE);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});

  async function review(request: AnyRequest, approve: boolean) {
    setBusyId(request.id);
    try {
      const note = notes[request.id];
      const updated: AnyRequest =
        kind === "account"
          ? await adminApi.reviewAccountRequest(request.id, approve, note)
          : kind === "token"
            ? await adminApi.reviewTokenRequest(request.id, approve, note)
            : await adminApi.reviewStorageRequest(request.id, approve, note);
      list.setItems((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      toast.success(approve ? `Đã duyệt yêu cầu của ${request.user_name}.` : `Đã từ chối yêu cầu của ${request.user_name}.`);
      // Reload so the list and page counts match the filter after the status change.
      void list.reload();
    } catch (err) {
      toast.error((err as Error).message);
      void list.reload();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <ListState loading={list.loading} error={list.error} empty={list.items.length === 0} emptyText="Không có yêu cầu nào.">
        <ul className="space-y-3">
          {list.items.map((request) => (
            <li key={request.id} className="rounded-2xl border border-border bg-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-foreground break-words">{request.user_name}</p>
                  <p className="text-sm text-muted-foreground break-all">{request.user_email}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span>{new Date(request.created_at).toLocaleString("vi-VN")}</span>
                  <span className={`rounded-full border px-2.5 py-0.5 font-semibold whitespace-nowrap ${STATUS_STYLE[request.status]}`}>
                    {STATUS_LABEL[request.status]}
                  </span>
                </div>
              </div>

              <div className="mt-3 space-y-2">
                {"max_credits" in request ? (
                  <p className="text-sm text-foreground">
                    Xin nâng giới hạn lên <strong>{request.max_credits.toLocaleString("vi-VN")} token</strong>
                  </p>
                ) : "storage_mb" in request ? (
                  <p className="text-sm text-foreground">
                    Xin <strong>{request.storage_mb} MB</strong>
                  </p>
                ) : (
                  <AccountDetails request={request} />
                )}
                <p className="whitespace-pre-wrap break-words rounded-xl bg-muted p-3 text-sm text-fg-secondary">{request.reason}</p>
                {request.admin_note && request.status !== "pending" && (
                  <p className="break-words text-xs text-muted-foreground">Ghi chú: {request.admin_note}</p>
                )}
              </div>

              {request.status === "pending" && (
                <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                  <input
                    value={notes[request.id] ?? ""}
                    onChange={(e) => setNotes((prev) => ({ ...prev, [request.id]: e.target.value }))}
                    placeholder="Ghi chú cho người dùng (tuỳ chọn)"
                    maxLength={1000}
                    className="min-h-10 w-full min-w-0 sm:flex-1 rounded-lg border border-border bg-field text-foreground placeholder:text-muted-foreground px-3 py-1.5 text-sm outline-none focus:border-brand-bright"
                  />
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busyId === request.id}
                      onClick={() => review(request, true)}
                      className="min-h-10 flex-1 sm:flex-none rounded-lg bg-brand px-4 py-1.5 text-sm font-semibold text-brand-foreground hover:bg-brand-hover disabled:opacity-50 cursor-pointer"
                    >
                      Duyệt
                    </button>
                    <button
                      type="button"
                      disabled={busyId === request.id}
                      onClick={() => review(request, false)}
                      className="min-h-10 flex-1 sm:flex-none rounded-lg border border-rose-200 dark:border-rose-800 px-4 py-1.5 text-sm font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-50 cursor-pointer"
                    >
                      Từ chối
                    </button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      </ListState>
      <Pager page={list.page} totalPages={list.totalPages} loading={list.loading} onChange={list.setPage} />
    </>
  );
}

export function RequestsTab() {
  const [kind, setKind] = useState<RequestKind>("account");
  const [status, setStatus] = useState<RequestStatus | null>("pending");

  return (
    <section className="min-w-0">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {(Object.keys(KIND_LABEL) as RequestKind[]).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setKind(k)}
            className={`min-h-10 rounded-full border px-3.5 py-1.5 text-sm font-medium cursor-pointer transition-colors ${
              kind === k
                ? "border-brand bg-brand-soft text-brand-text font-semibold"
                : "border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            {KIND_LABEL[k]}
          </button>
        ))}
        <select
          value={status ?? "all"}
          onChange={(e) => setStatus(e.target.value === "all" ? null : (e.target.value as RequestStatus))}
          className="ml-auto min-h-10 rounded-md border border-border bg-field text-foreground px-2.5 py-1 text-sm outline-none focus:border-brand-bright cursor-pointer"
          aria-label="Lọc theo trạng thái"
        >
          <option value="pending" className="bg-field text-foreground">Chờ duyệt</option>
          <option value="approved" className="bg-field text-foreground">Đã duyệt</option>
          <option value="rejected" className="bg-field text-foreground">Từ chối</option>
          <option value="all" className="bg-field text-foreground">Tất cả</option>
        </select>
      </div>
      {/* Keyed so changing the filter starts again from page 1. */}
      <RequestList key={`${kind}-${status}`} kind={kind} status={status} />
    </section>
  );
}
