# UAI – University Timetable Module: Frontend Data Contract (Phase 1)

- **Dự án**: UAI – University Artificial Intelligence (Trường Đại học Phương Đông)
- **Phạm vi**: Phase 1 – Chuẩn hóa kiểu dữ liệu TypeScript, ánh xạ cơ sở (Campus Alias), quy ước phản hồi API, trạng thái giao diện và cấu trúc Mock Data phát triển.
- **Lưu ý quan trọng**: Bộ TypeScript interfaces này là **đặc tả phía Frontend đồng bộ với đề xuất Backend (`timetable-backend-requirements.md`)**, có thể điều chỉnh linh hoạt sau khi đội Backend chốt hợp đồng API chính thức.

---

## 1. Quy ước đặt tên & Envelope phản hồi API

### 1.1. Quy ước trường dữ liệu
- Giữ chuẩn `snake_case` cho toàn bộ DTO trao đổi với Backend FastAPI/MongoDB để nhất quán với `src/api/types.ts` hiện có trong repository (`academic_year`, `class_codes`, `start_period`, `entry_type`, `source_file`).
- Không tự suy diễn dữ liệu nghiệp vụ tại Frontend:
  - Không tách chuỗi `raw_class_code` (`7253201B03+B04`) ở FE → luôn đọc `class_codes: string[]`.
  - Không tính giờ học từ `start_period`/`end_period` ở FE → luôn đọc `start_time`/`end_time` từ BE.
  - Không tự tính diff phiên bản ở FE → luôn đọc `change_type` & `changed_fields` từ BE.

### 1.2. Chuẩn hóa Response Envelope (`ApiResponse<T>` vs `PageResponse<T>`)

```ts
export interface ApiMeta {
  page?: number;
  limit?: number;
  total?: number;
  total_pages?: number;
}

/** Envelope chuẩn đề xuất cho module Timetable */
export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
  meta?: ApiMeta;
}

/** Chuẩn phân trang hiện hành trong src/api/pagination.ts */
export interface LegacyPageResponse<T> {
  items: T[];
  total: number;
  page?: number;
  limit?: number;
}

/**
 * Kết quả chuẩn hóa nội bộ của Timetable Service (dùng chung cho Real API & Mock API).
 * Giúp UI nhận diện rõ nguồn dữ liệu (chính thức vs DEMO) và metadata phân trang.
 */
export interface TimetableResult<T> {
  data: T;
  meta?: ApiMeta;
  isDemoData: boolean;
  message?: string;
}
```

> **Quy tắc adapter**: Lớp `src/features/timetable/services/timetableApi.ts` sẽ có hàm `unwrapTimetableResponse<T>()` nhận diện sạch cả hai định dạng (`{ success, data, meta }` và raw FastAPI `{ items, total }` / raw object) để không gây xung đột khi chuyển sang chuẩn chính thức của dự án.

---

## 2. Cơ chế Campus Alias tập trung (`src/features/timetable/constants/campus.ts`)

Tuyệt đối không hardcode điều kiện `if (campus === "HUNGKY")` rải rác trong component. Mọi chuyển đổi giữa mã cơ sở Backend và mã cơ sở Bản đồ Frontend đi qua bảng ánh xạ duy nhất:

