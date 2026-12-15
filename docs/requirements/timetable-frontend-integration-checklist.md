# UAI University Timetable — Frontend-to-Backend Integration Checklist

- **Repository**: `AI_Dong_Dong_FE`
- **Phạm vi**: Bàn giao kỹ thuật sau khi tái cấu trúc **Chat-First + Administration Timetable Management** (Tasks A–H)
- **Tài liệu liên quan**:
  - [timetable-backend-requirements.md](./timetable-backend-requirements.md)
  - [timetable-data-contract.md](./timetable-data-contract.md)
  - [timetable-open-decisions.md](./timetable-open-decisions.md)

> **Lưu ý quan trọng**:
> - Toàn bộ dữ liệu giả lập (`mocks/`, `timetableMockApi.ts`, `VITE_TIMETABLE_DATA_SOURCE=mock`) đã được **xóa hoàn toàn** khỏi runtime.
> - Frontend chỉ sử dụng adapter thực tại `src/features/timetable/services/timetableApi.ts` cho cả môi trường development và production.
> - Khi Backend chưa triển khai endpoint (`404` / `501`), giao diện hiển thị trạng thái `<EndpointUnavailable />` minh bạch, tuyệt đối không tạo hoặc rơi về dữ liệu giả.

---

## 1. Kiến trúc 2 Giao diện Tách biệt (Chat-First & Administration)

| Bề mặt | Đối tượng | Đường dẫn | Mục đích |
| :--- | :--- | :--- | :--- |
| **Chat-First** | Sinh viên, Giảng viên | `/chat`, `/c/:id` | Hỏi đáp tự nhiên về lịch học, phòng trống, lịch thi, thay đổi lịch, giảng viên → nhận thẻ có cấu trúc (`ui_blocks`) + bảng **Ngữ cảnh** tối giản (chỉ Môn học & Phòng học). |
| **Administration** | Quản trị viên / Phòng Đào tạo | `/admin/timetable/*` | Quản trị toàn bộ dữ liệu thời khóa biểu chính thức (đặt trong `Quản trị → Quản lý đào tạo → Quản lý Thời khóa biểu`, bảo vệ bằng `AdminRoute` + RBAC Backend). |

---

## 2. Bảng ánh xạ Trang Quản trị → Endpoint Backend

| Trang / Component | Route | Endpoint Backend | Permission yêu cầu | Ghi chú dữ liệu |
| :--- | :--- | :--- | :--- | :--- |
| `TimetableLayout` | `/admin/timetable/*` | `GET /api/timetable/permissions`<br>`GET /api/timetable/weeks` | Admin + Đăng nhập<br>`can_view_overview` | Khởi tạo cờ quyền và danh sách tuần học |
| `TimetableOverviewPage` | `/admin/timetable` | `GET /api/timetable/overview`<br>`GET /api/timetable/entries?entry_type=CLASS`<br>`GET /api/timetable/changes` | `can_view_overview`<br>`can_view_classes`<br>`can_view_changes` | KPI tuần, trạng thái đồng bộ gần nhất, thay đổi gần đây |
| `TimetableClassesPage` | `/admin/timetable/classes` | `GET /api/timetable/classes`<br>`GET /api/timetable/classes/{class_code}`<br>`GET /api/timetable/entries?entry_type=CLASS` | `can_view_classes` (`can_view_exams` nếu bật kèm lịch thi) | Tìm theo `class_codes` đã tách sẵn ở BE; mặc định không trộn `EXAM` |
| `TimetableLecturersPage` | `/admin/timetable/lecturers` | `GET /api/timetable/lecturers`<br>`GET /api/timetable/lecturers/{lecturer_id}` | `can_view_lecturers` (`can_view_lecturer_phone` cho SĐT) | Hỗ trợ tìm không dấu; mask SĐT ở BE |
| `TimetableRoomsPage` | `/admin/timetable/rooms` | `GET /api/timetable/rooms`<br>`GET /api/timetable/rooms/{room_id}`<br>`GET /api/timetable/rooms/availability` | `can_view_rooms` | Lịch phòng & phòng trống bắt buộc đối chiếu cả `CLASS` + `EXAM` |
| `TimetableExamsPage` | `/admin/timetable/exams` | `GET /api/timetable/exams`<br>`GET /api/timetable/exams/{exam_id}` | `can_view_exams` (`can_view_exam_student_count` cho sĩ số) | Tách biệt hoàn toàn `entry_type = EXAM` |
| `TimetableChangesPage` | `/admin/timetable/changes` | `GET /api/timetable/changes`<br>`GET /api/timetable/weeks/{week_id}/diff` | `can_view_changes` | Diff chính thức `ADDED / REMOVED / MODIFIED / UNCHANGED` tính tại BE |
| `TimetableSourcesPage` | `/admin/timetable/sources` | `GET /api/timetable/sources`<br>`GET /api/timetable/sources/{source_id}` | `can_view_sources` | Read-only audit: SHA-256, lỗi/cảnh báo kèm dòng/trang |
| `TimetableSyncPage` | `/admin/timetable/sync` | `GET /api/timetable/sync-logs`<br>`GET /api/timetable/sync-logs/{log_id}`<br>`POST /api/timetable/sync/{week_id}/approve`<br>`POST /api/timetable/sync/{week_id}/reject` | `can_view_sync_logs`<br>`can_approve_sync` (chỉ duyệt/từ chối) | Approve/Reject atomic ở BE, lý do từ chối bắt buộc `>= 5` ký tự |

---

## 3. Hợp đồng SSE Chat-Native `ui_blocks` (Discriminated Union)

