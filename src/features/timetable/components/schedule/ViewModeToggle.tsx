import { CalendarDays, List } from "lucide-react";
import type { TimetableViewMode } from "../../types/timetable.types";

interface ViewModeToggleProps {
  value: TimetableViewMode;
  onChange: (mode: TimetableViewMode) => void;
}

export function ViewModeToggle({ value, onChange }: ViewModeToggleProps) {
  return (
    <div
      role="group"
      aria-label="Chế độ hiển thị lịch"
      className="inline-flex rounded-lg border border-border bg-surface p-0.5"
    >
      <button
        type="button"
        onClick={() => onChange("week")}
        aria-pressed={value === "week"}
        className={`inline-flex min-h-8 items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
          value === "week"
            ? "bg-card font-semibold text-foreground shadow-2xs"
            : "text-muted-foreground hover:text-foreground"
        }`}
      >
        <CalendarDays size={13} aria-hidden="true" />
        <span>Lịch tuần</span>
      </button>
      <button
        type="button"
        onClick={() => onChange("list")}
        aria-pressed={value === "list"}
        className={`inline-flex min-h-8 items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
          value === "list"
            ? "bg-card font-semibold text-foreground shadow-2xs"
            : "text-muted-foreground hover:text-foreground"
        }`}
      >
        <List size={13} aria-hidden="true" />
        <span>Danh sách</span>
      </button>
    </div>
  );
}
