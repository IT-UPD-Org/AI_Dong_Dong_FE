import {
  Activity,
  Building2,
  Calendar,
  CalendarClock,
  ClipboardCheck,
  FlaskConical,
  GraduationCap,
  Landmark,
  LineChart,
  Users,
  type LucideIcon,
} from "lucide-react";
import type {
  DataSourceOrigin,
  ReportCategory,
  ReportCategoryId,
  ReportStatus,
  ReportSummary,
} from "../../api/reports.api";

export type NotificationSectionId = "overview" | "department" | "faculty" | "event";
export type OrganizationalSectionId = Exclude<NotificationSectionId, "overview">;

/** Exactly 9 supported notification/report categories (Executive Summary intentionally excluded). */
export type ActiveReportCategoryId = Exclude<ReportCategoryId, "executive_summary">;

export type NotificationPriority = "high" | "medium" | "normal";
export type NotificationSortBy = "newest" | "oldest" | "priority" | "deadline";

export interface NotificationSubnavItem {
  id: NotificationSectionId;
  label: string;
  description: string;
}

export interface NotificationCategoryDefinition {
  id: ActiveReportCategoryId;
  section: OrganizationalSectionId;
  name: string;
  shortName: string;
  description: string;
  responsibleUnit: string;
  defaultTemplate: string;
  Icon: LucideIcon;
  badgeClass: string;
}

export interface NormalizedNotificationItem {
  id: string;
  title: string;
  excerpt: string;
  content: string;
  section: OrganizationalSectionId;
  category: ActiveReportCategoryId;
  source_unit: string;
  reporting_period: string;
  created_at: string;
  updated_at: string;
  deadline: string | null;
  priority: NotificationPriority;
  status: ReportStatus;
  read_status: boolean;
  created_by: string;
  created_by_name: string;
  data_origin: DataSourceOrigin;
  raw: ReportSummary;
}

export const NOTIFICATION_SUBNAV_ITEMS: readonly NotificationSubnavItem[] = [
  {
    id: "overview",
    label: "Tổng quan",
    description: "Bảng tin hợp nhất tất cả thông báo và báo cáo từ Phòng Ban, Khoa Ngành và Sự Kiện.",
  },
  {
    id: "department",
    label: "Phòng Ban",
    description: "Các báo cáo nghiệp vụ và thông báo điều hành từ khối phòng ban chức năng.",
  },
  {
    id: "faculty",
    label: "Khoa Ngành",
    description: "Báo cáo nghiệp vụ khoa và phân tích chuyên sâu chất lượng đào tạo.",
  },
  {
    id: "event",
    label: "Sự Kiện",
    description: "Báo cáo tổng kết sự kiện đã tổ chức và cảnh báo tiến độ sự kiện sắp diễn ra.",
  },
] as const;

export const SECTION_LABELS: Record<OrganizationalSectionId, string> = {
  department: "Phòng Ban",
  faculty: "Khoa Ngành",
  event: "Sự Kiện",
};

export const SECTION_BADGE_CLASSES: Record<OrganizationalSectionId, string> = {
  department: "bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/20",
  faculty: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/20",
  event: "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/20",
};