```ts
export type CanonicalCampusCode = "HUNGKY" | "TRUNGKINH" | "KEANGNAM";
export type FrontendMapCampusId = "MINH_KHAI" | "TRUNG_KINH";

export interface CampusDefinition {
  /** Mã chính thức phía Backend */
  code: CanonicalCampusCode;
  /** Tên hiển thị đầy đủ */
  name: string;
  /** Tên viết tắt cho filter/badge */
  shortName: string;
  address: string;
  /** Mọi alias hợp lệ khi nhận từ BE, URL hoặc input */
  aliases: readonly string[];
  /** Mã ánh xạ sang CAMPUS_REGISTRY trong src/features/campus-map */
  mapCampusId: FrontendMapCampusId | null;
  /** Cờ phản ánh khả năng mở bản đồ tương tác hiện tại */
  hasInteractiveMap: boolean;
}

export const TIMETABLE_CAMPUS_REGISTRY: Record<CanonicalCampusCode, CampusDefinition> = {
  HUNGKY: {
    code: "HUNGKY",
    name: "Cơ sở Hưng Ký (Minh Khai)",
    shortName: "Hưng Ký",
    address: "Số 4 ngõ Chùa Hưng Ký (ngõ 228 Minh Khai), Hà Nội",
    aliases: ["HUNGKY", "HUNG_KY", "MINH_KHAI", "MINHKHAI", "CS1", "Hưng Ký", "Minh Khai"],
    mapCampusId: "MINH_KHAI",
    hasInteractiveMap: true,
  },
  TRUNGKINH: {
    code: "TRUNGKINH",
    name: "Cơ sở Trung Kính",
    shortName: "Trung Kính",
    address: "171 phố Trung Kính, Yên Hòa, Hà Nội",
    aliases: ["TRUNGKINH", "TRUNG_KINH", "CS2", "Trung Kính"],
    mapCampusId: "TRUNG_KINH",
    hasInteractiveMap: false,
  },
  KEANGNAM: {
    code: "KEANGNAM",
    name: "Cơ sở Keangnam",
    shortName: "Keangnam",
    address: "Khu vực Keangnam, Nam Từ Liêm, Hà Nội",
    aliases: ["KEANGNAM", "KEANG_NAM", "CS3", "Keangnam"],
    mapCampusId: null,
    hasInteractiveMap: false,
  },
};
```

**Helper chuẩn sẽ triển khai ở Phase 2**:
- `resolveCanonicalCampus(input?: string | null): CanonicalCampusCode | null`
- `resolveMapCampusId(campus?: string | null): FrontendMapCampusId | null`
- `buildTimetableRoomMapLink(campus: string, roomCode: string, mapRoomId?: string | null): { href: string | null; available: boolean; reason?: string }`

---

## 3. Core Domain Types (`src/features/timetable/types/timetable.types.ts`)

### 3.1. Timetable Entry (Lịch học & Lịch thi)

```ts
export type TimetableEntryType = "CLASS" | "EXAM";

export type SessionCategory =
  | "REGULAR"
  | "MAKEUP"
  | "EXTERNAL_RENTAL"
  | "DEMO"
  | "EXAM";

export type RoomType =
  | "LECTURE_HALL"
  | "COMPUTER_LAB"
  | "LAB"
  | "AUDITORIUM"
  | "OTHER";

export type TimeShift = "MORNING" | "AFTERNOON" | "EVENING";

export interface Lecturer {
  lecturer_id?: string | null;
  title: string | null;
  name: string;
  /** Chỉ được BE trả khi tài khoản có quyền can_view_lecturer_phone; FE tuyệt đối không tự suy diễn */
  phone?: string | null;
  group_tag?: string | null;
}

export interface TimetableMetadata {
  source_id?: string | null;
  source_file: string;
  source_type: "XLS" | "XLSX" | "PDF";
  source_sheet?: string | null;
  source_rows?: number[];
  source_page?: number | null;
  fingerprint: string;
  confidence: number;
  warnings: string[];
}

export interface ExamDetails {
  /** Chỉ hiển thị khi BE trả về và caller có can_view_exam_student_count */
  student_count?: number | null;
  exam_format?: string | null;
  duration_minutes?: number | null;
  exam_session?: string | null;
}

export interface TimetableEntry {
  id: string;

  entry_type: TimetableEntryType;
  session_category: SessionCategory;

  campus: CanonicalCampusCode | string;
  campus_aliases?: string[];

  academic_year: string;
  semester: string;
  week: number;

  /** ISO date YYYY-MM-DD */
  date: string;
  /** 2 = Thứ 2 ... 7 = Thứ 7, 8 = Chủ nhật (đồng bộ quy ước với BE) */
  day_of_week: number;

  room: string;
  room_type?: RoomType | null;
  map_room_id?: string | null;

  subject_code?: string | null;
  subject_name: string;

  /** Chuỗi lớp gốc từ tài liệu nguồn, ví dụ "7253201B03+B04" */
  raw_class_code: string;
  /** Mảng mã lớp đã được Backend chuẩn hóa, ví dụ ["7253201B03", "7253201B04"] */
  class_codes: string[];

  group?: string | null;

  lecturers: Lecturer[];
  raw_lecturer?: string | null;

  department?: string | null;

  start_period?: number | null;
  end_period?: number | null;

  /** Giờ bắt đầu/kết thúc chuẩn HH:mm do Backend cung cấp */
  start_time?: string | null;
  end_time?: string | null;

  exam_details?: ExamDetails;

  metadata: TimetableMetadata;
}
```

