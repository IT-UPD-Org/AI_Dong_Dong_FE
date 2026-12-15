# Backend Technical Requirements — Quản lý Sinh viên & AI Academic Analytics

**Module:** Phân tích đào tạo → Quản lý Sinh viên (Teacher / Advisor Academic Analytics)
**Đối tượng sử dụng:** Giảng viên chủ nhiệm (GVCN), Cố vấn học tập (CVHT), Quản trị viên được ủy quyền
**Trạng thái Frontend:** Đã hoàn thiện UI, Service Abstractions, TypeScript Interfaces, Skeleton / Empty / Not Connected / Error states; đã loại bỏ 100% mock data. Từ 2026-12-15 FE gọi thẳng API thật, **không còn cờ `VITE_TEACHER_ACADEMIC_API_READY`** và không fallback sang `teacher-classes.json` hay dữ liệu giả (lỗi thật như 403/5xx được hiển thị).
**Ngày tạo tài liệu:** 2026-12-13

---

## Quyết định đã chốt (2026-12-15) — ghi đè các mục bên dưới khi mâu thuẫn

1. **Chỉ xem tóm tắt (summary-only):** Giảng viên không bao giờ nhận tin nhắn gốc, tiêu đề gốc, tin nhắn bị ẩn (`hidden`) hay dữ liệu tool. `GET /api/teacher/conversations/{id}?start_date&end_date` **không có `messages`**; `title` chỉ là tiêu đề do hệ thống sinh. Khi chưa phân tích: `summary` rỗng và `resolution_status = "unknown"` (giá trị hợp lệ: `unknown | resolved | unresolved`). Xem chi tiết **không** tự gọi AI. FE hiển thị: "Chỉ hiển thị tóm tắt để bảo vệ quyền riêng tư". Mục C.3 và H.6 bên dưới đã được thay thế bởi quyết định này.
2. **Phân tích bất đồng bộ (job qua Redis):** `POST .../analysis/conversations` và `.../analysis/narrative` (body `{period:{type,start_date,end_date}}`) trả job envelope `{job_id, class_id, mode, status: queued|running|completed|failed|cancelled, created_at, completed_at, error: string|null, result: <response mục D/E>|null}`. FE poll `GET /api/teacher/classes/{class_id}/analysis/jobs/{job_id}` mỗi ~1,5 giây, tối đa 10 phút (hết hạn → báo "mất quá nhiều thời gian"). Đổi bộ lọc/điều hướng/bấm lại chỉ hủy việc chờ ở FE (AbortSignal), không hủy job. Không có dữ liệu → job `completed` với kết quả rỗng, **không gọi LLM**. `error` không chứa prompt; FE chỉ hiện thông báo chung. AI chỉ chạy khi giảng viên bấm nút.
3. **Phân quyền & 403:** Admin và teacher đều chỉ dùng các endpoint `/api/teacher/...` cho lớp **được phân công**; BE kiểm tra từng `class_id`/`student_id`/`conversation_id` và trả `403` khi không được phân công hoặc tài khoản là `student`. FE chỉ ẩn/hiện UI (route `/teacher/students` cho `teacher`/`admin`), không thay thế kiểm tra ở BE. Route `/admin/academic` và các tab CTĐT vẫn chỉ cho admin.
4. **Ánh xạ danh tính:** `teacher_user_id` (ID người dùng) ↔ lớp qua bảng phân công do admin quản lý; sinh viên ↔ tài khoản qua `email` trong danh sách lớp (CSV `student_code, full_name, email`), `user_id` rỗng cho đến khi sinh viên đăng nhập lần đầu. Nhập CSV không tự duyệt tài khoản và không đổi vai trò.
5. **API quản trị lớp (FE tab `Quản trị → Lớp & phân công`):** `GET|POST /api/admin/teacher-classes`, `PATCH /api/admin/teacher-classes/{class_id}`, `GET|PUT /api/admin/teacher-classes/{class_id}/assignments` (`{teacher_user_id, role, active}`), `GET /api/admin/teacher-classes/{class_id}/students`, `POST /api/admin/teacher-classes/{class_id}/students/import` (multipart `file`, UTF-8, tối đa 1 MB / 5000 dòng → `{added, updated, invalid:[{row,message}]}`).
6. **Danh sách sinh viên** lọc `q`, `status` và phân trang ở BE (FE gửi `page`, `limit=50`).
7. **Truy cập mặc định (2026-12-15):** tài khoản mới mặc định `active`; trạng thái tài khoản chỉ còn `active` (Hoạt động) và `disable` (Khóa). FE đã bỏ trang xin cấp quyền truy cập (`/request` chỉ còn tăng token / dung lượng; `/approve` chuyển sang `/request`), bỏ tab "Tự động duyệt" khỏi trang quản trị và chuẩn hóa `inactive` / `pending` cũ từ BE thành `active`. Trạng thái `active | inactive` của sinh viên trong danh sách lớp là khái niệm khác và giữ nguyên. Tài khoản `disable` bị chặn (403) và FE hiển thị thông báo khóa, không chuyển hướng.

