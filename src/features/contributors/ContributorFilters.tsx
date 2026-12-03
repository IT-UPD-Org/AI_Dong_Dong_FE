import { Search, X } from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";
import {
  CONTRIBUTOR_ROLES,
  type ContributorRole,
} from "./contributor.types";
import { getRoleLabel } from "./contributor.utils";

interface ContributorFiltersProps {
  query: string;
  onQueryChange: (value: string) => void;
  selectedRole: ContributorRole | "all";
  onRoleChange: (role: ContributorRole | "all") => void;
  roleCounts: Record<ContributorRole, number>;
  totalCount: number;
  filteredCount: number;
}

export function ContributorFilters({
  query,
  onQueryChange,
  selectedRole,
  onRoleChange,
  roleCounts,
  totalCount,
  filteredCount,
}: ContributorFiltersProps) {
  const { t } = useLanguage();
  const hasActiveFilter = query.trim().length > 0 || selectedRole !== "all";

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-3.5 sm:p-4 shadow-xs transition-colors">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        {/* Search input */}
        <div className="relative w-full sm:max-w-sm">
          <Search
            size={15}
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder={t("contributorsSearchPlaceholder")}
            aria-label={t("contributorsSearchAria")}
            className="h-10 w-full rounded-xl border border-border bg-field pl-9 pr-9 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/15"
          />
          {query && (
            <button
              type="button"
              onClick={() => onQueryChange("")}
              aria-label={t("contributorsClearSearch")}
              className="absolute right-1.5 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-hover hover:text-foreground cursor-pointer"
            >
              <X size={14} aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 sm:justify-end">
          <span className="font-mono text-xs text-muted-foreground">
            {t("contributorsShowing")} {filteredCount} {t("contributorsOf")} {totalCount}
          </span>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={() => {
                onQueryChange("");
                onRoleChange("all");
              }}
              className="min-h-8 rounded-lg px-2 text-xs font-medium text-brand-text hover:bg-brand-soft transition-colors cursor-pointer"
            >
              {t("contributorsResetFilters")}
            </button>
          )}
        </div>
      </div>

      {/* Role filter pills — wraps cleanly with touch-friendly targets */}
      <div
        role="group"
        aria-label={t("contributorsFilterByRole")}
        className="flex flex-wrap items-center gap-1.5"
      >
        <button
          type="button"
          onClick={() => onRoleChange("all")}
          aria-pressed={selectedRole === "all"}
          className={`inline-flex min-h-9 sm:min-h-8 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
            selectedRole === "all"
              ? "border-brand bg-brand text-brand-foreground"
              : "border-border bg-surface/60 text-fg-secondary hover:border-brand/40 hover:bg-brand-soft/60 hover:text-foreground"
          }`}
        >
          <span>{t("contributorsAllRoles")}</span>
          <span
            className={`font-mono text-[10px] ${
              selectedRole === "all" ? "opacity-85" : "text-muted-foreground"
            }`}
          >
            {totalCount}
          </span>
        </button>

        {CONTRIBUTOR_ROLES.map((role) => {
          const count = roleCounts[role] ?? 0;
          const isSelected = selectedRole === role;

          return (
            <button
              key={role}
              type="button"
              onClick={() => onRoleChange(role)}
              aria-pressed={isSelected}
              className={`inline-flex min-h-9 sm:min-h-8 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                isSelected
                  ? "border-brand bg-brand text-brand-foreground"
                  : "border-border bg-surface/60 text-fg-secondary hover:border-brand/40 hover:bg-brand-soft/60 hover:text-foreground"
              }`}
            >
              <span>{getRoleLabel(role)}</span>
              <span
                className={`font-mono text-[10px] ${
                  isSelected ? "opacity-85" : "text-muted-foreground"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
