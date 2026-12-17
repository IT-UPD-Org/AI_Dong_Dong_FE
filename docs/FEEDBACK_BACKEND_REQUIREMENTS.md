# Backend Technical Requirements — AI Answer Rating & Feedback System

**Dự án:** Đông Đông AI (UAI – University Artificial Intelligence, Trường Đại học Phương Đông)  
**Phân hệ:** AI Answer Rating & Feedback System (Chat Workspace — `/chat`, `/c/:id`)  
**Đối tượng sử dụng:** Sinh viên (`student`), Giảng viên (`teacher`), Quản trị viên (`admin`) đã đăng nhập  
**Mục tiêu:** Lưu trữ đánh giá chất lượng từng câu trả lời AI (0%–100%), tiếp nhận báo cáo & góp ý khi chất lượng thấp (< 50% hoặc báo cáo trực tiếp), đồng bộ dữ liệu sang Google Sheets để phục vụ đội ngũ QA/vận hành.  
**Tài liệu liên quan:** [FEEDBACK_INTEGRATION_MAPPING.md](./FEEDBACK_INTEGRATION_MAPPING.md)  
**Ngày bàn giao:** 2026-12-17

---

## A. Business Logic (Nghiệp vụ đầu cuối)

### A.1. Luồng xử lý tổng thể

```text
AI Response Completed (status === "completed", role === "assistant", !hidden)
↓
Display Answer Rating Bar (Mặc định: Chưa đánh giá — không tự gán 100%)
↓
User Selects Rating (0% – 100%) & Confirms
↓
Rating < 50%?
├── YES (< 50%, tức 0..49)
│   ├── Lưu đánh giá: POST /api/v1/feedback/ratings
│   └── Nếu message_id chưa được báo cáo → Tự động mở Report & Feedback Modal
│       ├── User đóng modal → Rating vẫn được lưu; KHÔNG tạo report
│       └── User điền tối thiểu (≥ 1 issue_type + description) & Gửi
│           → POST /api/v1/feedback/reports
└── NO (>= 50%, tức 50..100 — mốc 50% chính xác thuộc nhánh này)
    └── Lưu đánh giá: POST /api/v1/feedback/ratings (KHÔNG mở Report Modal)
↓
Backend Validation & Authentication (JWT)
↓
MongoDB Persistence (answer_ratings / answer_reports)
↓
Asynchronous Google Sheets Synchronization Service (Background Job + Retry)
↓
Google Spreadsheet (Answer_Ratings / Answer_Reports)
```

### A.2. Quy tắc nghiệp vụ bắt buộc

1. **Đánh giá độc lập theo từng câu trả lời AI (`message_id`):**
   - Mỗi câu trả lời hoàn chỉnh của AI có một trạng thái đánh giá độc lập.
   - Không đánh giá tin nhắn của người dùng (`type: "user"`), tin nhắn hệ thống (`type: "system"`), câu trả lời đang sinh (`complete: false`), câu trả lời lỗi/bị dừng, hoặc câu trả lời bị ẩn bởi moderation (`hidden: true`).
2. **Ngưỡng kích hoạt báo cáo (`LOW_RATING_REPORT_THRESHOLD = 50`):**
   - `0 <= rating_score <= 49`: Thuộc nhóm chất lượng thấp → Frontend mở modal `Báo cáo & Góp ý` (nếu người dùng chưa báo cáo `message_id` đó).
   - `50 <= rating_score <= 100`: Thuộc nhóm đạt yêu cầu → Lưu trực tiếp, **không** mở modal.
3. **Cho phép cập nhật điểm đánh giá (Upsert Rating):**
   - Một người dùng có thể đánh giá nhiều `message_id` khác nhau.
   - Trên cùng một `(user_id, message_id)`, nếu người dùng thay đổi điểm và xác nhận lại, Backend thực hiện **upsert** (cập nhật `rating_score` và `updated_at`, giữ nguyên `rating_id` và `created_at`).
4. **Chống tạo báo cáo trùng lặp (No Duplicate Reports):**
   - Mỗi cặp `(user_id, message_id)` chỉ được tồn tại tối đa **01** báo cáo hợp lệ trong `answer_reports`.
   - Nếu client gửi lại báo cáo cho `message_id` đã có báo cáo của cùng `user_id`, Backend trả về **`409 Conflict`** với mã lỗi `DUPLICATE_REPORT`.
5. **Hỗ trợ báo cáo trực tiếp qua nút Flag (khi chưa đánh giá):**
   - Khi người dùng bấm nút cờ (`Flag`) trên Message Actions trước khi kéo thanh đánh giá, `rating_score` có thể là `null`.
   - Khi mở từ luồng đánh giá `< 50%`, `rating_score` luôn là số nguyên `0..49`.
