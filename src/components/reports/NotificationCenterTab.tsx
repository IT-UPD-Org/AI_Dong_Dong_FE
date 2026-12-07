import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Bell,
  FileWarning,
  Plus,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import { ApiError } from "../../api/client";
import {
  reportsApi,
  type EffectiveReportPermissions,
  type ReportCategory,
  type ReportDetail,
  type ReportSummary,
} from "../../api/reports.api";
import { useAuth } from "../../contexts/AuthContext";
import { NotificationCard } from "./NotificationCard";
import { NotificationCategoryGrid } from "./NotificationCategoryGrid";
import {
  DEFAULT_NOTIFICATION_FILTERS,
  NotificationFilters,
  type NotificationFilterState,
} from "./NotificationFilters";
import { NotificationSubnav } from "./NotificationSubnav";
import {
  getCategoryDefinition,
  loadReadNotificationIds,
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_SUBNAV_ITEMS,
  normalizeReportToNotification,
  PRIORITY_META,
  saveReadNotificationIds,
  SECTION_LABELS,
  toReportCategoryFallback,
  TRAINING_INTELLIGENCE_PILLARS,
  type ActiveReportCategoryId,
  type NormalizedNotificationItem,
  type NotificationSectionId,
} from "./notificationConfig";
import { ReportCreateDialog } from "./ReportCreateDialog";
import { ReportDetailDialog } from "./ReportDetailDialog";

const PAGE_SIZE = 8;

