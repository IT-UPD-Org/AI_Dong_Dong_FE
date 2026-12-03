import { Building2 } from "lucide-react";
import type { ContributorRecord } from "./contributor.types";
import { getRoleLabel, ROLE_BADGE_STYLES } from "./contributor.utils";
import { ContributorAvatar } from "./ContributorAvatar";

interface ContributorCardProps {
  contributor: ContributorRecord;
}

export function ContributorCard({ contributor }: ContributorCardProps) {
  const roleLabel = getRoleLabel(contributor.role);
  const isManager = contributor.role === "manager";

  return (
    <article
      className={`group relative flex h-full min-w-0 flex-col justify-between rounded-2xl border bg-card p-4 sm:p-5 lg:p-6 shadow-xs transition-colors duration-200 ${
        isManager
          ? "border-brand/40 ring-1 ring-brand/15 hover:border-brand/60"
          : "border-border hover:border-brand/35"
      }`}
    >
      {/* Subtle top identity bar for core team cards */}
      <div
        aria-hidden="true"
        className={`absolute inset-x-5 top-0 h-[2px] rounded-b-full transition-opacity ${
          isManager
            ? "bg-brand opacity-90"
            : "bg-brand/45 opacity-0 group-hover:opacity-100"
        }`}
      />

      <div className="min-w-0">
        <div className="flex items-start gap-3">
          <ContributorAvatar
            name={contributor.name}
            avatar={contributor.avatar}
            size="lg"
            emphasis="core"
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
              <h3 className="min-w-0 text-sm sm:text-base font-semibold leading-snug tracking-tight text-foreground break-words">
                {contributor.name}
              </h3>
              <span
                className={`shrink-0 inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-tight ${ROLE_BADGE_STYLES[contributor.role]}`}
              >
                {roleLabel}
              </span>
            </div>
            {contributor.specialty && (
              <p className="mt-1 text-xs font-medium text-brand-text leading-snug">
                {contributor.specialty}
              </p>
            )}
          </div>
        </div>

        {contributor.description && (
          <p className="mt-3.5 text-sm leading-6 text-fg-secondary">
            {contributor.description}
          </p>
        )}
      </div>

      <div className="mt-4 sm:mt-5 flex flex-col gap-2.5 border-t border-border-subtle pt-3.5">
        {contributor.department && (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Building2 size={13} className="shrink-0 opacity-75" aria-hidden="true" />
            <span className="truncate">{contributor.department}</span>
          </div>
        )}

        {contributor.badges.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {contributor.badges.map((badge) => (
              <span
                key={badge}
                className="inline-flex items-center rounded-md border border-border-subtle bg-surface/80 px-2 py-0.5 text-[11px] font-medium text-fg-secondary"
              >
                {badge}
              </span>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
