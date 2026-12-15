import { ChevronLeft, ChevronRight, RefreshCw, Search } from "lucide-react";
import type { DataLoadStatus } from "../../types/academic-analytics";
import type { Student, StudentStatus } from "../../types/student";
import { StudentListSkeleton } from "./AnalyticsSkeletons";

interface StudentListPanelProps {
  classId: string;
  students: Student[];
  totalStudents: number | null;
  status: DataLoadStatus;
  statusMessage: string | null;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  statusFilter: "all" | StudentStatus;
  onStatusFilterChange: (value: "all" | StudentStatus) => void;
  selectedStudentId: string | null;
  onSelectStudent: (student: Student) => void;
  onRetry: () => void;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
}

export function StudentListPanel({
  classId,
  students,
  totalStudents,
  status,
  statusMessage,
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  selectedStudentId,
  onSelectStudent,
  onRetry,
  page,
  pageSize,
  onPageChange,
}: StudentListPanelProps) {
  // Search and status filtering are done by the server; the list is shown as received.
  const filteredStudents = students;
  const hasActiveFilter = searchQuery.trim() !== "" || statusFilter !== "all";
  const totalPages =
    totalStudents === null ? null : Math.max(1, Math.ceil(totalStudents / pageSize));

  // Keep the controls enabled while loading so typing does not lose focus.
  const controlsDisabled = !classId || status === "not_connected";

  return (
    <aside
      aria-labelledby="student-list-heading"
      className="flex min-w-0 flex-col rounded-xl border border-border-subtle bg-card lg:max-h-[calc(100dvh-15rem)]"
    >
      {/* Compact Header & Filter Controls */}
      <div className="shrink-0 space-y-3 border-b border-border-subtle p-4">
        <div className="flex items-baseline justify-between gap-2">
          <h3
            id="student-list-heading"
            className="text-sm font-semibold text-foreground"
          >
            Danh sách sinh viên
          </h3>
          {status === "ready" && totalStudents !== null && (
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              {totalStudents} SV
            </span>
          )}
        </div>

        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search
              size={13}
              aria-hidden="true"
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <input
              type="text"
              value={searchQuery}
              disabled={controlsDisabled}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Tìm tên, mã sinh viên..."
              aria-label="Tìm theo tên hoặc mã sinh viên"
              className="h-8 w-full rounded-lg border border-border-subtle bg-field pl-8 pr-2.5 text-xs text-foreground outline-none transition-colors focus:border-brand disabled:cursor-not-allowed disabled:opacity-50"
            />
          </div>
          <select
            aria-label="Lọc trạng thái sinh viên"
            value={statusFilter}
            disabled={controlsDisabled}
            onChange={(e) =>
              onStatusFilterChange(e.target.value as "all" | StudentStatus)
            }
            className="h-8 rounded-lg border border-border-subtle bg-field px-2 text-xs text-foreground outline-none focus:border-brand disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
          >
            <option value="all">Tất cả</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
      </div>

      {/* Independent Scrollable List Body */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {status === "loading" ? (
          <StudentListSkeleton rows={6} />
        ) : status === "error" ? (
          <div
            role="alert"
            className="flex flex-col items-center justify-center gap-2.5 px-5 py-10 text-center"
          >
            <p className="text-xs font-semibold text-foreground">
              Không thể tải danh sách sinh viên
            </p>
            <p className="text-xs text-muted-foreground">
              {statusMessage || "Đã xảy ra lỗi khi kết nối máy chủ."}
            </p>
            <button
              type="button"
              onClick={onRetry}
              className="mt-1 inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-medium text-foreground hover:border-brand hover:text-brand-text cursor-pointer"
            >
              <RefreshCw size={12} aria-hidden="true" />
              Thử lại
            </button>
          </div>
        ) : status === "not_connected" ? (
          <div className="px-5 py-10 text-center space-y-2">
            <p className="text-sm font-medium text-foreground">
              Chưa có dữ liệu sinh viên
            </p>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Thông tin sinh viên sẽ được đồng bộ từ hệ thống quản lý đào tạo của Nhà trường.
            </p>
            <p className="pt-1 font-mono text-[10px] uppercase tracking-wider text-fg-disabled">
              API chưa kết nối
            </p>
          </div>
        ) : !classId || status === "empty" || filteredStudents.length === 0 ? (
          <div className="px-5 py-10 text-center space-y-1.5">
            <p className="text-sm font-medium text-foreground">
              {!classId
                ? "Chưa chọn lớp quản lý"
                : !hasActiveFilter
                  ? "Chưa có dữ liệu sinh viên"
                  : "Không tìm thấy sinh viên phù hợp"}
            </p>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {!classId
                ? "Chọn một lớp học ở phía trên để xem danh sách sinh viên."
                : !hasActiveFilter
                  ? "Quản trị viên có thể nhập danh sách sinh viên của lớp tại Quản trị → Lớp & phân công."
                  : "Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc trạng thái."}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-border-subtle">
            {filteredStudents.map((student) => {
              const isSelected = selectedStudentId === student.id;
              const isActive = student.status === "active";
              const chatCount = student.conversation_count;

              return (
                <li key={student.id}>
                  <button
                    type="button"
                    onClick={() => onSelectStudent(student)}
                    className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors outline-none focus-visible:bg-brand-soft/60 cursor-pointer ${
                      isSelected ? "bg-brand-soft/55" : "hover:bg-hover/70"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium text-foreground">
                        {student.full_name}
                      </p>
                      <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                        <span className="font-mono">{student.student_code}</span>
                        {typeof chatCount === "number" && chatCount > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-brand-text">
                              {chatCount} hội thoại
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <span
                      className={`inline-flex shrink-0 items-center gap-1.5 text-[11px] ${
                        isActive ? "text-brand-text" : "text-muted-foreground"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`size-1.5 rounded-full ${
                          isActive ? "bg-brand" : "bg-fg-disabled"
                        }`}
                      />
                      {isActive ? "Active" : "Inactive"}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Server-side pager */}
      {totalPages !== null && totalPages > 1 && (
        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-border-subtle px-4 py-2 text-xs">
          <button
            type="button"
            onClick={() => onPageChange(page - 1)}
            disabled={status === "loading" || page <= 1}
            className="inline-flex h-7 items-center gap-1 rounded-md border border-border px-2 text-foreground hover:bg-hover disabled:pointer-events-none disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft size={12} aria-hidden="true" /> Trước
          </button>
          <span className="text-muted-foreground" aria-live="polite">
            Trang {page}/{totalPages}
          </span>
          <button
            type="button"
            onClick={() => onPageChange(page + 1)}
            disabled={status === "loading" || page >= totalPages}
            className="inline-flex h-7 items-center gap-1 rounded-md border border-border px-2 text-foreground hover:bg-hover disabled:pointer-events-none disabled:opacity-40 cursor-pointer"
          >
            Sau <ChevronRight size={12} aria-hidden="true" />
          </button>
        </div>
      )}
    </aside>
  );
}
