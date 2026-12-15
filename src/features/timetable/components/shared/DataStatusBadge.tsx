import { RefreshCw } from "lucide-react";
import {
  CHANGE_TYPE_META,
  ENTRY_TYPE_META,
  SESSION_CATEGORY_META,
  SYNC_STATUS_META,
} from "../../constants/timetable-status";
import type {
  SessionCategory,
  TimetableChangeType,
  TimetableEntryType,
  TimetableSyncStatus,
} from "../../types/timetable.types";

export function RefreshingBadge({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return (
    <span
      role="status"
      className="inline-flex items-center gap-1 rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground"
    >
      <RefreshCw size={11} className="animate-spin text-brand-text" aria-hidden="true" />
      <span>Đang cập nhật...</span>
    </span>
  );
}

export function EntryTypeBadge({ entryType }: { entryType: TimetableEntryType }) {
  const meta = ENTRY_TYPE_META[entryType];
  return (
    <span
      className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold tracking-wide ${meta.badgeClass}`}
    >
      {meta.label}
    </span>
  );
}

export function SessionCategoryBadge({ category }: { category: SessionCategory }) {
  const meta = SESSION_CATEGORY_META[category];
  return (
    <span
      className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${meta.badgeClass}`}
    >
      {meta.label}
    </span>
  );
}

export function ChangeTypeBadge({ changeType }: { changeType: TimetableChangeType }) {
  const meta = CHANGE_TYPE_META[changeType];
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
    >
      {meta.label}
    </span>
  );
}

export function SyncStatusBadge({ status }: { status: TimetableSyncStatus }) {
  const meta = SYNC_STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}
    >
      {meta.label}
    </span>
  );
}
