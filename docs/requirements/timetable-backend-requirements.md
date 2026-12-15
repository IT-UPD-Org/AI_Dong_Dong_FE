# UAI – University Timetable & Academic Schedule Management
# Tài liệu Yêu cầu Kỹ thuật Backend (Backend API Requirements)

- **Dự án**: UAI – University Artificial Intelligence (Trường Đại học Phương Đông)
- **Phân hệ**: University Timetable & Academic Schedule Management (`/timetable` + AI Chat Integration)
- **Đối tượng nhận tài liệu**: Backend Engineering Team
- **Mục đích**: Làm hợp đồng API đề xuất để đội Backend và Frontend triển khai song song, chuẩn hóa dữ liệu, phân quyền (RBAC) và tích hợp trợ lý AI tra cứu Thời khóa biểu có cấu trúc.
- **Lưu ý quan trọng**: Các endpoint trong tài liệu này là **đề xuất để thống nhất (Proposed Contract)**, không giả định Backend đã triển khai sẵn. Nếu Backend đã có model/collection hoặc endpoint tương đương (ví dụ cụm `/api/admin/timetable/*` đang tồn tại ở bản prototype FE), cần rà soát tái sử dụng trước khi tạo mới.

---

## 1. Quy ước chung (API Conventions)

### 1.1. Base URL, Xác thực & Headers

| Thuộc tính | Quy ước |
| :--- | :--- |
| Prefix | `/api/timetable/*` (đồng bộ với `VITE_API_BASE_URL` của `src/api/client.ts`) |
| Authentication | `Authorization: Bearer <JWT_ACCESS_TOKEN>` (tái sử dụng cơ chế JWT hiện tại của UAI) |
| Content-Type | `application/json; charset=utf-8` |
| Timezone chuẩn | `Asia/Ho_Chi_Minh` (`UTC+7`) cho trường `date`, `start_time`, `end_time`; ISO-8601 UTC (`Z`) cho timestamp hệ thống (`synced_at`, `created_at`, `approved_at`) |
| Date & Time Format | `date`: `YYYY-MM-DD`, `start_time` / `end_time`: `HH:mm` (24h), `day_of_week`: `2..8` (`2` = Thứ 2, ..., `7` = Thứ 7, `8` = Chủ nhật — cần chốt rõ với BE nếu dùng ISO `1..7`) |

### 1.2. Chuẩn Response Envelope (Điểm cần thống nhất giữa FE & BE)

> **Lưu ý kiến trúc hiện tại của repo**: Hệ thống FastAPI hiện tại của UAI trả về payload trực tiếp và sử dụng `{ items: T[], total: number }` (`src/api/pagination.ts`), đồng thời trả lỗi theo chuẩn FastAPI `{ "detail": "..." }`.
>
> Trong đặc tả module Timetable mới, có thể thống nhất **1 trong 2 phương án**:
> - **Phương án A (Khuyến nghị — Nhất quán toàn hệ thống UAI)**: Dùng response trực tiếp + `{ items, total, page, limit }` cho danh sách phân trang, lỗi dùng `{ detail, error_code?, errors? }`.
> - **Phương án B (Envelope chuẩn hóa riêng cho module)**: Bọc mọi response thành `{ success: boolean, data: T, message?: string, meta?: { page, limit, total, total_pages } }`.
>
> **Các ví dụ JSON bên dưới minh họa theo Phương án B** để dễ theo dõi cấu trúc `data` & `meta` (và khớp ví dụ AI Query mục 7.3). Nếu đội BE chốt **Phương án A**, Frontend sẽ đọc trực tiếp nội dung bên trong `data` mà không cần thay đổi cấu trúc trường dữ liệu.

### 1.3. Chuẩn Error Responses

Mọi endpoint phải trả HTTP Status Code chính xác kèm body có thể hiển thị thân thiện cho người dùng:

| HTTP Status | `error_code` đề xuất | Ý nghĩa |
| :--- | :--- | :--- |
| `400 Bad Request` | `INVALID_FILTER_PARAMS` | Tham số truy vấn sai định dạng (ngày không hợp lệ, `date_from > date_to`, `week < 1`) |
| `401 Unauthorized` | `AUTH_REQUIRED` | Thiếu hoặc hết hạn JWT token (FE tự kích hoạt `auth:unauthorized`) |
| `403 Forbidden` | `TIMETABLE_PERMISSION_DENIED` | Tài khoản không có quyền truy cập tài nguyên/hành động (ví dụ sinh viên gọi `/sources`, `/sync-logs`, `/approve`) |
| `404 Not Found` | `RESOURCE_NOT_FOUND` | Không tìm thấy `week_id`, `entry_id`, `class_code`, `lecturer_id`, `room_id`, `source_id`, `log_id` |
| `409 Conflict` | `SYNC_STATE_CONFLICT` | Cố duyệt/từ chối một phiên bản tuần không ở trạng thái `WAITING_FOR_REVIEW` hoặc đã xử lý |
| `422 Unprocessable Entity` | `VALIDATION_ERROR` | Dữ liệu request body không đạt schema validation (ví dụ từ chối đồng bộ nhưng thiếu `reason`) |
| `500 Internal Server Error` | `INTERNAL_ERROR` | Lỗi không mong muốn tại server |
| `503 Service Unavailable` | `TIMETABLE_SERVICE_UNAVAILABLE` | Dịch vụ đọc TKB / MongoDB / AI Parser tạm thời gián đoạn |

Ví dụ Error Response:
```json
{
  "success": false,
  "error_code": "TIMETABLE_PERMISSION_DENIED",
  "message": "Bạn không có quyền xem danh sách tài liệu nguồn thời khóa biểu.",
  "detail": "Missing required permission: can_view_sources"
}
```

### 1.4. Chuẩn Pagination, Sorting & Filtering chung

| Tham số | Kiểu | Mặc định | Ràng buộc Validation |
| :--- | :--- | :--- | :--- |
| `page` | `integer` | `1` | `>= 1` |
| `limit` | `integer` | `50` | `1 <= limit <= 200` (riêng lịch tuần của 1 lớp/GV/phòng nên cho phép trả đủ buổi trong tuần) |
| `sort_by` | `string` | Tùy endpoint (mặc định `date`) | Whitelist theo từng endpoint: `date`, `start_period`, `start_time`, `room`, `subject_name`, `created_at` |
| `sort_order` | `"asc" \| "desc"` | `"asc"` | Chỉ nhận `asc` hoặc `desc` |
| `campus` | `string` | *(tất cả)* | Chấp nhận mã chuẩn `HUNGKY`, `KEANGNAM`, `TRUNGKINH` và **tự động chuẩn hóa alias** (`MINH_KHAI → HUNGKY`, `TRUNG_KINH → TRUNGKINH`) |
| `academic_year` | `string` | Học kỳ hiện hành | Format `YYYY-YYYY`, ví dụ `2025-2026` |
| `semester` | `string` | Học kỳ hiện hành | Ví dụ `HK1`, `HK2`, `HK3` (hoặc `1`, `2`, `3` — cần chốt enum cố định) |
| `week` | `integer` | Tuần hiện hành / mới nhất | `1 <= week <= 53` |
| `date` | `string` | — | Format `YYYY-MM-DD` (lọc chính xác 1 ngày) |
| `date_from` / `date_to` | `string` | — | Format `YYYY-MM-DD`, bắt buộc `date_from <= date_to`, khoảng tối đa 90 ngày |

---

## 2. Nguyên tắc nghiệp vụ bắt buộc phía Backend (Single Source of Truth)

Frontend **tuyệt đối không tự suy diễn** các quy tắc nghiệp vụ thời khóa biểu. Backend chịu trách nhiệm chuẩn hóa và trả về sẵn:

