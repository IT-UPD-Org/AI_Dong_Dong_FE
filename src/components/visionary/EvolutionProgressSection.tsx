import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Clock,
  Cpu,
  Info,
  Layers,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";
import { ROADMAP_MILESTONES, pickText } from "../../data/visionaryData";
import {
  EVOLUTION_CONFIG,
  advanceSymbolicGrowthState,
  computeActiveDevelopmentDuration,
  computeRealEvolutionSummary,
  computeRoadmapProgress,
  formatNumber,
  loadPrototypeExtraEvents,
  loadSymbolicGrowthState,
  saveSymbolicGrowthState,
  type EvolutionEventType,
  type SymbolicGrowthSnapshot,
} from "../../lib/evolutionEngine";
import "./evolution.css";

type CounterMode = "real" | "symbolic";

const EVENT_TYPE_LABELS: Record<EvolutionEventType, { vi: string; en: string }> = {
  feature_completed: { vi: "Tính năng hoàn thành", en: "Feature Completed" },
  knowledge_base_updated: { vi: "Cập nhật tri thức", en: "Knowledge Updated" },
  document_collection_integrated: { vi: "Tích hợp tài liệu", en: "Docs Integrated" },
  ai_capability_improved: { vi: "Nâng cấp AI", en: "AI Capability" },
  workflow_deployed: { vi: "Triển khai quy trình", en: "Workflow Deployed" },
  security_performance_improved: { vi: "Bảo mật & Hiệu năng", en: "Security & Perf" },
};

