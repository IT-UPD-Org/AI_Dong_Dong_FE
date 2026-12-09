import evolutionConfigJson from "../data/evolutionConfig.json";
import type { LocalizedText, RoadmapMilestone } from "../data/visionaryData";

export type EvolutionEventType =
  | "feature_completed"
  | "knowledge_base_updated"
  | "document_collection_integrated"
  | "ai_capability_improved"
  | "workflow_deployed"
  | "security_performance_improved";

export interface EvolutionEvent {
  id: string;
  type: EvolutionEventType;
  description: LocalizedText;
  points: number;
  timestamp: string;
  module: string;
}

export interface EvolutionConfig {
  projectStartTimestamp: string;
  symbolicGrowth: {
    intervalSeconds: number;
    dailyCarryoverRate: number;
  };
  events: EvolutionEvent[];
}

export const EVOLUTION_CONFIG: EvolutionConfig =
  evolutionConfigJson as EvolutionConfig;

export interface MilestoneFeatureProgress {
  id: string;
  version: RoadmapMilestone["version"];
  stage: string;
  completed: number;
  total: number;
  percent: number;
}

export interface RoadmapProgressMetrics {
  completedFeatures: number;
  totalFeatures: number;
  /** Exact percentage rounded to 1 decimal place (0..100), never hardcoded. */
  percentage: number;
  /** Highest version with at least one completed feature or active rollout. */
  currentStageLabel: string;
  currentVersion: RoadmapMilestone["version"];
  byMilestone: MilestoneFeatureProgress[];
}

/**
 * Dynamically calculates roadmap completion metrics from centralized milestone data.
 * Never auto-completes a version when only part of its features are done.
 */
export function computeRoadmapProgress(
  milestones: readonly RoadmapMilestone[],
): RoadmapProgressMetrics {
  let completedFeatures = 0;
  let totalFeatures = 0;

  const byMilestone: MilestoneFeatureProgress[] = milestones.map((m) => {
    const total = m.features.length;
    const completed = m.features.filter((f) => f.status === "completed").length;
    completedFeatures += completed;
    totalFeatures += total;
    return {
      id: m.id,
      version: m.version,
      stage: m.stage,
      completed,
      total,
      percent: total > 0 ? Math.round((completed / total) * 1000) / 10 : 0,
    };
  });

  const percentage =
    totalFeatures > 0
      ? Math.round((completedFeatures / totalFeatures) * 1000) / 10
      : 0;

  // Identify the active development stage: first milestone with partial completion,
  // otherwise the latest milestone with completed features, or fallback to first milestone.
  const partialMilestone = byMilestone.find(
    (m) => m.completed > 0 && m.completed < m.total,
  );
  const lastActiveMilestone = [...byMilestone]
    .reverse()
    .find((m) => m.completed > 0);
  const active = partialMilestone ?? lastActiveMilestone ?? byMilestone[0];

  return {
    completedFeatures,
    totalFeatures,
    percentage,
    currentStageLabel: active ? `${active.version} · ${active.stage}` : "V1.0",
    currentVersion: active?.version ?? "V1.0",
    byMilestone,
  };
}

export interface RealEvolutionSummary {
  events: EvolutionEvent[];
  totalPoints: number;
  eventCount: number;
  latestEvent: EvolutionEvent | null;
}

const PROTOTYPE_EVENTS_STORAGE_KEY = "uai_evolution_prototype_events_v1";

/**
 * Deduplicates evolution events strictly by unique `event.id` so points are never
 * awarded twice for the same event, and guarantees a monotonic non-decreasing total.
 */
export function computeRealEvolutionSummary(
  baseEvents: readonly EvolutionEvent[],
  extraEvents: readonly EvolutionEvent[] = [],
  previousTotal = 0,
): RealEvolutionSummary {
  const seen = new Map<string, EvolutionEvent>();

  for (const evt of [...baseEvents, ...extraEvents]) {
    const id = evt.id?.trim();
    if (!id || seen.has(id)) continue;
    const safePoints = Number.isFinite(evt.points) ? Math.max(0, Math.floor(evt.points)) : 0;
    seen.set(id, { ...evt, id, points: safePoints });
  }

  const events = Array.from(seen.values()).sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
  );

  const computedTotal = events.reduce((sum, evt) => sum + evt.points, 0);
  const totalPoints = Math.max(previousTotal, computedTotal);

  return {
    events,
    totalPoints,
    eventCount: events.length,
    latestEvent: events[0] ?? null,
  };
}

export function loadPrototypeExtraEvents(): EvolutionEvent[] {
  try {
    const raw = localStorage.getItem(PROTOTYPE_EVENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as EvolutionEvent[]) : [];
  } catch {
    return [];
  }
}

/**
 * Idempotently records a local prototype development event by unique Event ID.
 * In multi-user production, events must be persisted and timestamped server-side.
 */