---

## 0. Kiến trúc hiện tại & Đề xuất tái sử dụng tài nguyên Backend

Dựa trên các contract mà Frontend hiện đang gọi trong `src/api/client.ts`, `src/api/academic.api.ts`, `src/api/chat.api.ts` và `src/api/admin.api.ts`:

- **Base prefix:** Toàn bộ route đặt dưới `/api` (FastAPI `root_path="/api"`).
- **Xác thực (Authentication):** `Authorization: Bearer <access_token>` (JWT hiện hành); trả `401 Unauthorized` khi token hết hạn/không hợp lệ.
- **Chuẩn phân trang hiện hành:** `PageResponse<T>` gồm `{ "items": T[], "total": number }` (có thể mở rộng thêm `page`, `limit`).
- **Chuẩn báo lỗi hiện hành (FastAPI):** `{ "detail": string | { "code": string, "message": string } | ValidationError[] }`.
- **Các thực thể / endpoint hiện có đề xuất rà soát & tái sử dụng trước khi tạo mới:**
  1. **User / Auth (`BEUser`):** Tái sử dụng `id`, `email`, `display_name`, `role` (`student | teacher | admin`), `state` (`active | disable`) làm nguồn định danh tài khoản đăng nhập.
  2. **Student Academic Profile (`/api/admin/academic/students`):** Đã có `student_code`, `email`, `display_name`, `faculty`, `major_code`, `cohort`. Đề xuất bổ sung/liên kết trường `class_id` (từ API SIS nhà trường hoặc bảng đồng bộ lớp học) thay vì nhân bản hồ sơ sinh viên.
  3. **Conversations (`/api/chats/{id}`, `/api/admin/chats`):** Đã lưu trữ cuộc hội thoại kèm `user_id` sở hữu và danh sách tin nhắn (`BEMessage`). Đề xuất **tái sử dụng nguồn dữ liệu hội thoại hiện có** nhưng tạo router phân quyền riêng theo lớp (`/api/teacher/...`) để không mở quyền `/api/admin/chats` toàn hệ thống cho giảng viên thường.

> **Lưu ý quan trọng:** Tài liệu này không giả định cấu trúc collection/table cụ thể trong cơ sở dữ liệu (MongoDB/SQL) của Backend. BE tự quyết định thiết kế lưu trữ tối ưu, miễn đảm bảo đúng API contract, hiệu năng truy vấn theo chỉ mục (`class_id`, `student_id`, `created_at`) và kiểm soát phân quyền.

---

## A. Student API

### A.1. Lấy danh sách sinh viên theo lớp
- **Endpoint:** `GET /api/teacher/classes/{class_id}/students`
- **Mục đích:** Cung cấp danh sách sinh viên thuộc lớp `class_id` cho cột trái (2/6) kèm tìm kiếm, lọc trạng thái, phân trang và số lượng hội thoại trong khoảng thời gian đang chọn.
- **Path Parameters:**
  - `class_id` (`string`, required): Mã lớp quản lý (vd: `7254801B01`).