1. **Tách mã lớp ghép (`raw_class_code` vs `class_codes`)**:
   - Ví dụ tệp gốc ghi `7253201B03+B04` → Backend lưu `raw_class_code: "7253201B03+B04"` và `class_codes: ["7253201B03", "7253201B04"]`.
   - Khi lọc `class_code=7253201B04`, Backend truy vấn theo mảng `class_codes` để trả về cả buổi học ghép lẫn buổi học đơn của lớp đó.
2. **Quy đổi Tiết học ↔ Giờ học (`start_period`/`end_period` ↔ `start_time`/`end_time`)**:
   - Frontend không tự tính giờ từ số tiết (bao gồm ca tối tiết `11–13` hoặc quy tắc riêng theo từng cơ sở/học kỳ). Backend trả đầy đủ cả số tiết lẫn khung giờ chính thức (`HH:mm`).
3. **Tách biệt Lịch học (`CLASS`) và Lịch thi (`EXAM`)**:
   - Dùng `entry_type: "CLASS" | "EXAM"`. Lịch thi luôn có `entry_type = "EXAM"`, `session_category = "EXAM"` và đối tượng `exam_details` (`exam_format`, `student_count` có kiểm soát quyền).
4. **Hỗ trợ nhiều giảng viên & nhóm thực hành trong cùng 1 buổi**:
   - `lecturers: Lecturer[]` là mảng các giảng viên kèm `title`, `name`, `group_tag` (ví dụ `Nhóm 1`, `TH1`) và `phone` (chỉ trả về khi caller có quyền `can_view_lecturer_phone`, mặc định ẩn/`null`).
5. **So sánh phiên bản (Diff) chính thức tại Backend**:
   - Backend tính và lưu diff chính thức giữa 2 phiên bản tuần với 4 trạng thái: `ADDED`, `REMOVED`, `MODIFIED`, `UNCHANGED`, kèm danh sách trường thay đổi (`changed_fields`: `room`, `lecturers`, `date`, `time`, `period`, `subject_name`).
6. **Chuẩn hóa cơ sở & Alias**:
   - Mã chính thức tại Backend: `HUNGKY`, `KEANGNAM`, `TRUNGKINH`.
   - Khi trả bản ghi, khuyến nghị đính kèm `campus_aliases` (ví dụ `["MINH_KHAI", "CS1"]` cho `HUNGKY`) để Frontend liên kết trực tiếp sang bản đồ trường `/map`.

---

## 3. Phân quyền truy cập (RBAC & Permission Matrix)

### 3.1. Ánh xạ vai trò

Hệ thống cần ánh xạ thống nhất giữa 5 vai trò tổ chức mục tiêu và 3 vai trò hiện có trong JWT (`AuthUser.role`):

| Vai trò tổ chức mục tiêu | Vai trò hiện tại (nếu đang dùng) | Phạm vi truy cập TKB |
| :--- | :--- | :--- |
| `PDlearner` | `student` | Xem lịch lớp, lịch thi, lịch phòng (nếu bật), hỏi AI TKB. **Không xem** SĐT giảng viên, tài liệu nguồn, log đồng bộ, chức năng duyệt. |
| `PDteacher` | `teacher` | Xem lịch giảng dạy, lịch lớp, lịch thi, lịch phòng, thay đổi lịch. Xem SĐT GV đồng nghiệp/cá nhân tùy chính sách trường. **Không duyệt** đồng bộ. |
| `PDaccountant` | — | Xem tổng quan, lịch phòng/thuê ngoài (`EXTERNAL_RENTAL`), lịch sử dụng cơ sở vật chất theo phạm vi được cấp. |
| `PDheadleader` | — | Xem toàn bộ lịch học/lịch thi/phòng/thay đổi/báo cáo cảnh báo cấp khoa/lãnh đạo; xem SĐT giảng viên theo phân quyền. |
| `Admin` | `admin` | Toàn quyền xem, xem tài liệu nguồn (`sources`), xem log đồng bộ (`sync-logs`), xem cảnh báo, **duyệt (`approve`) / từ chối (`reject`)** phiên bản tuần. |

### 3.2. Ma trận quyền chi tiết (`TimetablePermissions`)

Backend **bắt buộc kiểm tra quyền trên mọi endpoint** và cung cấp bộ cờ quyền để Frontend render giao diện động (không hardcode theo tên role ở FE):

| Permission Key | `PDlearner` | `PDteacher` | `PDaccountant` | `PDheadleader` | `Admin` |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `can_view_overview` | ✅ | ✅ | ✅ | ✅ | ✅ |
| `can_view_classes` | ✅ | ✅ | ✅ (read) | ✅ | ✅ |
| `can_view_lecturers` | ✅ (cơ bản) | ✅ | ❌ / tùy cấu hình | ✅ | ✅ |
| `can_view_lecturer_phone` | ❌ | ⚠️ (chỉ chính mình / nội bộ) | ❌ | ✅ | ✅ |
| `can_view_rooms` | ✅ (theo cấu hình) | ✅ | ✅ | ✅ | ✅ |
| `can_view_exams` | ✅ | ✅ | ❌ | ✅ | ✅ |
| `can_view_exam_student_count` | ❌ | ✅ | ❌ | ✅ | ✅ |
| `can_view_changes` | ✅ | ✅ | ❌ | ✅ | ✅ |
| `can_view_sources` | ❌ | ❌ | ❌ | ⚠️ (read-only) | ✅ |
| `can_view_sync_logs` | ❌ | ❌ | ❌ | ⚠️ (read-only) | ✅ |
| `can_approve_sync` | ❌ | ❌ | ❌ | ❌ | ✅ |
| `can_use_ai_timetable_query` | ✅ | ✅ | ✅ | ✅ | ✅ |

---

## 4. Đặc tả chi tiết các nhóm API

### Nhóm 0: Quyền truy cập & Khả năng hệ thống (Capabilities)

#### `GET /api/timetable/permissions`
- **Mục đích**: Trả về tập quyền `TimetablePermissions` của người dùng đang đăng nhập cùng danh sách cơ sở đang hỗ trợ dữ liệu TKB. Frontend gọi 1 lần khi vào `/timetable` hoặc khởi tạo Chat Context.
- **Auth / RBAC**: Mọi tài khoản đã đăng nhập.
- **Query Params**: Không có.
- **Response JSON (`200 OK`)**:
```json
{
  "success": true,
  "data": {
    "user_role": "PDteacher",
    "permissions": {
      "can_view_overview": true,
      "can_view_classes": true,
      "can_view_lecturers": true,
      "can_view_lecturer_phone": false,
      "can_view_rooms": true,
      "can_view_exams": true,
      "can_view_exam_student_count": true,
      "can_view_changes": true,
      "can_view_sources": false,
      "can_view_sync_logs": false,
      "can_approve_sync": false,
      "can_use_ai_timetable_query": true
    },
    "default_campus": "HUNGKY",
    "available_campuses": [
      { "code": "HUNGKY", "name": "Cơ sở Hưng Ký (Minh Khai)", "aliases": ["MINH_KHAI", "CS1"] },
      { "code": "TRUNGKINH", "name": "Cơ sở Trung Kính", "aliases": ["TRUNG_KINH", "CS2"] },
      { "code": "KEANGNAM", "name": "Cơ sở Keangnam", "aliases": ["CS3"] }
    ]
  }
}
```
- **Errors**: `401 Unauthorized`.
- **Nguồn dữ liệu dự kiến**: Đọc từ JWT / `users` + bảng cấu hình `role_permissions` (hoặc RBAC policy tại BE).

---

### Nhóm A: Timetable Overview & Weeks

