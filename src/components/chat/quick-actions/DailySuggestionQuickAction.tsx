import { useMemo } from "react";
import { Sparkles } from "lucide-react";
import { getDailySuggestion, getLocalDateKey } from "../../../config/dailySuggestions";
import type { QuickActionIntent } from "../../../services/timetable/timetableTypes";

interface DailySuggestionQuickActionProps {
  onIntent: (intent: QuickActionIntent) => void;
  /** Optional reference date for deterministic testing across calendar days. */
  referenceDate?: Date;
}

export function DailySuggestionQuickAction({
  onIntent,
  referenceDate,
}: DailySuggestionQuickActionProps) {
  const dateKey = getLocalDateKey(referenceDate);

  const suggestion = useMemo(
    () => getDailySuggestion(referenceDate),
    // Recomputes only when local calendar date key changes, never on arbitrary re-renders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dateKey],
  );

  function handleClick() {
    onIntent({
      type: "DAILY_SUGGESTION",
      prompt: suggestion.prompt,
      suggestionId: suggestion.id,
    });
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className="group relative flex min-h-[120px] w-full flex-col justify-between rounded-2xl border border-border bg-card p-4 text-left shadow-2xs transition-all duration-150 hover:border-brand/50 hover:bg-hover/30 hover:shadow-sm cursor-pointer focus-visible:outline-2 focus-visible:outline-brand"
    >
      <div className="flex w-full items-start justify-between gap-2">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-text transition-colors group-hover:bg-brand group-hover:text-brand-foreground">
          <Sparkles size={18} aria-hidden="true" />
        </span>
      </div>

      <div className="mt-3 min-w-0">
        <p className="text-sm font-semibold text-foreground leading-snug">
          Gợi ý hôm nay
        </p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground line-clamp-2">
          {suggestion.description}
        </p>
      </div>
    </button>
  );
}