- **Query Parameters:**
  - `q` (`string`, optional): Tìm kiếm theo `full_name` hoặc `student_code` (case-insensitive, hỗ trợ tiếng Việt).
  - `status` (`"active" | "inactive"`, optional): Lọc trạng thái sinh viên.
  - `start_date` (`YYYY-MM-DD`, optional): Ngày bắt đầu kỳ lọc (múi giờ hệ thống `Asia/Ho_Chi_Minh`) để tính `conversation_count`.
  - `end_date` (`YYYY-MM-DD`, optional): Ngày kết thúc kỳ lọc (inclusive) để tính `conversation_count`.
  - `page` (`integer`, default `1`, min `1`).
  - `limit` (`integer`, default `50`, min `1`, max `200`).
- **Response `200 OK`:**
```json
{
  "items": [
    {
      "id": "stu_internal_001",
      "student_code": "2201020001",
      "full_name": "Nguyễn Văn A",
      "email": "2201020001@pduni.edu.vn",
      "class_id": "7254801B01",
      "status": "active",
      "conversation_count": 3
    }
  ],
  "total": 45,
  "page": 1,
  "limit": 50
}
```
- **Lưu ý triển khai:**
  - `conversation_count` phải được tính từ các hội thoại hợp lệ của sinh viên đó trong `[start_date, end_date]` (nếu không truyền ngày thì trả tổng hội thoại hoặc `0`).
  - Nếu lớp tồn tại nhưng chưa có sinh viên: trả `200 OK` với `{ "items": [], "total": 0, "page": 1, "limit": 50 }`.

### A.2. Lấy thông tin chi tiết sinh viên & danh sách ID hội thoại
- **Endpoint:** `GET /api/teacher/classes/{class_id}/students/{student_id}`
- **Mục đích:** Hiển thị hồ sơ chi tiết sinh viên trong `StudentDetailPanel` kèm các `conversation_ids` liên kết.
- **Path Parameters:** `class_id`, `student_id`.
- **Response `200 OK`:**
```json
{
  "student": {
    "id": "stu_internal_001",
    "student_code": "2201020001",
    "full_name": "Nguyễn Văn A",
    "email": "2201020001@pduni.edu.vn",
    "class_id": "7254801B01",
    "status": "active",
    "conversation_count": 3
  },
  "conversation_ids": [
    "CHAT_20261208_001",
    "CHAT_20261210_004",
    "CHAT_20261212_002"
  ]
}
```
- **Kiểm tra ràng buộc:** Phải xác minh `student_id` thực sự thuộc `class_id` và giảng viên hiện tại có quyền trên `class_id`; nếu không thuộc lớp, trả `404 Not Found` hoặc `403 Forbidden`.

---

## B. Class & Teacher API

### B.1. Lấy thông tin giảng viên hiện tại & danh sách lớp được phân công
- **Endpoint:** `GET /api/teacher/me/classes`
- **Mục đích:** Thay thế file cấu hình tạm `src/data/teacher-classes.json` ở Frontend bằng dữ liệu phân công chính thức từ Database / API Nhà trường.
- **Authentication:** Lấy định danh giảng viên trực tiếp từ JWT (`current_user.id` / `current_user.email`), **không nhận `teacher_id` từ client**.
- **Response `200 OK`:**
```json
{
  "teacher_id": "GV001",
  "email": "dung.nm@phuongdong.edu.vn",
  "name": "Nguyễn Mạnh Dũng",
  "role": "homeroom_teacher",
  "classes": [
    {
      "class_id": "7254801B01",
      "class_name": "7254801B01",
      "academic_year": "2025-2026",
      "major": "Công nghệ thông tin",
      "student_count": 45,
      "status": "active"
    },
    {
      "class_id": "7254801B02",
      "class_name": "7254801B02",
      "academic_year": "2025-2026",
      "major": "Công nghệ thông tin",
      "student_count": 42,
      "status": "active"
    }
  ]
}
```
- **Yêu cầu mở rộng:**
  - Một giảng viên có thể được phân công nhiều lớp (`classes[]`).
  - Phân biệt rõ `teacher_id`, `class_id` (khóa định danh ổn định) và `class_name` (nhãn hiển thị).
  - `student_count` phản ánh sĩ số thực tế của từng lớp.
  - Nếu tài khoản chưa được phân công lớp nào: trả `200 OK` với `"classes": []`.

---

## C. Conversation API

