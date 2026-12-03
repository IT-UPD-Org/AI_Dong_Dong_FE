import { useMemo } from "react";
import { Award, Code2, Users } from "lucide-react";
import rawContributorsData from "../../data/contributors.json";
import { useLanguage } from "../../contexts/LanguageContext";
import { validateContributorsData } from "./contributor.utils";
import { MainDevSection } from "./MainDevSection";
import { CommunitySection } from "./CommunitySection";

export function ContributorsPage() {
  const { t } = useLanguage();

  const { mainDev, otherContributors } = useMemo(
    () => validateContributorsData(rawContributorsData),
    [],
  );

  const totalContributors = mainDev.length + otherContributors.length;

  return (
    <div className="mx-auto w-full max-w-6xl px-3.5 py-5 text-foreground transition-colors sm:px-6 sm:py-8 lg:px-8 lg:py-10">
      {/* Header */}
      <header className="rounded-2xl sm:rounded-3xl border border-border bg-card p-4 sm:p-7 lg:p-9 shadow-xs transition-colors">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0 max-w-2xl">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-brand-text">
              {t("contributorsEyebrow")}
            </p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-[2.5rem] lg:leading-[1.12]">
              {t("contributorsTitle")}
            </h1>
            <p className="mt-2.5 text-sm leading-6 text-fg-secondary sm:text-base sm:leading-7">
              {t("contributorsSubtitle")}
            </p>
          </div>

          {/* Dynamic Statistics — stacks cleanly on <416px, 3 columns from xs+ */}
          <dl
            aria-label={t("contributorsStatsAria")}
            className="grid grid-cols-1 gap-2.5 xs:grid-cols-3 sm:gap-3 lg:min-w-[26rem] lg:shrink-0"
          >
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface/65 px-4 py-3 transition-colors xs:flex-col xs:items-start xs:justify-between xs:gap-1.5 sm:px-4 sm:py-3.5">
              <dt className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Award size={14} className="shrink-0 text-brand-text" aria-hidden="true" />
                <span className="leading-snug">{t("contributorsStatTotal")}</span>
              </dt>
              <dd
                data-testid="stat-total-contributors"
                className="text-xl font-bold tracking-tight text-foreground font-mono sm:text-2xl"
              >
                {totalContributors}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface/65 px-4 py-3 transition-colors xs:flex-col xs:items-start xs:justify-between xs:gap-1.5 sm:px-4 sm:py-3.5">
              <dt className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Code2 size={14} className="shrink-0 text-brand-text" aria-hidden="true" />
                <span className="leading-snug">{t("contributorsStatMainDev")}</span>
              </dt>
              <dd
                data-testid="stat-main-dev"
                className="text-xl font-bold tracking-tight text-foreground font-mono sm:text-2xl"
              >
                {mainDev.length}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface/65 px-4 py-3 transition-colors xs:flex-col xs:items-start xs:justify-between xs:gap-1.5 sm:px-4 sm:py-3.5">
              <dt className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Users size={14} className="shrink-0 text-brand-text" aria-hidden="true" />
                <span className="leading-snug">{t("contributorsStatCommunity")}</span>
              </dt>
              <dd
                data-testid="stat-community-contributors"
                className="text-xl font-bold tracking-tight text-foreground font-mono sm:text-2xl"
              >
                {otherContributors.length}
              </dd>
            </div>
          </dl>
        </div>
      </header>

      {/* Section A: Main Development Team */}
      <div className="mt-8 sm:mt-11">
        <MainDevSection contributors={mainDev} />
      </div>

      <hr className="my-8 sm:my-11 border-border-subtle" />

      {/* Section B: Other Contributors (Leaderboard) */}
      <div className="pb-6">
        <CommunitySection contributors={otherContributors} />
      </div>
    </div>
  );
}
