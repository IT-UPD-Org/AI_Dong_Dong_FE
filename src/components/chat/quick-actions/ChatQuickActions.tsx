import type { QuickActionIntent } from "../../../services/timetable/timetableTypes";
import { DailySuggestionQuickAction } from "./DailySuggestionQuickAction";
import { PersonalGradeQuickAction } from "./PersonalGradeQuickAction";

interface ChatQuickActionsProps {
  onIntent: (intent: QuickActionIntent) => void;
  referenceDate?: Date;
}

/**
 * Smart Chat quick actions (Task F: redundant Timetable quick action removed;
 * users ask about schedules directly in natural language in Chat).
 */
export function ChatQuickActions({
  onIntent,
  referenceDate,
}: ChatQuickActionsProps) {
  return (
    <section
      aria-label="Trợ lý học tập thông minh"
      className="mx-auto mt-2 w-full max-w-2xl px-1 sm:px-0 select-none"
    >
      <div className="mb-3 text-left">
        <h3 className="text-sm font-semibold text-foreground">
          Trợ lý học tập thông minh
        </h3>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Chọn một trợ lý hoặc hỏi trực tiếp về lịch học, phòng học và học vụ.
        </p>
      </div>

      <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
        <PersonalGradeQuickAction />
        <DailySuggestionQuickAction
          onIntent={onIntent}
          referenceDate={referenceDate}
        />
      </div>
    </section>
  );
}