#### A1. `GET /api/timetable/overview`
- **Mục đích**: Cung cấp dữ liệu cho trang Tổng quan Thời khóa biểu (`/timetable`): KPI tuần đang chọn, phạm vi ngày, trạng thái đồng bộ gần nhất và danh sách phiên bản đang áp dụng.
- **Auth / RBAC**: Yêu cầu `can_view_overview`.
- **Query Parameters**:
  - `campus` *(optional)*: `HUNGKY | KEANGNAM | TRUNGKINH` (hỗ trợ alias `MINH_KHAI`)
  - `academic_year` *(optional)*: Ví dụ `2025-2026`
  - `semester` *(optional)*: Ví dụ `HK2`
  - `week` *(optional)*: Số tuần (mặc định tuần hiện tại hoặc tuần mới nhất đã duyệt)
- **Response JSON (`200 OK`)**:
```json
{
  "success": true,
  "data": {
    "academic_year": "2025-2026",
    "semester": "HK2",
    "week": 20,
    "week_id": "2025-2026_HK2_W20_HUNGKY",
    "week_start_date": "2026-05-11",
    "week_end_date": "2026-05-17",
    "campus": "HUNGKY",
    "version": 3,
    "stats": {
      "total_sessions": 412,
      "total_classes": 68,
      "total_lecturers": 94,
      "total_rooms_used": 42,
      "total_exams": 18,
      "makeup_sessions": 11
    },
    "last_sync": {
      "log_id": "SYNC_20260510_01",
      "status": "COMPLETED_WITH_WARNINGS",
      "completed_at": "2026-05-10T08:15:00Z",
      "warnings_count": 2,
      "errors_count": 0
    },
    "has_data": true
  }
}
```
- **Validation & Edge Cases**: Nếu tuần được chọn chưa có dữ liệu, trả `200 OK` với `has_data: false` và các chỉ số `0` (không trả `500`), giúp FE hiển thị đúng trạng thái `No data for selected week`.
- **Errors**: `400`, `401`, `403`, `503`.
- **MongoDB Collection dự kiến**: `timetable_weeks`, `timetable_entries` (aggregation), `timetable_sync_logs`.

#### A2. `GET /api/timetable/weeks`
- **Mục đích**: Liệt kê danh sách các tuần học có dữ liệu (phục vụ `TimetableWeekSelector`, bộ lọc năm học/học kỳ và trang so sánh phiên bản).
- **Auth / RBAC**: Yêu cầu `can_view_overview`.
- **Query Parameters**: `campus`, `academic_year`, `semester`, `status` (`PUBLISHED | WAITING_FOR_REVIEW | ARCHIVED` — user thường chỉ thấy tuần đã `PUBLISHED`), `page`, `limit`, `sort_by` (`week`, `week_start_date`), `sort_order`.
- **Response JSON (`200 OK`)**:
```json
{
  "success": true,
  "data": [
    {
      "week_id": "2025-2026_HK2_W20_HUNGKY",
      "academic_year": "2025-2026",
      "semester": "HK2",
      "week": 20,
      "campus": "HUNGKY",
      "start_date": "2026-05-11",
      "end_date": "2026-05-17",
      "active_version": 3,
      "available_versions": [1, 2, 3],
      "status": "PUBLISHED",
      "total_sessions": 412,
      "total_exams": 18,
      "updated_at": "2026-05-10T08:15:00Z"
    }
  ],
  "meta": { "page": 1, "limit": 50, "total": 16, "total_pages": 1 }
}
```
- **MongoDB Collection dự kiến**: `timetable_weeks`.

#### A3. `GET /api/timetable/weeks/{week_id}`
- **Mục đích**: Lấy metadata chi tiết một tuần học cụ thể, danh sách phiên bản lịch sử (`versions`), danh sách tệp nguồn liên kết và tóm tắt cảnh báo.
- **Auth / RBAC**: `can_view_overview` (ẩn thông tin `source_files` nhạy cảm nếu không có `can_view_sources`).
- **Path Parameters**: `week_id` (ví dụ `2025-2026_HK2_W20_HUNGKY`).
- **Response JSON (`200 OK`)**:
```json
{
  "success": true,
  "data": {
    "week_id": "2025-2026_HK2_W20_HUNGKY",
    "academic_year": "2025-2026",
    "semester": "HK2",
    "week": 20,
    "campus": "HUNGKY",
    "start_date": "2026-05-11",
    "end_date": "2026-05-17",
    "active_version": 3,
    "status": "PUBLISHED",
    "versions": [
      { "version": 3, "published_at": "2026-05-10T08:20:00Z", "note": "Cập nhật lịch học bù CNTT & đổi phòng A302" },
      { "version": 2, "published_at": "2026-05-08T15:00:00Z", "note": "Bổ sung lịch thi giữa kỳ" }
    ],
    "stats": { "total_sessions": 412, "total_exams": 18, "makeup_sessions": 11 }
  }
}
```
- **Errors**: `401`, `403`, `404` (`WEEK_NOT_FOUND`).
- **MongoDB Collection dự kiến**: `timetable_weeks`, `timetable_versions`.

---

### Nhóm B: Timetable Entries (Classes, Lecturers, Rooms)

#### B1. `GET /api/timetable/entries`
- **Mục đích**: Endpoint truy vấn danh sách buổi học/ca thi chuẩn hóa linh hoạt theo mọi tổ hợp bộ lọc (hỗ trợ cả chế độ Lịch tuần và Danh sách).
- **Auth / RBAC**: Yêu cầu `can_view_overview` + kiểm tra quyền theo `entry_type` (`can_view_exams` nếu lọc `EXAM`); **mask trường `lecturers[].phone`** nếu thiếu `can_view_lecturer_phone` và `exam_details.student_count` nếu thiếu `can_view_exam_student_count`.
- **Query Parameters**:
  - `campus`, `academic_year`, `semester`, `week`, `date`, `date_from`, `date_to`
  - `class_code` *(lọc theo mảng `class_codes`, tự khớp cả lớp ghép)*
  - `lecturer` *(tìm kiếm gần đúng không dấu / họ tên giảng viên)*
  - `room` *(mã phòng, ví dụ `PM301`, `A204`)*
  - `entry_type`: `CLASS | EXAM` (mặc định `CLASS` để không trộn lịch thi vào lịch học)
  - `session_category`: `REGULAR | MAKEUP | EXTERNAL_RENTAL | DEMO | EXAM`
  - `department` *(optional)*: Khoa/bộ môn (ví dụ `CNTT`)
  - `q` *(optional)*: Tìm kiếm từ khóa theo môn học, lớp, giảng viên, phòng
  - `version` *(optional)*: Số phiên bản cụ thể (mặc định phiên bản `PUBLISHED` mới nhất)
  - `page`, `limit`, `sort_by` (`date`, `start_period`, `room`, `subject_name`), `sort_order`