> **Yêu cầu kiến trúc bắt buộc:** Backend phải chịu trách nhiệm ánh xạ chính xác `conversation → owner user_id → student_id → class_id` và lọc theo khoảng thời gian ngay tại tầng Database/Backend. **Tuyệt đối không** trả toàn bộ hội thoại để Frontend tự lọc.

### C.1. Lấy danh sách hội thoại theo lớp & khoảng thời gian
- **Endpoint:** `GET /api/teacher/classes/{class_id}/conversations`
- **Query Parameters:**
  - `period_type` (`"day" | "week" | "month"`, optional)
  - `start_date` (`YYYY-MM-DD`, required): Ngày bắt đầu (inclusive, múi giờ `Asia/Ho_Chi_Minh`).
  - `end_date` (`YYYY-MM-DD`, required): Ngày kết thúc (inclusive, múi giờ `Asia/Ho_Chi_Minh`).
  - `student_id` (`string`, optional): Thu hẹp theo 1 sinh viên cụ thể trong lớp.
  - `page` (`integer`, default `1`), `limit` (`integer`, default `50`, max `200`).
- **Response `200 OK`:**
```json
{
  "items": [
    {
      "conversation_id": "CHAT_20261209_001",
      "student_id": "stu_internal_001",
      "class_id": "7254801B01",
      "title": "Hỏi về công nợ học phí HK1",
      "summary": "Sinh viên hỏi về tình trạng chuyển khoản học phí chưa gạch nợ.",
      "created_at": "2026-12-09T09:15:00+07:00",
      "message_count": 4,
      "resolution_status": "unresolved"
    }
  ],
  "total": 18
}
```

### C.2. Lấy danh sách hội thoại của một sinh viên trong lớp
- **Endpoint:** `GET /api/teacher/classes/{class_id}/students/{student_id}/conversations`
- **Query Parameters:** `period_type`, `start_date` (required), `end_date` (required), `page`, `limit`.
- **Response `200 OK`:** Cùng cấu trúc `PageResponse<ConversationSummaryItem>` như C.1, chỉ bao gồm hội thoại thuộc `student_id` trong `class_id` và trong khoảng `[start_date, end_date]`.

### C.3. Lấy chi tiết nội dung một hội thoại
- **Endpoint:** `GET /api/teacher/conversations/{conversation_id}`
- **Mục đích:** Cho phép GVCN/CVHT xem lại hội thoại gốc khi click vào `conversation_id` từ `StudentDetailPanel` hoặc `IssueDetailPanel`.
- **Kiểm soát quyền bắt buộc:** Backend phải tra ngược chủ sở hữu (`student_id` → `class_id`) của `conversation_id` và kiểm tra giảng viên hiện tại có được phân công quản lý `class_id` đó hay không trước khi trả dữ liệu.
- **Response `200 OK`:**
```json
{
  "conversation_id": "CHAT_20261209_001",
  "student_id": "stu_internal_001",
  "class_id": "7254801B01",
  "title": "Hỏi về công nợ học phí HK1",
  "summary": "Sinh viên hỏi về tình trạng chuyển khoản học phí chưa gạch nợ.",
  "created_at": "2026-12-09T09:15:00+07:00",
  "resolution_status": "unresolved",
  "messages": [
    {
      "id": "msg_001",
      "role": "student",
      "content": "Mình đã chuyển khoản học phí nhưng cổng sinh viên vẫn báo công nợ thì xử lý thế nào?",
      "created_at": "2026-12-09T09:15:00+07:00"
    },
    {
      "id": "msg_002",
      "role": "assistant",
      "content": "Giao dịch thường mất 1–2 ngày làm việc để đối soát...",
      "created_at": "2026-12-09T09:15:25+07:00"
    }
  ]
}
```
- **Lưu ý bảo mật nội dung:** Tái sử dụng quy tắc ẩn nội dung vi phạm (`hidden: true` trên `BEMessage`) như ở `chatApi` để không hiển thị câu trả lời đã bị moderation ẩn.

---

## D. Mode A — Conversation Analysis API (Phân tích hội thoại có cấu trúc)

