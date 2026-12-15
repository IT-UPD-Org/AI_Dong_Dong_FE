interface AcademicYearSelectorProps {
  value?: string;
  onChange: (year: string | undefined) => void;
  options?: readonly string[];
}

export function AcademicYearSelector({
  value,
  onChange,
  options = [],
}: AcademicYearSelectorProps) {
  const uniqueOptions = Array.from(
    new Set([...(value ? [value] : []), ...options]),
  );

  return (
    <select
      aria-label="Chọn năm học"
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value || undefined)}
      className="min-h-9 rounded-lg border border-border bg-field px-2.5 py-1.5 text-xs font-medium text-foreground outline-none transition-colors hover:border-brand/40 focus:border-brand focus:ring-2 focus:ring-brand/20 cursor-pointer"
    >
      <option value="">Năm học hiện hành</option>
      {uniqueOptions.map((year) => (
        <option key={year} value={year}>
          Năm học {year}
        </option>
      ))}
    </select>
  );
}