- **Response JSON (`200 OK`)**:
```json
{
  "success": true,
  "data": [
    {
      "id": "ENT_2026W20_00125",
      "entry_type": "CLASS",
      "session_category": "REGULAR",
      "campus": "HUNGKY",
      "campus_aliases": ["MINH_KHAI", "CS1"],
      "academic_year": "2025-2026",
      "semester": "HK2",
      "week": 20,
      "date": "2026-05-13",
      "day_of_week": 4,
      "room": "PM301",
      "room_type": "COMPUTER_LAB",
      "subject_code": "IT3040",
      "subject_name": "Trí tuệ nhân tạo ứng dụng",
      "raw_class_code": "7253201B03+B04",
      "class_codes": ["7253201B03", "7253201B04"],
      "group": "Nhóm 1",
      "lecturers": [
        { "title": "TS.", "name": "Nguyễn Mạnh Dũng", "phone": null, "group_tag": "LT" },
        { "title": "ThS.", "name": "Trần Minh Anh", "phone": null, "group_tag": "TH1" }
      ],
      "raw_lecturer": "TS. Nguyễn Mạnh Dũng; ThS. Trần Minh Anh (TH1)",
      "department": "Khoa CNTT & Truyền thông",
      "start_period": 11,
      "end_period": 13,
      "start_time": "17:45",
      "end_time": "20:15",
      "metadata": {
        "source_file": "T20_SoTruc1_IN_HK2.xls",
        "source_type": "XLS",
        "source_sheet": "Tuan20_HungKy",
        "source_rows": [42, 43],
        "source_page": null,
        "fingerprint": "sha256:9f84b2c1...a12e",
        "confidence": 0.99,
        "warnings": []
      }
    }
  ],
  "meta": { "page": 1, "limit": 50, "total": 1, "total_pages": 1 }
}
```
- **Errors**: `400`, `401`, `403`, `503`.
- **MongoDB Collection dự kiến**: `timetable_entries` (indexes: `{ campus, academic_year, semester, week, entry_type, date }`, `{ class_codes: 1, week: 1 }`, `{ room: 1, campus: 1, date: 1 }`, `{ "lecturers.name": "text", subject_name: "text" }`).

#### B2. `GET /api/timetable/entries/{entry_id}`
- **Mục đích**: Xem chi tiết đầy đủ một buổi học/ca thi khi mở `TimetableDetailPanel` (bao gồm metadata nguồn nếu người dùng có quyền, ghi chú, lớp ghép, thông tin liên kết phòng bản đồ).
- **Auth / RBAC**: Yêu cầu `can_view_classes` hoặc `can_view_exams` tùy `entry_type`. Mask `phone` và `student_count` theo quyền.
- **Errors**: `401`, `403`, `404` (`ENTRY_NOT_FOUND`).
- **MongoDB Collection dự kiến**: `timetable_entries`.

#### B3. `GET /api/timetable/classes/{class_code}`
- **Mục đích**: Lấy toàn bộ lịch học (và tóm tắt metadata lớp, danh sách lớp ghép liên quan) của một mã lớp cụ thể (ví dụ `7254801B01`, `7265101A02`, `7253201B03`).
- **Auth / RBAC**: Yêu cầu `can_view_classes`.
- **Path Parameters**: `class_code` (trim + uppercase tại BE).
- **Query Parameters**: `campus`, `academic_year`, `semester`, `week`, `date`, `date_from`, `date_to`, `include_exams` *(boolean, mặc định `false`)*.
- **Validation**: Backend phải match phần tử nằm trong `class_codes` (hỗ trợ cả tra cứu theo 1 lớp con `7253201B03` lẫn chuỗi ghép `7253201B03+B04`).
- **Response JSON (`200 OK`)**:
```json
{
  "success": true,
  "data": {
    "class_code": "7254801B01",
    "merged_with": ["7254801B02"],
    "department": "Khoa CNTT & Truyền thông",
    "campus": "HUNGKY",
    "academic_year": "2025-2026",
    "semester": "HK2",
    "week": 20,
    "week_start_date": "2026-05-11",
    "week_end_date": "2026-05-17",
    "total_sessions": 8,
    "entries": [ /* mảng TimetableEntry */ ]
  }
}
```
- **Gợi ý bổ sung cho Autocomplete**: Nên cung cấp `GET /api/timetable/classes?q=&campus=&week=&limit=20` để hỗ trợ ô tìm kiếm mã lớp trên trang `/timetable/classes`.
- **Errors**: `400`, `401`, `403`, `404` (hoặc `200` với `entries: []` nếu lớp hợp lệ nhưng không có lịch tuần đó).
- **MongoDB Collection dự kiến**: `timetable_entries`, `timetable_classes` (hoặc distinct cache).

#### B4. `GET /api/timetable/lecturers`
- **Mục đích**: Tìm kiếm và liệt kê giảng viên có lịch giảng dạy theo cơ sở/tuần/từ khóa (phục vụ trang `/timetable/lecturers`).
- **Auth / RBAC**: Yêu cầu `can_view_lecturers`. **Chỉ trả về `phone` khi có `can_view_lecturer_phone`**.
- **Query Parameters**: `q` *(họ tên giảng viên, hỗ trợ không dấu)*, `campus`, `academic_year`, `semester`, `week`, `department`, `page`, `limit`, `sort_by` (`name`, `session_count`), `sort_order`.
- **Response JSON (`200 OK`)**:
```json
{
  "success": true,
  "data": [
    {
      "lecturer_id": "LEC_NGUYEN_MANH_DUNG",
      "title": "TS.",
      "name": "Nguyễn Mạnh Dũng",
      "department": "Khoa CNTT & Truyền thông",
      "phone": null,
      "campuses": ["HUNGKY", "TRUNGKINH"],
      "session_count": 6,
      "subjects": ["Trí tuệ nhân tạo ứng dụng", "Học máy cơ bản"]
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 94, "total_pages": 5 }
}
```
- **MongoDB Collection dự kiến**: `timetable_lecturers` / aggregation từ `timetable_entries`.

#### B5. `GET /api/timetable/lecturers/{lecturer_id}`
- **Mục đích**: Lấy lịch giảng dạy chi tiết của một giảng viên theo tuần/ngày/cơ sở.
- **Auth / RBAC**: Yêu cầu `can_view_lecturers`. Mask `phone` theo `can_view_lecturer_phone`.
- **Query Parameters**: `campus`, `academic_year`, `semester`, `week`, `date`, `date_from`, `date_to`.
- **Response JSON (`200 OK`)**:
```json
{
  "success": true,
  "data": {
    "lecturer": {
      "lecturer_id": "LEC_NGUYEN_MANH_DUNG",
      "title": "TS.",
      "name": "Nguyễn Mạnh Dũng",
      "department": "Khoa CNTT & Truyền thông",
      "phone": null
    },
    "week": 20,
    "total_sessions": 6,
    "entries": [ /* mảng TimetableEntry */ ]
  }
}
```
- **Errors**: `401`, `403`, `404` (`LECTURER_NOT_FOUND`).

#### B6. `GET /api/timetable/rooms`
- **Mục đích**: Liệt kê danh sách phòng học / phòng máy theo cơ sở, loại phòng và tình trạng sử dụng trong tuần/ngày.
- **Auth / RBAC**: Yêu cầu `can_view_rooms`.
- **Query Parameters**: `q` *(mã phòng)*, `campus`, `room_type` (`LECTURE_HALL | COMPUTER_LAB | LAB | AUDITORIUM | OTHER`), `week`, `date`, `page`, `limit`, `sort_by` (`room`, `utilization_rate`), `sort_order`.
- **Response JSON (`200 OK`)**:
```json
{
  "success": true,
  "data": [
    {
      "room_id": "HUNGKY_PM301",
      "room_code": "PM301",
      "campus": "HUNGKY",
      "campus_aliases": ["MINH_KHAI"],
      "building": "A",
      "floor": 3,
      "room_type": "COMPUTER_LAB",
      "capacity": 45,
      "map_room_id": "A301",
      "sessions_in_week": 14
    }
  ],
  "meta": { "page": 1, "limit": 50, "total": 42, "total_pages": 1 }
}
```
- **MongoDB Collection dự kiến**: `timetable_rooms` (hoặc chuẩn hóa từ `timetable_entries` + metadata phòng).

