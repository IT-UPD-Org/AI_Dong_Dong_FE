import { RotateCcw, Search } from "lucide-react";
import type { ReportStatus } from "../../api/reports.api";
import {
  getCategoriesBySection,
  SECTION_LABELS,
  type ActiveReportCategoryId,
  type NotificationPriority,
  type NotificationSectionId,
  type NotificationSortBy,
  type OrganizationalSectionId,
} from "./notificationConfig";

export interface NotificationFilterState {
  q: string;
  section: OrganizationalSectionId | "";
  category: ActiveReportCategoryId | "";
  dateRange: "" | "7d" | "30d" | "90d";
  priority: NotificationPriority | "";
  readStatus: "" | "unread" | "read";
  status: ReportStatus | "";
  sortBy: NotificationSortBy;
}

export const DEFAULT_NOTIFICATION_FILTERS: NotificationFilterState = {
  q: "",
  section: "",
  category: "",
  dateRange: "",
  priority: "",
  readStatus: "",
  status: "",
  sortBy: "newest",
};

interface Props {
  filters: NotificationFilterState;
  onChange: (next: NotificationFilterState) => void;
  lockedSection?: OrganizationalSectionId;
  lockedCategory?: ActiveReportCategoryId;
}

export function NotificationFilters({
  filters,
  onChange,
  lockedSection,
  lockedCategory,
}: Props) {
  const effectiveSection: NotificationSectionId =
    lockedSection || filters.section || "overview";
  const categoryOptions = getCategoriesBySection(effectiveSection);

  const hasActiveFilter = Boolean(
    filters.q ||
      (!lockedSection && filters.section) ||
      (!lockedCategory && filters.category) ||
      filters.dateRange ||
      filters.priority ||
      filters.readStatus ||
      filters.status ||
      filters.sortBy !== "newest",
  );

  const selectClass =
    "h-8 rounded-md border border-border bg-card px-2.5 text-xs text-foreground outline-none focus:border-brand cursor-pointer";

  return (
    <div className="space-y-2.5 rounded-xl border border-border bg-surface/40 p-3">
      <div className="flex flex-wrap items-center gap-2">
        {/* Search */}
        <div className="relative min-w-52 flex-1">
          <Search
            size={14}
            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <input
            type="text"
            aria-label="Tìm kiếm thông báo và báo cáo"
            value={filters.q}
            onChange={(e) => onChange({ ...filters, q: e.target.value })}
            placeholder="Tìm theo tiêu đề, tóm tắt, đơn vị phụ trách..."
            className="h-8 w-full rounded-md border border-border bg-card pl-8 pr-3 text-xs text-foreground outline-none focus:border-brand"
          />
        </div>

        {/* Section filter (only in Overview) */}
        {!lockedSection && (
          <select
            aria-label="Lọc theo phân mục"
            value={filters.section}
            onChange={(e) =>
              onChange({
                ...filters,
                section: e.target.value as OrganizationalSectionId | "",
                category: "",
              })
            }
            className={selectClass}
          >
            <option value="">Tất cả phân mục</option>
            {(Object.keys(SECTION_LABELS) as OrganizationalSectionId[]).map((sec) => (
              <option key={sec} value={sec}>
                {SECTION_LABELS[sec]}
              </option>
            ))}
          </select>
        )}

        {/* Category filter */}
        {!lockedCategory && (
          <select
            aria-label="Lọc theo danh mục báo cáo"
            value={filters.category}
            onChange={(e) =>
              onChange({
                ...filters,
                category: e.target.value as ActiveReportCategoryId | "",
              })
            }
            className={`${selectClass} max-w-[210px]`}
          >
            <option value="">Tất cả danh mục ({categoryOptions.length})</option>
            {categoryOptions.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        )}

        {/* Date range */}
        <select
          aria-label="Lọc theo thời gian"
          value={filters.dateRange}
          onChange={(e) =>
            onChange({
              ...filters,
              dateRange: e.target.value as "" | "7d" | "30d" | "90d",
            })
          }
          className={selectClass}
        >
          <option value="">Mọi thời điểm</option>
          <option value="7d">7 ngày gần nhất</option>
          <option value="30d">30 ngày gần nhất</option>
          <option value="90d">90 ngày gần nhất</option>
        </select>

        {/* Priority */}
        <select
          aria-label="Lọc theo mức ưu tiên"
          value={filters.priority}
          onChange={(e) =>
            onChange({
              ...filters,
              priority: e.target.value as NotificationPriority | "",
            })
          }
          className={selectClass}
        >
          <option value="">Mọi mức ưu tiên</option>
          <option value="high">Ưu tiên cao</option>
          <option value="medium">Cần xử lý</option>
          <option value="normal">Thông thường</option>
        </select>

        {/* Read/Unread */}
        <select
          aria-label="Lọc theo trạng thái đọc"
          value={filters.readStatus}
          onChange={(e) =>
            onChange({
              ...filters,
              readStatus: e.target.value as "" | "unread" | "read",
            })
          }
          className={selectClass}
        >
          <option value="">Tất cả trạng thái đọc</option>
          <option value="unread">Chưa đọc</option>
          <option value="read">Đã đọc</option>
        </select>

        {/* Workflow status */}
        <select
          aria-label="Lọc theo trạng thái duyệt"
          value={filters.status}
          onChange={(e) =>
            onChange({
              ...filters,
              status: e.target.value as ReportStatus | "",
            })
          }
          className={selectClass}
        >
          <option value="">Tất cả trạng thái duyệt</option>
          <option value="draft">Bản nháp</option>
          <option value="submitted">Đã gửi duyệt</option>
          <option value="under_review">Đang rà soát</option>
          <option value="revision_required">Yêu cầu chỉnh sửa</option>
          <option value="approved">Đã phê duyệt</option>
          <option value="published">Đã công bố</option>
          <option value="archived">Đã lưu trữ</option>
        </select>

        {/* Sort */}
        <select
          aria-label="Sắp xếp"
          value={filters.sortBy}
          onChange={(e) =>
            onChange({
              ...filters,
              sortBy: e.target.value as NotificationSortBy,
            })
          }
          className={selectClass}
        >
          <option value="newest">Mới nhất trước</option>
          <option value="oldest">Cũ nhất trước</option>
          <option value="priority">Ưu tiên cao nhất</option>
          <option value="deadline">Hạn / sự kiện gần nhất</option>
        </select>

        {hasActiveFilter && (
          <button
            type="button"
            onClick={() =>
              onChange({
                ...DEFAULT_NOTIFICATION_FILTERS,
                section: lockedSection ?? "",
                category: lockedCategory ?? "",
              })
            }
            className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-card px-2.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <RotateCcw size={12} aria-hidden="true" />
            Đặt lại
          </button>
        )}
      </div>
    </div>
  );
}
