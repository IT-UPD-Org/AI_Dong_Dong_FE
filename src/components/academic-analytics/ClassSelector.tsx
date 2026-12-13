import { ChevronDown, GraduationCap } from "lucide-react";
import type { ManagedClass } from "../../types/teacher";

interface ClassSelectorProps {
  classes: ManagedClass[];
  selectedClassId: string;
  onSelectClass: (classId: string) => void;
  disabled?: boolean;
}

export function ClassSelector({
  classes,
  selectedClassId,
  onSelectClass,
  disabled = false,
}: ClassSelectorProps) {
  const hasClasses = classes.length > 0;

  return (
    <div className="flex flex-col gap-1 sm:min-w-[220px]">
      <label
        htmlFor="teacher-class-selector"
        className="text-[11px] font-medium uppercase tracking-[0.1em] text-muted-foreground"
      >
        Lớp đang quản lý
      </label>
      <div className="relative">
        <GraduationCap
          size={15}
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand-text"
        />
        <select
          id="teacher-class-selector"
          aria-label="Lớp đang quản lý"
          value={selectedClassId}
          disabled={disabled || !hasClasses}
          onChange={(e) => onSelectClass(e.target.value)}
          className="h-10 w-full appearance-none rounded-lg border border-border bg-field pl-9 pr-9 text-sm font-semibold text-foreground shadow-2xs outline-none transition-colors hover:border-brand/60 focus:border-brand disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
        >
          {!hasClasses ? (
            <option value="">Chưa có lớp được phân công</option>
          ) : (
            classes.map((cls) => {
              const metaParts = [cls.major, cls.academic_year].filter(Boolean);
              const label =
                metaParts.length > 0
                  ? `${cls.class_name} · ${metaParts.join(" · ")}`
                  : cls.class_name;
              return (
                <option key={cls.class_id} value={cls.class_id}>
                  {label}
                </option>
              );
            })
          )}
        </select>
        <ChevronDown
          size={15}
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
        />
      </div>
    </div>
  );
}