6. **Khôi phục trạng thái khi mở lại hội thoại:**
   - Khi Frontend mở lại `/c/{conversation_id}`, Frontend gọi `GET /api/v1/feedback/conversations/{conversation_id}` để hiển thị lại điểm đã đánh giá và trạng thái đã báo cáo cho từng `message_id` (và **không** tự mở lại modal).
7. **Không chặn trải nghiệm người dùng khi đồng bộ Google Sheets:**
   - Việc đồng bộ Google Sheets phải chạy **bất đồng bộ (asynchronous background job/queue)** sau khi đã lưu thành công vào MongoDB. Lỗi kết nối Google Sheets **không** được làm thất bại HTTP response trả về cho Frontend.

---

## B. API Specification (Đặc tả API)

> **Quy ước chung của Backend Đông Đông AI:**
> - **Framework:** FastAPI (`root_path="/api"`). Nếu Backend hiện tại không sử dụng version `/v1` (ví dụ muốn dùng `/api/feedback/...`), có thể đổi prefix router nhưng **phải giữ nguyên nghiệp vụ, schema và cập nhật bảng `FEEDBACK_API_ENDPOINTS` trong `src/api/feedback.api.ts`**.
> - **Authentication:** Header `Authorization: Bearer <access_token>` (JWT hiện hành).
> - **Error Format:** Trả về chuẩn FastAPI `{ "detail": "..." }` hoặc `{ "detail": { "code": "...", "message": "..." } }` để tương thích trực tiếp với `describeError()` trong `src/api/client.ts`.
> - **ID Format:** Chuỗi (`string`), tương thích với Snowflake ID đang dùng cho `conversation_id`, `message_id`, `user_id`.

---

### B.1. Lưu / Cập nhật đánh giá câu trả lời

- **Endpoint:** `POST /api/v1/feedback/ratings`
- **Authentication:** Bắt buộc (`Bearer JWT`).
- **Authorization:** Người dùng đã đăng nhập (`student`, `teacher`, `admin`), phải có quyền truy cập vào `conversation_id` chứa `message_id`.

#### Request Body

```json
{
  "conversation_id": "198237491827349120",
  "message_id": "198237499912345678",
  "rating_score": 85
}
```

> **Lưu ý bảo mật:** Frontend **không** gửi `user_id` trong request body. Backend lấy `user_id` từ JWT token đã xác thực.

#### Validation Rules

| Trường | Kiểu | Bắt buộc | Ràng buộc |
| :--- | :--- | :---: | :--- |
| `conversation_id` | `string` | Có | Không rỗng, phải tồn tại và thuộc quyền truy cập của `current_user`. |
| `message_id` | `string` | Có | Không rỗng, phải thuộc `conversation_id`, là tin nhắn AI (`type == "agent"`), `complete == true`, `!hidden`. |
| `rating_score` | `integer` | Có | Số nguyên trong đoạn `[0, 100]`. |

#### Response Body (`200 OK` khi cập nhật hoặc `201 Created` khi tạo mới)

```json
{
  "rating_id": "rat_01JXYZ8A9B2C3D4E5F",
  "user_id": "usr_2026_001",
  "conversation_id": "198237491827349120",
  "message_id": "198237499912345678",
  "rating_score": 85,
  "created_at": "2026-12-17T07:30:00Z",
  "updated_at": "2026-12-17T07:30:00Z"
}
```

#### Error Codes

| HTTP Status | `detail.code` | Ý nghĩa |
| :---: | :--- | :--- |
| `400` | `INVALID_MESSAGE_STATE` | Tin nhắn không phải câu trả lời AI đã hoàn thành (hoặc bị ẩn). |
| `401` | `UNAUTHORIZED` | Thiếu hoặc JWT không hợp lệ / hết hạn. |
| `403` | `FORBIDDEN` | Người dùng không có quyền truy cập `conversation_id`. |
| `404` | `NOT_FOUND` | Không tìm thấy `conversation_id` hoặc `message_id`. |
| `422` | `VALIDATION_ERROR` | `rating_score` không phải số nguyên 0–100 hoặc thiếu trường bắt buộc. |
| `429` | `RATE_LIMITED` | Vượt quá giới hạn tần suất gửi đánh giá. |
| `500` | `INTERNAL_ERROR` | Lỗi hệ thống / MongoDB. |

#### Business Rules
- Upsert theo khóa duy nhất `(user_id, message_id)`.
- Sau khi ghi MongoDB thành công, đưa sự kiện vào hàng đợi đồng bộ Sheet `Answer_Ratings`.

---

### B.2. Gửi báo cáo & góp ý câu trả lời

- **Endpoint:** `POST /api/v1/feedback/reports`
- **Authentication:** Bắt buộc (`Bearer JWT`).
- **Authorization:** Người dùng đã đăng nhập, có quyền truy cập vào `conversation_id` và `message_id`.

#### Request Body

