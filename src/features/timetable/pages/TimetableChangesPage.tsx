import { useState } from "react";
import { ArrowRight, ExternalLink, GitCompareArrows } from "lucide-react";
import { Link } from "react-router-dom";
import { getCampusShortName } from "../constants/campus";
import { CHANGED_FIELD_LABELS } from "../constants/timetable-status";
import { useTimetableOutlet } from "../components/layout/TimetableLayout";
import {
  ChangeTypeBadge,
  EntryTypeBadge,
  RefreshingBadge,
} from "../components/shared/DataStatusBadge";
import { EmptyState } from "../components/shared/EmptyState";
import { EndpointUnavailable } from "../components/shared/EndpointUnavailable";
import { ErrorState } from "../components/shared/ErrorState";
import { LoadingState } from "../components/shared/LoadingState";
import { PermissionDenied } from "../components/shared/PermissionDenied";
import { useTimetableQuery } from "../hooks/useTimetableQuery";
import { TIMETABLE_API_ENDPOINTS } from "../services/timetableApi";
import { getTimetableApi } from "../services/timetableService";
import type {
  TimetableChangedField,
  TimetableChangeType,
  TimetableEntry,
  TimetableEntryType,
} from "../types/timetable.types";
import { buildTimetableDeepLink } from "../utils/timetable-filter";
import {
  formatDayOfWeek,
  formatOfficialTimeRange,
  formatPeriodRange,
  formatViDate,
  formatViDateTime,
} from "../utils/timetable-format";

function EntryDiffBox({
  label,
  entry,
  changedFields,
  tone,
}: {
  label: string;
  entry: TimetableEntry | null;
  changedFields: readonly TimetableChangedField[];
  tone: "before" | "after";
}) {
  if (!entry) {
    return (
      <div className="rounded-lg border border-dashed border-border bg-surface/40 p-3 text-xs text-muted-foreground">
        <p className="font-semibold uppercase tracking-wide text-[10px]">{label}</p>
        <p className="mt-1 italic">Không tồn tại trong phiên bản này</p>
      </div>
    );
  }

  const roomChanged = changedFields.includes("room");
  const timeChanged =
    changedFields.includes("start_time") ||
    changedFields.includes("end_time") ||
    changedFields.includes("start_period") ||
    changedFields.includes("end_period");

  const highlightClass =
    tone === "before"
      ? "rounded bg-rose-100/80 px-1 text-rose-800 line-through dark:bg-rose-950/60 dark:text-rose-300"
      : "rounded bg-emerald-100/80 px-1 font-semibold text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300";

  const periodText = formatPeriodRange(entry.start_period, entry.end_period);

  return (
    <div className="rounded-lg border border-border-subtle bg-surface/45 p-3 text-xs space-y-1">
      <p className="font-semibold uppercase tracking-wide text-[10px] text-muted-foreground">
        {label}
      </p>
      <p className="font-semibold text-foreground">{entry.subject_name}</p>
      <p className="text-fg-secondary">
        {formatDayOfWeek(entry.day_of_week)}, {formatViDate(entry.date)} ·{" "}
        <span className={timeChanged ? highlightClass : "font-mono"}>
          {formatOfficialTimeRange(entry.start_time, entry.end_time)}
          {periodText ? ` (${periodText})` : ""}
        </span>
      </p>
      <p className="text-fg-secondary">
        Phòng:{" "}
        <span className={`font-mono ${roomChanged ? highlightClass : "font-semibold text-foreground"}`}>
          {entry.room}
        </span>{" "}
        · Lớp: <span className="font-mono">{entry.raw_class_code}</span> ·{" "}
        {getCampusShortName(entry.campus)}
      </p>
    </div>
  );
}

