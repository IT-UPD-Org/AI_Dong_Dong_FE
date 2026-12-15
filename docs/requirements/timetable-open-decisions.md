# UAI University Timetable — Open Integration Decisions (FE ↔ BE)

Tài liệu này theo dõi 6 quyết định tích hợp quan trọng giữa Frontend và Backend. Frontend đã triển khai theo **Khuyến nghị ban đầu của FE** kèm lớp Adapter cô lập để có thể điều chỉnh nhanh khi Backend chốt phương án chính thức — **không tự ý coi các quyết định dưới đây là đã khóa cứng**.

---

## Bảng theo dõi 6 quyết định mở

| # | Decision | Initial FE Recommendation | Implementation Impact (FE) | Status |
| :-: | :--- | :--- | :--- | :--- |
| 1 | **Response envelope** | Existing raw FastAPI + `PageResponse<T>` (`{ items, total }`) | `src/features/timetable/utils/timetable-validation.ts` (`unwrapTimetablePayload` + `normalizeTimetablePage`) hiện đã hỗ trợ cả raw FastAPI lẫn `{ success, data, meta }` mà không phải sửa component. | Pending BE confirmation |
| 2 | **`day_of_week` convention** | `2..8` (`2` = Thứ 2, ..., `7` = Thứ 7, `8` = Chủ nhật) | Tập trung duy nhất tại `DAY_OF_WEEK_LABELS` (`src/features/timetable/constants/timetable-status.ts`) và `formatDayOfWeek()` (`src/features/timetable/utils/timetable-format.ts`). | Pending BE confirmation |
| 3 | **Permissions delivery** | Dedicated `GET /api/timetable/permissions` | Cô lập tại `timetableApi.getPermissions()` và `useTimetablePermissions.ts`. Nếu BE nhúng quyền vào `GET /api/auth/me`, chỉ cần chỉnh đúng 1 adapter này. | Pending BE confirmation |
| 4 | **`lecturer_id` format** | Stable Backend-issued identifier (UUID / mã cán bộ) | Frontend coi `lecturer_id` là chuỗi định danh mờ (opaque string), chỉ truyền nguyên trạng lên `/api/timetable/lecturers/{lecturer_id}`. | Pending BE confirmation |
| 5 | **Chat cards transport** | Persisted SSE `ui_blocks` on `/api/chats/*` + direct `/api/timetable/query` & `/api/timetable/context` | `MessageBubble.tsx` đọc `ui_blocks` (`type: "timetable_card"` và `"campus_map"`). `TimetableContextPanel` gọi `/api/timetable/context`. Cần BE xác nhận schema `ui_blocks` lưu trong MongoDB cho lịch sử chat. | Pending BE confirmation |
| 6 | **`map_room_id` resolution** | Prefer Backend `map_room_id`, FE fallback through `getRoomRef()` | Tập trung tại `resolveTimetableRoomMapTarget()` (`src/features/timetable/constants/campus.ts`). Nếu BE trả `map_room_id` khớp `minh-khai.campus.json`, FE ưu tiên tuyệt đối; nếu không sẽ đối chiếu an toàn qua `getRoomRef()`. | Pending BE confirmation |

---

## Quyết định bổ sung cần phối hợp Sản phẩm / Vận hành

1. **Chính sách hiển thị SĐT giảng viên theo từng vai trò**: Xác nhận vai trò `PDteacher` chỉ xem SĐT chính mình hay toàn bộ giảng viên cùng khoa, còn `PDlearner` luôn bị ẩn hoàn toàn ở Backend.
2. **Đồng bộ với endpoint prototype cũ**: Xác nhận giữ `GET /api/timetable/status` và `POST /api/timetable/status/seen` cho badge `MỚI` trên nút Quick Action màn hình chào Chat.
3. **Ngưỡng cảnh báo & quy trình phê duyệt**: Xác nhận liệu trạng thái `COMPLETED_WITH_WARNINGS` tự phát hành hay bắt buộc qua `WAITING_FOR_REVIEW` để Admin duyệt tại `/timetable/sync`.
