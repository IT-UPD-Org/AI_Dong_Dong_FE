import type { TimetablePermissionKey } from "../types/timetable-permissions.types";

export const ADMIN_TIMETABLE_BASE_PATH = "/admin/timetable";

export interface TimetableNavItem {
  id: string;
  path: string;
  label: string;
  shortLabel: string;
  description: string;
  permission: TimetablePermissionKey;
  end?: boolean;
}

export const TIMETABLE_NAV_ITEMS: readonly TimetableNavItem[] = [
  {
    id: "overview",
    path: "/admin/timetable",
    label: "Tổng quan",
    shortLabel: "Tổng quan",
    description: "Toàn cảnh lịch học, lịch thi, chỉ số tuần và trạng thái đồng bộ",
    permission: "can_view_overview",
    end: true,
  },
  {
    id: "classes",
    path: "/admin/timetable/classes",
    label: "Lịch theo lớp",
    shortLabel: "Theo lớp",
    description: "Quản lý và tra cứu lịch học theo mã lớp và lớp ghép",
    permission: "can_view_classes",
  },
  {
    id: "lecturers",
    path: "/admin/timetable/lecturers",
    label: "Giảng viên",
    shortLabel: "Giảng viên",
    description: "Quản lý lịch giảng dạy theo họ tên và khoa",
    permission: "can_view_lecturers",
  },
  {
    id: "rooms",
    path: "/admin/timetable/rooms",
    label: "Phòng học",
    shortLabel: "Phòng học",
    description: "Lịch sử dụng phòng, kiểm tra phòng trống và liên kết bản đồ",
    permission: "can_view_rooms",
  },
  {
    id: "exams",
    path: "/admin/timetable/exams",
    label: "Lịch thi",
    shortLabel: "Lịch thi",
    description: "Quản lý lịch thi kết thúc học phần độc lập với lịch học",
    permission: "can_view_exams",
  },
  {
    id: "changes",
    path: "/admin/timetable/changes",
    label: "Thay đổi lịch",
    shortLabel: "Thay đổi",
    description: "Đối chiếu thay đổi phòng, giờ học, giảng viên giữa các phiên bản",
    permission: "can_view_changes",
  },
  {
    id: "sources",
    path: "/admin/timetable/sources",
    label: "Tài liệu nguồn",
    shortLabel: "Nguồn",
    description: "Theo dõi tệp Excel/PDF nguồn và cảnh báo trích xuất (chỉ đọc)",
    permission: "can_view_sources",
  },
  {
    id: "sync",
    path: "/admin/timetable/sync",
    label: "Đồng bộ",
    shortLabel: "Đồng bộ",
    description: "Nhật ký đồng bộ và quy trình phê duyệt phát hành",
    permission: "can_view_sync_logs",
  },
];

export const NO_LECTURER_PHONE_GUIDANCE =
  "Hiện chưa có số điện thoại giảng viên trong dữ liệu. Bạn có thể gặp trực tiếp giảng viên khi lên lớp hoặc liên hệ giảng viên chủ nhiệm.";