### 3.2. Filter Types

```ts
export interface TimetableFilters {
  campus?: CanonicalCampusCode | string;
  academic_year?: string;
  semester?: string;
  week?: number;

  date?: string;
  date_from?: string;
  date_to?: string;

  class_code?: string;
  lecturer?: string;
  room?: string;
  room_type?: RoomType;
  department?: string;

  entry_type?: TimetableEntryType;
  session_category?: SessionCategory;
  q?: string;

  page?: number;
  limit?: number;
  sort_by?: string;
  sort_order?: "asc" | "desc";
}
```

### 3.3. Overview, Weeks & Entities

```ts
export type TimetableWeekStatus = "PUBLISHED" | "WAITING_FOR_REVIEW" | "ARCHIVED";

export type TimetableSyncStatus =
  | "PENDING"
  | "PROCESSING"
  | "COMPLETED"
  | "COMPLETED_WITH_WARNINGS"
  | "FAILED"
  | "SKIPPED_NO_CHANGE"
  | "WAITING_FOR_REVIEW";

export interface TimetableOverviewStats {
  total_sessions: number;
  total_classes: number;
  total_lecturers: number;
  total_rooms_used: number;
  total_exams: number;
  makeup_sessions?: number;
}

export interface TimetableOverview {
  academic_year: string;
  semester: string;
  week: number;
  week_id: string;
  week_start_date: string;
  week_end_date: string;
  campus: CanonicalCampusCode | string | "ALL";
  version: number;
  stats: TimetableOverviewStats;
  last_sync: {
    log_id: string;
    status: TimetableSyncStatus;
    completed_at: string | null;
    warnings_count: number;
    errors_count: number;
  } | null;
  has_data: boolean;
}

export interface TimetableWeekVersion {
  version: number;
  published_at: string | null;
  note?: string | null;
}

export interface TimetableWeekSummary {
  week_id: string;
  academic_year: string;
  semester: string;
  week: number;
  campus: CanonicalCampusCode | string;
  start_date: string;
  end_date: string;
  active_version: number;
  available_versions: number[];
  status: TimetableWeekStatus;
  total_sessions: number;
  total_exams: number;
  updated_at: string;
}

export interface TimetableWeekDetail extends TimetableWeekSummary {
  versions: TimetableWeekVersion[];
  stats: Partial<TimetableOverviewStats>;
}

export interface ClassTimetableDetail {
  class_code: string;
  merged_with: string[];
  department?: string | null;
  campus: CanonicalCampusCode | string;
  academic_year: string;
  semester: string;
  week: number;
  week_start_date: string;
  week_end_date: string;
  total_sessions: number;
  entries: TimetableEntry[];
}

export interface LecturerSummary {
  lecturer_id: string;
  title: string | null;
  name: string;
  department?: string | null;
  phone?: string | null;
  campuses: string[];
  session_count: number;
  subjects: string[];
}

export interface LecturerTimetableDetail {
  lecturer: LecturerSummary;
  week: number;
  total_sessions: number;
  entries: TimetableEntry[];
}

export interface RoomSummary {
  room_id: string;
  room_code: string;
  campus: CanonicalCampusCode | string;
  campus_aliases?: string[];
  building?: string | null;
  floor?: number | null;
  room_type: RoomType;
  capacity?: number | null;
  map_room_id?: string | null;
  sessions_in_week: number;
}

export interface RoomTimeSlot {
  shift: TimeShift;
  start_period?: number | null;
  end_period?: number | null;
  start_time: string;
  end_time: string;
}

export interface RoomOccupiedSlot extends RoomTimeSlot {
  entry_id: string;
  entry_type: TimetableEntryType;
  subject_name: string;
  raw_class_code: string;
}

export interface RoomAvailabilityItem {
  room_id: string;
  room_code: string;
  room_type: RoomType;
  building?: string | null;
  map_room_id?: string | null;
  is_available_for_query: boolean;
  free_slots: RoomTimeSlot[];
  occupied_slots: RoomOccupiedSlot[];
}

export interface RoomAvailabilityResponse {
  campus: CanonicalCampusCode | string;
  date: string;
  day_of_week: number;
  rooms: RoomAvailabilityItem[];
}
```