```json
{
  "conversation_id": "198237491827349120",
  "message_id": "198237499912345678",
  "original_question": "Quy định xét học bổng khuyến khích học tập năm 2026 là gì?",
  "ai_answer": "Sinh viên đạt điểm trung bình học kỳ từ 3.2 trở lên...",
  "rating_score": 30,
  "issue_types": ["incorrect_information", "outdated_information"],
  "other_issue_detail": null,
  "severity": "high",
  "description": "Thông tin mức điểm xét học bổng áp dụng theo quy định cũ, chưa cập nhật quyết định mới.",
  "expected_answer": "Cần nêu rõ ngưỡng điểm theo Quyết định mới nhất của nhà trường.",
  "evidence": "https://phuongdong.edu.vn/quy-che-hoc-bong-2026",
  "response_timestamp": "2026-12-17T07:25:00Z"
}
```

#### Validation Rules

| Trường | Kiểu | Bắt buộc | Ràng buộc |
| :--- | :--- | :---: | :--- |
| `conversation_id` | `string` | Có | Tồn tại và thuộc quyền truy cập của `current_user`. |
| `message_id` | `string` | Có | Thuộc `conversation_id`, là câu trả lời AI hoàn chỉnh. |
| `original_question` | `string` | Có | Tối đa `10_000` ký tự. **Khuyến nghị BE đối chiếu/lấy bản chuẩn từ MongoDB** để tránh client sửa giả mạo nội dung. |
| `ai_answer` | `string` | Có | Tối đa `30_000` ký tự. **Khuyến nghị BE đối chiếu/lấy bản chuẩn từ MongoDB**. |
| `rating_score` | `integer \| null` | Có (nullable) | Nếu khác `null`, phải là số nguyên trong `[0, 100]`. |
| `issue_types` | `string[]` | Có | Mảng tối thiểu 1 phần tử, không trùng lặp. Giá trị hợp lệ: `incorrect_information`, `incomplete_answer`, `irrelevant_answer`, `outdated_information`, `invalid_source`, `unclear_explanation`, `technical_issue`, `other`. |
| `other_issue_detail` | `string \| null` | Không | Tối đa `200` ký tự; chỉ lưu nếu `issue_types` có `"other"`. |
| `severity` | `string` | Có | Một trong 4 giá trị: `"low"`, `"medium"`, `"high"`, `"critical"`. |
| `description` | `string` | Có | Sau khi `trim()`, độ dài từ `1` đến `2000` ký tự. |
| `expected_answer` | `string \| null` | Không | Tối đa `2000` ký tự. |
| `evidence` | `string \| null` | Không | Tối đa `1000` ký tự. Nếu là URL, kiểm tra scheme an toàn (`http://` / `https://`) hoặc cho phép văn bản tham chiếu thuần. |
| `response_timestamp` | `string \| null` | Không | ISO-8601 UTC timestamp. |

#### Response Body (`201 Created`)

```json
{
  "report_id": "rpt_01JXYZ9F8E7D6C5B4A",
  "user_id": "usr_2026_001",
  "user_role": "student",
  "conversation_id": "198237491827349120",
  "message_id": "198237499912345678",
  "original_question": "Quy định xét học bổng khuyến khích học tập năm 2026 là gì?",
  "ai_answer": "Sinh viên đạt điểm trung bình học kỳ từ 3.2 trở lên...",
  "rating_score": 30,
  "issue_types": ["incorrect_information", "outdated_information"],
  "other_issue_detail": null,
  "severity": "high",
  "description": "Thông tin mức điểm xét học bổng áp dụng theo quy định cũ, chưa cập nhật quyết định mới.",
  "expected_answer": "Cần nêu rõ ngưỡng điểm theo Quyết định mới nhất của nhà trường.",
  "evidence": "https://phuongdong.edu.vn/quy-che-hoc-bong-2026",
  "response_timestamp": "2026-12-17T07:25:00Z",
  "status": "open",
  "created_at": "2026-12-17T07:31:00Z",
  "updated_at": "2026-12-17T07:31:00Z"
}
```

#### Error Codes

| HTTP Status | `detail.code` | Ý nghĩa |
| :---: | :--- | :--- |
| `400` | `INVALID_MESSAGE_STATE` | Tin nhắn không hợp lệ để báo cáo. |
| `401` | `UNAUTHORIZED` | Chưa xác thực hoặc token hết hạn. |
| `403` | `FORBIDDEN` | Không có quyền với hội thoại / tin nhắn này. |
| `404` | `NOT_FOUND` | Không tìm thấy `conversation_id` hoặc `message_id`. |
| `409` | `DUPLICATE_REPORT` | Người dùng đã gửi báo cáo cho `message_id` này trước đó. |
| `413` | `PAYLOAD_TOO_LARGE` | Nội dung vượt giới hạn kích thước cho phép. |
| `422` | `VALIDATION_ERROR` | Thiếu `issue_types`, thiếu `description`, `severity` sai enum, v.v. |
| `429` | `RATE_LIMITED` | Chống spam báo cáo (ví dụ > 10 báo cáo / 15 phút / user). |
| `500` | `INTERNAL_ERROR` | Lỗi lưu MongoDB. |

