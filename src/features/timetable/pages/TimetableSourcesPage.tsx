import { useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  Copy,
  FileSpreadsheet,
  Lock,
  Search,
  X,
} from "lucide-react";
import { getCampusShortName } from "../constants/campus";
import { SOURCE_KIND_LABELS } from "../constants/timetable-status";
import { useTimetableOutlet } from "../components/layout/TimetableLayout";
import { RefreshingBadge, SyncStatusBadge } from "../components/shared/DataStatusBadge";
import { EmptyState } from "../components/shared/EmptyState";
import { EndpointUnavailable } from "../components/shared/EndpointUnavailable";
import { ErrorState } from "../components/shared/ErrorState";
import { LoadingState } from "../components/shared/LoadingState";
import { PermissionDenied } from "../components/shared/PermissionDenied";
import { useTimetableQuery } from "../hooks/useTimetableQuery";
import { TIMETABLE_API_ENDPOINTS } from "../services/timetableApi";
import { getTimetableApi } from "../services/timetableService";
import type {
  TimetableSource,
  TimetableSourceFileType,
  TimetableSyncStatus,
} from "../types/timetable.types";
import { formatViDateTime, truncateSha256 } from "../utils/timetable-format";

export function TimetableSourcesPage() {
  const { permissions, filters } = useTimetableOutlet();
  const [fileType, setFileType] = useState<"ALL" | TimetableSourceFileType>("ALL");
  const [status, setStatus] = useState<"ALL" | TimetableSyncStatus>("ALL");
  const [search, setSearch] = useState("");
  const [selectedSource, setSelectedSource] = useState<TimetableSource | null>(null);
  const [copiedHash, setCopiedHash] = useState<string | null>(null);

  const queryKey = JSON.stringify({
    campus: filters.campus,
    week: filters.week,
    fileType,
    status,
    search: search.trim(),
  });

  const sourcesQuery = useTimetableQuery(
    `sources:${queryKey}`,
    (signal) =>
      getTimetableApi().getSources(
        {
          campus: filters.campus,
          week: filters.week,
          file_type: fileType,
          status,
          q: search.trim() || undefined,
        },
        { signal },
      ),
    permissions.can_view_sources,
  );

  if (!permissions.can_view_sources || sourcesQuery.isPermissionDenied) {
    return (
      <PermissionDenied
        title="Yêu cầu quyền quản trị tài liệu nguồn"
        description="Chỉ tài khoản có quyền can_view_sources mới được phép xem danh sách tệp nguồn thời khóa biểu và báo cáo trích xuất."
      />
    );
  }

  const sources = sourcesQuery.data?.items ?? [];

  async function handleCopySha(hash: string) {
    try {
      await navigator.clipboard.writeText(hash);
      setCopiedHash(hash);
      setTimeout(() => setCopiedHash((cur) => (cur === hash ? null : cur)), 1800);
    } catch {
      // ignore clipboard denial in non-HTTPS contexts
    }
  }

  return (
    <div className="space-y-4">
      {/* Read-only notice + Filter bar */}
      <section className="space-y-3 rounded-xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-fg-secondary">
            <Lock size={12} className="text-brand-text" aria-hidden="true" />
            <span>Chế độ chỉ đọc (Audit) — Không chỉnh sửa trực tiếp tệp nguồn từ trình duyệt</span>
          </span>
          <RefreshingBadge visible={sourcesQuery.isRefreshing} />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search
              size={14}
              aria-hidden="true"
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tên tệp hoặc email nguồn gửi..."
              aria-label="Tìm tệp nguồn"
              className="min-h-9 w-full rounded-lg border border-border bg-field py-1.5 pl-8 pr-3 text-xs text-foreground outline-none placeholder:text-muted-foreground focus:border-brand"
            />
          </div>

          <select
            aria-label="Lọc theo định dạng tệp"
            value={fileType}
            onChange={(e) => setFileType(e.target.value as "ALL" | TimetableSourceFileType)}
            className="min-h-9 rounded-lg border border-border bg-field px-2.5 py-1.5 text-xs text-foreground outline-none cursor-pointer"
          >
            <option value="ALL">Mọi định dạng</option>
            <option value="XLS">XLS</option>
            <option value="XLSX">XLSX</option>
            <option value="PDF">PDF</option>
            <option value="ZIP">ZIP</option>
            <option value="RAR">RAR</option>
          </select>

          <select
            aria-label="Lọc theo trạng thái xử lý"
            value={status}
            onChange={(e) => setStatus(e.target.value as "ALL" | TimetableSyncStatus)}
            className="min-h-9 rounded-lg border border-border bg-field px-2.5 py-1.5 text-xs text-foreground outline-none cursor-pointer"
          >
            <option value="ALL">Mọi trạng thái</option>
            <option value="COMPLETED">Hoàn thành</option>
            <option value="COMPLETED_WITH_WARNINGS">Có cảnh báo</option>
            <option value="FAILED">Thất bại</option>
            <option value="SKIPPED_NO_CHANGE">Bỏ qua (không đổi)</option>
          </select>
        </div>
      </section>

      {/* Sources Table */}
      {sourcesQuery.isLoading ? (
        <LoadingState variant="list" />
      ) : sourcesQuery.isUnavailable ? (
        <EndpointUnavailable
          endpoint={TIMETABLE_API_ENDPOINTS.sources}
          onRetry={sourcesQuery.refetch}
        />
      ) : sourcesQuery.error ? (
        <ErrorState message={sourcesQuery.error} onRetry={sourcesQuery.refetch} />
      ) : sources.length === 0 ? (
        <EmptyState
          title="Không có tài liệu nguồn khớp bộ lọc"
          description="Thử chọn tuần khác hoặc xóa từ khóa tìm kiếm."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-surface/65 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <th className="px-3.5 py-2.5">Tệp nguồn</th>
                  <th className="px-3.5 py-2.5">Cơ sở / Tuần</th>
                  <th className="px-3.5 py-2.5">Nguồn gửi & Thời gian</th>
                  <th className="px-3.5 py-2.5">SHA-256</th>
                  <th className="px-3.5 py-2.5">Trạng thái</th>
                  <th className="px-3.5 py-2.5 text-right">Đã đọc / Bản ghi</th>
                  <th className="px-3.5 py-2.5 text-right">Lỗi / Cảnh báo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {sources.map((src) => (
                  <tr
                    key={src.source_id}
                    onClick={() => setSelectedSource(src)}
                    className="transition-colors hover:bg-hover cursor-pointer"
                  >
                    <td className="px-3.5 py-3 align-top">
                      <div className="flex items-start gap-2">
                        <FileSpreadsheet
                          size={15}
                          className="mt-0.5 shrink-0 text-brand-text"
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <p className="font-mono font-semibold text-foreground break-all">
                            {src.file_name}
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {SOURCE_KIND_LABELS[src.source_kind]} · {src.file_type}
                            {src.parent_archive ? ` · từ ${src.parent_archive}` : ""}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-3 align-top">
                      <p className="font-medium text-foreground">
                        {getCampusShortName(src.campus)}
                      </p>
                      <p className="font-mono text-[11px] text-muted-foreground">
                        Tuần {src.week} ({src.semester})
                      </p>
                    </td>
                    <td className="px-3.5 py-3 align-top">
                      <p className="text-fg-secondary">{src.sender}</p>
                      <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                        {formatViDateTime(src.uploaded_at)}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-3 align-top">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleCopySha(src.sha256);
                        }}
                        title={`Sao chép SHA-256: ${src.sha256}`}
                        className="inline-flex items-center gap-1 rounded border border-border-subtle bg-surface px-1.5 py-0.5 font-mono text-[11px] text-fg-secondary hover:border-brand/40 cursor-pointer"
                      >
                        <span>{truncateSha256(src.sha256, 8, 6)}</span>
                        {copiedHash === src.sha256 ? (
                          <Check size={11} className="text-brand-text" />
                        ) : (
                          <Copy size={11} className="opacity-65" />
                        )}
                      </button>
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-3 align-top">
                      <SyncStatusBadge status={src.status} />
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-3 text-right align-top font-mono">
                      <p className="text-foreground">
                        {src.rows_or_pages_read}{" "}
                        <span className="text-[10px] text-muted-foreground">
                          {src.read_unit === "ROWS"
                            ? "dòng"
                            : src.read_unit === "PAGES"
                              ? "trang"
                              : "tệp"}
                        </span>
                      </p>
                      <p className="text-[11px] text-brand-text font-semibold">
                        +{src.records_created} bản ghi
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-3 text-right align-top font-mono">
                      <span
                        className={
                          src.errors_count > 0
                            ? "font-bold text-rose-600 dark:text-rose-400"
                            : "text-muted-foreground"
                        }
                      >
                        {src.errors_count} lỗi
                      </span>
                      <span className="mx-1 text-border">/</span>
                      <span
                        className={
                          src.warnings_count > 0
                            ? "font-semibold text-amber-700 dark:text-amber-300"
                            : "text-muted-foreground"
                        }
                      >
                        {src.warnings_count} CB
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Source Detail Slide-over Sheet */}
      {selectedSource && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label={`Chi tiết tệp ${selectedSource.file_name}`}
        >
          <div
            className="fixed inset-0 bg-overlay backdrop-blur-[2px]"
            onClick={() => setSelectedSource(null)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-border bg-card shadow-2xl">
            <div className="flex items-start justify-between gap-2 border-b border-border bg-surface/65 px-5 py-4">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-muted-foreground">
                  {SOURCE_KIND_LABELS[selectedSource.source_kind]}
                </p>
                <h2 className="mt-0.5 break-all font-mono text-sm font-bold text-foreground">
                  {selectedSource.file_name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSource(null)}
                aria-label="Đóng chi tiết tệp nguồn"
                className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-hover hover:text-foreground cursor-pointer"
              >
                <X size={17} />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 text-xs">
              <div className="space-y-1.5 rounded-xl border border-border bg-surface/40 p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Trạng thái:</span>
                  <SyncStatusBadge status={selectedSource.status} />
                </div>
                <p className="text-fg-secondary">
                  Nguồn gửi: <strong className="text-foreground">{selectedSource.sender}</strong>
                </p>
                <p className="text-fg-secondary">
                  Thời gian nhận:{" "}
                  <strong className="font-mono text-foreground">
                    {formatViDateTime(selectedSource.uploaded_at)}
                  </strong>
                </p>
                <p className="break-all font-mono text-[11px] text-muted-foreground">
                  SHA-256: {selectedSource.sha256}
                </p>
              </div>

              <div className="space-y-2">
                <h3 className="font-semibold text-foreground">
                  Danh sách lỗi & cảnh báo ({selectedSource.issues?.length ?? 0})
                </h3>
                {!selectedSource.issues || selectedSource.issues.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border bg-surface/40 p-4 text-center text-muted-foreground">
                    Không ghi nhận lỗi hay cảnh báo nào trong quá trình đọc tệp này.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {selectedSource.issues.map((issue) => (
                      <div
                        key={issue.issue_id}
                        className={`rounded-xl border p-3 space-y-1.5 ${
                          issue.severity === "ERROR"
                            ? "border-rose-300/70 bg-rose-50/70 dark:border-rose-800/70 dark:bg-rose-950/30"
                            : "border-amber-300/70 bg-amber-50/70 dark:border-amber-800/70 dark:bg-amber-950/30"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold">
                            {issue.severity === "ERROR" ? (
                              <AlertCircle size={13} className="text-rose-600 dark:text-rose-400" />
                            ) : (
                              <AlertTriangle size={13} className="text-amber-700 dark:text-amber-300" />
                            )}
                            <span>{issue.code}</span>
                          </span>
                          {issue.row_or_page != null && (
                            <span className="rounded bg-card px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground border border-border-subtle">
                              Vị trí: {issue.row_or_page}
                            </span>
                          )}
                        </div>
                        <p className="text-foreground leading-relaxed">{issue.message}</p>
                        {issue.raw_snippet && (
                          <pre className="overflow-x-auto rounded bg-card/80 p-2 font-mono text-[10px] text-fg-secondary border border-border-subtle">
                            {issue.raw_snippet}
                          </pre>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
