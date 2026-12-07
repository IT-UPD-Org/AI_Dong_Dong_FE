import { useMemo, useState } from "react";
import { ArrowUpDown, Download, FileSpreadsheet, Search } from "lucide-react";
import { AnalyticsEmptyState } from "./AnalyticsEmptyState";
import type { GroupComparisonRow } from "./types";

interface AcademicDataTableProps {
  rows: GroupComparisonRow[];
  onExportCsv: (filtered: GroupComparisonRow[]) => void;
  onExportExcel: (filtered: GroupComparisonRow[]) => void;
}

type SortKey =
  | "dimension"
  | "label"
  | "totalStudents"
  | "uploadedCount"
  | "uploadRatePercent"
  | "completedCount"
  | "completionRatePercent";

const DIMENSION_LABEL: Record<GroupComparisonRow["dimension"], string> = {
  faculty: "Khoa",
  major: "Ngành",
  cohort: "Khóa",
};

const PAGE_SIZE = 8;

export function AcademicDataTable({
  rows,
  onExportCsv,
  onExportExcel,
}: AcademicDataTableProps) {
  const [search, setSearch] = useState("");
  const [dimensionFilter, setDimensionFilter] = useState<"all" | GroupComparisonRow["dimension"]>("all");
  const [sortKey, setSortKey] = useState<SortKey>("totalStudents");
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(1);

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = rows.filter((r) => {
      if (dimensionFilter !== "all" && r.dimension !== dimensionFilter) return false;
      if (!q) return true;
      return (
        r.label.toLowerCase().includes(q) ||
        DIMENSION_LABEL[r.dimension].toLowerCase().includes(q)
      );
    });

    return [...filtered].sort((a, b) => {
      const va = a[sortKey];
      const vb = b[sortKey];
      const cmp =
        typeof va === "string" && typeof vb === "string"
          ? va.localeCompare(vb, "vi")
          : Number(va) - Number(vb);
      return sortAsc ? cmp : -cmp;
    });
  }, [rows, search, dimensionFilter, sortKey, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filteredAndSorted.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortAsc(key === "label" || key === "dimension");
    }
    setPage(1);
  };

  const renderSortHeader = (key: SortKey, label: string, alignRight = false) => (
    <th
      className={`px-3 py-2 font-medium text-muted-foreground whitespace-nowrap ${
        alignRight ? "text-right" : "text-left"
      }`}
    >
      <button
        type="button"
        onClick={() => toggleSort(key)}
        className={`inline-flex items-center gap-1 hover:text-foreground cursor-pointer ${
          alignRight ? "flex-row-reverse" : ""
        }`}
      >
        <span>{label}</span>
        <ArrowUpDown
          size={11}
          className={sortKey === key ? "text-brand-text" : "opacity-45"}
        />
      </button>
    </th>
  );

  return (
    <section
      aria-label="Bảng dữ liệu tổng hợp theo khoa, ngành và khóa"
      className="rounded-lg border border-border bg-card"
    >
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">
            Bảng dữ liệu tổng hợp theo Khoa, Ngành &amp; Khóa
          </h2>
          <p className="text-[11px] text-muted-foreground">
            {rows.length === 0
              ? "Chưa có thông tin phân nhóm từ hệ thống"
              : `${filteredAndSorted.length} nhóm dữ liệu thực tế`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search
              size={13}
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <input
              type="text"
              value={search}
              disabled={rows.length === 0}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Tìm khoa, ngành, khóa..."
              className="h-8 w-44 rounded-md border border-border bg-background pl-8 pr-2.5 text-xs text-foreground outline-none focus:border-brand disabled:opacity-50 sm:w-52"
            />
          </div>

          <select
            aria-label="Lọc theo phân nhóm"
            value={dimensionFilter}
            disabled={rows.length === 0}
            onChange={(e) => {
              setDimensionFilter(e.target.value as "all" | GroupComparisonRow["dimension"]);
              setPage(1);
            }}
            className="h-8 rounded-md border border-border bg-background px-2 text-xs text-foreground outline-none focus:border-brand disabled:opacity-50 cursor-pointer"
          >
            <option value="all">Tất cả phân nhóm</option>
            <option value="faculty">Khoa</option>
            <option value="major">Ngành</option>
            <option value="cohort">Khóa</option>
          </select>

          <button
            type="button"
            disabled={filteredAndSorted.length === 0}
            onClick={() => onExportCsv(filteredAndSorted)}
            className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground hover:border-brand disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <Download size={12} /> CSV
          </button>

          <button
            type="button"
            disabled={filteredAndSorted.length === 0}
            onClick={() => onExportExcel(filteredAndSorted)}
            className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground hover:border-brand disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <FileSpreadsheet size={12} /> Excel
          </button>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="p-4">
          <AnalyticsEmptyState
            status="empty"
            compact
            title="Chưa có thông tin"
            description="Chưa có dữ liệu tổng hợp theo Khoa, Ngành hoặc Khóa trong hệ thống."
          />
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border bg-surface/50 text-[11px]">
                  {renderSortHeader("dimension", "Phân nhóm")}
                  {renderSortHeader("label", "Đơn vị")}
                  {renderSortHeader("totalStudents", "Tổng SV", true)}
                  {renderSortHeader("uploadedCount", "Đã tải bảng điểm", true)}
                  {renderSortHeader("uploadRatePercent", "Tỷ lệ tải", true)}
                  {renderSortHeader("completedCount", "Hoàn thành ĐG", true)}
                  {renderSortHeader("completionRatePercent", "Tỷ lệ hoàn thành", true)}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {pageRows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                      Không có dữ liệu phù hợp với từ khóa tìm kiếm.
                    </td>
                  </tr>
                ) : (
                  pageRows.map((row) => (
                    <tr key={row.id} className="hover:bg-hover/60">
                      <td className="px-3 py-2 whitespace-nowrap">
                        <span className="rounded bg-surface px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                          {DIMENSION_LABEL[row.dimension]}
                        </span>
                      </td>
                      <td className="px-3 py-2 font-medium text-foreground whitespace-nowrap">
                        {row.label}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-foreground tabular-nums">
                        {row.totalStudents.toLocaleString("vi-VN")}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-foreground tabular-nums">
                        {row.uploadedCount.toLocaleString("vi-VN")}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-foreground tabular-nums">
                        {row.uploadRatePercent.toFixed(1)}%
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-foreground tabular-nums">
                        {row.completedCount.toLocaleString("vi-VN")}
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-semibold text-brand-text tabular-nums">
                        {row.completionRatePercent.toFixed(1)}%
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-2.5 text-[11px] text-muted-foreground">
            <span>
              Hiển thị {pageRows.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–
              {(safePage - 1) * PAGE_SIZE + pageRows.length} trên {filteredAndSorted.length} mục
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-7 rounded border border-border px-2.5 text-foreground disabled:opacity-40 cursor-pointer"
              >
                Trước
              </button>
              <span className="px-1.5 font-mono tabular-nums">
                {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="h-7 rounded border border-border px-2.5 text-foreground disabled:opacity-40 cursor-pointer"
              >
                Sau
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