#### Business Rules
- Tự động gán `user_id` và `user_role` từ tài khoản đã xác thực trong JWT.
- Khởi tạo `status = "open"` và `sheet_sync_status = "pending"`.
- Nếu `rating_score != null` và chưa có bản ghi trong `answer_ratings` cho `(user_id, message_id)`, Backend **khuyến nghị upsert luôn vào `answer_ratings`** để dữ liệu hai collection luôn nhất quán.
- Đẩy tác vụ đồng bộ bất đồng bộ sang Google Sheets (`Answer_Reports`).

---

### B.3. Khôi phục trạng thái đánh giá & báo cáo của một hội thoại

- **Endpoint:** `GET /api/v1/feedback/conversations/{conversation_id}`
- **Mục đích:** Khi người dùng mở lại một hội thoại cũ (`/c/:id`), Frontend khôi phục điểm đã đánh giá và trạng thái đã báo cáo cho từng `message_id`.
- **Authentication:** Bắt buộc (`Bearer JWT`).
- **Authorization:** Chỉ trả dữ liệu đánh giá/báo cáo của chính `current_user` trong `conversation_id` mà họ sở hữu (hoặc `admin` nếu được phép xem).

#### Response Body (`200 OK`)

```json
{
  "conversation_id": "198237491827349120",
  "ratings": [
    {
      "rating_id": "rat_01JXYZ8A9B2C3D4E5F",
      "user_id": "usr_2026_001",
      "conversation_id": "198237491827349120",
      "message_id": "198237499912345678",
      "rating_score": 30,
      "created_at": "2026-12-17T07:30:00Z",
      "updated_at": "2026-12-17T07:30:00Z"
    }
  ],
  "reports": [
    {
      "report_id": "rpt_01JXYZ9F8E7D6C5B4A",
      "message_id": "198237499912345678",
      "rating_score": 30,
      "severity": "high",
      "status": "open",
      "created_at": "2026-12-17T07:31:00Z"
    }
  ]
}
```

#### Error Codes
- `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`.
- Nếu hội thoại chưa có đánh giá/báo cáo nào, trả `200 OK` với `ratings: []`, `reports: []`.

---

### B.4. Xem trạng thái một báo cáo

- **Endpoint:** `GET /api/v1/feedback/reports/{report_id}`
- **Authentication:** Bắt buộc (`Bearer JWT`).
- **Authorization:** Chỉ chủ sở hữu (`report.user_id == current_user.id`) hoặc `admin`.

#### Response Body (`200 OK`)

```json
{
  "report_id": "rpt_01JXYZ9F8E7D6C5B4A",
  "conversation_id": "198237491827349120",
  "message_id": "198237499912345678",
  "rating_score": 30,
  "issue_types": ["incorrect_information", "outdated_information"],
  "severity": "high",
  "status": "in_review",
  "sheet_sync_status": "synced",
  "created_at": "2026-12-17T07:31:00Z",
  "updated_at": "2026-12-17T08:15:00Z"
}
```

