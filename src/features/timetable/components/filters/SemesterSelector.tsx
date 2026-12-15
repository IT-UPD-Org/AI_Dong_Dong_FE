interface SemesterSelectorProps {
  value?: string;
  onChange: (semester: string | undefined) => void;
}

const SEMESTERS = [
  { value: "HK1", label: "Học kỳ 1" },
  { value: "HK2", label: "Học kỳ 2" },
  { value: "HK3", label: "Học kỳ hè" },
] as const;

export function SemesterSelector({ value, onChange }: SemesterSelectorProps) {
  return (
    <select
      aria-label="Chọn học kỳ"
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value || undefined)}
      className="min-h-9 rounded-lg border border-border bg-field px-2.5 py-1.5 text-xs font-medium text-foreground outline-none transition-colors hover:border-brand/40 focus:border-brand focus:ring-2 focus:ring-brand/20 cursor-pointer"
    >
      <option value="">Học kỳ hiện hành</option>
      {SEMESTERS.map((sem) => (
        <option key={sem.value} value={sem.value}>
          {sem.label}
        </option>
      ))}
    </select>
  );
}