#### B7. `GET /api/timetable/rooms/{room_id}`
- **Mục đích**: Lấy chi tiết lịch sử dụng và các khung giờ trống của một phòng học cụ thể.
- **Auth / RBAC**: Yêu cầu `can_view_rooms`.
- **Path Parameters**: `room_id` (chấp nhận cả `room_id` định danh như `HUNGKY_PM301` hoặc `room_code` kèm query `campus`).
- **Query Parameters**: `campus`, `academic_year`, `semester`, `week`, `date`, `date_from`, `date_to`, `include_exams` *(mặc định `true` để không hiển thị phòng đang thi thành phòng trống!)*.
- **Response JSON (`200 OK`)**: Trả về `room` metadata + `entries[]` (cả `CLASS` lẫn `EXAM` có nhãn rõ) + `free_slots[]` theo từng ngày.

---

### Nhóm C: Room Availability (Phòng trống)

#### C1. `GET /api/timetable/rooms/availability`
- **Mục đích**: Tra cứu danh sách phòng đang trống theo cơ sở, ngày và khoảng tiết/giờ (dùng cho trang `/timetable/rooms` và Chat card `RoomAvailabilityCard`, ví dụ: *"Phòng PM301 còn trống vào chiều thứ 5 không?"*).
- **Auth / RBAC**: Yêu cầu `can_view_rooms`.
- **Query Parameters**:
  - `campus` *(required)*: `HUNGKY | KEANGNAM | TRUNGKINH` (chấp nhận alias)
  - `date` *(required)*: `YYYY-MM-DD`
  - `room` *(optional)*: Kiểm tra đích danh 1 phòng (ví dụ `PM301`)
  - `room_type` *(optional)*: `LECTURE_HALL | COMPUTER_LAB | LAB | AUDITORIUM`
  - `shift` *(optional)*: `MORNING | AFTERNOON | EVENING`
  - `start_period`, `end_period` *(optional)*: Khoảng tiết cần kiểm tra trống
  - `start_time`, `end_time` *(optional)*: Khoảng giờ `HH:mm`
  - `page`, `limit`
- **Quy tắc nghiệp vụ**: Phòng được coi là **bận** nếu có bất kỳ bản ghi `CLASS` (kể cả `MAKEUP`, `EXTERNAL_RENTAL`) HOẶC `EXAM` nào giao nhau về thời gian trong ngày đó.
- **Response JSON (`200 OK`)**:
```json
{
  "success": true,
  "data": {
    "campus": "HUNGKY",
    "date": "2026-05-14",
    "day_of_week": 5,
    "rooms": [
      {
        "room_id": "HUNGKY_PM301",
        "room_code": "PM301",
        "room_type": "COMPUTER_LAB",
        "building": "A",
        "map_room_id": "A301",
        "is_available_for_query": true,
        "free_slots": [
          { "shift": "AFTERNOON", "start_period": 6, "end_period": 10, "start_time": "12:30", "end_time": "17:00" }
        ],
        "occupied_slots": [
          {
            "entry_id": "ENT_2026W20_00201",
            "entry_type": "CLASS",
            "subject_name": "Lập trình Web nâng cao",
            "raw_class_code": "7254801B01",
            "start_period": 1,
            "end_period": 5,
            "start_time": "07:00",
            "end_time": "11:30"
          }
        ]
      }
    ]
  },
  "meta": { "page": 1, "limit": 50, "total": 14, "total_pages": 1 }
}
```
- **Errors**: `400` (`MISSING_CAMPUS_OR_DATE`), `401`, `403`.
- **MongoDB Collection dự kiến**: `timetable_rooms`, `timetable_entries` (cả `CLASS` và `EXAM`).

---

### Nhóm D: Exams (Lịch thi độc lập)

#### D1. `GET /api/timetable/exams`
- **Mục đích**: Tra cứu lịch thi tách biệt hoàn toàn khỏi lịch học (`entry_type = "EXAM"`), phục vụ `/timetable/exams`.
- **Auth / RBAC**: Yêu cầu `can_view_exams`. Chỉ trả về `exam_details.student_count` khi caller có `can_view_exam_student_count`.
- **Query Parameters**: `campus`, `academic_year`, `semester`, `week`, `date`, `date_from`, `date_to`, `class_code`, `subject`, `room`, `exam_format` *(ví dụ `Tự luận`, `Trắc nghiệm máy`, `Vấn đáp`)*, `page`, `limit`, `sort_by` (`date`, `start_time`, `room`), `sort_order`.
- **Response JSON (`200 OK`)**:
```json
{
  "success": true,
  "data": [
    {
      "id": "EXM_2026W20_00012",
      "entry_type": "EXAM",
      "session_category": "EXAM",
      "campus": "HUNGKY",
      "campus_aliases": ["MINH_KHAI"],
      "academic_year": "2025-2026",
      "semester": "HK2",
      "week": 20,
      "date": "2026-05-16",
      "day_of_week": 7,
      "room": "A402",
      "subject_code": "IT2020",
      "subject_name": "Cơ sở dữ liệu",
      "raw_class_code": "7254801B01",
      "class_codes": ["7254801B01"],
      "lecturers": [
        { "title": "ThS.", "name": "Lê Thu Hương", "phone": null, "group_tag": "CBCT 1" }
      ],
      "start_period": null,
      "end_period": null,
      "start_time": "08:00",
      "end_time": "09:30",
      "exam_details": {
        "student_count": 42,
        "exam_format": "Trắc nghiệm trên máy",
        "duration_minutes": 90,
        "exam_session": "Ca 1"
      },
      "metadata": {
        "source_file": "LICHTHI_HK2_T20_HUNGKY.pdf",
        "source_type": "PDF",
        "source_page": 3,
        "fingerprint": "sha256:4c21a9e...7b01",
        "confidence": 0.97,
        "warnings": []
      }
    }
  ],
  "meta": { "page": 1, "limit": 50, "total": 18, "total_pages": 1 }
}
```
- **MongoDB Collection dự kiến**: `timetable_entries` (lọc `entry_type: "EXAM"`) hoặc collection riêng `timetable_exams` được ánh xạ thống nhất về `TimetableEntry`.

#### D2. `GET /api/timetable/exams/{exam_id}`
- **Mục đích**: Lấy chi tiết một ca thi cụ thể.
- **Auth / RBAC**: Yêu cầu `can_view_exams`. Mask `student_count` và `phone` theo quyền.
- **Errors**: `401`, `403`, `404` (`EXAM_NOT_FOUND`).

---

### Nhóm E: Timetable Changes (So sánh thay đổi phiên bản)

#### E1. `GET /api/timetable/changes`
- **Mục đích**: Liệt kê các thay đổi lịch học/lịch thi theo tuần, cơ sở, lớp, giảng viên, phòng hoặc loại thay đổi (phục vụ `/timetable/changes` và cảnh báo thay đổi gần đây).
- **Auth / RBAC**: Yêu cầu `can_view_changes`.
- **Query Parameters**:
  - `campus`, `academic_year`, `semester`, `week`
  - `from_version`, `to_version` *(optional — mặc định so sánh phiên bản hiện hành với phiên bản liền trước)*
  - `change_type`: `ADDED | REMOVED | MODIFIED | UNCHANGED` (có thể truyền nhiều giá trị phân tách bởi dấu phẩy; mặc định loại bỏ `UNCHANGED` trừ khi `include_unchanged=true`)
  - `changed_field`: `room | lecturers | date | time | period | subject`
  - `class_code`, `lecturer`, `room`, `entry_type`
  - `page`, `limit`