#### Error Codes
- `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

---

### B.5. Đính kèm minh chứng cho báo cáo (Tùy chọn — Triển khai khi có nhu cầu)

- **Endpoint:** `POST /api/v1/feedback/reports/{report_id}/attachments`
- **Content-Type:** `multipart/form-data` (field `file`).
- **Authentication & Authorization:** Bắt buộc (`Bearer JWT`), chỉ chủ sở hữu `report_id` được upload khi `report.status == "open"`.
- **Validation:**
  - Định dạng cho phép: `image/png`, `image/jpeg`, `image/webp`, `application/pdf`.
  - Dung lượng tối đa: `5 MB` / file, tối đa `3` file / `report_id`.
  - Quét kiểm tra magic bytes (không tin tưởng mỗi `Content-Type` header).
- **Response (`201 Created`):**
```json
{
  "attachment_id": "att_01JXYZ...",
  "report_id": "rpt_01JXYZ9F8E7D6C5B4A",
  "filename": "minh-chung-hoc-bong.png",
  "content_type": "image/png",
  "size_bytes": 248192,
  "created_at": "2026-12-17T07:32:00Z"
}
```
- **Error Codes:** `400`, `401`, `403`, `404`, `413` (vượt 5 MB), `415` (sai định dạng), `429`.

---

## C. Database Requirements (MongoDB)

### C.1. Collection `answer_ratings`

| Field | MongoDB Type | Required | Mô tả |
| :--- | :--- | :---: | :--- |
| `_id` | `ObjectId` | Có | Primary key nội bộ của MongoDB. |
| `rating_id` | `String` | Có | Mã định danh công khai duy nhất (ULID/UUID/Snowflake), ví dụ `rat_...`. |
| `user_id` | `String` | Có | ID người dùng từ hệ thống Auth (`users.id`). |
| `user_role` | `String` | Có | Vai trò tại thời điểm đánh giá (`student` \| `teacher` \| `admin`). |
| `conversation_id` | `String` | Có | Tham chiếu hội thoại (`conversations.id`). |
| `message_id` | `String` | Có | Tham chiếu câu trả lời AI (`messages.id`). |
| `rating_score` | `Int32` | Có | Điểm đánh giá `0..100`. |
| `is_low_rating` | `Boolean` | Có | Trường dẫn xuất: `rating_score < 50` (hỗ trợ lọc nhanh QA). |
| `sheet_sync_status` | `String` | Có | `"pending"` \| `"synced"` \| `"failed"`. |
| `sheet_sync_attempts` | `Int32` | Có | Số lần thử đồng bộ Google Sheets (mặc định `0`). |
| `sheet_synced_at` | `Date \| null` | Không | Thời điểm đồng bộ thành công gần nhất. |
| `sheet_last_error` | `String \| null` | Không | Thông báo lỗi đồng bộ gần nhất (nếu có). |
| `created_at` | `Date` (UTC) | Có | Thời điểm tạo bản ghi. |
| `updated_at` | `Date` (UTC) | Có | Thời điểm cập nhật gần nhất. |

#### Indexes & Unique Constraints (`answer_ratings`)
1. `{ "rating_id": 1 }` — **UNIQUE**
2. `{ "user_id": 1, "message_id": 1 }` — **UNIQUE** *(mỗi user có tối đa 1 bản ghi rating cho mỗi message, cập nhật qua upsert)*.
3. `{ "conversation_id": 1, "user_id": 1 }` — truy vấn nhanh cho `GET /api/v1/feedback/conversations/{conversation_id}`.
4. `{ "created_at": -1 }` — thống kê theo thời gian.
5. `{ "is_low_rating": 1, "created_at": -1 }` — truy vấn nhanh các câu trả lời điểm thấp.
6. `{ "sheet_sync_status": 1, "updated_at": 1 }` — cho worker retry đồng bộ Google Sheets.

---

### C.2. Collection `answer_reports`

| Field | MongoDB Type | Required | Mô tả |
| :--- | :--- | :---: | :--- |
| `_id` | `ObjectId` | Có | Primary key nội bộ của MongoDB. |
| `report_id` | `String` | Có | Mã định danh công khai duy nhất, ví dụ `rpt_...`. |
| `user_id` | `String` | Có | ID người dùng từ JWT (`users.id`). |
| `user_role` | `String` | Có | Vai trò (`student` \| `teacher` \| `admin`). |
| `conversation_id` | `String` | Có | Tham chiếu `conversations.id`. |
| `message_id` | `String` | Có | Tham chiếu `messages.id`. |
| `rating_id` | `String \| null` | Không | Liên kết mềm tới `answer_ratings.rating_id` nếu tồn tại. |
| `original_question` | `String` | Có | Câu hỏi gốc của người dùng (ưu tiên snapshot từ DB). |
| `ai_answer` | `String` | Có | Nội dung câu trả lời AI bị báo cáo (ưu tiên snapshot từ DB). |
| `rating_score` | `Int32 \| null` | Không | Điểm đánh giá `0..100` tại thời điểm báo cáo (`null` nếu báo cáo trực tiếp qua Flag trước khi chấm điểm). |
| `issue_types` | `Array<String>` | Có | Danh sách loại lỗi (≥ 1 phần tử). |
| `other_issue_detail` | `String \| null` | Không | Mô tả bổ sung khi chọn `"other"`. |
| `severity` | `String` | Có | `"low"` \| `"medium"` \| `"high"` \| `"critical"`. |
| `description` | `String` | Có | Mô tả chi tiết vấn đề từ người dùng (1–2000 ký tự). |
| `expected_answer` | `String \| null` | Không | Câu trả lời mong muốn (tối đa 2000 ký tự). |
| `evidence` | `String \| null` | Không | Đường dẫn / tài liệu / minh chứng tham khảo (tối đa 1000 ký tự). |
| `response_timestamp` | `Date \| null` | Không | Thời điểm câu trả lời AI được tạo ra. |
| `status` | `String` | Có | Trạng thái xử lý QA: `"open"` \| `"in_review"` \| `"resolved"` \| `"dismissed"`. Mặc định `"open"`. |
| `resolution_note` | `String \| null` | Không | Ghi chú xử lý nội bộ của đội QA / Admin. |
| `reviewed_by` | `String \| null` | Không | `user_id` của Admin/QA xử lý báo cáo. |
| `sheet_sync_status` | `String` | Có | `"pending"` \| `"synced"` \| `"failed"`. |
| `sheet_sync_attempts` | `Int32` | Có | Số lần thử đồng bộ (mặc định `0`). |
| `sheet_row_id` | `String \| null` | Không | Vị trí hàng hoặc khóa đồng bộ trên Google Sheet (tránh ghi trùng). |
| `sheet_synced_at` | `Date \| null` | Không | Thời điểm đồng bộ thành công. |
| `sheet_last_error` | `String \| null` | Không | Lỗi đồng bộ gần nhất. |
| `created_at` | `Date` (UTC) | Có | Thời điểm gửi báo cáo. |
| `updated_at` | `Date` (UTC) | Có | Thời điểm cập nhật gần nhất. |

#### Indexes & Unique Constraints (`answer_reports`)
1. `{ "report_id": 1 }` — **UNIQUE**
2. `{ "user_id": 1, "message_id": 1 }` — **UNIQUE** *(chống tạo nhiều báo cáo trùng lặp cho cùng 1 tin nhắn từ 1 người dùng; nếu vi phạm, bắt `DuplicateKeyError` và trả `409 Conflict`)*.
3. `{ "conversation_id": 1, "user_id": 1 }` — truy vấn khôi phục trạng thái theo hội thoại.
4. `{ "message_id": 1 }` — tra cứu nhanh mọi báo cáo gắn với một câu trả lời.
5. `{ "status": 1, "severity": 1, "created_at": -1 }` — bảng điều phối QA ưu tiên xử lý `critical` / `high`.
6. `{ "created_at": -1 }` — lọc báo cáo theo khoảng thời gian.
7. `{ "sheet_sync_status": 1, "updated_at": 1 }` — worker quét và retry đồng bộ Google Sheets.

### C.3. Quan hệ giữa các Collection
- `users (1)` ─── `(N) answer_ratings` qua `user_id`
- `users (1)` ─── `(N) answer_reports` qua `user_id`
- `conversations (1)` ─── `(N) answer_ratings`, `(N) answer_reports` qua `conversation_id`
- `messages (1)` ─── `(0..1 per user) answer_ratings`, `(0..1 per user) answer_reports` qua `message_id`
- `answer_ratings (0..1)` ─── `(0..1) answer_reports` qua `rating_id` và `(user_id, message_id)`

---

## D. Google Sheets Integration (Tích hợp đồng bộ phía Backend)

> **Nguyên tắc tuyệt đối:** Frontend **KHÔNG** gọi Google Sheets API, **KHÔNG** tạo Google Sheet, và **KHÔNG** chứa Google Service Account JSON / API Key / OAuth secrets dưới bất kỳ hình thức nào. Toàn bộ tích hợp Google Sheets nằm hoàn toàn ở Backend.

### D.1. Kiến trúc đồng bộ

```text
MongoDB (answer_ratings / answer_reports — Source of Truth)
↓  (Enqueue event sau khi commit DB thành công)
Backend Integration Service (Celery / RQ / FastAPI Background Task + Periodic Reconciler)
↓  (Service Account JWT — lưu qua Environment Secret / Secret Manager)
Google Sheets API v4 (spreadsheets.values.append / spreadsheets.values.update)
↓
Google Spreadsheet (Đông Đông AI — Answer QA Master Sheet)
```

### D.2. Cấu trúc các Sheet cần tạo

#### Sheet 1: `Answer_Ratings`

| Cột | Tên Header | Mô tả & Định dạng |
| :---: | :--- | :--- |
| A | `rating_id` | Khóa duy nhất dùng để chống ghi trùng / cập nhật dòng khi user đổi điểm. |
| B | `created_at` | ISO-8601 (`Asia/Ho_Chi_Minh` hoặc UTC chuẩn thống nhất). |
| C | `updated_at` | Thời điểm cập nhật điểm gần nhất. |
| D | `user_id` | ID ẩn danh/nội bộ người dùng (**KHÔNG** lưu email/họ tên). |
| E | `user_role` | `student` / `teacher` / `admin`. |
| F | `conversation_id` | ID hội thoại. |
| G | `message_id` | ID câu trả lời AI. |
| H | `rating_score` | Số nguyên `0..100`. |
| I | `is_low_rating` | `TRUE` nếu `< 50`, ngược lại `FALSE`. |

#### Sheet 2: `Answer_Reports`

| Cột | Tên Header | Mô tả & Định dạng |
| :---: | :--- | :--- |
| A | `report_id` | Khóa duy nhất chống ghi trùng. |
| B | `created_at` | Thời điểm gửi báo cáo. |
| C | `updated_at` | Thời điểm cập nhật trạng thái xử lý. |
| D | `status` | `open` / `in_review` / `resolved` / `dismissed`. |
| E | `severity` | `low` / `medium` / `high` / `critical`. |
| F | `rating_score` | Điểm đánh giá `0..100` (hoặc rỗng nếu báo cáo trực tiếp trước khi chấm). |
| G | `user_id` | ID nội bộ người dùng (**KHÔNG** chứa PII nhạy cảm). |
| H | `user_role` | `student` / `teacher` / `admin`. |
| I | `conversation_id` | ID hội thoại. |
| J | `message_id` | ID câu trả lời AI. |
| K | `issue_types` | Danh sách mã lỗi ngăn cách bằng dấu phẩy (ví dụ: `incorrect_information, outdated_information`). |
| L | `other_issue_detail` | Chi tiết mục `Khác` (nếu có). |
| M | `description` | Mô tả vấn đề của người dùng. |
| N | `expected_answer` | Câu trả lời mong muốn (nếu có). |
| O | `evidence` | Nguồn tham khảo / minh chứng (nếu có). |
| P | `original_question` | Câu hỏi gốc (cắt ngắn an toàn ở 2000 ký tự nếu quá dài để không chạm giới hạn 50.000 ký tự/cell của Google Sheets). |
| Q | `ai_answer` | Câu trả lời AI (cắt ngắn an toàn ở 4000 ký tự kèm ghi chú `[truncated]` nếu vượt ngưỡng). |
| R | `response_timestamp` | Thời điểm AI sinh câu trả lời. |

#### Sheet 3 (Khuyến nghị cho đội QA): `QA_Summary`
- Dùng công thức Sheets (`COUNTIF`, `AVERAGE`, `QUERY`) tổng hợp từ 2 sheet trên: tổng số lượt đánh giá, điểm trung bình, tỷ lệ `< 50%`, phân bố theo `severity` và `issue_types`.

### D.3. Quy tắc đồng bộ, chống trùng, retry & logging

1. **Chống tạo dữ liệu trùng (Idempotent Sync):**
   - Trước khi append, kiểm tra `sheet_row_id` trong MongoDB (hoặc tìm `rating_id`/`report_id` ở cột A nếu là bản retry không rõ kết quả).
   - Với `Answer_Ratings`: nếu `sheet_row_id` đã tồn tại (người dùng cập nhật lại điểm), dùng `values.update` ghi đè đúng dòng đó thay vì append dòng mới.
   - Với `Answer_Reports`: mỗi `report_id` chỉ được append đúng 1 lần; nếu đã ghi nhận `sheet_row_id` thì chỉ cập nhật cột `status` / `updated_at`.
2. **Bảo vệ chống CSV/Sheet Formula Injection:**
   - Mọi chuỗi text người dùng nhập (`description`, `expected_answer`, `evidence`, `other_issue_detail`, `original_question`, `ai_answer`) nếu bắt đầu bằng `=`, `+`, `-`, `@`, `\t`, `\r` phải được thêm tiền tố dấu nháy đơn `'` trước khi ghi với `valueInputOption="RAW"`. Luôn dùng `valueInputOption="RAW"` (không dùng `USER_ENTERED`).