export function TimetableChangesPage() {
  const { permissions, filters, setFilters, openEntryDetail } = useTimetableOutlet();

  const [fromVersion, setFromVersion] = useState(2);
  const [toVersion, setToVersion] = useState(3);
  const [changeType, setChangeType] = useState<"ALL" | TimetableChangeType>("ALL");
  const [changedField, setChangedField] = useState<"ALL" | TimetableChangedField>("ALL");
  const [entryType, setEntryType] = useState<"ALL" | TimetableEntryType>("ALL");
  const [classCode, setClassCode] = useState(filters.class_code ?? "");
  const [room, setRoom] = useState(filters.room ?? "");
  const [includeUnchanged, setIncludeUnchanged] = useState(false);

  const queryKey = JSON.stringify({
    campus: filters.campus,
    week: filters.week,
    fromVersion,
    toVersion,
    changeType,
    changedField,
    entryType,
    classCode: classCode.trim().toUpperCase(),
    room: room.trim().toUpperCase(),
    includeUnchanged,
  });

  const changesQuery = useTimetableQuery(
    `changes:${queryKey}`,
    (signal) =>
      getTimetableApi().getChanges(
        {
          campus: filters.campus,
          week: filters.week,
          from_version: fromVersion,
          to_version: toVersion,
          change_type: changeType,
          changed_field: changedField,
          entry_type: entryType,
          class_code: classCode.trim().toUpperCase() || undefined,
          room: room.trim().toUpperCase() || undefined,
          include_unchanged: includeUnchanged,
        },
        { signal },
      ),
    permissions.can_view_changes,
  );

  if (!permissions.can_view_changes || changesQuery.isPermissionDenied) {
    return (
      <PermissionDenied description="Tài khoản hiện tại không có quyền xem lịch sử thay đổi phiên bản thời khóa biểu." />
    );
  }

  const diff = changesQuery.data;

  return (
    <div className="space-y-4">
      {/* Version Comparison & Filter Controls */}
      <section className="space-y-3 rounded-xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <GitCompareArrows size={16} className="text-brand-text" aria-hidden="true" />
            <span className="font-semibold text-foreground">So sánh phiên bản:</span>
            <select
              aria-label="Phiên bản cũ"
              value={fromVersion}
              onChange={(e) => setFromVersion(Number(e.target.value))}
              className="min-h-8 rounded-lg border border-border bg-field px-2.5 py-1 font-mono text-xs text-foreground outline-none cursor-pointer"
            >
              <option value={1}>Phiên bản v1</option>
              <option value={2}>Phiên bản v2</option>
            </select>
            <ArrowRight size={14} className="text-muted-foreground" aria-hidden="true" />
            <select
              aria-label="Phiên bản mới"
              value={toVersion}
              onChange={(e) => setToVersion(Number(e.target.value))}
              className="min-h-8 rounded-lg border border-border bg-field px-2.5 py-1 font-mono text-xs text-foreground outline-none cursor-pointer"
            >
              <option value={2}>Phiên bản v2</option>
              <option value={3}>Phiên bản v3 (Hiện hành)</option>
            </select>
          </div>

          <RefreshingBadge visible={changesQuery.isRefreshing} />
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
          <select
            aria-label="Lọc theo loại thay đổi"
            value={changeType}
            onChange={(e) => setChangeType(e.target.value as "ALL" | TimetableChangeType)}
            className="min-h-9 rounded-lg border border-border bg-field px-2.5 py-1.5 text-xs text-foreground outline-none cursor-pointer"
          >
            <option value="ALL">Tất cả thay đổi</option>
            <option value="ADDED">Thêm mới (ADDED)</option>
            <option value="MODIFIED">Thay đổi (MODIFIED)</option>
            <option value="REMOVED">Đã hủy (REMOVED)</option>
            <option value="UNCHANGED">Không đổi (UNCHANGED)</option>
          </select>

          <select
            aria-label="Lọc theo trường thay đổi"
            value={changedField}
            onChange={(e) => setChangedField(e.target.value as "ALL" | TimetableChangedField)}
            className="min-h-9 rounded-lg border border-border bg-field px-2.5 py-1.5 text-xs text-foreground outline-none cursor-pointer"
          >
            <option value="ALL">Mọi trường thay đổi</option>
            <option value="room">Đổi phòng học</option>
            <option value="start_time">Đổi giờ học</option>
            <option value="start_period">Đổi tiết học</option>
            <option value="lecturers">Đổi giảng viên</option>
            <option value="date">Đổi ngày học</option>
          </select>

          <select
            aria-label="Lọc loại lịch"
            value={entryType}
            onChange={(e) => setEntryType(e.target.value as "ALL" | TimetableEntryType)}
            className="min-h-9 rounded-lg border border-border bg-field px-2.5 py-1.5 text-xs text-foreground outline-none cursor-pointer"
          >
            <option value="ALL">Lịch học & Lịch thi</option>
            <option value="CLASS">Chỉ lịch học (CLASS)</option>
            <option value="EXAM">Chỉ lịch thi (EXAM)</option>
          </select>

          <input
            type="text"
            value={classCode}
            onChange={(e) => setClassCode(e.target.value)}
            placeholder="Lọc mã lớp..."
            aria-label="Lọc thay đổi theo mã lớp"
            className="min-h-9 rounded-lg border border-border bg-field px-3 py-1.5 font-mono text-xs text-foreground outline-none placeholder:font-sans placeholder:text-muted-foreground"
          />

          <input
            type="text"
            value={room}
            onChange={(e) => setRoom(e.target.value)}
            placeholder="Lọc mã phòng..."
            aria-label="Lọc thay đổi theo phòng"
            className="min-h-9 rounded-lg border border-border bg-field px-3 py-1.5 font-mono text-xs text-foreground outline-none placeholder:font-sans placeholder:text-muted-foreground"
          />
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-fg-secondary cursor-pointer">
          <input
            type="checkbox"
            checked={includeUnchanged}
            onChange={(e) => setIncludeUnchanged(e.target.checked)}
            className="accent-brand"
          />
          <span>Hiển thị cả các bản ghi không thay đổi (UNCHANGED)</span>
        </label>
      </section>

      {/* Summary Counters */}
      {diff && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/45 p-3 dark:border-emerald-900/60 dark:bg-emerald-950/25">
            <p className="text-[11px] font-medium text-emerald-800 dark:text-emerald-300">
              Thêm mới (ADDED)
            </p>
            <p className="mt-1 font-mono text-xl font-bold text-foreground">{diff.summary.added}</p>
          </div>
          <div className="rounded-xl border border-amber-200/80 bg-amber-50/45 p-3 dark:border-amber-900/60 dark:bg-amber-950/25">
            <p className="text-[11px] font-medium text-amber-800 dark:text-amber-300">
              Thay đổi (MODIFIED)
            </p>
            <p className="mt-1 font-mono text-xl font-bold text-foreground">
              {diff.summary.modified}
            </p>
          </div>
          <div className="rounded-xl border border-rose-200/80 bg-rose-50/45 p-3 dark:border-rose-900/60 dark:bg-rose-950/25">
            <p className="text-[11px] font-medium text-rose-800 dark:text-rose-300">
              Đã hủy (REMOVED)
            </p>
            <p className="mt-1 font-mono text-xl font-bold text-foreground">
              {diff.summary.removed}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-3">
            <p className="text-[11px] font-medium text-muted-foreground">Không đổi (UNCHANGED)</p>
            <p className="mt-1 font-mono text-xl font-bold text-foreground">
              {diff.summary.unchanged}
            </p>
          </div>
        </div>
      )}

      {/* Diff List */}
      {changesQuery.isLoading ? (
        <LoadingState variant="list" />
      ) : changesQuery.isUnavailable ? (
        <EndpointUnavailable
          endpoint={TIMETABLE_API_ENDPOINTS.changes}
          onRetry={changesQuery.refetch}
        />
      ) : changesQuery.error ? (
        <ErrorState message={changesQuery.error} onRetry={changesQuery.refetch} />
      ) : !diff || diff.changes.length === 0 ? (
        <EmptyState
          variant={filters.week !== undefined ? "no_week_data" : "empty"}
          title={`Không có thay đổi lịch nào${filters.week ? ` cho Tuần ${filters.week}` : ""}`}
          description="Thử bật hiển thị bản ghi không đổi, xóa bộ lọc hoặc chọn tuần khác."
          actionLabel="Đặt lại bộ lọc thay đổi"
          onAction={() => {
            setChangeType("ALL");
            setChangedField("ALL");
            setEntryType("ALL");
            setClassCode("");
            setRoom("");
            setFilters({ week: undefined });
          }}
        />
      ) : (
        <div className="space-y-3">
          <p className="text-[11px] text-muted-foreground">
            Dữ liệu đối chiếu chính thức từ hệ thống (cập nhật lúc{" "}
            {formatViDateTime(diff.compared_at)}).
          </p>

          {diff.changes.map((item) => {
            const targetEntry = item.after ?? item.before;
            return (
              <article
                key={item.change_id}
                className="space-y-3 rounded-xl border border-border bg-card p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <ChangeTypeBadge changeType={item.change_type} />
                    <EntryTypeBadge entryType={item.entry_type} />
                    {item.changed_fields.map((field) => (
                      <span
                        key={field}
                        className="rounded bg-surface px-1.5 py-0.5 text-[10px] font-medium text-fg-secondary border border-border-subtle"
                      >
                        Đổi {CHANGED_FIELD_LABELS[field] ?? field}
                      </span>
                    ))}
                  </div>

                  {targetEntry && (
                    <div className="flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => openEntryDetail(targetEntry)}
                        className="font-medium text-brand-text hover:underline cursor-pointer"
                      >
                        Xem chi tiết buổi
                      </button>
                      <Link
                        to={buildTimetableDeepLink("/admin/timetable/classes", {
                          class_code: targetEntry.class_codes[0],
                          campus: targetEntry.campus,
                          week: targetEntry.week,
                        })}
                        className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
                      >
                        <span>Lịch lớp</span>
                        <ExternalLink size={11} aria-hidden="true" />
                      </Link>
                    </div>
                  )}
                </div>

                {item.human_summary && (
                  <p className="text-xs leading-relaxed text-foreground">{item.human_summary}</p>
                )}

                <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                  <EntryDiffBox
                    label={`Trước (Phiên bản v${diff.from_version})`}
                    entry={item.before}
                    changedFields={item.changed_fields}
                    tone="before"
                  />
                  <EntryDiffBox
                    label={`Sau (Phiên bản v${diff.to_version})`}
                    entry={item.after}
                    changedFields={item.changed_fields}
                    tone="after"
                  />
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