- **Response JSON (`200 OK`)**:
```json
{
  "success": true,
  "data": {
    "week_id": "2025-2026_HK2_W20_HUNGKY",
    "campus": "HUNGKY",
    "week": 20,
    "from_version": 2,
    "to_version": 3,
    "compared_at": "2026-05-10T08:15:10Z",
    "summary": {
      "added": 4,
      "removed": 1,
      "modified": 7,
      "unchanged": 400
    },
    "changes": [
      {
        "change_id": "CHG_2026W20_V2_V3_001",
        "change_type": "MODIFIED",
        "changed_fields": ["room", "start_time", "end_time", "start_period", "end_period"],
        "entry_type": "CLASS",
        "before": { /* TimetableEntry ở version 2 */ },
        "after": { /* TimetableEntry ở version 3 */ },
        "human_summary": "Đổi phòng từ A204 sang PM301 và chuyển tiết 1-3 sang tiết 4-6"
      }
    ]
  },
  "meta": { "page": 1, "limit": 50, "total": 12, "total_pages": 1 }
}
```
- **MongoDB Collection dự kiến**: `timetable_diffs` (tính sẵn lúc ingestion/publish, không tính ad-hoc ở FE).

#### E2. `GET /api/timetable/weeks/{week_id}/diff`
- **Mục đích**: So sánh chính thức hai phiên bản bất kỳ của cùng một `week_id` (hoặc so sánh `week_id` hiện tại với một `compare_week_id` khác như câu hỏi *"So sánh lịch tuần 20 và tuần 21"*).
- **Auth / RBAC**: Yêu cầu `can_view_changes`.
- **Path Parameters**: `week_id`.
- **Query Parameters**:
  - `base_version` *(optional)* & `target_version` *(optional)*: so sánh 2 phiên bản trong cùng tuần.
  - `compare_week_id` *(optional)*: so sánh chéo 2 tuần (ví dụ tuần 20 vs tuần 21).
  - `class_code`, `lecturer`, `room`, `include_unchanged` *(boolean, mặc định `false`)*.
- **Validation**: Phải cung cấp `(base_version, target_version)` hợp lệ hoặc `compare_week_id`; nếu thiếu trả bản diff giữa phiên bản mới nhất và phiên bản ngay trước đó.
- **Errors**: `400`, `401`, `403`, `404` (`VERSION_NOT_FOUND`).

---

### Nhóm F: Sources (Tài liệu nguồn)

#### F1. `GET /api/timetable/sources`
- **Mục đích**: Quản lý danh sách tệp nguồn TKB đã tiếp nhận (`*_SoTruc1_IN_*.xls`, `LICHCHITIET_*.pdf`, `GIANGDUONG*.pdf`, `PHONGMAY*.pdf`, `LICHTHI_*.pdf`, `.zip`, `.rar`) trên trang `/timetable/sources`.
- **Auth / RBAC**: Yêu cầu `can_view_sources` (chủ yếu `Admin` / `PDheadleader`). Trả `403` cho `PDlearner`/`PDteacher`.
- **Query Parameters**: `campus`, `academic_year`, `semester`, `week`, `file_type` (`XLS | XLSX | PDF | ZIP | RAR`), `status` (`PENDING | PROCESSING | COMPLETED | COMPLETED_WITH_WARNINGS | FAILED | SKIPPED_NO_CHANGE`), `q` *(tên file / người gửi)*, `page`, `limit`, `sort_by` (`uploaded_at`, `file_name`, `errors_count`), `sort_order`.
- **Response JSON (`200 OK`)**:
```json
{
  "success": true,
  "data": [
    {
      "source_id": "SRC_20260510_004",
      "file_name": "T20_SoTruc1_IN_HUNGKY.xls",
      "file_type": "XLS",
      "source_kind": "SOTRUC_XLS",
      "campus": "HUNGKY",
      "academic_year": "2025-2026",
      "semester": "HK2",
      "week": 20,
      "uploaded_at": "2026-05-10T08:10:00Z",
      "sender": "phongdaotao@phuongdong.edu.vn",
      "parent_archive": "TKB_Tuan20_HK2_2025_2026.zip",
      "sha256": "9f84b2c1d7e04a8c3b15e0a2f4d9c6b8e1a3f5d7c9b0e2a4f6d8c0b2e4a6f812",
      "status": "COMPLETED_WITH_WARNINGS",
      "rows_or_pages_read": 438,
      "read_unit": "ROWS",
      "records_created": 412,
      "errors_count": 0,
      "warnings_count": 2
    }
  ],
  "meta": { "page": 1, "limit": 25, "total": 14, "total_pages": 1 }
}
```
- **Lưu ý bảo mật**: Không cho phép sửa trực tiếp dữ liệu nguồn qua endpoint này; chỉ đọc (read-only audit).
- **MongoDB Collection dự kiến**: `timetable_sources`.

#### F2. `GET /api/timetable/sources/{source_id}`
- **Mục đích**: Xem chi tiết một tệp nguồn gồm danh sách lỗi (`errors[]`), cảnh báo (`warnings[]`) kèm dòng/trang nguồn (`row_number`/`page_number`), tệp con nếu là `.zip`/`.rar`, và `sync_log_id` liên kết.
- **Auth / RBAC**: Yêu cầu `can_view_sources`.
- **Errors**: `401`, `403`, `404` (`SOURCE_NOT_FOUND`).

---

### Nhóm G: Synchronization & Review Workflow

#### G1. `GET /api/timetable/sync-logs`
- **Mục đích**: Liệt kê lịch sử các phiên đồng bộ từ email/nguồn TKB cho trang `/timetable/sync`.
- **Auth / RBAC**: Yêu cầu `can_view_sync_logs`.
- **Query Parameters**: `campus`, `week`, `status` (`PENDING | PROCESSING | COMPLETED | COMPLETED_WITH_WARNINGS | FAILED | SKIPPED_NO_CHANGE | WAITING_FOR_REVIEW`), `date_from`, `date_to`, `page`, `limit`, `sort_by` (`started_at`), `sort_order` (mặc định `desc`).
- **Response JSON (`200 OK`)**:
```json
{
  "success": true,
  "data": [
    {
      "log_id": "SYNC_20260510_01",
      "week_id": "2025-2026_HK2_W20_HUNGKY",
      "started_at": "2026-05-10T08:10:00Z",
      "finished_at": "2026-05-10T08:15:00Z",
      "source_email": {
        "from": "phongdaotao@phuongdong.edu.vn",
        "subject": "[TKB] Lịch học và lịch thi Tuần 20 - Cơ sở Hưng Ký",
        "received_at": "2026-05-10T08:09:12Z"
      },
      "attachments": [
        "TKB_Tuan20_HK2_2025_2026.zip",
        "LICHTHI_HK2_T20_HUNGKY.pdf"
      ],
      "campus": "HUNGKY",
      "academic_year": "2025-2026",
      "semester": "HK2",
      "week": 20,
      "target_version": 3,
      "status": "WAITING_FOR_REVIEW",
      "class_sessions_count": 412,
      "exam_sessions_count": 18,
      "errors_count": 0,
      "warnings_count": 2,
      "reviewed_by": null,
      "reviewed_at": null,
      "review_note": null
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 35, "total_pages": 2 }
}
```
- **MongoDB Collection dự kiến**: `timetable_sync_logs`.

#### G2. `GET /api/timetable/sync-logs/{log_id}`
- **Mục đích**: Xem chi tiết một lần đồng bộ gồm từng bước xử lý (pipeline steps), danh sách tệp đính kèm (`sources[]`), và danh sách lỗi/cảnh báo cụ thể (`issues[]`).
- **Auth / RBAC**: Yêu cầu `can_view_sync_logs`.
- **Errors**: `401`, `403`, `404` (`SYNC_LOG_NOT_FOUND`).