3. **Cơ chế Retry & Reconciliation:**
   - Lỗi tạm thời từ Google API (`429 Too Many Requests`, `500`, `502`, `503`, `504`, network timeout): áp dụng **exponential backoff có jitter** (ví dụ: 5s → 30s → 2m → 10m → 30m, tối đa 5 lần thử).
   - Cập nhật `sheet_sync_attempts`, `sheet_last_error`, `sheet_sync_status` sau mỗi lần thử.
   - Chạy một **Reconciliation Job định kỳ** (ví dụ mỗi 15 phút) quét các bản ghi có `sheet_sync_status: "pending"` quá 5 phút hoặc `sheet_sync_status: "failed"` chưa vượt ngưỡng retry.
   - Khi vượt quá số lần retry tối đa, giữ `sheet_sync_status = "failed"` và gửi cảnh báo (log/Sentry/Slack/Telegram nội bộ) để kỹ sư kiểm tra mà **không làm mất dữ liệu trong MongoDB**.
4. **Structured Logging:**
   - Log JSON có cấu trúc cho mọi sự kiện sync: `event`, `entity_type` (`rating` | `report`), `entity_id`, `attempt`, `duration_ms`, `status`, `error_code` — **tuyệt đối không** log nội dung nhạy cảm hay credentials/private key của Google Service Account.
