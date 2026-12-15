import { AlertCircle, CalendarClock, CheckCircle2, Clock, FileCheck2, RefreshCw } from "lucide-react";
import type {
  TimetableSourceRef,
  TimetableTrustMetadata,
  TimetableVerificationStatus,
} from "../types/timetable-chat.types";
import { formatViDateTime } from "../utils/timetable-format";

const VERIFICATION_META: Record<
  TimetableVerificationStatus,
  { label: string; badgeClass: string; Icon: typeof CheckCircle2 }
> = {
  official: {
    label: "Chính thức",
    badgeClass:
      "border-brand/30 bg-brand-soft/80 text-brand-text",
    Icon: CheckCircle2,
  },
  pending_verification: {
    label: "Chờ xác nhận",
    badgeClass:
      "border-amber-300/80 bg-amber-50/90 text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-300",
    Icon: Clock,
  },
  updated: {
    label: "Đã cập nhật",
    badgeClass:
      "border-sky-300/80 bg-sky-50/90 text-sky-700 dark:border-sky-800/70 dark:bg-sky-950/40 dark:text-sky-300",
    Icon: RefreshCw,
  },
  unavailable: {
    label: "Chưa có nguồn xác thực",
    badgeClass:
      "border-border bg-muted/70 text-muted-foreground",
    Icon: AlertCircle,
  },
};

interface TimetableCardTrustFooterProps {
  trust?: TimetableTrustMetadata | null;
  sources?: TimetableSourceRef[];
  fallbackAcademicContext?: string | null;
}

/**
 * Resolves only explicitly provided trust/source fields without fabricating unsupported claims.
 */
export function resolveTrustMetadata(
  trust?: TimetableTrustMetadata | null,
  sources?: TimetableSourceRef[],
  fallbackAcademicContext?: string | null,
): TimetableTrustMetadata | null {
  const firstSource = sources?.find((s) => Boolean(s?.source_file?.trim()));
  const dataSource = trust?.data_source?.trim() || firstSource?.source_file?.trim() || null;
  const lastUpdated = trust?.last_updated?.trim() || firstSource?.updated_at?.trim() || null;
  const verificationStatus = trust?.verification_status ?? null;
  const academicContext =
    trust?.academic_context?.trim() || fallbackAcademicContext?.trim() || null;

  if (!dataSource && !lastUpdated && !verificationStatus && !academicContext) {
    return null;
  }

  return {
    data_source: dataSource,
    last_updated: lastUpdated,
    verification_status: verificationStatus,
    academic_context: academicContext,
  };
}

export function TimetableCardTrustFooter({
  trust,
  sources,
  fallbackAcademicContext,
}: TimetableCardTrustFooterProps) {
  const resolved = resolveTrustMetadata(trust, sources, fallbackAcademicContext);
  if (!resolved) return null;

  const statusMeta = resolved.verification_status
    ? VERIFICATION_META[resolved.verification_status]
    : null;

  return (
    <footer
      data-testid="timetable-card-trust-footer"
      className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-t border-border/60 bg-surface/45 px-3.5 py-2 text-[11px] text-muted-foreground"
    >
      <div className="flex flex-wrap items-center gap-2 min-w-0">
        {statusMeta && (
          <span
            data-testid="timetable-verification-badge"
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-medium ${statusMeta.badgeClass}`}
          >
            <statusMeta.Icon size={11} aria-hidden="true" />
            <span>{statusMeta.label}</span>
          </span>
        )}

        {resolved.data_source && (
          <span className="inline-flex items-center gap-1 min-w-0" title={resolved.data_source}>
            <FileCheck2 size={11} className="shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="truncate max-w-[220px] font-mono text-[10.5px] text-fg-secondary">
              {resolved.data_source}
            </span>
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-muted-foreground">
        {resolved.academic_context && (
          <span className="truncate">{resolved.academic_context}</span>
        )}
        {resolved.last_updated && (
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <CalendarClock size={11} aria-hidden="true" />
            <span>Cập nhật: {formatViDateTime(resolved.last_updated)}</span>
          </span>
        )}
      </div>
    </footer>
  );
}