- **Endpoint:** `POST /api/teacher/classes/{class_id}/analysis/conversations`
- **Hành vi kích hoạt:** Chỉ được gọi khi giảng viên chủ động nhấn nút **Phân tích hội thoại** trên UI (không chạy nền tự động khi vào trang).
- **Request Body:**
```json
{
  "period": {
    "type": "week",
    "start_date": "2026-12-07",
    "end_date": "2026-12-13"
  }
}
```
- **Response `200 OK`:**
```json
{
  "analysis_id": "anl_conv_20261213_001",
  "class_id": "7254801B01",
  "period": {
    "type": "week",
    "start_date": "2026-12-07",
    "end_date": "2026-12-13"
  },
  "generated_at": "2026-12-13T16:30:00Z",
  "total_students": 45,
  "students_with_conversations": 18,
  "total_conversations": 31,
  "total_issues": 3,
  "issues": [
    {
      "issue_id": "ISSUE_001",
      "title": "Lịch thi, phúc khảo và cải thiện điểm",
      "summary": "Sinh viên đang quan tâm đến lịch thi kết thúc học phần, thủ tục xin hoãn thi/phúc khảo và quy định đăng ký học cải thiện điểm GPA.",
      "detailed_analysis": "Phần lớn câu hỏi tập trung vào thời hạn nộp đơn phúc khảo sau khi có điểm và cách tính điểm cao nhất khi học cải thiện.",
      "student_count": 9,
      "resolved_count": 6,
      "unresolved_count": 3,
      "status": "attention_required",
      "students": [
        {
          "student_id": "stu_internal_001",
          "student_code": "2201020001",
          "full_name": "Nguyễn Văn A",
          "email": "2201020001@pduni.edu.vn",
          "resolution_status": "resolved",
          "conversation_ids": [
            "CHAT_20261208_001",
            "CHAT_20261210_002"
          ],
          "conversation_summaries": [
            {
              "conversation_id": "CHAT_20261208_001",
              "created_at": "2026-12-08T09:10:00+07:00",
              "summary": "Hỏi thủ tục nộp đơn phúc khảo bài thi tự luận.",
              "resolution_status": "resolved"
            }
          ]
        }
      ]
    }
  ]
}
```

### Quy tắc nghiệp vụ bắt buộc ở Backend (Mode A)
1. **Lọc đầu vào:** Chỉ truy xuất hội thoại thuộc sinh viên của `class_id` trong `[period.start_date, period.end_date]`. Bỏ qua hoàn toàn sinh viên có `0` hội thoại.
2. **Short-circuit khi không có hội thoại:** Nếu `students_with_conversations == 0`, **không gọi LLM**; trả ngay `200 OK` với `total_conversations: 0`, `total_issues: 0`, `issues: []`. Tuyệt đối không sinh vấn đề giả định.
3. **Gom nhóm ngữ nghĩa:** Sử dụng AI / embedding clustering để nhóm các hội thoại có cùng chủ đề thực tế thành các `issues[]`, sắp xếp ưu tiên theo `student_count` giảm dần, sau đó `unresolved_count` giảm dần.
4. **Quy tắc đếm sinh viên duy nhất (CRITICAL):**
   - `student_count` ($N$) = số lượng **`student_id` duy nhất** đề cập đến vấn đề đó.
   - **Không đếm số lượt chat hay số tin nhắn.** Một sinh viên hỏi cùng một vấn đề trong 10 cuộc hội thoại khác nhau vẫn chỉ tính là `1` sinh viên, và gom toàn bộ `conversation_ids` của sinh viên đó vào mảng `students[].conversation_ids`.
5. **Đánh giá mức độ giải quyết (`resolved` / `unresolved`):**
   - Đánh giá trên cấp độ từng `(issue, student_id)` dựa trên diễn biến hội thoại mới nhất (vd: Đông Đông đã cung cấp đủ hướng dẫn và sinh viên không còn vướng mắc chưa xử lý → `resolved`; sinh viên vẫn yêu cầu xác nhận thủ công/gặp lỗi hệ thống/cần GVCN can thiệp → `unresolved`).
   - Đảm bảo bất biến toán học: `resolved_count + unresolved_count === student_count` và khớp đúng với danh sách `students[]`.
   - `status`: `"attention_required"` (khi có nhiều trường hợp chưa giải quyết / tỷ lệ unresolved cao), `"monitoring"` (còn một số trường hợp cần theo dõi), `"resolved"` (`unresolved_count === 0`).

---