export function registerPrototypeEvent(event: EvolutionEvent): EvolutionEvent[] {
  const existing = loadPrototypeExtraEvents();
  if (
    existing.some((e) => e.id === event.id) ||
    EVOLUTION_CONFIG.events.some((e) => e.id === event.id)
  ) {
    return existing;
  }
  const next = [event, ...existing];
  try {
    localStorage.setItem(PROTOTYPE_EVENTS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota issues
  }
  return next;
}

export interface ActiveDevelopmentDuration {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalSeconds: number;
}

export function computeActiveDevelopmentDuration(
  projectStartTimestamp: string,
  nowMs: number = Date.now(),
): ActiveDevelopmentDuration {
  const startMs = Date.parse(projectStartTimestamp);
  if (Number.isNaN(startMs)) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, totalSeconds: 0 };
  }
  const totalSeconds = Math.max(0, Math.floor((nowMs - startMs) / 1000));
  const days = Math.floor(totalSeconds / 86_400);
  const hours = Math.floor((totalSeconds % 86_400) / 3_600);
  const minutes = Math.floor((totalSeconds % 3_600) / 60);
  const seconds = totalSeconds % 60;
  return { days, hours, minutes, seconds, totalSeconds };
}

/* ============================================================================
 * OPTIONAL SYMBOLIC GROWTH COUNTER ENGINE (TIMESTAMP-BASED + IDEMPOTENT ROLLOVER)
 *
 * Daily rollover formula at local midnight:
 *   B(n+1) = B(n) + 0.10 * G(n)
 *
 * - Adds exactly 1 point every 10 seconds based on elapsed timestamps (resilient to
 *   inactive tabs, route transitions, and refreshes).
 * - At local midnight: transfers 10% of day N's accumulated points G(n) into B(n+1),
 *   resets daily counter to 0, discards unfinished interval remainder, preserves
 *   unlimited lifetimePoints, and records day N in `appliedRolloverDays` for strict
 *   idempotency.
 * ============================================================================ */

export interface SymbolicGrowthState {
  /** Baseline B(n) at the start of `dayKey` (monotonically non-decreasing). */
  baseline: number;
  /** Unlimited lifetime accumulated points across all completed intervals. */
  lifetimePoints: number;
  /** Local calendar day key ("YYYY-MM-DD") for day N. */
  dayKey: string;
  /** Local timestamp (ms) when day N's counting window started. */
  dayWindowStartMs: number;
  /** Last processed timestamp (ms) within `dayKey` to avoid double-counting deltas. */
  lastProcessedMs: number;
  /** History of local day keys whose rollover bonus has already been applied. */
  appliedRolloverDays: string[];
}

export interface SymbolicGrowthSnapshot {
  state: SymbolicGrowthState;
  /** Points G(n) accumulated during the current local day. */
  dailyPoints: number;
  /** Current day combined display: B(n) + G(n). */
  dailyTotalWithBaseline: number;
  /** Preview of tomorrow's baseline: B(n) + 0.10 * G(n). */
  nextDayBaselinePreview: number;
  /** Milliseconds until the next +1 point interval completes (1..intervalMs). */
  msUntilNextPoint: number;
  /** Progress fraction (0..1) inside the current 10-second interval. */
  intervalProgress: number;
  /** True if at least one local midnight rollover occurred during this step. */
  rolledOver: boolean;
}

const SYMBOLIC_STORAGE_KEY = "uai_symbolic_growth_v1";
const MAX_TRACKED_ROLLOVER_DAYS = 90;

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Formats a Date into `YYYY-MM-DD` strictly in the user's local timezone. */
export function getLocalDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Parses `YYYY-MM-DD` and returns local midnight timestamp for the NEXT calendar day. */
export function getNextLocalDayStartMs(dayKey: string): number {
  const [y, m, d] = dayKey.split("-").map(Number);
  return new Date(y, m - 1, d + 1, 0, 0, 0, 0).getTime();
}

export function createInitialSymbolicGrowthState(
  nowMs: number = Date.now(),
): SymbolicGrowthState {
  const dayKey = getLocalDayKey(new Date(nowMs));
  return {
    baseline: 0,
    lifetimePoints: 0,
    dayKey,
    dayWindowStartMs: nowMs,
    lastProcessedMs: nowMs,
    appliedRolloverDays: [],
  };
}

/**
 * Pure, idempotent timestamp advancement for the optional symbolic growth counter.
 * Handles inactive tabs, multi-day gaps, local midnight rollovers, and clock jitter.
 */