5. **Quản lý Credentials:**
   - Service Account JSON lưu ở Secret Manager / biến môi trường phía Backend (`GOOGLE_SHEETS_CREDENTIALS_JSON`, `GOOGLE_FEEDBACK_SPREADSHEET_ID`).
   - Chia sẻ Google Spreadsheet với đúng email Service Account ở quyền **Editor**, không mở quyền public link.

---

## E. Security Requirements (Yêu cầu bảo mật)

1. **Xác thực bằng hệ thống Authentication hiện tại:** Mọi endpoint `/api/v1/feedback/*` bắt buộc xác thực JWT (`Bearer <access_token>`) giống các endpoint `/api/chats/*`.
2. **Không tin tưởng danh tính do Client gửi:** Backend tuyệt đối bỏ qua mọi `user_id` / `user_role` nếu client cố tình chèn vào body; luôn lấy `current_user.id` và `current_user.role` từ session/token đã xác thực.
3. **Kiểm tra quyền sở hữu tài nguyên (IDOR Protection):**
   - Kiểm tra `conversation_id` thực sự thuộc `current_user.id` (trừ khi role có đặc quyền theo chính sách hệ thống).
   - Kiểm tra `message_id` thực sự thuộc `conversation_id` đó và là tin nhắn của AI (`type == "agent"`).
   - Đối với `GET /api/v1/feedback/reports/{report_id}`, chỉ cho phép chủ sở hữu báo cáo hoặc `admin` truy cập; trả `403` / `404` nếu không hợp lệ.