#### G3. `POST /api/timetable/sync/{week_id}/approve`
- **Mục đích**: Phê duyệt và xuất bản (`PUBLISHED`) một phiên bản dữ liệu tuần đang ở trạng thái `WAITING_FOR_REVIEW`, đồng thời cập nhật trạng thái tuần hiện hành cho toàn hệ thống và AI Chat.
- **Auth / RBAC**: Yêu cầu **`can_approve_sync`** (chỉ `Admin`).
- **Path Parameters**: `week_id`.
- **Request Body**:
```json
{
  "sync_log_id": "SYNC_20260510_01",
  "target_version": 3,
  "note": "Đã rà soát 2 cảnh báo phòng thực hành, đồng ý phát hành."
}
```
- **Validation**:
  - Kiểm tra `sync_log_id` thuộc đúng `week_id` và đang ở trạng thái `WAITING_FOR_REVIEW`.
  - Phải đảm bảo tính nguyên tử (atomic publish) và ghi nhận `audit_log` (`approved_by`, `approved_at`).
- **Response JSON (`200 OK`)**:
```json
{
  "success": true,
  "data": {
    "week_id": "2025-2026_HK2_W20_HUNGKY",
    "published_version": 3,
    "status": "COMPLETED",
    "approved_by": "admin@phuongdong.edu.vn",
    "approved_at": "2026-05-10T08:25:00Z"
  },
  "message": "Đã phê duyệt và phát hành Thời khóa biểu Tuần 20 (phiên bản 3)."
}
```
- **Errors**: `401`, `403`, `404`, `409` (`SYNC_ALREADY_PROCESSED`), `422`.

#### G4. `POST /api/timetable/sync/{week_id}/reject`
- **Mục đích**: Từ chối một bản đồng bộ đang chờ duyệt (`WAITING_FOR_REVIEW`) và giữ nguyên phiên bản đang phát hành trước đó.
- **Auth / RBAC**: Yêu cầu **`can_approve_sync`** (chỉ `Admin`).
- **Path Parameters**: `week_id`.
- **Request Body**:
```json
{
  "sync_log_id": "SYNC_20260510_01",
  "target_version": 3,
  "reason": "File SoTruc thiếu dữ liệu ca tối ngày thứ 6, chờ Phòng Đào tạo gửi lại."
}
```
- **Validation**: Trường `reason` bắt buộc (`min_length: 5`, `max_length: 500`).
- **Response JSON (`200 OK`)**: Trả về `status: "REJECTED"` (hoặc `FAILED` kèm `review_status: "REJECTED"`), `rejected_by`, `rejected_at`, `reason`.
- **Errors**: `401`, `403`, `404`, `409`, `422`.

---

### Nhóm H: AI Chat Integration (Structured Query & Context Panel)

#### H1. `GET /api/timetable/context`
- **Mục đích**: Tải nhanh ngữ cảnh TKB cho **Right Context Panel** trong giao diện Chat 3 khung khi người dùng mở panel hoặc chuyển từ một card/lối tắt (ví dụ lấy tuần hiện tại, cơ sở mặc định, hoặc nạp nhanh dữ liệu cho 1 entity đang focus: `class`, `lecturer`, `room`, `exam`, `change`).
- **Auth / RBAC**: Yêu cầu `can_use_ai_timetable_query` + kiểm tra quyền tương ứng với `entity_type`.
- **Query Parameters**:
  - `entity_type` *(optional)*: `OVERVIEW | CLASS | LECTURER | ROOM | EXAM | CHANGE`
  - `entity_id` *(optional)*: Ví dụ `7254801B01`, `LEC_NGUYEN_MANH_DUNG`, `PM301`, `2025-2026_HK2_W20_HUNGKY`
  - `campus`, `week`, `date`
- **Response JSON (`200 OK`)**:
```json
{
  "success": true,
  "data": {
    "context_type": "CLASS",
    "title": "Lịch học lớp 7254801B01",
    "subtitle": "Cơ sở Hưng Ký · Tuần 20 (11/05 – 17/05/2026)",
    "campus": "HUNGKY",
    "week": 20,
    "card": {
      "type": "CLASS_TIMETABLE",
      "data": { /* payload ClassTimetableCard */ }
    },
    "deep_link": "/timetable/classes?class_code=7254801B01&campus=HUNGKY&week=20",
    "sources": [
      { "source_file": "T20_SoTruc1_IN_HUNGKY.xls", "updated_at": "2026-05-10T08:15:00Z" }
    ]
  }
}
```

#### H2. `POST /api/timetable/query`
- **Mục đích**: Xử lý câu hỏi ngôn ngữ tự nhiên liên quan đến Thời khóa biểu và trả về **dữ liệu có cấu trúc (`entries` + `cards` + `sources`)** kèm câu trả lời tự nhiên (`answer`) để hiển thị trong Chat và cập nhật Right Context Panel.
- **Auth / RBAC**: Yêu cầu `can_use_ai_timetable_query`; áp dụng đầy đủ mask dữ liệu nhạy cảm (`phone`, `student_count`) giống các endpoint GET.
- **Request Body**:
```json
{
  "query": "Thứ 4 lớp 7254801B01 học phòng nào?",
  "conversation_id": "conv_67f1a2...",
  "context": {
    "campus": "HUNGKY",
    "academic_year": "2025-2026",
    "semester": "HK2",
    "week": 20,
    "date": "2026-05-13"
  }
}
```
- **Response JSON (`200 OK`)**:
```json
{
  "success": true,
  "data": {
    "intent": "CLASS_TIMETABLE_QUERY",
    "matched": true,
    "answer": "Vào Thứ 4 (13/05/2026, Tuần 20), lớp 7254801B01 học môn Trí tuệ nhân tạo ứng dụng tại phòng PM301 (Cơ sở Hưng Ký), tiết 11–13 (17:45 – 20:15).",
    "resolved_filters": {
      "campus": "HUNGKY",
      "week": 20,
      "date": "2026-05-13",
      "class_code": "7254801B01"
    },
    "entries": [ /* mảng TimetableEntry chuẩn hóa */ ],
    "cards": [
      {
        "type": "CLASS_TIMETABLE",
        "data": {
          "class_code": "7254801B01",
          "campus": "HUNGKY",
          "week": 20,
          "date": "2026-05-13",
          "entries": [ /* ... */ ]
        }
      },
      {
        "type": "CAMPUS_MAP",
        "data": {
          "campus_id": "MINH_KHAI",
          "room_id": "A301",
          "room_code": "PM301",
          "label": "Phòng PM301 – Tòa A, Cơ sở Hưng Ký"
        }
      }
    ],
    "sources": [
      {
        "source_id": "SRC_20260510_004",
        "source_file": "T20_SoTruc1_IN_HUNGKY.xls",
        "source_type": "XLS",
        "week": 20,
        "updated_at": "2026-05-10T08:15:00Z"
      }
    ],
    "confidence": 0.99,
    "warnings": []
  }
}
```
- **Các giá trị `intent` đề xuất**:
  - `CLASS_TIMETABLE_QUERY`
  - `LECTURER_TIMETABLE_QUERY`
  - `ROOM_TIMETABLE_QUERY`
  - `ROOM_AVAILABILITY_QUERY`
  - `EXAM_SCHEDULE_QUERY`
  - `TIMETABLE_CHANGE_QUERY`
  - `MAKEUP_CLASS_QUERY`
  - `TIMETABLE_SOURCE_QUERY` *(chỉ trả khi có `can_view_sources`)*
  - `NOT_TIMETABLE` *(khi câu hỏi thuộc General AI Assistant → chuyển bình thường sang LLM chuẩn)*
- **Các loại `cards[].type` chuẩn hóa (8 thẻ giao diện)**:
  1. `TIMETABLE_SESSION`
  2. `CLASS_TIMETABLE`
  3. `LECTURER_TIMETABLE`
  4. `ROOM_AVAILABILITY`
  5. `EXAM_SCHEDULE`
  6. `TIMETABLE_CHANGE`
  7. `TIMETABLE_SOURCE`
  8. `CAMPUS_MAP` *(tương thích ngược với `ChatMapBlock` hiện có)*

