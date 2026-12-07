import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Plus, ShieldAlert } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import {
  reportsApi,
  type EffectiveReportPermissions,
  type ReportAnalyticsOverview,
  type ReportCategory,
  type ReportCategoryId,
  type ReportCategoryMetric,
  type ReportDetail,
  type ReportStatus,
  type ReportSummary,
  type ReportUnitMetric,
} from "../api/reports.api";
import { ReportCategoryTabs } from "../components/reports/ReportCategoryTabs";
import { ReportCreateDialog } from "../components/reports/ReportCreateDialog";
import { ReportDetailDialog } from "../components/reports/ReportDetailDialog";
import { ReportFilters } from "../components/reports/ReportFilters";
import { ReportOverviewCards } from "../components/reports/ReportOverviewCards";
import { ReportTable } from "../components/reports/ReportTable";
import { useAuth } from "../contexts/AuthContext";

const PAGE_SIZE = 20;

export function ReportCenterPage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [permissions, setPermissions] = useState<EffectiveReportPermissions | null>(null);
  const [categories, setCategories] = useState<ReportCategory[]>([]);
  const [overview, setOverview] = useState<ReportAnalyticsOverview | null>(null);
  const [categoryMetrics, setCategoryMetrics] = useState<ReportCategoryMetric[]>([]);
  const [unitMetrics, setUnitMetrics] = useState<ReportUnitMetric[]>([]);
  const [reports, setReports] = useState<ReportSummary[]>([]);
  const [reportsTotal, setReportsTotal] = useState(0);

  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState<ReportStatus | "">("");
  const [periodFilter, setPeriodFilter] = useState("");
  const [unitFilter, setUnitFilter] = useState("");
  const [page, setPage] = useState(1);

  const [showCreate, setShowCreate] = useState(false);
  const [selectedDetail, setSelectedDetail] = useState<ReportDetail | null>(null);

  const isStudent = user?.role === "student";
  const requestedTab = params.get("tab") as ReportCategoryId | null;
  const activeCategoryId: ReportCategoryId =
    categories.find((c) => c.id === requestedTab && c.accessible)?.id ??
    categories.find((c) => c.accessible)?.id ??
    "student_affairs";
  const activeCategory = categories.find((c) => c.id === activeCategoryId) ?? null;

  const loadBootstrap = useCallback(async () => {
    if (isStudent) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [perms, cats, ov, byCat, byUnit] = await Promise.all([
        reportsApi.getMyPermissions(),
        reportsApi.listCategories(),
        reportsApi.getAnalyticsOverview(),
        reportsApi.getAnalyticsByCategory(),
        reportsApi.getAnalyticsByUnit(),
      ]);
      setPermissions(perms);
      setCategories(cats);
      setOverview(ov);
      setCategoryMetrics(byCat);
      setUnitMetrics(byUnit);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể tải Trung tâm Báo cáo.");
    } finally {
      setLoading(false);
    }
  }, [isStudent]);

  const loadReports = useCallback(async () => {
    if (isStudent || categories.length === 0) return;
    try {
      const res = await reportsApi.listReports({
        category_id: activeCategoryId,
        status: statusFilter,
        reporting_period: periodFilter || undefined,
        organizational_unit: unitFilter || undefined,
        q: q || undefined,
        page,
        limit: PAGE_SIZE,
      });
      setReports(res.items);
      setReportsTotal(res.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể tải danh sách báo cáo.");
    }
  }, [isStudent, categories.length, activeCategoryId, statusFilter, periodFilter, unitFilter, q, page]);

  useEffect(() => {
    void loadBootstrap();
  }, [loadBootstrap]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  if (isStudent) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-12">
        <div className="rounded-2xl border border-border bg-elevated p-6 text-center">
          <ShieldAlert className="mx-auto mb-3 text-amber-600 dark:text-amber-400" size={32} />
          <h1 className="text-xl font-semibold text-foreground">403 — Không có quyền truy cập Trung tâm Báo cáo</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Trung tâm Báo cáo &amp; Phân tích điều hành chỉ dành cho cán bộ, giảng viên và quản trị viên được phân quyền.
          </p>
        </div>
      </main>
    );
  }

  const canCreate = Boolean(
    permissions?.actions.includes("create") || permissions?.actions.includes("manage")
  );

  return (
    <main className="w-full min-w-0 px-4 py-6 sm:px-6 sm:py-8">
      <p className="font-mono text-xs uppercase tracking-[.18em] text-brand-text">UAI Operations &amp; Analytics</p>
      <div className="mt-2 mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-[-.05em] text-foreground">
            Trung tâm Báo cáo &amp; Phân tích điều hành
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            10 nhóm báo cáo nghiệp vụ, luồng phê duyệt chuẩn hóa và phân tích điều hành theo phạm vi phân quyền.
          </p>
        </div>
        {canCreate && activeCategory && activeCategory.accessible && (
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white hover:opacity-90 cursor-pointer"
          >
            <Plus size={15} /> Tạo báo cáo mới
          </button>
        )}
      </div>

      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="space-y-5 animate-pulse" aria-busy="true" aria-label="Đang tải Trung tâm Báo cáo">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-24 rounded-xl border border-border bg-elevated" />
            ))}
          </div>
          <div className="h-12 rounded-xl border border-border bg-elevated" />
          <div className="h-56 rounded-xl border border-border bg-elevated" />
        </div>
      ) : (
        <div className="space-y-5">
          <ReportCategoryTabs
            categories={categories}
            activeCategoryId={activeCategoryId}
            metrics={categoryMetrics}
            onSelect={(id) => {
              setParams({ tab: id }, { replace: true });
              setPage(1);
            }}
          />

          <ReportOverviewCards
            overview={overview}
            activeCategory={activeCategory}
            unitMetrics={unitMetrics}
          />

          <ReportFilters
            q={q}
            status={statusFilter}
            period={periodFilter}
            unit={unitFilter}
            onChangeQ={(v) => {
              setQ(v);
              setPage(1);
            }}
            onChangeStatus={(v) => {
              setStatusFilter(v);
              setPage(1);
            }}
            onChangePeriod={(v) => {
              setPeriodFilter(v);
              setPage(1);
            }}
            onChangeUnit={(v) => {
              setUnitFilter(v);
              setPage(1);
            }}
          />

          <ReportTable
            items={reports}
            total={reportsTotal}
            page={page}
            limit={PAGE_SIZE}
            permissions={permissions}
            currentUserId={user?.id ?? ""}
            onPageChange={setPage}
            onSelect={(id) => {
              void reportsApi.getReportDetail(id).then(setSelectedDetail).catch((err) => {
                setError(err instanceof Error ? err.message : "Không thể mở chi tiết báo cáo.");
              });
            }}
            onExport={(id, fmt) => {
              void reportsApi.exportReport(id, fmt).catch((err) => {
                setError(err instanceof Error ? err.message : "Xuất báo cáo thất bại.");
              });
            }}
            onDelete={(id) => {
              void reportsApi
                .deleteReport(id)
                .then(() => Promise.all([loadBootstrap(), loadReports()]))
                .catch((err) => {
                  setError(err instanceof Error ? err.message : "Xóa bản nháp thất bại.");
                });
            }}
          />
        </div>
      )}

      {showCreate && activeCategory && (
        <ReportCreateDialog
          category={activeCategory}
          defaultUnit={permissions?.organizational_unit ?? activeCategory.responsible_unit}
          onClose={() => setShowCreate(false)}
          onCreated={(created) => {
            setShowCreate(false);
            setSelectedDetail(created);
            void Promise.all([loadBootstrap(), loadReports()]);
          }}
        />
      )}

      {selectedDetail && (
        <ReportDetailDialog
          report={selectedDetail}
          permissions={permissions}
          currentUserId={user?.id ?? ""}
          onClose={() => setSelectedDetail(null)}
          onUpdated={(updated) => {
            setSelectedDetail(updated);
            void Promise.all([loadBootstrap(), loadReports()]);
          }}
        />
      )}
    </main>
  );
}
