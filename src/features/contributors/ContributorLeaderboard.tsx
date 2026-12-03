import { useLanguage } from "../../contexts/LanguageContext";
import type { ContributorRecord } from "./contributor.types";
import { getRoleLabel, ROLE_BADGE_STYLES } from "./contributor.utils";
import { ContributorAvatar } from "./ContributorAvatar";

interface ContributorLeaderboardProps {
  contributors: ContributorRecord[];
  hasActiveFilter: boolean;
  onResetFilters: () => void;
}

function formatRank(order: number): string {
  return `#${String(order).padStart(2, "0")}`;
}

export function ContributorLeaderboard({
  contributors,
  hasActiveFilter,
  onResetFilters,
}: ContributorLeaderboardProps) {
  const { t } = useLanguage();

  if (contributors.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-card/60 px-5 py-10 sm:py-12 text-center transition-colors">
        <p className="text-sm font-medium text-foreground">
          {hasActiveFilter
            ? t("contributorsNoMatches")
            : t("contributorsCommunityEmpty")}
        </p>
        {hasActiveFilter && (
          <button
            type="button"
            onClick={onResetFilters}
            className="mt-3 inline-flex min-h-9 items-center rounded-full border border-border bg-card px-4 py-1.5 text-xs font-medium text-brand-text transition-colors hover:border-brand/40 hover:bg-brand-soft cursor-pointer"
          >
            {t("contributorsClearFilters")}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs transition-colors">
      {/* Desktop / tablet table view */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-left">
          <thead>
            <tr className="border-b border-border bg-surface/70 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              <th scope="col" className="w-20 py-3.5 pl-5 pr-3">
                {t("contributorsColRank")}
              </th>
              <th scope="col" className="py-3.5 px-3">
                {t("contributorsColContributor")}
              </th>
              <th scope="col" className="w-36 py-3.5 px-3">
                {t("contributorsColRole")}
              </th>
              <th scope="col" className="py-3.5 px-3">
                {t("contributorsColSpecialty")}
              </th>
              <th scope="col" className="py-3.5 pl-3 pr-5 text-right">
                {t("contributorsColBadges")}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle">
            {contributors.map((contributor) => {
              const roleLabel = getRoleLabel(contributor.role);
              return (
                <tr
                  key={contributor.id}
                  className="transition-colors hover:bg-hover"
                >
                  <td className="py-4 pl-5 pr-3 align-middle">
                    <span className="inline-flex min-w-10 items-center justify-center rounded-lg border border-border-subtle bg-surface/80 px-2 py-1 font-mono text-xs font-semibold text-fg-secondary">
                      {formatRank(contributor.order)}
                    </span>
                  </td>

                  <td className="py-4 px-3 align-middle">
                    <div className="flex min-w-0 items-center gap-3">
                      <ContributorAvatar
                        name={contributor.name}
                        avatar={contributor.avatar}
                        size="sm"
                        emphasis="community"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {contributor.name}
                        </p>
                        {(contributor.department || contributor.description) && (
                          <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                            {contributor.department || contributor.description}
                          </p>
                        )}
                      </div>
                    </div>
                  </td>

                  <td className="py-4 px-3 align-middle">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${ROLE_BADGE_STYLES[contributor.role]}`}
                    >
                      {roleLabel}
                    </span>
                  </td>

                  <td className="py-4 px-3 align-middle">
                    <p className="text-sm text-fg-secondary">
                      {contributor.specialty || "—"}
                    </p>
                    {contributor.department && contributor.description && (
                      <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                        {contributor.description}
                      </p>
                    )}
                  </td>

                  <td className="py-4 pl-3 pr-5 align-middle text-right">
                    {contributor.badges.length > 0 ? (
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {contributor.badges.map((badge) => (
                          <span
                            key={badge}
                            className="inline-flex items-center rounded-md border border-border-subtle bg-surface/80 px-2 py-0.5 text-[11px] font-medium text-fg-secondary"
                          >
                            {badge}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Responsive mobile card list */}
      <ul
        className="divide-y divide-border-subtle md:hidden"
        aria-label={t("contributorsLeaderboardAria")}
      >
        {contributors.map((contributor) => {
          const roleLabel = getRoleLabel(contributor.role);
          return (
            <li key={contributor.id} className="p-4 transition-colors">
              <div className="flex flex-wrap items-start justify-between gap-2.5">
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <span className="inline-flex shrink-0 items-center justify-center rounded-lg border border-border-subtle bg-surface/80 px-2 py-1 font-mono text-[11px] font-semibold text-fg-secondary">
                    {formatRank(contributor.order)}
                  </span>
                  <ContributorAvatar
                    name={contributor.name}
                    avatar={contributor.avatar}
                    size="sm"
                    emphasis="community"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {contributor.name}
                    </p>
                    {contributor.department && (
                      <p className="truncate text-xs text-muted-foreground">
                        {contributor.department}
                      </p>
                    )}
                  </div>
                </div>

                <span
                  className={`shrink-0 inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${ROLE_BADGE_STYLES[contributor.role]}`}
                >
                  {roleLabel}
                </span>
              </div>

              {contributor.specialty && (
                <p className="mt-2.5 text-xs font-medium text-brand-text">
                  {contributor.specialty}
                </p>
              )}

              {contributor.description && (
                <p className="mt-1 text-xs leading-5 text-fg-secondary">
                  {contributor.description}
                </p>
              )}

              {contributor.badges.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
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
            </li>
          );
        })}
      </ul>
    </div>
  );
}
