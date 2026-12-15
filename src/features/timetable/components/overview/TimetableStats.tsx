import {
  Building2,
  CalendarCheck,
  ClockAlert,
  FileText,
  GraduationCap,
  UserCheck,
} from "lucide-react";
import { Link } from "react-router-dom";
import type { TimetableFilters } from "../../types/timetable-api.types";
import type { TimetablePermissions } from "../../types/timetable-permissions.types";
import type { TimetableOverviewStats } from "../../types/timetable.types";
import { buildTimetableDeepLink } from "../../utils/timetable-filter";

interface TimetableStatsProps {
  stats: TimetableOverviewStats;
  filters: TimetableFilters;
  permissions: TimetablePermissions;
}

export function TimetableStats({ stats, filters, permissions }: TimetableStatsProps) {
  const baseQuery = {
    campus: filters.campus,
    academic_year: filters.academic_year,
    semester: filters.semester,
    week: filters.week,
  };

  const items = [
    {
      key: "sessions",
      label: "Tổng buổi học",
      value: stats.total_sessions,
      sub: "Lịch học chính khóa & bổ sung",
      Icon: CalendarCheck,
      to: permissions.can_view_classes
        ? buildTimetableDeepLink("/admin/timetable/classes", baseQuery)
        : null,
    },
    {
      key: "classes",
      label: "Tổng số lớp",
      value: stats.total_classes,
      sub: "Tính theo mã lớp chuẩn hóa",
      Icon: GraduationCap,
      to: permissions.can_view_classes
        ? buildTimetableDeepLink("/admin/timetable/classes", baseQuery)
        : null,
    },
    {
      key: "lecturers",
      label: "Giảng viên có lịch",
      value: stats.total_lecturers,
      sub: "Có phân công trong tuần",
      Icon: UserCheck,
      to: permissions.can_view_lecturers
        ? buildTimetableDeepLink("/admin/timetable/lecturers", baseQuery)
        : null,
    },
    {
      key: "rooms",
      label: "Phòng đang dùng",
      value: stats.total_rooms_used,
      sub: "Lý thuyết & phòng máy",
      Icon: Building2,
      to: permissions.can_view_rooms
        ? buildTimetableDeepLink("/admin/timetable/rooms", baseQuery)
        : null,
    },
    {
      key: "exams",
      label: "Ca thi",
      value: stats.total_exams,
      sub: "Tách biệt khỏi lịch học",
      Icon: FileText,
      to: permissions.can_view_exams
        ? buildTimetableDeepLink("/admin/timetable/exams", baseQuery)
        : null,
    },
    {
      key: "makeup",
      label: "Buổi học bù",
      value: stats.makeup_sessions,
      sub: "Lịch bổ sung trong tuần",
      Icon: ClockAlert,
      to: permissions.can_view_classes
        ? buildTimetableDeepLink("/admin/timetable/classes", {
            ...baseQuery,
            session_category: "MAKEUP",
          })
        : null,
    },
  ];

  return (
    <section
      aria-label="Chỉ số tổng quan tuần học"
      className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6"
    >
      {items.map(({ key, label, value, sub, Icon, to }) => {
        const body = (
          <div className="flex h-full flex-col justify-between rounded-xl border border-border bg-card p-3.5 transition-colors hover:border-brand/40">
            <div className="flex items-center justify-between gap-2 text-muted-foreground">
              <span className="text-xs font-medium">{label}</span>
              <Icon size={15} className="shrink-0 text-brand-text" aria-hidden="true" />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-foreground tabular-nums">
              {value}
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">{sub}</p>
          </div>
        );

        return to ? (
          <Link key={key} to={to} className="block focus-visible:outline-2 focus-visible:outline-brand rounded-xl">
            {body}
          </Link>
        ) : (
          <div key={key}>{body}</div>
        );
      })}
    </section>
  );
}