export const NOTIFICATION_CATEGORIES: readonly NotificationCategoryDefinition[] = [
  // Phòng Ban (5)
  {
    id: "student_affairs",
    section: "department",
    name: "Báo cáo công tác sinh viên",
    shortName: "Công tác sinh viên",
    description: "Theo dõi điểm rèn luyện, học bổng, hỗ trợ sinh viên và các trường hợp cần xử lý.",
    responsibleUnit: "Phòng Công tác Sinh viên",
    defaultTemplate: "Báo cáo công tác sinh viên định kỳ",
    Icon: Users,
    badgeClass: "bg-blue-500/10 text-blue-700 dark:text-blue-300",
  },
  {
    id: "examination",
    section: "department",
    name: "Báo cáo công tác khảo thí",
    shortName: "Công tác khảo thí",
    description: "Tổng hợp lịch thi, tiến độ chấm thi, nhập điểm và công tác đảm bảo chất lượng.",
    responsibleUnit: "Phòng Khảo thí & ĐBCL",
    defaultTemplate: "Báo cáo tiến độ khảo thí học kỳ",
    Icon: ClipboardCheck,
    badgeClass: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300",
  },
  {
    id: "scientific_research",
    section: "department",
    name: "Báo cáo công tác nghiên cứu khoa học",
    shortName: "Nghiên cứu khoa học",
    description: "Cập nhật đề tài NCKH giảng viên, sinh viên, công bố quốc tế và hội thảo khoa học.",
    responsibleUnit: "Phòng Quản lý Khoa học",
    defaultTemplate: "Báo cáo tổng hợp đề tài NCKH",
    Icon: FlaskConical,
    badgeClass: "bg-violet-500/10 text-violet-700 dark:text-violet-300",
  },
  {
    id: "office_operations",
    section: "department",
    name: "Báo cáo nghiệp vụ phòng",
    shortName: "Nghiệp vụ phòng",
    description: "Theo dõi kết quả thực hiện kế hoạch công tác và chỉ tiêu nghiệp vụ khối phòng ban.",
    responsibleUnit: "Khối Phòng ban chức năng",
    defaultTemplate: "Báo cáo công tác nghiệp vụ phòng",
    Icon: Building2,
    badgeClass: "bg-cyan-500/10 text-cyan-700 dark:text-cyan-300",
  },
  {
    id: "work_progress",
    section: "department",
    name: "Báo cáo tiến độ công việc chung",
    shortName: "Tiến độ công việc",
    description: "Cập nhật tỷ lệ hoàn thành đầu việc, cảnh báo trễ hạn và phụ thuộc liên đơn vị.",
    responsibleUnit: "Văn phòng & Các đơn vị",
    defaultTemplate: "Báo cáo tiến độ nhiệm vụ trọng tâm",
    Icon: Activity,
    badgeClass: "bg-teal-500/10 text-teal-700 dark:text-teal-300",
  },
  // Khoa Ngành (2)
  {
    id: "faculty_operations",
    section: "faculty",
    name: "Báo cáo nghiệp vụ khoa",
    shortName: "Nghiệp vụ khoa",
    description: "Tình hình giảng dạy, cố vấn học tập và triển khai kế hoạch chuyên môn tại các khoa.",
    responsibleUnit: "Các Khoa đào tạo",
    defaultTemplate: "Báo cáo công tác chuyên môn khoa",
    Icon: Landmark,
    badgeClass: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  },
  {
    id: "training_analytics",
    section: "faculty",
    name: "Báo cáo phân tích đào tạo",
    shortName: "Phân tích đào tạo",
    description: "Phân tích 6 trụ cột chất lượng đào tạo, kết quả học tập, CTĐT và cảnh báo học vụ.",
    responsibleUnit: "Phòng Đào tạo & Các Khoa",
    defaultTemplate: "Báo cáo phân tích chất lượng đào tạo",
    Icon: LineChart,
    badgeClass: "bg-brand/12 text-brand-text",
  },
  // Sự Kiện (2)
  {
    id: "events",
    section: "event",
    name: "Báo cáo công tác sự kiện",
    shortName: "Công tác sự kiện",
    description: "Tổng kết các sự kiện, hội thảo, ngày hội việc làm và hoạt động cộng đồng đã diễn ra.",
    responsibleUnit: "Ban Tổ chức Sự kiện",
    defaultTemplate: "Báo cáo tổng kết tổ chức sự kiện",
    Icon: Calendar,
    badgeClass: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
  },
  {
    id: "upcoming_events",
    section: "event",
    name: "Báo cáo sự kiện sắp diễn ra",
    shortName: "Sự kiện sắp diễn ra",
    description: "Lịch trình chuẩn bị, mốc hạn hoàn tất và cảnh báo sớm cho các sự kiện sắp tới.",
    responsibleUnit: "Ban Tổ chức Sự kiện",
    defaultTemplate: "Báo cáo tiến độ chuẩn bị sự kiện",
    Icon: CalendarClock,
    badgeClass: "bg-orange-500/10 text-orange-700 dark:text-orange-300",
  },
] as const;

export const TRAINING_INTELLIGENCE_PILLARS = [
  {
    id: "overview",
    title: "Tổng quan đào tạo",
    detail: "Quy mô sinh viên, tỷ lệ tham gia đánh giá và trạng thái hồ sơ học vụ.",
    Icon: GraduationCap,
  },
  {
    id: "performance",
    title: "Phân tích kết quả học tập",
    detail: "Tỷ lệ đạt học phần, phân bố điểm và chất lượng đầu ra theo kỳ.",
    Icon: LineChart,
  },
  {
    id: "curriculum",
    title: "Tiến độ chương trình đào tạo",
    detail: "Mức độ hoàn thành khối kiến thức và tín chỉ chuẩn theo CTĐT.",
    Icon: ClipboardCheck,
  },
  {
    id: "risk",
    title: "Cảnh báo học vụ",
    detail: "Nhận diện sớm sinh viên chậm tiến độ hoặc cần cố vấn học tập hỗ trợ.",
    Icon: Activity,
  },
  {
    id: "comparison",
    title: "Phân tích theo khoa / ngành / khóa",
    detail: "So sánh chỉ số đào tạo giữa các đơn vị chuyên môn và khóa tuyển sinh.",
    Icon: Landmark,
  },
  {
    id: "forecast",
    title: "Dự báo tốt nghiệp & tồn đọng học phần",
    detail: "Theo dõi học phần nợ đọng và khả năng tốt nghiệp đúng hạn.",
    Icon: CalendarClock,
  },
] as const;

