import { Code2 } from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";
import type { ContributorRecord } from "./contributor.types";
import { ContributorCard } from "./ContributorCard";

interface MainDevSectionProps {
  contributors: ContributorRecord[];
}

export function MainDevSection({ contributors }: MainDevSectionProps) {
  const { t } = useLanguage();
  const memberUnit =
    contributors.length === 1
      ? t("contributorsMemberSingular")
      : t("contributorsMemberPlural");

  return (
    <section aria-labelledby="main-dev-heading" className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-text">
            <Code2 size={14} aria-hidden="true" />
            <span>{t("contributorsMainDevEyebrow")}</span>
          </div>
          <h2
            id="main-dev-heading"
            className="mt-1.5 text-xl font-bold tracking-tight text-foreground sm:text-2xl lg:text-[1.75rem]"
          >
            {t("contributorsMainDevTitle")}
          </h2>
          <p className="mt-1 text-sm text-fg-secondary">
            {t("contributorsMainDevDesc")}
          </p>
        </div>

        <span className="self-start sm:self-auto inline-flex shrink-0 items-center rounded-full border border-border bg-card px-3 py-1 font-mono text-xs font-medium text-muted-foreground shadow-xs">
          {contributors.length} {memberUnit}
        </span>
      </div>

      {contributors.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card/60 px-5 py-10 text-center text-sm text-muted-foreground">
          {t("contributorsMainDevEmpty")}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          {contributors.map((contributor) => (
            <ContributorCard key={contributor.id} contributor={contributor} />
          ))}
        </div>
      )}
    </section>
  );
}