export function advanceSymbolicGrowthState(
  prevState: SymbolicGrowthState,
  nowMs: number,
  options: { intervalSeconds?: number; dailyCarryoverRate?: number } = {},
): SymbolicGrowthSnapshot {
  const intervalMs =
    Math.max(1, options.intervalSeconds ?? EVOLUTION_CONFIG.symbolicGrowth.intervalSeconds) *
    1000;
  const carryoverRate =
    options.dailyCarryoverRate ?? EVOLUTION_CONFIG.symbolicGrowth.dailyCarryoverRate;

  const safeNowMs = Math.max(nowMs, prevState.lastProcessedMs);
  const currentDayKey = getLocalDayKey(new Date(safeNowMs));

  let baseline = prevState.baseline;
  let lifetimePoints = prevState.lifetimePoints;
  let dayKey = prevState.dayKey;
  let dayWindowStartMs = prevState.dayWindowStartMs;
  let lastProcessedMs = prevState.lastProcessedMs;
  const appliedSet = new Set<string>(prevState.appliedRolloverDays);
  let rolledOver = false;

  // Step through any crossed local midnight boundaries (idempotent per dayKey).
  // Cap iterations defensively (e.g., 3650 days = 10 years) to protect against malformed dates.
  let guard = 0;
  while (dayKey < currentDayKey && guard < 3650) {
    guard++;
    const nextDayStartMs = getNextLocalDayStartMs(dayKey);

    // Whole completed intervals during `dayKey` before local midnight; remainder is discarded.
    const finalDayG = Math.floor(
      Math.max(0, nextDayStartMs - dayWindowStartMs) / intervalMs,
    );
    const alreadyAccountedG = Math.floor(
      Math.max(0, lastProcessedMs - dayWindowStartMs) / intervalMs,
    );
    const remainingDayPoints = Math.max(0, finalDayG - alreadyAccountedG);
    lifetimePoints += remainingDayPoints;

    // Idempotent daily rollover: B(n+1) = B(n) + 0.10 * G(n)
    if (!appliedSet.has(dayKey)) {
      baseline = round2(baseline + carryoverRate * finalDayG);
      appliedSet.add(dayKey);
      rolledOver = true;
    }

    // Begin next local day cleanly at midnight (daily counter resets to 0).
    dayKey = getLocalDayKey(new Date(nextDayStartMs));
    dayWindowStartMs = nextDayStartMs;
    lastProcessedMs = nextDayStartMs;
  }

  // Advance within the current local day using exact timestamp math.
  const elapsedInDayMs = Math.max(0, safeNowMs - dayWindowStartMs);
  const dailyPoints = Math.floor(elapsedInDayMs / intervalMs);
  const prevDailyPoints = Math.floor(
    Math.max(0, lastProcessedMs - dayWindowStartMs) / intervalMs,
  );
  const deltaPoints = Math.max(0, dailyPoints - prevDailyPoints);

  lifetimePoints += deltaPoints;
  lastProcessedMs = safeNowMs;

  const appliedRolloverDays = Array.from(appliedSet).slice(-MAX_TRACKED_ROLLOVER_DAYS);
  const nextState: SymbolicGrowthState = {
    baseline,
    lifetimePoints,
    dayKey,
    dayWindowStartMs,
    lastProcessedMs,
    appliedRolloverDays,
  };

  const remainderMs = elapsedInDayMs % intervalMs;
  const msUntilNextPoint = intervalMs - remainderMs;
  const intervalProgress = remainderMs / intervalMs;

  return {
    state: nextState,
    dailyPoints,
    dailyTotalWithBaseline: round2(baseline + dailyPoints),
    nextDayBaselinePreview: round2(baseline + carryoverRate * dailyPoints),
    msUntilNextPoint,
    intervalProgress,
    rolledOver,
  };
}

export function loadSymbolicGrowthState(nowMs: number = Date.now()): SymbolicGrowthState {
  try {
    const raw = localStorage.getItem(SYMBOLIC_STORAGE_KEY);
    if (!raw) {
      const initial = createInitialSymbolicGrowthState(nowMs);
      saveSymbolicGrowthState(initial);
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<SymbolicGrowthState>;
    if (
      typeof parsed.baseline === "number" &&
      typeof parsed.lifetimePoints === "number" &&
      typeof parsed.dayKey === "string" &&
      typeof parsed.dayWindowStartMs === "number" &&
      typeof parsed.lastProcessedMs === "number"
    ) {
      return {
        baseline: Math.max(0, parsed.baseline),
        lifetimePoints: Math.max(0, parsed.lifetimePoints),
        dayKey: parsed.dayKey,
        dayWindowStartMs: parsed.dayWindowStartMs,
        lastProcessedMs: parsed.lastProcessedMs,
        appliedRolloverDays: Array.isArray(parsed.appliedRolloverDays)
          ? parsed.appliedRolloverDays.filter((x): x is string => typeof x === "string")
          : [],
      };
    }
  } catch {
    // ignore corrupted storage
  }
  const initial = createInitialSymbolicGrowthState(nowMs);
  saveSymbolicGrowthState(initial);
  return initial;
}

export function saveSymbolicGrowthState(state: SymbolicGrowthState): void {
  try {
    localStorage.setItem(SYMBOLIC_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function formatNumber(value: number, locale: "vi" | "en", maxDecimals = 0): string {
  return new Intl.NumberFormat(locale === "en" ? "en-US" : "vi-VN", {
    maximumFractionDigits: maxDecimals,
  }).format(value);
}