4. **Giới hạn kích thước & chuẩn hóa dữ liệu:**
   - Giới hạn độ dài mọi trường text (`description <= 2000`, `expected_answer <= 2000`, `evidence <= 1000`, `other_issue_detail <= 200`).
   - Giới hạn tổng kích thước request body (ví dụ `<= 64 KB` cho JSON endpoint).
   - Kiểm tra nghiêm ngặt enum `issue_types` và `severity`.
5. **Chống spam & gửi lặp request:**
   - Áp dụng Rate Limiting theo `user_id` và IP (khuyến nghị: Ratings tối đa 30 req/phút/user; Reports tối đa 10 req/15 phút/user).
   - Ràng buộc Unique Index `{ user_id: 1, message_id: 1 }` trên `answer_reports` để chặn race condition khi gửi lặp đồng thời.
   - Khuyến nghị hỗ trợ thêm `Idempotency-Key` header (tùy chọn).
6. **Bảo vệ dữ liệu cá nhân (PII) & Google Sheets Hygiene:**
   - Không đồng bộ `email`, `display_name`, số điện thoại, MSSV cá nhân, access token hoặc thông tin nhạy cảm lên Google Sheets.
   - Chỉ đồng bộ `user_id` dạng mã nội bộ và `user_role`.
   - Khuyến nghị áp dụng bộ lọc mask nhẹ cho số điện thoại/email/CCCD nếu người dùng vô tình dán vào `description` trước khi đồng bộ sang Sheet dùng chung.

---

## F. Acceptance Criteria (Checklist nghiệm thu Backend)

- [ ] `POST /api/v1/feedback/ratings` lưu đúng `rating_score` (`0..100`) vào MongoDB (`answer_ratings`) và hỗ trợ upsert khi người dùng cập nhật điểm trên cùng `message_id`.
- [ ] `POST /api/v1/feedback/reports` lưu đầy đủ thông tin ngữ cảnh + phân loại lỗi + mức độ ảnh hưởng + nội dung góp ý vào MongoDB (`answer_reports`), liên kết chính xác với `conversation_id` và `message_id`.
- [ ] Unique index `{ user_id: 1, message_id: 1 }` trên `answer_reports` ngăn chặn hoàn toàn báo cáo trùng lặp (trả `409 Conflict` với mã `DUPLICATE_REPORT`).
- [ ] `GET /api/v1/feedback/conversations/{conversation_id}` trả đúng danh sách `ratings` và `reports` của `current_user` để Frontend khôi phục trạng thái khi mở lại hội thoại.
- [ ] `GET /api/v1/feedback/reports/{report_id}` trả đúng trạng thái xử lý (`open` / `in_review` / `resolved` / `dismissed`) và kiểm tra đúng quyền sở hữu.
- [ ] Xác thực JWT hoạt động trên mọi endpoint: trả `401` khi thiếu/hết hạn token, trả `403`/`404` khi truy cập hội thoại/tin nhắn của người khác.
- [ ] Không tin tưởng `user_id` từ client; danh tính luôn lấy từ JWT.
- [ ] Validation chặt chẽ (trả `422` với thông điệp rõ ràng theo chuẩn FastAPI `detail`).
- [ ] Rate limiting hoạt động và trả `429` khi vượt ngưỡng spam.
- [ ] Google Sheets Integration đồng bộ thành công cả `Answer_Ratings` và `Answer_Reports` bất đồng bộ (không block API response).
- [ ] Không phát sinh dòng trùng trên Google Sheets khi retry hoặc cập nhật rating.
- [ ] Cơ chế retry (exponential backoff + periodic reconciliation job) và structured logging hoạt động ổn định khi Google Sheets API tạm gián đoạn.
- [ ] Không đồng bộ thông tin cá nhân nhạy cảm (email, token, v.v.) lên Google Sheets và đã chặn formula injection (`valueInputOption="RAW"` + escape ký tự đầu).
- [ ] Frontend tích hợp đầu cuối hiển thị đúng trạng thái thành công, thất bại (giữ dữ liệu để thử lại), và khôi phục trạng thái sau khi tải lại trang.
