import { RotateCcw } from "lucide-react";
import type { TimetableFilters as TimetableFiltersType } from "../../types/timetable-api.types";
import type { TimetableWeek } from "../../types/timetable.types";
import { AcademicYearSelector } from "./AcademicYearSelector";
import { CampusSelector } from "./CampusSelector";
import { SemesterSelector } from "./SemesterSelector";
import { WeekSelector } from "./WeekSelector";

interface TimetableFiltersProps {
  filters: TimetableFiltersType;
  weeks: readonly TimetableWeek[];
  onChange: (patch: Partial<TimetableFiltersType>) => void;
  onReset: () => void;
}

export function TimetableFilters({
  filters,
  weeks,
  onChange,
  onReset,
}: TimetableFiltersProps) {
  const yearOptions = Array.from(new Set(weeks.map((w) => w.academic_year).filter(Boolean)));
  const hasCustomFilter = Boolean(
    filters.campus ||
      filters.academic_year ||
      filters.semester ||
      filters.week !== undefined ||
      filters.date ||
      filters.date_from ||
      filters.date_to ||
      filters.class_code ||
      filters.lecturer ||
      filters.room ||
      filters.q ||
      filters.session_category,
  );

  return (
    <div
      aria-label="Bộ lọc thời khóa biểu"
      className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-3"
    >
      <CampusSelector
        value={filters.campus}
        onChange={(campus) => onChange({ campus })}
        className="w-full sm:w-48"
      />

      <AcademicYearSelector
        value={filters.academic_year}
        options={yearOptions}
        onChange={(academic_year) => onChange({ academic_year })}
      />

      <SemesterSelector
        value={filters.semester}
        onChange={(semester) => onChange({ semester })}
      />

      <WeekSelector
        week={filters.week}
        weeks={weeks}
        onChange={(week) => onChange({ week })}
      />

      {hasCustomFilter && (
        <button
          type="button"
          onClick={onReset}
          className="ml-auto inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-fg-secondary transition-colors hover:bg-hover hover:text-foreground cursor-pointer"
        >
          <RotateCcw size={13} aria-hidden="true" />
          <span>Đặt lại bộ lọc</span>
        </button>
      )}
    </div>
  );
}
