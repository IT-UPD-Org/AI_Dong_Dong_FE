import {
  BarChart3,
  Bell,
  BookOpen,
  CalendarDays,
  Download,
  GraduationCap,
  Users,
} from "lucide-react";
import { Link } from "react-router-dom";
import type { AcademicAnalyticsTab, AnalyticsFilterState } from "./types";

interface AcademicAnalyticsHeaderProps {
  activeTab: AcademicAnalyticsTab;
  onTabChange: (tab: AcademicAnalyticsTab) => void;
  filters: AnalyticsFilterState;
  onFilterChange: (next: AnalyticsFilterState) => void;
  faculties: string[];
  canExport: boolean;
  onExportExcel: () => void;
}

const TABS: Array<{ id: AcademicAnalyticsTab; label: string; Icon: typeof BarChart3 }> = [
  { id: "analytics", label: "Phân tích tổng quan", Icon: BarChart3 },
  { id: "students", label: "Quản lý Sinh viên", Icon: Users },
  { id: "curriculum", label: "Quản lý CTĐT", Icon: BookOpen },
  { id: "evaluation", label: "Đánh giá học vụ", Icon: GraduationCap },
  { id: "notifications", label: "Thông báo", Icon: Bell },
];

export function AcademicAnalyticsHeader({
  activeTab,
  onTabChange,
  filters,
  onFilterChange,
  faculties,
  canExport,
  onExportExcel,
}: AcademicAnalyticsHeaderProps) {
  const selectClass =
    "h-8 rounded-md border border-border bg-card px-2.5 text-xs font-medium text-foreground outline-none focus:border-brand disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed";

  return (
    <header className="mb-5 space-y-3.5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-brand-text">
            Phân tích đào tạo · Academic Analytics &amp; Intelligence
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-[26px]">
            Phân tích đào tạo
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground sm:text-[13px]">
            Theo dõi, phân tích và đánh giá chất lượng đào tạo từ dữ liệu thực tế của hệ thống.
          </p>
        </div>

        {/* Right-side compact controls */}
        {activeTab === "analytics" && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Chọn khoa"
              value={filters.faculty}
              disabled={faculties.length === 0}
              onChange={(e) =>
                onFilterChange({
                  ...filters,
                  faculty: e.target.value,
                })
              }
              className={`${selectClass} max-w-[200px]`}
            >
              <option value="all">
                {faculties.length === 0 ? "Tất cả các khoa (chưa có dữ liệu)" : "Tất cả các khoa"}
              </option>
              {faculties.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={!canExport}
              onClick={onExportExcel}
              title={canExport ? "Xuất báo cáo Excel" : "Chưa có dữ liệu để xuất"}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-brand px-3 text-xs font-medium text-brand-foreground hover:opacity-90 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              <Download size={13} />
              Xuất báo cáo
            </button>
          </div>
        )}
      </div>

      {/* Unified view switcher */}
      <div className="border-b border-border">
        <div className="flex flex-wrap items-center gap-1">
          {TABS.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => onTabChange(id)}
              className={`-mb-px flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2 text-xs font-medium cursor-pointer ${
                activeTab === id
                  ? "border-brand text-brand-text font-semibold"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon size={14} className="shrink-0" />
              {label}
            </button>
          ))}
          <Link
            to="/admin/timetable"
            className="-mb-px ml-auto flex items-center gap-1.5 whitespace-nowrap border-b-2 border-transparent px-3 py-2 text-xs font-medium text-brand-text transition-colors hover:border-brand/50"
          >
            <CalendarDays size={14} className="shrink-0" aria-hidden="true" />
            <span>Quản lý Thời khóa biểu</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