### 3.4. Timetable Changes (Diff), Sources & Sync Logs

```ts
export type TimetableChangeType = "ADDED" | "REMOVED" | "MODIFIED" | "UNCHANGED";

export type TimetableChangedField =
  | "room"
  | "lecturers"
  | "date"
  | "start_time"
  | "end_time"
  | "start_period"
  | "end_period"
  | "subject_name"
  | "class_codes"
  | "session_category";

export interface TimetableChangeItem {
  change_id: string;
  change_type: TimetableChangeType;
  changed_fields: TimetableChangedField[];
  entry_type: TimetableEntryType;
  before: TimetableEntry | null;
  after: TimetableEntry | null;
  human_summary?: string | null;
}

export interface TimetableDiffResponse {
  week_id: string;
  campus: CanonicalCampusCode | string;
  week: number;
  from_version: number;
  to_version: number;
  compare_week_id?: string | null;
  compared_at: string;
  summary: {
    added: number;
    removed: number;
    modified: number;
    unchanged: number;
  };
  changes: TimetableChangeItem[];
}

export type TimetableSourceFileType = "XLS" | "XLSX" | "PDF" | "ZIP" | "RAR";

export type TimetableSourceKind =
  | "SOTRUC_XLS"
  | "LICHCHITIET_PDF"
  | "GIANGDUONG_PDF"
  | "PHONGMAY_PDF"
  | "LICHTHI_PDF"
  | "ARCHIVE"
  | "OTHER";

export interface TimetableIssue {
  issue_id: string;
  severity: "ERROR" | "WARNING";
  code: string;
  message: string;
  source_file?: string;
  row_or_page?: string | number | null;
  raw_snippet?: string | null;
}

export interface TimetableSourceFile {
  source_id: string;
  file_name: string;
  file_type: TimetableSourceFileType;
  source_kind: TimetableSourceKind;
  campus: CanonicalCampusCode | string;
  academic_year: string;
  semester: string;
  week: number;
  uploaded_at: string;
  sender: string;
  parent_archive?: string | null;
  sha256: string;
  status: Exclude<TimetableSyncStatus, "WAITING_FOR_REVIEW">;
  rows_or_pages_read: number;
  read_unit: "ROWS" | "PAGES" | "FILES";
  records_created: number;
  errors_count: number;
  warnings_count: number;
  issues?: TimetableIssue[];
}

export interface TimetableSyncLog {
  log_id: string;
  week_id: string;
  started_at: string;
  finished_at: string | null;
  source_email: {
    from: string;
    subject: string;
    received_at: string;
  };
  attachments: string[];
  campus: CanonicalCampusCode | string;
  academic_year: string;
  semester: string;
  week: number;
  target_version: number;
  status: TimetableSyncStatus;
  class_sessions_count: number;
  exam_sessions_count: number;
  errors_count: number;
  warnings_count: number;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  review_note?: string | null;
  issues?: TimetableIssue[];
}

export interface ApproveSyncRequest {
  sync_log_id: string;
  target_version: number;
  note?: string;
}

export interface RejectSyncRequest {
  sync_log_id: string;
  target_version: number;
  reason: string;
}
```

---

## 4. Permissions & RBAC Contract

