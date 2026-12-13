import type { ResolvedTeacherProfile } from "../../types/teacher";
import { ClassSelector } from "./ClassSelector";

interface TeacherHeaderProps {
  teacher: ResolvedTeacherProfile | null;
  loadingTeacher: boolean;
  selectedClassId: string;
  onSelectClass: (classId: string) => void;
}

export function TeacherHeader({
  teacher,
  loadingTeacher,
  selectedClassId,
  onSelectClass,
}: TeacherHeaderProps) {
  return (
    <section
      aria-labelledby="student-management-heading"
      className="flex flex-col gap-4 border-b border-border-subtle pb-5 lg:flex-row lg:items-end lg:justify-between"
    >
      <div className="min-w-0 max-w-3xl space-y-1.5">
        <h2
          id="student-management-heading"
          className="text-xl font-bold tracking-tight text-foreground sm:text-2xl"
        >
          Quản lý Sinh viên
        </h2>
        <p className="text-xs leading-relaxed text-muted-foreground sm:text-[13px]">
          Dành cho Giảng viên chủ nhiệm và Cố vấn học tập – Theo dõi tình hình học tập, hỗ trợ sinh
          viên và phát hiện các vấn đề thông qua trí tuệ nhân tạo.
        </p>

        {/* Quiet Teacher Identity Line */}
        {loadingTeacher ? (
          <div className="pt-1 flex items-center gap-3 animate-pulse">
            <div className="h-3.5 w-40 rounded bg-muted" />
            <div className="h-3.5 w-48 rounded bg-muted" />
          </div>
        ) : (
          <p className="pt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span>
              Giảng viên:{" "}
              <strong className="font-semibold text-foreground">
                {teacher?.display_name || "Chưa xác định"}
              </strong>
            </span>
            <span aria-hidden="true" className="text-border">
              |
            </span>
            <span>
              Vai trò:{" "}
              <span className="font-medium text-fg-secondary">
                {teacher?.role_label || "Giảng viên chủ nhiệm / Cố vấn học tập"}
              </span>
            </span>
          </p>
        )}
      </div>

      {/* Right: Clean Class Selector */}
      <div className="w-full shrink-0 lg:w-auto">
        <ClassSelector
          classes={teacher?.classes ?? []}
          selectedClassId={selectedClassId}
          onSelectClass={onSelectClass}
          disabled={loadingTeacher}
        />
      </div>
    </section>
  );
}