## E. Mode B — Narrative Analysis API (Phân tích bằng lời)

- **Endpoint:** `POST /api/teacher/classes/{class_id}/analysis/narrative`
- **Hành vi kích hoạt:** Hoàn toàn tách biệt với Mode A; chỉ chạy khi giảng viên nhấn **Tạo bản phân tích** hoặc **Tạo lại** ở chế độ *Phân tích bằng lời*.
- **Request Body:**
```json
{
  "period": {
    "type": "week",
    "start_date": "2026-12-07",
    "end_date": "2026-12-13"
  }
}
```
- **Response `200 OK`:**
```json
{
  "report_id": "rpt_nar_20261213_001",
  "class_id": "7254801B01",
  "class_name": "7254801B01",
  "period": {
    "type": "week",
    "start_date": "2026-12-07",
    "end_date": "2026-12-13"
  },
  "generated_at": "2026-12-13T16:35:00Z",
  "title": "Tổng hợp tình hình sinh viên lớp 7254801B01",
  "narrative_text": "Trong tuần vừa qua, sinh viên lớp 7254801B01 chủ yếu quan tâm đến...\n\nBên cạnh đó, một số sinh viên vẫn gặp khó khăn...\n\nNhìn chung, giảng viên nên ưu tiên...",
  "sections": [
    {
      "key": "overview",
      "heading": "Tổng quan tình hình",
      "content": "Trong kỳ phân tích, mức độ tương tác của sinh viên tập trung vào các chủ đề học vụ và kế hoạch học kỳ."
    },
    {
      "key": "key_issues",
      "heading": "Những vấn đề nổi bật",
      "content": "Các nhóm câu hỏi xuất hiện nhiều nhất xoay quanh đăng ký học phần và quy trình thi cuối kỳ.",
      "highlights": [
        "Nhiều sinh viên gặp vướng mắc trùng lịch khi chọn ca thực hành.",
        "Nhu cầu tra cứu thủ tục phúc khảo và học cải thiện tăng cao."
      ]
    },
    {
      "key": "attention_points",
      "heading": "Những vấn đề cần lưu ý",
      "content": "Một số sinh viên chưa xác nhận được tình trạng gạch nợ học phí trên cổng đào tạo và cần hỗ trợ đối soát."
    },
    {
      "key": "general_assessment",
      "heading": "Nhận định chung",
      "content": "Đa số câu hỏi mang tính quy trình đã được Đông Đông AI giải đáp bước đầu; các trường hợp phát sinh lỗi dữ liệu cần GVCN phối hợp phòng ban."
    },
    {
      "key": "recommendations",
      "heading": "Đề xuất hướng hỗ trợ cho giảng viên",
      "content": "GVCN nên gửi thông báo tổng hợp các mốc thời gian học vụ quan trọng và rà soát danh sách sinh viên còn công nợ trước đợt thi.",
      "highlights": [
        "Nhắc hạn điều chỉnh học phần và danh sách đầu mối Khoa CNTT.",
        "Hỗ trợ xác nhận đơn gia hạn/tra soát học phí cho sinh viên cần thiết."
      ]
    }
  ],
  "metadata": {
    "total_students": 45,
    "students_with_conversations": 18,
    "total_conversations": 31,
    "model_name": "uai-academic-analyst"
  }
}
```

### Quy tắc tổng hợp AI cho Mode B
1. **Cấu trúc nội dung tự nhiên:** Tổng hợp đầy đủ 5 khía cạnh (`overview`, `key_issues`, `attention_points`, `general_assessment`, `recommendations`) với giọng văn chuyên nghiệp, mạch lạc, dễ đọc cho GVCN/CVHT.
2. **Hỗ trợ cả `narrative_text` lẫn `sections`:** Frontend ưu tiên hiển thị `sections` theo dạng văn bản biên tập (heading nhẹ + đoạn văn + highlight tinh gọn); nếu BE chỉ trả `narrative_text`, Frontend tự chia đoạn và vẫn hiển thị chuẩn xác.
3. **Chống bịa đặt (Strict Grounding):** Chỉ nhận định dựa trên các hội thoại thực tế của lớp trong khoảng `[start_date, end_date]`. Nếu `students_with_conversations == 0`, **không gọi LLM** và trả `narrative_text: ""`, `sections: []`, `metadata.students_with_conversations: 0` để UI hiển thị đúng Empty State.
4. **Hiệu năng & chi phí:** Khuyến nghị áp dụng rate-limit theo `(teacher_id, class_id)` và hỗ trợ lưu lịch sử báo cáo (audit + xem lại nhanh khi cần).

