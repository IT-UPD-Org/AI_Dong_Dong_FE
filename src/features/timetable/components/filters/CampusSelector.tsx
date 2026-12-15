import { Building2 } from "lucide-react";
import { TIMETABLE_CAMPUS_LIST } from "../../constants/campus";

interface CampusSelectorProps {
  value?: string;
  onChange: (campus: string | undefined) => void;
  allowAll?: boolean;
  id?: string;
  className?: string;
}

export function CampusSelector({
  value,
  onChange,
  allowAll = true,
  id = "timetable-campus-select",
  className = "",
}: CampusSelectorProps) {
  return (
    <div className={`relative flex items-center ${className}`}>
      <Building2
        size={14}
        aria-hidden="true"
        className="pointer-events-none absolute left-2.5 text-muted-foreground"
      />
      <select
        id={id}
        aria-label="Chọn cơ sở học tập"
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value || undefined)}
        className="min-h-9 w-full appearance-none rounded-lg border border-border bg-field py-1.5 pl-8 pr-7 text-xs font-medium text-foreground outline-none transition-colors hover:border-brand/40 focus:border-brand focus:ring-2 focus:ring-brand/20 cursor-pointer"
      >
        {allowAll && <option value="">Tất cả cơ sở</option>}
        {TIMETABLE_CAMPUS_LIST.map((campus) => (
          <option key={campus.code} value={campus.code}>
            {campus.displayName}
          </option>
        ))}
      </select>
    </div>
  );
}