export function NotificationCenterTab() {
  const { user, isAdmin } = useAuth();

  const [activeSection, setActiveSection] = useState<NotificationSectionId>("overview");
  const [selectedCategory, setSelectedCategory] = useState<ActiveReportCategoryId | null>(null);
  const [filters, setFilters] = useState<NotificationFilterState>(DEFAULT_NOTIFICATION_FILTERS);
  const [page, setPage] = useState(1);

  const [permissions, setPermissions] = useState<EffectiveReportPermissions | null>(null);
  const [backendCategories, setBackendCategories] = useState<ReportCategory[]>([]);
  const [reports, setReports] = useState<ReportSummary[]>([]);
  const [readIds, setReadIds] = useState<Set<string>>(() => loadReadNotificationIds());

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{
    message: string;
    status?: number;
  } | null>(null);

  const [selectedDetail, setSelectedDetail] = useState<ReportDetail | null>(null);
  const [detailLoadingId, setDetailLoadingId] = useState<string | null>(null);
  const [createCategory, setCreateCategory] = useState<ReportCategory | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [permsRes, catsRes, listRes] = await Promise.all([
        reportsApi.getMyPermissions(),
        reportsApi.listCategories(),
        reportsApi.listReports({ page: 1, limit: 100, sort_by: "updated_at", sort_dir: "desc" }),
      ]);
      setPermissions(permsRes);
      setBackendCategories(catsRes.filter((c) => c.id !== "executive_summary"));
      setReports(listRes.items);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 404) {
          setError({
            status: 404,
            message:
              "Máy chủ API hiện tại chưa cung cấp nhóm endpoint /api/reports/* (404 Not Found). Vui lòng triển khai backend nhánh mới nhất hoặc kết nối tới máy chủ hỗ trợ Trung tâm Thông báo.",
          });
        } else if (err.status === 403) {
          setError({
            status: 403,
            message: "Bạn chưa được cấp quyền xem dữ liệu thông báo và báo cáo điều hành.",
          });
        } else {
          setError({
            status: err.status,
            message: err.message || "Không thể tải danh sách thông báo và báo cáo.",
          });
        }
      } else {
        setError({
          message:
            err instanceof Error
              ? err.message
              : "Không thể kết nối máy chủ để tải dữ liệu thông báo.",
        });
      }
      setReports([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Normalize backend items into the unified Notification Center model (excluding executive_summary)
  const normalizedItems = useMemo<NormalizedNotificationItem[]>(() => {
    return reports
      .map((r) => normalizeReportToNotification(r, readIds))
      .filter((item): item is NormalizedNotificationItem => item !== null);
  }, [reports, readIds]);

  // Section & category counts for badges
  const sectionCounts = useMemo<Record<NotificationSectionId, number>>(() => {
    const counts: Record<NotificationSectionId, number> = {
      overview: normalizedItems.length,
      department: 0,
      faculty: 0,
      event: 0,
    };
    for (const item of normalizedItems) {
      counts[item.section] += 1;
    }
    return counts;
  }, [normalizedItems]);

  const categoryCounts = useMemo<Partial<Record<ActiveReportCategoryId, number>>>(() => {
    const counts: Partial<Record<ActiveReportCategoryId, number>> = {};
    for (const item of normalizedItems) {
      counts[item.category] = (counts[item.category] ?? 0) + 1;
    }
    return counts;
  }, [normalizedItems]);

  // Apply search, filters, and sorting
  const filteredItems = useMemo(() => {
    const now = Date.now();
    const query = filters.q.trim().toLowerCase();

    const matched = normalizedItems.filter((item) => {
      if (activeSection !== "overview" && item.section !== activeSection) return false;
      if (selectedCategory && item.category !== selectedCategory) return false;
      if (activeSection === "overview" && filters.section && item.section !== filters.section) {
        return false;
      }
      if (!selectedCategory && filters.category && item.category !== filters.category) {
        return false;
      }
      if (filters.priority && item.priority !== filters.priority) return false;
      if (filters.status && item.status !== filters.status) return false;
      if (filters.readStatus === "unread" && item.read_status) return false;
      if (filters.readStatus === "read" && !item.read_status) return false;

      if (filters.dateRange) {
        const days = filters.dateRange === "7d" ? 7 : filters.dateRange === "30d" ? 30 : 90;
        const itemTime = new Date(item.updated_at || item.created_at).getTime();
        if (!Number.isNaN(itemTime) && now - itemTime > days * 24 * 60 * 60 * 1000) {
          return false;
        }
      }

      if (query) {
        const haystack =
          `${item.title} ${item.excerpt} ${item.source_unit} ${item.created_by_name} ${item.reporting_period}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }

      return true;
    });

    return [...matched].sort((a, b) => {
      if (filters.sortBy === "oldest") {
        return (
          new Date(a.updated_at || a.created_at).getTime() -
          new Date(b.updated_at || b.created_at).getTime()
        );
      }
      if (filters.sortBy === "priority") {
        const diff = PRIORITY_META[b.priority].weight - PRIORITY_META[a.priority].weight;
        if (diff !== 0) return diff;
      }
      if (filters.sortBy === "deadline") {
        if (a.deadline && b.deadline) return a.deadline.localeCompare(b.deadline);
        if (a.deadline) return -1;
        if (b.deadline) return 1;
      }
      return (
        new Date(b.updated_at || b.created_at).getTime() -
        new Date(a.updated_at || a.created_at).getTime()
      );
    });
  }, [normalizedItems, activeSection, selectedCategory, filters]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedItems = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredItems.slice(start, start + PAGE_SIZE);
  }, [filteredItems, safePage]);

  const handleSelectSection = (section: NotificationSectionId) => {
    setActiveSection(section);
    setSelectedCategory(null);
    setFilters(DEFAULT_NOTIFICATION_FILTERS);
    setPage(1);
  };

  const handleSelectCategory = (categoryId: ActiveReportCategoryId) => {
    setSelectedCategory(categoryId);
    setFilters(DEFAULT_NOTIFICATION_FILTERS);
    setPage(1);
  };

  const handleToggleRead = (id: string) => {
    setReadIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      saveReadNotificationIds(next);
      return next;
    });
  };

  const markAsRead = (id: string) => {
    setReadIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      saveReadNotificationIds(next);
      return next;
    });
  };

  const handleOpenDetail = async (item: NormalizedNotificationItem) => {
    markAsRead(item.id);
    setDetailLoadingId(item.id);
    try {
      const detail = await reportsApi.getReportDetail(item.id);
      setSelectedDetail(detail);
    } catch {
      // Fallback to read-only summary data already retrieved from backend list
      setSelectedDetail({
        ...item.raw,
        assigned_to: null,
        report_data: {},
        ai_assisted_summary: null,
        workflow_history: [],
        reviewed_at: null,
        archived_at: null,
      });
    } finally {
      setDetailLoadingId(null);
    }
  };

  const resolveCategoryForCreate = (catId: ActiveReportCategoryId): ReportCategory => {
    const fromBackend = backendCategories.find((c) => c.id === catId);
    if (fromBackend) return fromBackend;
    return toReportCategoryFallback(getCategoryDefinition(catId));
  };

  const canCreate = Boolean(isAdmin || permissions?.actions.includes("create"));
  const activeSubnavMeta = NOTIFICATION_SUBNAV_ITEMS.find((s) => s.id === activeSection)!;
  const activeCategoryDef = selectedCategory ? getCategoryDefinition(selectedCategory) : null;

  const isFeedView = activeSection === "overview" || selectedCategory !== null;

  return (
    <section aria-label="Trung tâm Thông báo và Báo cáo" className="space-y-4">
      {/* Compact Header & Subordinate Subnav */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <NotificationSubnav
          activeSection={activeSection}
          onSelectSection={handleSelectSection}
          counts={sectionCounts}
        />

        <div className="flex items-center gap-2">
          {canCreate && (
            <button
              type="button"
              disabled={error?.status === 404}
              onClick={() => {
                const targetCatId =
                  selectedCategory ??
                  (activeSection === "faculty"
                    ? "training_analytics"
                    : activeSection === "event"
                      ? "upcoming_events"
                      : "student_affairs");
                setCreateCategory(resolveCategoryForCreate(targetCatId));
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-brand px-3 text-xs font-medium text-brand-foreground hover:opacity-90 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              <Plus size={13} aria-hidden="true" />
              Tạo báo cáo mới
            </button>
          )}
          <button
            type="button"
            onClick={() => void loadData()}
            aria-label="Làm mới danh sách thông báo"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-card px-2.5 text-xs font-medium text-foreground hover:border-brand cursor-pointer"
          >
            <RefreshCw size={12} className={loading ? "animate-spin" : ""} aria-hidden="true" />
            Làm mới
          </button>
        </div>
      </div>

      {/* Subnav context strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/70 bg-surface/40 px-3.5 py-2 text-xs text-muted-foreground">
        <div className="flex items-center gap-2">
          <Bell size={13} className="shrink-0 text-brand-text" aria-hidden="true" />
          <span>{activeSubnavMeta.description}</span>
        </div>
        <span className="font-mono text-[11px] text-foreground tabular-nums">
          {NOTIFICATION_CATEGORIES.length} danh mục chuẩn · {normalizedItems.length} bản ghi
        </span>
      </div>

      {/* Error / 404 / 403 Diagnostics (never fabricate fake records) */}
      {error && (
        <div
          role="alert"
          className={`flex flex-wrap items-start justify-between gap-3 rounded-xl border p-4 text-xs ${
            error.status === 403
              ? "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200"
              : "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300"
          }`}
        >
          <div className="flex items-start gap-2.5">
            {error.status === 403 ? (
              <ShieldAlert size={16} className="mt-0.5 shrink-0" />
            ) : (
              <AlertCircle size={16} className="mt-0.5 shrink-0" />
            )}
            <div className="space-y-1">
              <p className="font-semibold">
                {error.status === 404
                  ? "Chưa kết nối được API Thông báo / Báo cáo (404 Not Found)"
                  : error.status === 403
                    ? "Không có quyền truy cập"
                    : "Không thể tải dữ liệu thông báo"}
              </p>
              <p className="leading-relaxed opacity-90">{error.message}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-current/30 px-2.5 py-1 text-[11px] font-medium hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
          >
            <RefreshCw size={11} /> Thử lại
          </button>
        </div>
      )}

      {/* Section Category Cards View (Phòng Ban: 5 | Khoa Ngành: 2 | Sự Kiện: 2) */}
      {activeSection !== "overview" && !selectedCategory && (
        <NotificationCategoryGrid
          section={activeSection}
          categoryCounts={categoryCounts}
          onSelectCategory={handleSelectCategory}
        />
      )}

      {/* Category Drill-down Header */}
      {activeCategoryDef && activeSection !== "overview" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={() => {
                setSelectedCategory(null);
                setFilters(DEFAULT_NOTIFICATION_FILTERS);
                setPage(1);
              }}
              className="mt-0.5 inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1 text-xs font-medium text-foreground hover:border-brand cursor-pointer"
            >
              <ArrowLeft size={12} aria-hidden="true" />
              {SECTION_LABELS[activeSection]}
            </button>
            <div>
              <h2 className="text-sm font-semibold text-foreground">{activeCategoryDef.name}</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {activeCategoryDef.description} · Đơn vị phụ trách: {activeCategoryDef.responsibleUnit}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Preserve 6-pillar Training Intelligence depth when Training Analytics is active */}
      {selectedCategory === "training_analytics" && (
        <div className="rounded-xl border border-brand/25 bg-brand/5 p-4 space-y-3">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-brand-text">
              Training Intelligence · 6 Trụ cột Phân tích Đào tạo
            </p>
            <h3 className="mt-0.5 text-sm font-semibold text-foreground">
              Khung chỉ số phân tích chuyên sâu chất lượng đào tạo
            </h3>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {TRAINING_INTELLIGENCE_PILLARS.map((pillar) => {
              const PillarIcon = pillar.Icon;
              return (
                <div
                  key={pillar.id}
                  className="rounded-lg border border-border/80 bg-card/90 p-3 space-y-1"
                >
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    <PillarIcon size={13} className="shrink-0 text-brand-text" aria-hidden="true" />
                    <span>{pillar.title}</span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-muted-foreground">
                    {pillar.detail}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Feed View (Overview OR drilled-in Category) */}
      {isFeedView && (
        <div className="space-y-4">
          <NotificationFilters
            filters={filters}
            onChange={(next) => {
              setFilters(next);
              setPage(1);
            }}
            lockedSection={activeSection !== "overview" ? activeSection : undefined}
            lockedCategory={selectedCategory ?? undefined}
          />

          {loading ? (
            <div
              aria-busy="true"
              aria-label="Đang tải danh sách thông báo"
              className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4 animate-pulse"
            >
              {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                <div
                  key={i}
                  className="flex h-56 flex-col justify-between rounded-xl border border-border bg-card p-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex gap-2">
                      <div className="h-4 w-16 rounded bg-muted" />
                      <div className="h-4 w-24 rounded bg-muted" />
                    </div>
                    <div className="h-4 w-4/5 rounded bg-muted" />
                    <div className="h-3 w-full rounded bg-muted" />
                    <div className="h-3 w-3/4 rounded bg-muted" />
                  </div>
                  <div className="h-6 w-full rounded bg-muted/70" />
                </div>
              ))}
            </div>
          ) : paginatedItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-card/60 px-6 py-10 text-center">
              <FileWarning className="mx-auto mb-2.5 text-muted-foreground" size={26} />
              <p className="text-sm font-medium text-foreground">
                {error
                  ? "Không có dữ liệu hiển thị do lỗi kết nối API"
                  : "Chưa có thông báo hoặc báo cáo phù hợp"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {error
                  ? "Hệ thống giữ trạng thái minh bạch và không tự tạo dữ liệu giả khi API chưa sẵn sàng."
                  : "Thử thay đổi bộ lọc tìm kiếm hoặc tạo một bản nháp báo cáo mới."}
              </p>
            </div>
          ) : (
            <>
              {/* 4 cards per row on desktop, 2 on tablet, 1 on mobile */}
              <div
                data-testid="notification-card-grid"
                className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4"
              >
                {paginatedItems.map((item) => (
                  <div
                    key={item.id}
                    className={detailLoadingId === item.id ? "opacity-70 transition-opacity" : ""}
                  >
                    <NotificationCard
                      item={item}
                      onOpenDetail={(n) => void handleOpenDetail(n)}
                      onToggleRead={handleToggleRead}
                    />
                  </div>
                ))}
              </div>

              {/* Pagination */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3 text-xs text-muted-foreground">
                <span>
                  Hiển thị{" "}
                  <strong className="text-foreground tabular-nums">
                    {(safePage - 1) * PAGE_SIZE + 1}–
                    {Math.min(safePage * PAGE_SIZE, filteredItems.length)}
                  </strong>{" "}
                  trên tổng <strong className="text-foreground tabular-nums">{filteredItems.length}</strong>{" "}
                  thông báo
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="h-7 rounded-md border border-border bg-card px-2.5 text-foreground hover:border-brand disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    Trước
                  </button>
                  <span className="px-2 font-mono text-[11px] tabular-nums">
                    Trang {safePage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="h-7 rounded-md border border-border bg-card px-2.5 text-foreground hover:border-brand disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    Sau
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Detail Dialog */}
      {selectedDetail && (
        <ReportDetailDialog
          report={selectedDetail}
          permissions={permissions}
          currentUserId={user?.id ?? ""}
          onClose={() => setSelectedDetail(null)}
          onUpdated={(updated) => {
            setSelectedDetail(updated);
            setReports((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
          }}
        />
      )}

      {/* Create Dialog */}
      {createCategory && (
        <ReportCreateDialog
          category={createCategory}
          defaultUnit={permissions?.organizational_unit || createCategory.responsible_unit}
          onClose={() => setCreateCategory(null)}
          onCreated={(created) => {
            setCreateCategory(null);
            setReports((prev) => [created, ...prev]);
            setSelectedDetail(created);
          }}
        />
      )}
    </section>
  );
}