Backend / Agent trả về mảng `ui_blocks` qua sự kiện SSE `event: ui_blocks` và lưu bền vững trên `BEAgentMessage.ui_blocks` trong MongoDB để lịch sử hội thoại tự động tái tạo thẻ.

Frontend hỗ trợ đồng thời **nhiều thẻ trong cùng một câu trả lời**, giữ nguyên văn bản AI trước/sau thẻ, bảo toàn `campus_map` (`ChatMapCard`) và bỏ qua an toàn block sai định dạng / chưa hỗ trợ mà không crash UI.

### 3.1. Các loại `TimetableChatBlock` hỗ trợ

| `type` | Component hiển thị | Trường `data` chính |
| :--- | :--- | :--- |
| `timetable_daily` | `TimetableDailyScheduleCard` | `date`, `day_of_week?`, `campus?`, `class_code?`, `total_sessions?`, `sessions[]`, `show_lecturer_details?`, `trust?` |
| `timetable_weekly` | `TimetableWeeklyScheduleCard` | `week?`, `week_start`, `week_end`, `today_date?`, `campus?`, `class_code?`, `sessions[]`, `show_lecturer_details?`, `trust?` |
| `timetable_exam` | `TimetableExamCard` | `week?`, `campus?`, `class_code?`, `exams[]` (`subject_name`, `exam_date`, `start_time`, `end_time`, `room`, `exam_format?`, `duration_minutes?`, `student_count?`, `notes?`), `trust?` |
| `timetable_room_availability` | `TimetableRoomAvailabilityCard` | `date`, `campus?`, `rooms[]` (`room_code`, `campus?`, `room_type?`, `capacity?`, `is_available?`, `available_slots[]` / `free_slots[]`), `trust?` |
| `timetable_changes` | `TimetableChangeCard` | `week?`, `campus?`, `from_version?`, `to_version?`, `effective_date?`, `changes[]` (`change_type`, `subject_name?`, `previous_schedule?`, `new_schedule?`, `reason?`, `effective_date?`, `before?`, `after?`), `trust?` |
| `timetable_lecturer` | `TimetableLecturerCard` | `week?`, `campus?`, `show_contact_guidance?`, `lecturer` (`title?`, `name`, `department?`, `phone?`, `can_view_contact?`, `subjects?`, `classes?`, `sessions[]`), `trust?` |
| `timetable_session` | `TimetableSessionCard` (standalone) | `entry`, `show_lecturer_details?`, `trust?` |

### 3.2. Trust & Source Transparency (`trust`)

Mọi block đều hỗ trợ đối tượng `trust?: TimetableTrustMetadata`:

```json
{
  "trust": {
    "verification_status": "official | pending_verification | updated | unavailable",
    "data_source": "T20_SoTruc1_IN_HUNGKY.xls",
    "last_updated": "2026-12-14T08:30:00Z",
    "academic_context": "Tuần 20 · HK1 2026-2027"
  }
}
```

- Nếu Backend **không trả về** metadata xác thực, Frontend tự động ẩn badge trạng thái thay vì giả lập nhãn `"Chính thức"`.
- Với `timetable_lecturer`, Frontend **tuyệt đối không hiển thị SĐT** nếu Backend không trả `phone` hoặc đặt `can_view_contact: false`.

---

## 4. Ngữ cảnh hội thoại tối giản (Simplified Chat Context Panel)

- `TimetableContextPanel` tự động tổng hợp và khử trùng lặp danh sách **Môn học** (`subject_name`, `time_range`) và **Phòng học** (`room_code`, `room_type`, liên kết bản đồ `/map?room=...` nếu có) từ chính các `timetable_*` `ui_blocks` trong cuộc hội thoại hiện tại.
- Không hiển thị biểu đồ, thống kê tuần, bộ lọc quản trị hay lối tắt trang quản trị trong bảng ngữ cảnh Chat.
- Chia sẻ **Right Workspace Slot** độc quyền với `FilePreviewPanel` (không mở chồng hai panel cùng lúc).

---

## 5. Xử lý trạng thái API chuẩn hóa

| Trạng thái HTTP / API | Hành vi UI |
| :--- | :--- |
| Đang tải (`initial_loading`) | Skeleton `<LoadingState />` |
| Thành công có dữ liệu | Hiển thị dữ liệu thực |
| Thành công mảng rỗng | `<EmptyState />` |
| `401 Unauthorized` | Kích hoạt `auth:unauthorized` / yêu cầu đăng nhập lại |
| `403 Forbidden` | `<PermissionDenied />` |
| `404 Not Found` / `501 Not Implemented` | `<EndpointUnavailable />` (kèm tên endpoint & nút Thử lại) |
| `500` / Lỗi mạng | `<ErrorState />` có nút **Thử lại** |

---

## 6. Hợp đồng Campus Alias (`src/features/timetable/constants/campus.ts`)

| Mã Backend | Mã Bản đồ FE | Aliases hỗ trợ | Liên kết bản đồ phòng |
| :--- | :--- | :--- | :--- |
| `HUNGKY` | `MINH_KHAI` | `HUNG_KY`, `MINHKHAI`, `CS1`, `Hưng Ký`, `Minh Khai` | Ưu tiên `map_room_id` từ BE → fallback `getRoomRef(room)` → `/map?room=<id>` |
| `TRUNGKINH` | `TRUNG_KINH` | `TRUNG_KINH`, `CS2`, `Trung Kính` | Không tạo link lỗi (chưa có sơ đồ chi tiết) |
| `KEANGNAM` | `KEANGNAM` | `KEANG_NAM`, `CS3`, `Keangnam` | Không tạo link lỗi (chưa có sơ đồ chi tiết) |
