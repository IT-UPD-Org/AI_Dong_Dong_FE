import { FormEvent, useCallback, useRef, useState } from "react";
import { Download, Loader2, Search, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";

import {
  AUTO_APPROVE_PAGE_SIZE,
  autoApproveApi,
  type AutoApproveImportResult,
} from "../../api/autoApprove.api";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../components/ui/table";
import { ListState, Pager, inputClass, primaryButtonClass, secondaryButtonClass, usePagedList } from "./shared";

const RESULT_LABELS: { key: keyof AutoApproveImportResult; label: string }[] = [
  { key: "approved_now", label: "Đã duyệt ngay (tài khoản đang chờ)" },
  { key: "added", label: "Thêm vào danh sách (duyệt khi đăng nhập lần đầu)" },
  { key: "already_listed", label: "Đã có trong danh sách" },
  { key: "already_active", label: "Tài khoản đã hoạt động" },
  { key: "disabled", label: "Tài khoản bị khóa (bỏ qua)" },
  { key: "invalid", label: "Không phải email (bỏ qua)" },
];

/** Header plus example rows; the backend skips the `email` header and reads one email per line. */
const CSV_TEMPLATE = "email\nsinhvien.123456@pduni.edu.vn\ngiangvien@phuongdong.edu.vn\n";

function downloadCsvTemplate() {
  // BOM so Excel opens the file as UTF-8.
  const blob = new Blob(["\ufeff", CSV_TEMPLATE], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "auto-approve-template.csv";
  link.click();
  URL.revokeObjectURL(url);
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString("vi-VN");
}

function ImportSummary({ result }: { result: AutoApproveImportResult }) {
  return (
    <div className="mt-4 space-y-2 rounded-xl border border-border bg-card p-4 text-sm">
      {RESULT_LABELS.filter(({ key }) => result[key].length > 0).map(({ key, label }) => (
        <details key={key}>
          <summary className="cursor-pointer text-foreground">
            {label}: <strong>{result[key].length}</strong>
          </summary>
          <p className="mt-1 break-all text-xs text-muted-foreground">{result[key].join(", ")}</p>
        </details>
      ))}
    </div>
  );
}

/** Pre-approve accounts by email: import a CSV or type emails; each email activates its account once. */
export function AutoApproveTab() {
  const fileInput = useRef<HTMLInputElement>(null);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<AutoApproveImportResult | null>(null);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [removingId, setRemovingId] = useState<string | null>(null);

  const loadPage = useCallback((page: number) => autoApproveApi.list(page, query), [query]);
  const { page, setPage, items, setItems, loading, error, reload, total, totalPages } = usePagedList(
    loadPage,
    AUTO_APPROVE_PAGE_SIZE,
    query,
  );

  async function runImport(action: () => Promise<AutoApproveImportResult>) {
    setBusy(true);
    try {
      const res = await action();
      setResult(res);
      toast.success(`Đã duyệt ${res.approved_now.length}, thêm ${res.added.length} email vào danh sách.`);
      reload();
    } catch (err) {
      toast.error((err as Error).message || "Không thể nhập danh sách email.");
    } finally {
      setBusy(false);
    }
  }

  function handleFile(file: File | undefined) {
    if (!file) return;
    void runImport(() => autoApproveApi.importCsv(file));
    if (fileInput.current) fileInput.current.value = "";
  }

  function handleTyped(e: FormEvent) {
    e.preventDefault();
    const emails = typed.split(/[\s,;]+/).filter(Boolean);
    if (emails.length === 0) return;
    void runImport(() => autoApproveApi.addEmails(emails)).then(() => setTyped(""));
  }

  async function handleRemove(id: string) {
    setRemovingId(id);
    try {
      await autoApproveApi.remove(id);
      setItems((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      toast.error((err as Error).message || "Không thể xóa email.");
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <section>
        <h2 className="text-lg font-semibold text-foreground">Tự động duyệt tài khoản</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Tài khoản đang chờ duyệt sẽ được kích hoạt ngay; email chưa có tài khoản sẽ được kích hoạt ở lần đăng nhập
          đầu tiên. Mỗi email chỉ dùng một lần và không mở khóa tài khoản bị vô hiệu hóa.
        </p>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-start">
          <input
            ref={fileInput}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          <button
            type="button"
            className={primaryButtonClass}
            disabled={busy}
            onClick={() => fileInput.current?.click()}
          >
            {busy ? <Loader2 className="animate-spin" size={16} /> : <Upload size={16} />}
            Nhập file CSV
          </button>
          <form onSubmit={handleTyped} className="flex flex-1 flex-col gap-2 sm:flex-row">
            <textarea
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder="Hoặc dán email, cách nhau bằng dấu phẩy hoặc xuống dòng"
              rows={2}
              className={inputClass}
            />
            <button type="submit" className={secondaryButtonClass} disabled={busy || !typed.trim()}>
              Thêm
            </button>
          </form>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          CSV: mỗi dòng một email (UTF-8, tối đa 1 MB).{" "}
          <button
            type="button"
            onClick={downloadCsvTemplate}
            className="inline-flex items-center gap-1 font-semibold text-brand-text hover:underline cursor-pointer"
          >
            <Download size={13} />
            Tải file CSV mẫu
          </button>
        </p>
        {result && <ImportSummary result={result} />}
      </section>

      <section>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="font-semibold text-foreground">
            Email chờ đăng nhập{total !== null && <span className="text-muted-foreground"> ({total})</span>}
          </h3>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setQuery(search.trim());
            }}
            className="flex gap-2"
          >
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm email"
              className={inputClass}
            />
            <button type="submit" className={secondaryButtonClass} aria-label="Tìm">
              <Search size={16} />
            </button>
          </form>
        </div>
        <div className="mt-3">
          <ListState loading={loading} error={error} empty={items.length === 0} emptyText="Chưa có email nào.">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Email</TableHead>
                  <TableHead>Người thêm</TableHead>
                  <TableHead>Thời gian thêm</TableHead>
                  <TableHead className="w-12" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="break-all">{item.email}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{item.added_by}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{formatDate(item.added_at)}</TableCell>
                    <TableCell>
                      <button
                        type="button"
                        onClick={() => handleRemove(item.id)}
                        disabled={removingId === item.id}
                        aria-label={`Xóa ${item.email}`}
                        className="rounded-lg p-2 text-muted-foreground hover:bg-hover hover:text-rose-600 cursor-pointer disabled:opacity-50"
                      >
                        {removingId === item.id ? <Loader2 className="animate-spin" size={16} /> : <Trash2 size={16} />}
                      </button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ListState>
          <Pager page={page} totalPages={totalPages} loading={loading} onChange={setPage} />
        </div>
      </section>
    </div>
  );
}
