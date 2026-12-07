import { Download, Eye, Trash2 } from "lucide-react";
import type { EffectiveReportPermissions, ReportSummary } from "../../api/reports.api";
import { DataOriginBadge, ReportStatusBadge } from "./ReportStatusBadge";

interface Props {
  items: ReportSummary[];
  total: number;
  page: number;
  limit: number;
  permissions: EffectiveReportPermissions | null;
  currentUserId: string;
  onPageChange: (nextPage: number) => void;
  onSelect: (id: string) => void;
  onExport: (id: string, format: "csv" | "json") => void;
  onDelete: (id: string) => void;
}

export function ReportTable({
  items,
  total,
  page,
  limit,
  permissions,
  currentUserId,
  onPageChange,
  onSelect,
  onExport,
  onDelete,
}: Props) {
  const canExport = Boolean(
    permissions?.actions.includes("export") || permissions?.actions.includes("manage")
  );
  const canManage = Boolean(permissions?.actions.includes("manage"));

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded-xl border border-border bg-elevated">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-border text-muted-foreground">
              <th className="p-3">Tiêu đề báo cáo</th>
              <th className="p-3">Kỳ</th>
              <th className="p-3">Đơn vị</th>
              <th className="p-3">Người lập</th>
              <th className="p-3">Nguồn</th>
              <th className="p-3">Trạng thái</th>
              <th className="p-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-sm text-muted-foreground">
                  Chưa có báo cáo nào trong mục này theo bộ lọc hiện tại.
                </td>
              </tr>
            ) : (
              items.map((item) => {
                const canDeleteDraft =
                  item.status === "draft" && (canManage || item.created_by === currentUserId);
                return (
                  <tr key={item.id} className="border-b border-border/50 hover:bg-background/40">
                    <td className="p-3 font-medium text-foreground max-w-xs">
                      <p className="truncate">{item.title}</p>
                      {item.summary && (
                        <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{item.summary}</p>
                      )}
                    </td>
                    <td className="p-3 font-mono text-muted-foreground whitespace-nowrap">
                      {item.reporting_period}
                    </td>
                    <td className="p-3 text-foreground whitespace-nowrap">{item.organizational_unit}</td>
                    <td className="p-3 text-muted-foreground whitespace-nowrap">{item.created_by_name}</td>
                    <td className="p-3 whitespace-nowrap">
                      <DataOriginBadge origin={item.data_origin} />
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <ReportStatusBadge status={item.status} />
                    </td>
                    <td className="p-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSelect(item.id)}
                          title="Xem chi tiết"
                          className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-foreground hover:border-brand cursor-pointer"
                        >
                          <Eye size={13} /> Chi tiết
                        </button>
                        {canExport && (
                          <button
                            type="button"
                            onClick={() => onExport(item.id, "csv")}
                            title="Xuất CSV"
                            className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-foreground hover:border-brand cursor-pointer"
                          >
                            <Download size={13} /> CSV
                          </button>
                        )}
                        {canDeleteDraft && (
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Xóa bản nháp "${item.title}"?`)) {
                                onDelete(item.id);
                              }
                            }}
                            title="Xóa bản nháp"
                            className="inline-flex items-center rounded-md border border-red-500/40 p-1 text-red-700 dark:text-red-300 cursor-pointer"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>Tổng số: {total} báo cáo</span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            className="rounded border border-border px-3 py-1 disabled:opacity-40 cursor-pointer"
          >
            Trước
          </button>
          <button
            type="button"
            disabled={page * limit >= total}
            onClick={() => onPageChange(page + 1)}
            className="rounded border border-border px-3 py-1 disabled:opacity-40 cursor-pointer"
          >
            Sau
          </button>
        </div>
      </div>
    </div>
  );
}