```ts
export type TimetableRoleGroup =
  | "PDlearner"
  | "PDteacher"
  | "PDaccountant"
  | "PDheadleader"
  | "Admin";

export interface TimetablePermissions {
  can_view_overview: boolean;
  can_view_classes: boolean;
  can_view_lecturers: boolean;
  can_view_lecturer_phone: boolean;
  can_view_rooms: boolean;
  can_view_exams: boolean;
  can_view_exam_student_count: boolean;
  can_view_changes: boolean;
  can_view_sources: boolean;
  can_view_sync_logs: boolean;
  can_approve_sync: boolean;
  can_use_ai_timetable_query: boolean;
}

export interface TimetableCapabilitiesResponse {
  user_role: TimetableRoleGroup | string;
  permissions: TimetablePermissions;
  default_campus: CanonicalCampusCode | string;
  available_campuses: Array<{
    code: CanonicalCampusCode | string;
    name: string;
    aliases: string[];
  }>;
}
```

---

## 5. AI Chat Integration & 8 Structured Chat Cards (`timetable-chat.types.ts`)

```ts
export type TimetableQueryIntent =
  | "CLASS_TIMETABLE_QUERY"
  | "LECTURER_TIMETABLE_QUERY"
  | "ROOM_TIMETABLE_QUERY"
  | "ROOM_AVAILABILITY_QUERY"
  | "EXAM_SCHEDULE_QUERY"
  | "TIMETABLE_CHANGE_QUERY"
  | "MAKEUP_CLASS_QUERY"
  | "TIMETABLE_SOURCE_QUERY"
  | "NOT_TIMETABLE";

export interface TimetableSourceRef {
  source_id?: string;
  source_file: string;
  source_type?: "XLS" | "XLSX" | "PDF";
  week?: number;
  updated_at?: string;
}

export type TimetableChatCard =
  | {
      type: "TIMETABLE_SESSION";
      data: { entry: TimetableEntry; source_status?: "OFFICIAL" | "DEMO" };
    }
  | {
      type: "CLASS_TIMETABLE";
      data: {
        class_code: string;
        campus: string;
        week: number;
        date?: string;
        entries: TimetableEntry[];
      };
    }
  | {
      type: "LECTURER_TIMETABLE";
      data: {
        lecturer: Lecturer;
        campus?: string;
        week: number;
        entries: TimetableEntry[];
      };
    }
  | {
      type: "ROOM_AVAILABILITY";
      data: {
        campus: string;
        date: string;
        room_code?: string;
        rooms: RoomAvailabilityItem[];
      };
    }
  | {
      type: "EXAM_SCHEDULE";
      data: {
        campus?: string;
        week: number;
        class_code?: string;
        entries: TimetableEntry[];
      };
    }
  | {
      type: "TIMETABLE_CHANGE";
      data: {
        week_id: string;
        from_version: number;
        to_version: number;
        summary: TimetableDiffResponse["summary"];
        changes: TimetableChangeItem[];
      };
    }
  | {
      type: "TIMETABLE_SOURCE";
      data: {
        sources: TimetableSourceFile[];
      };
    }
  | {
      type: "CAMPUS_MAP";
      data: {
        campus_id: string;
        room_id?: string | null;
        room_code?: string | null;
        label?: string;
      };
    };

export interface TimetableQueryRequest {
  query: string;
  conversation_id?: string;
  context?: {
    campus?: CanonicalCampusCode | string;
    academic_year?: string;
    semester?: string;
    week?: number;
    date?: string;
  };
}

export interface TimetableQueryResponse {
  intent: TimetableQueryIntent;
  matched: boolean;
  answer: string;
  resolved_filters?: Partial<TimetableFilters>;
  entries: TimetableEntry[];
  cards: TimetableChatCard[];
  sources: TimetableSourceRef[];
  confidence: number;
  warnings?: string[];
}

export interface TimetableContextPayload {
  context_type: "OVERVIEW" | "CLASS" | "LECTURER" | "ROOM" | "EXAM" | "CHANGE" | "SOURCE";
  title: string;
  subtitle?: string;
  campus?: string;
  week?: number;
  card: TimetableChatCard;
  deep_link: string;
  sources: TimetableSourceRef[];
  isDemoData?: boolean;
}
```

