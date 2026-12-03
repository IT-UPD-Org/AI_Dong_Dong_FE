import { useMemo, useState } from "react";
import { Users } from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";
import {
  CONTRIBUTOR_ROLES,
  type ContributorRecord,
  type ContributorRole,
} from "./contributor.types";
import { filterContributors, sortByOrder } from "./contributor.utils";
import { ContributorFilters } from "./ContributorFilters";
import { ContributorLeaderboard } from "./ContributorLeaderboard";

interface CommunitySectionProps {
  contributors: ContributorRecord[];
}

export function CommunitySection({ contributors }: CommunitySectionProps) {
  const { t } = useLanguage();
  const [query, setQuery] = useState("");
  const [selectedRole, setSelectedRole] = useState<ContributorRole | "all">("all");

  const sortedContributors = useMemo(
    () => sortByOrder(contributors),
    [contributors],
  );

  const roleCounts = useMemo(() => {
    const counts = Object.fromEntries(
      CONTRIBUTOR_ROLES.map((role) => [role, 0]),
    ) as Record<ContributorRole, number>;

    for (const contributor of sortedContributors) {
      counts[contributor.role] = (counts[contributor.role] ?? 0) + 1;
    }
    return counts;
  }, [sortedContributors]);

  const filteredContributors = useMemo(
    () => filterContributors(sortedContributors, { query, role: selectedRole }),
    [sortedContributors, query, selectedRole],
  );

  const hasActiveFilter = query.trim().length > 0 || selectedRole !== "all";
  const communityUnit =
    sortedContributors.length === 1
      ? t("contributorsCommunitySingular")
      : t("contributorsCommunityPlural");

  return (
    <section aria-labelledby="community-contributors-heading" className="space-y-4 sm:space-y-5">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-text">
            <Users size={14} aria-hidden="true" />
            <span>{t("contributorsCommunityEyebrow")}</span>
          </div>
          <h2
            id="community-contributors-heading"
            className="mt-1.5 text-xl font-bold tracking-tight text-foreground sm:text-2xl lg:text-[1.75rem]"
          >
            {t("contributorsCommunityTitle")}
          </h2>
          <p className="mt-1 text-sm text-fg-secondary">
            {t("contributorsCommunityDesc")}
          </p>
        </div>

        <span className="self-start sm:self-auto inline-flex shrink-0 items-center rounded-full border border-border bg-card px-3 py-1 font-mono text-xs font-medium text-muted-foreground shadow-xs">
          {sortedContributors.length} {communityUnit}
        </span>
      </div>

      <ContributorFilters
        query={query}
        onQueryChange={setQuery}
        selectedRole={selectedRole}
        onRoleChange={setSelectedRole}
        roleCounts={roleCounts}
        totalCount={sortedContributors.length}
        filteredCount={filteredContributors.length}
      />

      <ContributorLeaderboard
        contributors={filteredContributors}
        hasActiveFilter={hasActiveFilter}
        onResetFilters={() => {
          setQuery("");
          setSelectedRole("all");
        }}
      />
    </section>
  );
}