const PROGRESS_PARTICLES = [
  { delay: "0s", dur: "2.4s", top: "32%" },
  { delay: "0.7s", dur: "2.9s", top: "62%" },
  { delay: "1.35s", dur: "2.2s", top: "48%" },
  { delay: "1.95s", dur: "3.1s", top: "38%" },
  { delay: "2.5s", dur: "2.6s", top: "66%" },
] as const;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function formatIsoDate(iso: string, lang: "vi" | "en"): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  if (lang === "vi") {
    return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${date.getFullYear()}`;
  }
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  }).format(date);
}

/**
 * Isolated 1-second timer component so ticking Active Development Time
 * NEVER causes parent dashboard, roadmap, or 3D components to re-render.
 */
const ActiveDevelopmentClock = memo(function ActiveDevelopmentClock({
  startTimestamp,
  language,
}: {
  startTimestamp: string;
  language: "vi" | "en";
}) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    let intervalId: ReturnType<typeof setInterval> | null = null;

    const startTicking = () => {
      if (intervalId !== null) return;
      setNowMs(Date.now());
      intervalId = setInterval(() => {
        setNowMs(Date.now());
      }, 1000);
    };

    const stopTicking = () => {
      if (intervalId !== null) {
        clearInterval(intervalId);
        intervalId = null;
      }
    };

    const handleVisibility = () => {
      if (document.hidden) {
        stopTicking();
      } else {
        startTicking();
      }
    };

    if (!document.hidden) startTicking();
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      stopTicking();
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  const duration = computeActiveDevelopmentDuration(startTimestamp, nowMs);
  const isEn = language === "en";

  const units = [
    { value: formatNumber(duration.days, language), label: isEn ? "Days" : "Ngày" },
    { value: pad2(duration.hours), label: isEn ? "Hrs" : "Giờ" },
    { value: pad2(duration.minutes), label: isEn ? "Min" : "Phút" },
    { value: pad2(duration.seconds), label: isEn ? "Sec" : "Giây" },
  ];

  return (
    <div className="space-y-3">
      <div
        aria-live="off"
        data-testid="active-dev-timer"
        className="grid grid-cols-2 gap-2 xs:grid-cols-4"
      >
        {units.map((u) => (
          <div
            key={u.label}
            className="rounded-lg border border-[#E5EBDD] bg-[#F7F9F2] px-2 py-2 text-center dark:border-[#243129] dark:bg-[#0E1410]"
          >
            <p className="font-mono text-lg font-bold tabular-nums text-[#202820] sm:text-xl dark:text-[#F4F8F2]">
              {u.value}
            </p>
            <p className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.14em] text-[#737B73] dark:text-[#8E9B90]">
              {u.label}
            </p>
          </div>
        ))}
      </div>
      <p className="font-mono text-[10px] text-[#737B73] dark:text-[#8E9B90]">
        {isEn ? "Project start:" : "Bắt đầu dự án:"}{" "}
        <span
          data-testid="project-start-date"
          className="font-semibold text-[#202820] dark:text-[#EEF3EA]"
        >
          {formatIsoDate(startTimestamp, language)}
        </span>
      </p>
    </div>
  );
});

/**
 * Isolated optional Symbolic Growth Counter panel.
 * Strictly timestamp-driven (+1 pt every 10s, local-midnight idempotent rollover B(n+1) = B(n) + 0.10 * G(n)).
 * Resyncs cleanly on tab wake-up without polling or resetting across routes/refreshes.
 */
const SymbolicGrowthPanel = memo(function SymbolicGrowthPanel({
  language,
}: {
  language: "vi" | "en";
}) {
  const isEn = language === "en";
  const [snapshot, setSnapshot] = useState<SymbolicGrowthSnapshot>(() => {
    const loaded = loadSymbolicGrowthState(Date.now());
    const advanced = advanceSymbolicGrowthState(loaded, Date.now());
    saveSymbolicGrowthState(advanced.state);
    return advanced;
  });
  const [pulseKey, setPulseKey] = useState(0);
  const [rolloverNotice, setRolloverNotice] = useState(false);
  const prevLifetimeRef = useRef(snapshot.state.lifetimePoints);

  const syncFromClock = useCallback(() => {
    setSnapshot((prev) => {
      const next = advanceSymbolicGrowthState(prev.state, Date.now());
      saveSymbolicGrowthState(next.state);
      if (next.state.lifetimePoints > prevLifetimeRef.current) {
        prevLifetimeRef.current = next.state.lifetimePoints;
        setPulseKey((k) => k + 1);
      }
      if (next.rolledOver) {
        setRolloverNotice(true);
      }
      return next;
    });
  }, []);

  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    const scheduleNextBoundary = (delayMs: number) => {
      if (timeoutId !== null) clearTimeout(timeoutId);
      if (document.hidden) return;
      timeoutId = setTimeout(() => {
        syncFromClock();
      }, Math.max(250, delayMs + 30));
    };

    scheduleNextBoundary(snapshot.msUntilNextPoint);

    const handleVisibility = () => {
      if (!document.hidden) {
        syncFromClock();
      } else if (timeoutId !== null) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      if (timeoutId !== null) clearTimeout(timeoutId);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [snapshot.msUntilNextPoint, syncFromClock]);

  const intervalSec = EVOLUTION_CONFIG.symbolicGrowth.intervalSeconds;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div
          key={pulseKey}
          data-testid="symbolic-lifetime-points"
          className={`inline-flex items-baseline gap-1.5 rounded-lg ${
            pulseKey > 0 ? "uai-evo-pulse-ring" : ""
          }`}
        >
          <span className="font-mono text-2xl font-bold tabular-nums text-[#202820] sm:text-3xl dark:text-[#F4F8F2]">
            {formatNumber(snapshot.state.lifetimePoints, language)}
          </span>
          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#008F5A] dark:text-[#34D399]">
            {isEn ? "lifetime pts" : "điểm tích lũy"}
          </span>
        </div>

        <span className="rounded-full border border-amber-600/30 bg-amber-50 px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-amber-800 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-300">
          {isEn ? "Symbolic · Not AI Training" : "Biểu tượng · Không phải Training"}
        </span>
      </div>

      {/* Daily baseline, today's counter G(n), and next-day rollover preview */}
      <div className="grid grid-cols-1 gap-2 font-mono text-[11px] xs:grid-cols-3">
        <div className="rounded-lg border border-[#E5EBDD] bg-[#F7F9F2] px-2.5 py-2 dark:border-[#243129] dark:bg-[#0E1410]">
          <p className="text-[9px] uppercase tracking-wider text-[#737B73] dark:text-[#8E9B90]">
            {isEn ? "Baseline B(n)" : "Nền ngày B(n)"}
          </p>
          <p className="mt-0.5 font-semibold tabular-nums text-[#202820] dark:text-[#F4F8F2]">
            {formatNumber(snapshot.state.baseline, language, 2)}
          </p>
        </div>
        <div className="rounded-lg border border-[#008F5A]/30 bg-[#EBF5EF] px-2.5 py-2 dark:border-[#34D399]/35 dark:bg-[#00A86B]/18">
          <p className="text-[9px] uppercase tracking-wider text-[#008F5A] dark:text-[#34D399]">
            {isEn ? "Today G(n)" : "Hôm nay G(n)"}
          </p>
          <p className="mt-0.5 font-semibold tabular-nums text-[#006B43] dark:text-[#6EE7B7]">
            +{formatNumber(snapshot.dailyPoints, language)}
          </p>
        </div>
        <div className="rounded-lg border border-[#E5EBDD] bg-[#F7F9F2] px-2.5 py-2 dark:border-[#243129] dark:bg-[#0E1410]">
          <p className="text-[9px] uppercase tracking-wider text-[#737B73] dark:text-[#8E9B90]">
            {isEn ? "Next B(n+1)" : "Ngày kế B(n+1)"}
          </p>
          <p className="mt-0.5 font-semibold tabular-nums text-[#202820] dark:text-[#F4F8F2]">
            {formatNumber(snapshot.nextDayBaselinePreview, language, 2)}
          </p>
        </div>
      </div>

      <p className="font-mono text-[10px] leading-relaxed text-[#737B73] dark:text-[#8E9B90]">
        {isEn
          ? `+1 pt / ${intervalSec}s (timestamp-synced) · Local-midnight rollover: B(n+1) = B(n) + 10% × G(n)`
          : `+1 điểm / ${intervalSec} giây (đồng bộ theo mốc thời gian) · Kết chuyển cuối ngày: B(n+1) = B(n) + 10% × G(n)`}
      </p>

      {rolloverNotice && (
        <p className="rounded-lg border border-[#008F5A]/30 bg-[#EBF5EF] px-2.5 py-1.5 text-[11px] text-[#006B43] dark:border-[#34D399]/35 dark:bg-[#00A86B]/18 dark:text-[#6EE7B7]">
          {isEn
            ? "New local day detected — 10% of the previous day's counter has been rolled into today's baseline."
            : "Đã sang ngày mới — 10% điểm ngày trước đã được chuyển vào mức nền ngày hôm nay."}
        </p>
      )}
    </div>
  );
});

export interface EvolutionProgressSectionProps {
  idPrefix?: string;
  className?: string;
}

export const EvolutionProgressSection = memo(function EvolutionProgressSection({
  idPrefix = "uai-evolution",
  className = "",
}: EvolutionProgressSectionProps) {
  const { language } = useLanguage();
  const isEn = language === "en";

  // Recommended Real Evolution Tracking is strictly the default mode.
  const [counterMode, setCounterMode] = useState<CounterMode>("real");
  const [showEventLog, setShowEventLog] = useState(false);

  const roadmapProgress = useMemo(
    () => computeRoadmapProgress(ROADMAP_MILESTONES),
    [],
  );

  const realEvolution = useMemo(
    () =>
      computeRealEvolutionSummary(
        EVOLUTION_CONFIG.events,
        loadPrototypeExtraEvents(),
      ),
    [],
  );

  const headingId = `${idPrefix}-title`;

  return (
    <section
      id={idPrefix}
      aria-labelledby={headingId}
      className={`uai-evo-panel relative overflow-hidden rounded-2xl border border-[#DCE5D5] p-4 text-[#202820] sm:p-8 lg:p-10 dark:border-[#243129] dark:text-[#EEF3EA] ${className}`}
    >
      {/* Subtle precision matrix backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-65 dark:opacity-35"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(0, 143, 90, 0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(0, 143, 90, 0.05) 1px, transparent 1px)",
          backgroundSize: "40px 40px",
          maskImage:
            "radial-gradient(ellipse 88% 78% at 50% 35%, #000 30%, transparent 100%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 88% 78% at 50% 35%, #000 30%, transparent 100%)",
        }}
      />

      <div className="relative z-10 space-y-6 sm:space-y-7">
        {/* Header & Mode Switch */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#008F5A]/25 bg-[#EBF5EF] px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#008F5A] dark:border-[#34D399]/35 dark:bg-[#00A86B]/15 dark:text-[#34D399]">
              <Activity size={12} aria-hidden="true" />
              <span>
                {isEn ? "03 · UAI Evolution Progress" : "03 · Sự tiến hóa của UAI"}
              </span>
            </div>

            <h2
              id={headingId}
              className="font-display text-2xl font-normal leading-tight text-[#202820] sm:text-3xl lg:text-4xl dark:text-[#F4F8F2]"
            >
              {isEn ? "03 · UAI Evolution Progress" : "03 · Sự tiến hóa của UAI"}
            </h2>

            <p className="text-xs leading-relaxed text-[#737B73] sm:text-sm dark:text-[#9CA89E]">
              {isEn
                ? "Every improvement is a step forward in UAI's artificial intelligence journey."
                : "Mỗi cải tiến là một bước tiến trong hành trình phát triển trí tuệ nhân tạo của UAI."}
            </p>
          </div>

          {/* Mode Toggle: Default Real Tracking vs Optional Symbolic Counter */}
          <div
            role="group"
            aria-label={isEn ? "Evolution points mode" : "Chế độ tính điểm tiến hóa"}
            className="flex w-full rounded-xl border border-[#DCE5D5] bg-[#F7F9F2] p-1 text-xs sm:inline-flex sm:w-auto lg:self-auto dark:border-[#243129] dark:bg-[#0E1410]"
          >
            <button
              type="button"
              onClick={() => setCounterMode("real")}
              aria-pressed={counterMode === "real"}
              className={`inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition-colors cursor-pointer sm:min-h-8 sm:flex-initial ${
                counterMode === "real"
                  ? "bg-[#008F5A] font-semibold text-white shadow-xs dark:bg-[#00A86B] dark:text-[#07100B]"
                  : "text-[#556157] hover:text-[#202820] dark:text-[#9CA89E] dark:hover:text-[#EEF3EA]"
              }`}
            >
              <ShieldCheck size={13} aria-hidden="true" className="shrink-0" />
              <span className="truncate">{isEn ? "Real Tracking" : "Theo dõi thực tế"}</span>
            </button>
            <button
              type="button"
              onClick={() => setCounterMode("symbolic")}
              aria-pressed={counterMode === "symbolic"}
              className={`inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition-colors cursor-pointer sm:min-h-8 sm:flex-initial ${
                counterMode === "symbolic"
                  ? "bg-[#008F5A] font-semibold text-white shadow-xs dark:bg-[#00A86B] dark:text-[#07100B]"
                  : "text-[#556157] hover:text-[#202820] dark:text-[#9CA89E] dark:hover:text-[#EEF3EA]"
              }`}
            >
              <Zap size={13} aria-hidden="true" className="shrink-0" />
              <span className="truncate">{isEn ? "Growth Counter" : "Bộ đếm tăng trưởng"}</span>
            </button>
          </div>
        </div>

        {/* Main Visual: Large Horizontal UAI Green Progress Bar */}
        <div className="rounded-2xl border border-[#DCE5D5] bg-[#F7F9F2] p-4 sm:p-6 dark:border-[#243129] dark:bg-[#0E1410]">
          <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#008F5A] dark:text-[#34D399]">
                {isEn ? "CURRENT DEVELOPMENT STAGE" : "GIAI ĐOẠN PHÁT TRIỂN HIỆN TẠI"}
              </p>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-sm font-semibold text-[#202820] sm:text-base dark:text-[#F4F8F2]">
                <Cpu size={16} className="shrink-0 text-[#008F5A] dark:text-[#34D399]" aria-hidden="true" />
                <span>{roadmapProgress.currentStageLabel}</span>
                <span className="rounded-md border border-[#008F5A]/30 bg-[#EBF5EF] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#006B43] dark:border-[#34D399]/35 dark:bg-[#00A86B]/18 dark:text-[#6EE7B7]">
                  {roadmapProgress.completedFeatures}/{roadmapProgress.totalFeatures}{" "}
                  {isEn ? "features completed" : "tính năng hoàn thành"}
                </span>
              </p>
            </div>

            <div className="flex items-baseline justify-between sm:block sm:text-right">
              <span
                data-testid="development-progress-percent"
                className="font-display text-3xl font-normal leading-none tabular-nums text-[#202820] sm:text-4xl dark:text-[#F4F8F2]"
              >
                {roadmapProgress.percentage.toFixed(1)}%
              </span>
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#737B73] sm:mt-1 dark:text-[#8E9B90]">
                {isEn ? "Roadmap Completion" : "Hoàn thiện lộ trình"}
              </p>
            </div>
          </div>

          {/* Animated UAI Emerald Progress Bar with Moving Data Particles */}
          <div
            role="progressbar"
            aria-label={
              isEn
                ? "UAI Roadmap Development Progress"
                : "Tiến độ hoàn thiện lộ trình UAI"
            }
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={roadmapProgress.percentage}
            className="uai-evo-track h-4 w-full rounded-full border border-[#DCE5D5] sm:h-5 dark:border-[#243129]"
          >
            <div
              className="uai-evo-fill"
              style={{
                width: `${Math.min(100, Math.max(0, roadmapProgress.percentage))}%`,
              }}
            >
              {PROGRESS_PARTICLES.map((particle, idx) => (
                <span
                  key={idx}
                  aria-hidden="true"
                  className="uai-evo-particle"
                  style={
                    {
                      top: particle.top,
                      "--p-delay": particle.delay,
                      "--p-dur": particle.dur,
                    } as React.CSSProperties
                  }
                />
              ))}
              <span aria-hidden="true" className="uai-evo-beacon" />
            </div>
          </div>

          {/* Per-version Dynamic Completion Breakdown */}
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
            {roadmapProgress.byMilestone.map((m, idx) => {
              const isLastOdd = idx === roadmapProgress.byMilestone.length - 1;
              return (
                <div
                  key={m.id}
                  className={`flex items-center justify-between rounded-lg border border-[#E5EBDD] bg-white px-3 py-1.5 font-mono text-[11px] dark:border-[#243129] dark:bg-[#131915] ${
                    isLastOdd ? "col-span-2 sm:col-span-1" : ""
                  }`}
                >
                  <span className="font-semibold text-[#202820] dark:text-[#F4F8F2]">{m.version}</span>
                  <span
                    className={
                      m.completed > 0
                        ? "font-semibold text-[#008F5A] dark:text-[#34D399]"
                        : "text-[#737B73] dark:text-[#8E9B90]"
                    }
                  >
                    {m.completed}/{m.total}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Three Distinct Core Metrics Cards */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Metric 1: DEVELOPMENT PROGRESS */}
          <article className="uai-evo-glass flex flex-col justify-between rounded-xl border border-[#E5EBDD] p-4 transition-colors hover:border-[#008F5A]/45 sm:p-5 dark:border-[#243129] dark:hover:border-[#34D399]/45">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#008F5A] dark:text-[#34D399]">
                  {isEn ? "DEVELOPMENT PROGRESS" : "TIẾN ĐỘ PHÁT TRIỂN"}
                </span>
                <Layers size={15} className="shrink-0 text-[#008F5A] dark:text-[#34D399]" aria-hidden="true" />
              </div>

              <div className="flex items-baseline gap-2">
                <span className="font-mono text-3xl font-bold tabular-nums text-[#202820] dark:text-[#F4F8F2]">
                  {roadmapProgress.percentage.toFixed(1)}%
                </span>
                <span className="text-xs font-medium text-[#737B73] dark:text-[#8E9B90]">
                  ({roadmapProgress.completedFeatures}/{roadmapProgress.totalFeatures})
                </span>
              </div>

              <p className="text-xs leading-relaxed text-[#556157] dark:text-[#B5C3B8]">
                {isEn
                  ? "Computed dynamically from completed roadmap features across V1.0 → V3.0. Independent of elapsed time."
                  : "Tính toán động từ tỷ lệ tính năng thực tế đã hoàn thành trên lộ trình V1.0 → V3.0, không phụ thuộc thời gian chạy."}
              </p>
            </div>

            <div className="mt-4 border-t border-[#E5EBDD] pt-3 font-mono text-[10px] text-[#737B73] dark:border-[#243129] dark:text-[#8E9B90]">
              {isEn
                ? "Source: Centralized roadmap configuration"
                : "Nguồn: Cấu hình lộ trình tập trung"}
            </div>
          </article>

          {/* Metric 2: EVOLUTION POINTS (Real Tracking default vs Optional Symbolic Growth Counter) */}
          <article className="uai-evo-glass flex flex-col justify-between rounded-xl border border-[#008F5A]/35 p-4 transition-colors hover:border-[#008F5A]/60 sm:p-5 dark:border-[#34D399]/35 dark:hover:border-[#34D399]/60">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#008F5A] dark:text-[#34D399]">
                  {counterMode === "real"
                    ? isEn
                      ? "EVOLUTION POINTS"
                      : "ĐIỂM TIẾN HÓA"
                    : isEn
                      ? "SYMBOLIC GROWTH COUNTER"
                      : "BỘ ĐẾM TĂNG TRƯỞNG BIỂU TƯỢNG"}
                </span>
                <Sparkles size={15} className="shrink-0 text-[#008F5A] dark:text-[#34D399]" aria-hidden="true" />
              </div>

              {counterMode === "real" ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span
                      data-testid="real-evolution-points"
                      className="font-mono text-3xl font-bold tabular-nums text-[#202820] dark:text-[#F4F8F2]"
                    >
                      {formatNumber(realEvolution.totalPoints, language)}
                    </span>
                    <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#008F5A] dark:text-[#34D399]">
                      {isEn ? "points" : "điểm"}
                    </span>
                    <span className="rounded-full border border-[#008F5A]/30 bg-[#EBF5EF] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#006B43] sm:ml-auto dark:border-[#34D399]/35 dark:bg-[#00A86B]/18 dark:text-[#6EE7B7]">
                      {realEvolution.eventCount}{" "}
                      {isEn ? "development events" : "sự kiện phát triển"}
                    </span>
                  </div>

                  <p className="text-xs leading-relaxed text-[#556157] dark:text-[#B5C3B8]">
                    {isEn
                      ? "Accumulated monotonically from verified, deduplicated UAI development milestones and releases."
                      : "Tích lũy đơn điệu từ các sự kiện phát triển thực tế có mã định danh duy nhất (không cộng lặp)."}
                  </p>
                </div>
              ) : (
                <SymbolicGrowthPanel language={language} />
              )}
            </div>

            <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#E5EBDD] pt-3 dark:border-[#243129]">
              {counterMode === "real" ? (
                <button
                  type="button"
                  onClick={() => setShowEventLog((open) => !open)}
                  aria-expanded={showEventLog}
                  aria-controls={`${idPrefix}-event-log`}
                  className="inline-flex min-h-8 items-center gap-1.5 font-mono text-[11px] font-semibold text-[#008F5A] transition-colors hover:text-[#006B43] cursor-pointer dark:text-[#34D399] dark:hover:text-[#6EE7B7]"
                >
                  <span>
                    {showEventLog
                      ? isEn
                        ? "Hide development event log"
                        : "Ẩn nhật ký sự kiện phát triển"
                      : isEn
                        ? "Inspect development event log"
                        : "Xem nhật ký sự kiện phát triển"}
                  </span>
                  {showEventLog ? (
                    <ChevronUp size={13} aria-hidden="true" />
                  ) : (
                    <ChevronDown size={13} aria-hidden="true" />
                  )}
                </button>
              ) : (
                <span className="font-mono text-[10px] text-[#737B73] dark:text-[#8E9B90]">
                  {isEn
                    ? "Local prototype counter · Persisted across sessions"
                    : "Bộ đếm cục bộ · Tự động lưu giữa các phiên"}
                </span>
              )}
            </div>
          </article>

          {/* Metric 3: ACTIVE DEVELOPMENT TIME */}
          <article className="uai-evo-glass flex flex-col justify-between rounded-xl border border-[#E5EBDD] p-4 transition-colors hover:border-[#008F5A]/45 sm:p-5 dark:border-[#243129] dark:hover:border-[#34D399]/45">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#008F5A] dark:text-[#34D399]">
                  {isEn ? "ACTIVE DEVELOPMENT TIME" : "THỜI GIAN PHÁT TRIỂN"}
                </span>
                <Clock size={15} className="shrink-0 text-[#008F5A] dark:text-[#34D399]" aria-hidden="true" />
              </div>

              <ActiveDevelopmentClock
                startTimestamp={EVOLUTION_CONFIG.projectStartTimestamp}
                language={language}
              />
            </div>

            <div className="mt-4 border-t border-[#E5EBDD] pt-3 font-mono text-[10px] text-[#737B73] dark:border-[#243129] dark:text-[#8E9B90]">
              {isEn
                ? "Real-time elapsed calendar duration · Not training hours"
                : "Thời gian phát triển thực tế · Không phải giờ huấn luyện AI"}
            </div>
          </article>
        </div>

        {/* Collapsible Verified Real Evolution Event Ledger */}
        {counterMode === "real" && showEventLog && (
          <div
            id={`${idPrefix}-event-log`}
            className="rounded-xl border border-[#DCE5D5] bg-[#F7F9F2] p-3.5 sm:p-5 dark:border-[#243129] dark:bg-[#0E1410]"
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#008F5A] dark:text-[#34D399]">
                {isEn
                  ? "VERIFIED DEVELOPMENT EVENTS (IDEMPOTENT LEDGER)"
                  : "NHẬT KÝ SỰ KIỆN TIẾN HÓA THỰC TẾ (ĐỊNH DANH DUY NHẤT)"}
              </p>
              <span className="font-mono text-[10px] text-[#737B73] dark:text-[#8E9B90]">
                {realEvolution.eventCount}{" "}
                {isEn ? "recorded milestones" : "cột mốc đã ghi nhận"}
              </span>
            </div>

            <ul className="divide-y divide-[#E5EBDD] dark:divide-[#243129]">
              {realEvolution.events.map((evt) => (
                <li
                  key={evt.id}
                  className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      <span className="rounded border border-[#008F5A]/30 bg-[#EBF5EF] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#006B43] dark:border-[#34D399]/35 dark:bg-[#00A86B]/18 dark:text-[#6EE7B7]">
                        {pickText(EVENT_TYPE_LABELS[evt.type], language)}
                      </span>
                      <span className="font-mono text-[10px] font-medium text-[#556157] dark:text-[#A5B3A8]">
                        {evt.module}
                      </span>
                      <span className="break-all font-mono text-[10px] text-[#737B73] dark:text-[#8E9B90]">
                        #{evt.id}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-[#202820] dark:text-[#EEF3EA]">
                      {pickText(evt.description, language)}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center justify-between gap-3 sm:flex-col sm:items-end sm:gap-1">
                    <span className="rounded-md border border-[#008F5A]/25 bg-white px-2 py-0.5 font-mono text-xs font-bold text-[#008F5A] dark:border-[#34D399]/35 dark:bg-[#131915] dark:text-[#34D399]">
                      +{formatNumber(evt.points, language)} {isEn ? "pts" : "điểm"}
                    </span>
                    <span className="font-mono text-[10px] text-[#737B73] dark:text-[#8E9B90]">
                      {formatIsoDate(evt.timestamp, language)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Metric Distinction & Governance Transparency Strip */}
        <div className="flex items-start gap-2.5 rounded-xl border border-[#DCE5D5] bg-[#F7F9F2] px-3.5 py-3 text-[11px] leading-relaxed text-[#556157] sm:px-4 dark:border-[#243129] dark:bg-[#0E1410] dark:text-[#A5B3A8]">
          <Info size={14} className="mt-0.5 shrink-0 text-[#008F5A] dark:text-[#34D399]" aria-hidden="true" />
          <p>
            {isEn
              ? "Development Progress reflects the ratio of completed roadmap features; Evolution Points track verified engineering milestones (or an optional symbolic visual counter); Active Development Time measures elapsed project duration. These metrics do not represent AI model training."
              : "Tiến độ phát triển phản ánh tỷ lệ tính năng lộ trình đã hoàn thành; Điểm tiến hóa ghi nhận các cột mốc kỹ thuật thực tế (hoặc bộ đếm biểu tượng tùy chọn); Thời gian phát triển đo thời gian vận hành dự án. Các chỉ số này không đại diện cho quá trình huấn luyện mô hình AI."}
          </p>
        </div>
      </div>
    </section>
  );
});