> **Kế hoạch mở rộng `ChatUIBlock` (`src/features/campus-map/types/chatMap.ts`) ở Phase 4**:
> ```ts
> export interface ChatTimetableUIBlock {
>   type: "timetable_card";
>   card: TimetableChatCard;
>   sources?: TimetableSourceRef[];
>   is_demo?: boolean;
> }
> export type ChatUIBlock = ChatMapBlock | ChatTimetableUIBlock;
> ```
> Cách mở rộng này hoàn toàn tương thích ngược với `ChatMapCard` và SSE `event: ui_blocks` hiện tại.

---

## 6. Trạng thái dữ liệu UI & Chế độ Mock/Development

### 6.1. 7 Trạng thái chuẩn cho mọi trang (`/timetable/*`)

```ts
export type TimetableViewStatus =
  | "loading"
  | "empty"
  | "error"
  | "no_permission"
  | "no_data_for_week"
  | "ready"
  | "demo";

export interface TimetableAsyncState<T> {
  status: TimetableViewStatus;
  data: T | null;
  meta?: ApiMeta;
  errorMessage?: string;
  errorCode?: string;
  isDemoData: boolean;
}
```

### 6.2. Environment Flag & Ràng buộc Production

| Biến môi trường | Giá trị | Hành vi |
| :--- | :--- | :--- |
| `VITE_TIMETABLE_MODE` | `"mock"` *(chỉ hiệu lực khi `!import.meta.env.PROD`)* | Dùng `TimetableMockApi`, luôn gắn cờ `isDemoData: true` và hiển thị badge/banner `DEMO` rõ ràng trên UI |
| `VITE_TIMETABLE_MODE` | `"api"` *(mặc định trên Production)* | Dùng `HttpTimetableService` gọi `/api/timetable/*`; khi BE chưa có trả về trạng thái `empty` / `error` trung thực, **không bao giờ fallback sang dữ liệu giả trên Production** |

### 6.3. Danh mục kịch bản bắt buộc trong bộ Mock Data (`src/features/timetable/mocks/timetable.mock.ts`)

Bộ dữ liệu mẫu dùng cho môi trường Development / Demo phải bao phủ đủ **10 tình huống đại diện**:
1. Cơ sở **HUNGKY** (kèm alias `MINH_KHAI` và phòng thực tế của Tòa A để kiểm thử liên kết bản đồ).
2. Cơ sở **KEANGNAM**.
3. Cơ sở **TRUNGKINH** (kiểm thử trạng thái bản đồ đang cập nhật).
4. **Tuần 20** (và ít nhất 1 tuần lân cận như Tuần 21 hoặc 2 phiên bản `v2` vs `v3` để kiểm thử Diff).
5. **Lịch học thông thường** (`session_category: "REGULAR"`, ví dụ `7254801B01`, `7265101A02`, `7265103A01`).
6. **Lịch học bù** (`session_category: "MAKEUP"`, ví dụ lớp CNTT).
7. **Lịch ghép lớp** (`raw_class_code: "7253201B03+B04"`, `class_codes: ["7253201B03", "7253201B04"]`).
8. **Nhiều giảng viên** trong cùng 1 buổi (`lecturers.length >= 2` kèm `group_tag` như `LT` / `TH1`).
9. **Ca tối Tiết 11–13** (`start_period: 11, end_period: 13`, giờ do BE/mock cung cấp).
10. **Lịch thi** (`entry_type: "EXAM"`, `session_category: "EXAM"`, `exam_details`, tách biệt hoàn toàn khỏi lịch học) + nguồn tệp (`*_SoTruc1_IN_*.xls`, `LICHCHITIET_*.pdf`, `GIANGDUONG*.pdf`, `PHONGMAY*.pdf`, `LICHTHI_*.pdf`, `.zip`) + bản ghi sync log (`WAITING_FOR_REVIEW`, `COMPLETED_WITH_WARNINGS`, `FAILED`, `SKIPPED_NO_CHANGE`).