---

## F. Data Privacy, Security & Permission (Bắt buộc)

1. **Kiểm tra quyền ở Backend trên MỌI endpoint (Zero Trust Frontend):**
   - Không bao giờ tin tưởng `class_id`, `student_id` hoặc `conversation_id` do Frontend gửi lên.
   - Với vai trò `teacher`: Backend phải xác minh `class_id` nằm trong danh sách lớp được phân công của `current_user`. Nếu truy cập lớp khác → trả **`403 Forbidden`**.
   - Với vai trò `student`: **Cấm hoàn toàn** truy cập toàn bộ nhóm `/api/teacher/...` → trả **`403 Forbidden`**.
   - Với vai trò `admin`: Thống nhất rõ phạm vi được phép (chỉ lớp được phân công hay toàn trường có ghi log).
2. **Bảo vệ quyền riêng tư hội thoại (`GET /api/teacher/conversations/{conversation_id}`):**
   - Xác minh sinh viên sở hữu `conversation_id` thuộc lớp mà giảng viên đang quản lý.
   - Ghi nhận **Audit Log** cho mỗi lần giảng viên mở xem nội dung hội thoại chi tiết (`actor_user_id`, `conversation_id`, `student_id`, `class_id`, `timestamp`, `ip`).
3. **Audit Log cho mọi yêu cầu phân tích AI (Mode A & Mode B):**
   - Ghi log `actor_user_id`, `class_id`, `analysis_mode` (`conversations | narrative`), `period`, `conversations_count`, `latency_ms`, `status`, `created_at`.
4. **Tối thiểu hóa dữ liệu gửi tới LLM (Data Minimization):**
   - Khi gửi ngữ cảnh hội thoại sang LLM để phân tích/tổng hợp, loại bỏ thông tin nhạy cảm không cần thiết (token, số điện thoại, CCCD nếu có); chỉ dùng `student_id` giả danh/nội bộ trong prompt và ánh xạ lại `full_name`, `student_code`, `email` ở tầng ứng dụng Backend trước khi trả về Frontend.
   - Không đưa dữ liệu hội thoại lớp học vào luồng huấn luyện mô hình ngoài phạm vi cho phép.

---

## G. API Contract Matrix & Error Handling

### Bảng tổng hợp Endpoint đề xuất

| # | Method | Endpoint | Chức năng | Auth / RBAC |
|---|---|---|---|---|
| 1 | `GET` | `/api/teacher/me/classes` | Thông tin GV & danh sách lớp được phân công + sĩ số | JWT · `teacher` (được phân công), `admin` |
| 2 | `GET` | `/api/teacher/classes/{class_id}/students` | Danh sách SV theo lớp (phân trang, tìm kiếm `q`, lọc `status`, `conversation_count` theo kỳ) | JWT · Quyền sở hữu `class_id` |
| 3 | `GET` | `/api/teacher/classes/{class_id}/students/{student_id}` | Chi tiết 1 SV + danh sách `conversation_ids` | JWT · Quyền sở hữu `class_id` & `student_id ∈ class_id` |
| 4 | `GET` | `/api/teacher/classes/{class_id}/conversations` | Danh sách hội thoại theo lớp & khoảng thời gian | JWT · Quyền sở hữu `class_id` |
| 5 | `GET` | `/api/teacher/classes/{class_id}/students/{student_id}/conversations` | Danh sách hội thoại của 1 SV theo khoảng thời gian | JWT · Quyền sở hữu `class_id` & `student_id ∈ class_id` |
| 6 | `GET` | `/api/teacher/conversations/{conversation_id}` | Chi tiết nội dung hội thoại gốc (có audit log) | JWT · Quyền sở hữu lớp của SV chủ hội thoại |
| 7 | `POST` | `/api/teacher/classes/{class_id}/analysis/conversations` | **Mode A:** Phân tích hội thoại → nhóm vấn đề (`N`, `x/N`, `conversation_ids`) | JWT · Quyền sở hữu `class_id` + rate limit |
| 8 | `POST` | `/api/teacher/classes/{class_id}/analysis/narrative` | **Mode B:** Phân tích bằng lời → bản nhận định tự nhiên | JWT · Quyền sở hữu `class_id` + rate limit |