#### H3. Yêu cầu kiến trúc AI Anti-Hallucination & Tích hợp SSE `/api/chats/stream`
1. **Structured-First Retrieval (Bắt buộc)**:
   - Backend **PHẢI** trích xuất thực thể (`class_code`, `lecturer`, `room`, `campus`, `week`, `date`, `entry_type`) và truy vấn trực tiếp MongoDB (`timetable_entries` / `timetable_diffs`) **TRƯỚC KHI** đưa vào LLM tổng hợp câu trả lời.
   - Nếu truy vấn trả về 0 bản ghi hoặc thiếu dữ liệu cho tuần/cơ sở được hỏi: trả `entries: []`, `cards: []` và câu trả lời trung thực (*"Hiện chưa có dữ liệu thời khóa biểu cho lớp/tuần này..."*). **Tuyệt đối cấm LLM tự suy diễn giờ học, phòng học hoặc giảng viên.**
2. **Tích hợp liền mạch với Chat SSE hiện có (`src/api/chat.api.ts`)**:
   - Pipeline `POST /api/chats/stream` của UAI hiện đã có SSE event `ui_blocks` và trường `BEAgentMessage.ui_blocks`.
   - Khuyến nghị Backend gắn trực tiếp các card ở trên vào `ui_blocks` (với cấu trúc `{ "type": "timetable_card", "card_type": "CLASS_TIMETABLE", "data": { ... } }` hoặc cùng schema `cards[]`) để lịch sử chat sau khi reload trang (`GET /api/chats/{id}`) vẫn hiển thị lại đầy đủ thẻ Thời khóa biểu mà không mất dữ liệu!

---

## 5. Ánh xạ 10 tình huống tra cứu trọng yếu (Part 7.2)

| # | Tình huống tra cứu | Endpoint chính | Bộ lọc / Tham số mẫu |
| :-: | :--- | :--- | :--- |
| 1 | Lịch một lớp trong một tuần | `GET /api/timetable/classes/7254801B01` | `?campus=HUNGKY&week=20` |
| 2 | Lịch nhiều lớp ghép (`7253201B03+B04`) | `GET /api/timetable/classes/7253201B04` hoặc `GET /api/timetable/entries` | `?class_code=7253201B04&week=20` (BE match mảng `class_codes`) |
| 3 | Lịch một giảng viên | `GET /api/timetable/lecturers/{id}` hoặc `GET /api/timetable/entries` | `?lecturer=Nguyễn+Thị+A&week=20` |
| 4 | Lịch một phòng | `GET /api/timetable/rooms/HUNGKY_PM301` hoặc `GET /api/timetable/entries` | `?room=PM301&campus=HUNGKY&week=20` |
| 5 | Danh sách phòng trống | `GET /api/timetable/rooms/availability` | `?campus=HUNGKY&date=2026-05-14&shift=AFTERNOON` |
| 6 | Lịch thi theo tuần | `GET /api/timetable/exams` | `?campus=HUNGKY&week=20` (`entry_type=EXAM`) |
| 7 | So sánh lịch hai phiên bản / hai tuần | `GET /api/timetable/weeks/{week_id}/diff` | `?base_version=2&target_version=3` hoặc `?compare_week_id=...` |
| 8 | Tra cứu lịch học bù | `GET /api/timetable/entries` | `?session_category=MAKEUP&department=CNTT&week=20` |
| 9 | Tra cứu theo ngày | `GET /api/timetable/entries` | `?date=2026-05-13&campus=HUNGKY` |
| 10 | Tra cứu theo cơ sở | `GET /api/timetable/overview` & `/entries` | `?campus=KEANGNAM&week=20` (chấp nhận `MINH_KHAI → HUNGKY`) |

---

## 6. Thiết kế Collection MongoDB dự kiến (Đề xuất tham khảo cho BE)

> Lưu ý: Frontend không giả định cấu trúc MongoDB hiện tại của Backend. Dưới đây là mô hình dữ liệu dự kiến giúp đảm bảo đầy đủ các trường mà giao diện và AI Query cần:

| Collection dự kiến | Vai trò | Trường khóa / Index đề xuất |
| :--- | :--- | :--- |
| `timetable_weeks` | Quản lý từng tuần theo `(academic_year, semester, week, campus)` và `active_version` | Unique `{ academic_year, semester, week, campus }` |
| `timetable_entries` | Kho bản ghi chuẩn hóa cho cả `CLASS` và `EXAM` theo `week_id` + `version` | `{ week_id, version, entry_type, date }`, `{ class_codes, week }`, `{ campus, room, date }`, `{ "lecturers.lecturer_id", week }`, `{ session_category, week }` |
| `timetable_diffs` | Lưu kết quả so sánh chính thức giữa 2 phiên bản `(week_id, from_version, to_version)` | `{ week_id, from_version, to_version, change_type }` |
| `timetable_sources` | Metadata tệp nguồn XLS/PDF/ZIP/RAR, `sha256` chống trùng lặp, thống kê lỗi/cảnh báo | Unique `{ sha256, week_id }`, `{ campus, week, status }` |
| `timetable_sync_logs` | Nhật ký đồng bộ email, trạng thái `WAITING_FOR_REVIEW` → `COMPLETED` / `REJECTED`, người duyệt | `{ started_at: -1 }`, `{ week_id, status }` |
| `timetable_rooms` | Danh mục phòng, loại phòng (`COMPUTER_LAB`, `LECTURE_HALL`), ánh xạ `map_room_id` | Unique `{ campus, room_code }` |

---

## 7. Đồng bộ với các endpoint prototype đã có ở FE & Các điểm cần chốt sớm với BE

### 7.1. Rà soát endpoint prototype đang tồn tại trong `src/services/timetable/timetableApi.ts`

Trong FE hiện có sẵn lời gọi cho Quick Action Chat Welcome Screen:
- `GET /api/timetable/status` (trả `hasNewTimetable`, `latestWeek` — dùng cho badge `MỚI` trên nút *Hỏi về thời khóa biểu*)
- `POST /api/timetable/status/seen`
- `GET /api/timetable/campuses` & `GET /api/timetable/campuses/{campusId}/availability`
- Cụm `/api/admin/timetable/gmail/*`, `/terms`, `/rules`, `/retention/*`

**Đề xuất phối hợp**: Đội BE xác nhận giữ lại `GET /api/timetable/status` (và `status/seen`) cho badge thông báo trên màn hình Chat Welcome, đồng thời thống nhất phạm vi quản trị nguồn/đồng bộ mới ở `/api/timetable/sources` & `/api/timetable/sync-logs`.

### 7.2. Danh sách 6 điểm cần FE & BE chốt ngay trước Phase 5

1. **Response Envelope**: Dùng chuẩn raw FastAPI + `PageResponse<T>` hiện hành (Phương án A) hay bọc `{ success, data, meta }` (Phương án B)?
2. **Quy ước `day_of_week`**: `2..8` (Thứ 2 = `2`, Chủ nhật = `8` theo học vụ Việt Nam) hay ISO `1..7`?
3. **Cơ chế phân quyền**: Đưa `permissions` vào endpoint riêng `GET /api/timetable/permissions` hay nhúng thêm vào `GET /api/auth/me`?
4. **Định danh giảng viên (`lecturer_id`)**: BE cấp ID ổn định (UUID/mã cán bộ) hay slug chuẩn hóa từ họ tên?
5. **Kênh trả Structured Chat Cards**: Trả qua SSE `ui_blocks` của `/api/chats/stream` (khuyến nghị để lưu lịch sử bền vững), qua `POST /api/timetable/query`, hay cả hai?
6. **Quy tắc `map_room_id`**: BE có trả kèm `map_room_id` (khớp mã phòng bản đồ Tòa A Minh Khai) hay để FE tự tra cứu theo `room` code qua `getRoomRef()`?