const CATEGORY_MAP = new Map<ActiveReportCategoryId, NotificationCategoryDefinition>(
  NOTIFICATION_CATEGORIES.map((c) => [c.id, c]),
);

export function isActiveCategoryId(id: string): id is ActiveReportCategoryId {
  return CATEGORY_MAP.has(id as ActiveReportCategoryId);
}

export function getCategoryDefinition(id: ActiveReportCategoryId): NotificationCategoryDefinition {
  return CATEGORY_MAP.get(id)!;
}

export function getCategoriesBySection(
  section: NotificationSectionId,
): NotificationCategoryDefinition[] {
  if (section === "overview") return [...NOTIFICATION_CATEGORIES];
  return NOTIFICATION_CATEGORIES.filter((c) => c.section === section);
}

export function toReportCategoryFallback(def: NotificationCategoryDefinition): ReportCategory {
  return {
    id: def.id,
    name: def.name,
    short_name: def.shortName,
    description: def.description,
    icon: def.id,
    display_order: NOTIFICATION_CATEGORIES.findIndex((c) => c.id === def.id) + 1,
    required_permissions: ["view"],
    responsible_unit: def.responsibleUnit,
    available_templates: [def.defaultTemplate],
    implementation_status: "active",
    data_origin: "user_created",
    sensitive: false,
    accessible: true,
  };
}

export function derivePriority(report: ReportSummary): NotificationPriority {
  if (report.status === "revision_required" || report.category_id === "upcoming_events") {
    return "high";
  }
  if (report.status === "submitted" || report.status === "under_review") {
    return "medium";
  }
  return "normal";
}

export const PRIORITY_META: Record<NotificationPriority, { label: string; cls: string; weight: number }> = {
  high: {
    label: "Ưu tiên cao",
    cls: "bg-red-500/12 text-red-700 dark:text-red-300 border-red-500/20",
    weight: 3,
  },
  medium: {
    label: "Cần xử lý",
    cls: "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/20",
    weight: 2,
  },
  normal: {
    label: "Thông thường",
    cls: "bg-muted text-muted-foreground border-border",
    weight: 1,
  },
};

export function normalizeReportToNotification(
  report: ReportSummary,
  readIds: ReadonlySet<string>,
): NormalizedNotificationItem | null {
  if (!isActiveCategoryId(report.category_id)) {
    return null;
  }
  const catDef = getCategoryDefinition(report.category_id);
  const summaryText = report.summary?.trim() || "";
  const excerpt =
    summaryText ||
    `Báo cáo ${catDef.shortName.toLowerCase()} kỳ ${report.reporting_period} do ${report.organizational_unit} lập và cập nhật trên hệ thống.`;

  // Extract ISO date if reporting_period contains one (e.g. upcoming events), else null
  const dateMatch = report.reporting_period.match(/\d{4}-\d{2}-\d{2}/);
  const deadline = dateMatch ? dateMatch[0] : null;

  return {
    id: report.id,
    title: report.title,
    excerpt,
    content: summaryText,
    section: catDef.section,
    category: catDef.id,
    source_unit: report.organizational_unit,
    reporting_period: report.reporting_period,
    created_at: report.created_at,
    updated_at: report.updated_at,
    deadline,
    priority: derivePriority(report),
    status: report.status,
    read_status: readIds.has(report.id),
    created_by: report.created_by,
    created_by_name: report.created_by_name,
    data_origin: report.data_origin,
    raw: report,
  };
}

const READ_STORAGE_KEY = "uai_notification_read_ids_v1";

export function loadReadNotificationIds(): Set<string> {
  try {
    const raw = localStorage.getItem(READ_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((v): v is string => typeof v === "string"));
    }
    return new Set();
  } catch {
    return new Set();
  }
}

export function saveReadNotificationIds(ids: ReadonlySet<string>): void {
  try {
    localStorage.setItem(READ_STORAGE_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // ignore storage quota errors
  }
}