### Chuẩn Error Responses

| HTTP Status | Tình huống | Response JSON mẫu |
|---|---|---|
| `400 Bad Request` | `start_date > end_date` hoặc định dạng ngày sai | `{ "detail": { "code": "invalid_date_range", "message": "Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc." } }` |
| `401 Unauthorized` | Thiếu hoặc hết hạn Bearer JWT | `{ "detail": "Not authenticated" }` |
| `403 Forbidden` | Giảng viên truy cập `class_id` / `conversation_id` không thuộc quyền quản lý, hoặc tài khoản `student` | `{ "detail": { "code": "class_access_denied", "message": "Bạn không có quyền truy cập dữ liệu của lớp này." } }` |
| `404 Not Found` | Không tìm thấy `class_id`, `student_id` hoặc `conversation_id` | `{ "detail": { "code": "resource_not_found", "message": "Không tìm thấy tài nguyên yêu cầu." } }` |
| `422 Unprocessable Entity` | Thiếu field bắt buộc / sai schema FastAPI Pydantic | Chuẩn Pydantic validation array (`detail: [{ loc, msg, type }]`) |
| `429 Too Many Requests` | Gọi phân tích AI vượt giới hạn tần suất | `{ "detail": { "code": "analysis_rate_limited", "message": "Vui lòng đợi ít phút trước khi chạy lại phân tích AI." } }` |
| `500 / 503` | Lỗi hệ thống SIS hoặc lỗi LLM upstream | `{ "detail": { "code": "ai_service_unavailable", "message": "Dịch vụ phân tích AI tạm thời gián đoạn, vui lòng thử lại." } }` |

---

## H. Các điểm cần Frontend & Backend thống nhất trước khi tích hợp

1. **RBAC cho tài khoản Giảng viên (`role = "teacher"`):** Hiện tại route `/admin/academic` ở Frontend đang được bảo vệ bởi `AdminRoute` (chỉ `isAdmin`) theo ràng buộc không thay đổi RBAC hiện tại. Khi Backend hoàn thiện nhóm `/api/teacher/...`, FE & BE cần thống nhất mở route/tab *Quản lý Sinh viên* riêng cho `teacher` có phân công lớp mà không lộ các tab nhạy cảm của Admin (như quản lý tệp CTĐT gốc).
2. **Cơ chế ánh xạ `User ↔ Student ↔ Class`:** Xác nhận khóa liên kết chính giữa tài khoản đăng nhập Microsoft SSO (`email` `@pduni.edu.vn` / `user_id`) và dữ liệu lớp từ SIS Nhà trường (`student_code`, `class_id`).
3. **Timeout & Streaming cho Mode A / Mode B:** Nếu lớp đông sinh viên (>100 hội thoại/tháng) khiến thời gian xử lý AI vượt 15–30 giây, cần thống nhất giữa sync HTTP response, async job polling (`202 Accepted` + `job_id`), hoặc SSE progress stream.
4. **Chính sách Cache kết quả phân tích:** Có lưu bản phân tích gần nhất theo `(class_id, period, mode)` trong DB để khi GV quay lại vẫn xem lại được (kèm nút "Tạo lại" để ép chạy mới) hay luôn tính trực tiếp mỗi lần bấm nút.
5. **Múi giờ ranh giới Ngày / Tuần / Tháng:** Thống nhất dùng múi giờ `Asia/Ho_Chi_Minh` (`UTC+7`) khi chuyển đổi `start_date` (`00:00:00+07:00`) và `end_date` (`23:59:59.999+07:00`).
6. **Phạm vi dữ liệu ẩn/nhạy cảm:** Thống nhất liệu GVCN có được xem toàn văn tin nhắn sinh viên (`GET /api/teacher/conversations/{id}`) hay chỉ xem tóm tắt trong giai đoạn đầu theo chính sách bảo mật của Nhà trường.
