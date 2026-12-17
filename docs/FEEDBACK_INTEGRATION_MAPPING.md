# Frontend – Backend Integration Mapping: AI Answer Rating & Feedback System

**Dự án:** Đông Đông AI (UAI – University Artificial Intelligence)  
**Phạm vi:** Tài liệu ánh xạ tích hợp giữa các Frontend components/hooks và Backend API cho hệ thống Answer Rating & Feedback.  
**Tài liệu đặc tả Backend:** [FEEDBACK_BACKEND_REQUIREMENTS.md](./FEEDBACK_BACKEND_REQUIREMENTS.md)

---

## 1. Kiến trúc Frontend & Ownership các tệp

| Tầng | File | Trách nhiệm |
| :--- | :--- | :--- |
| **Types & Constants** | `src/types/feedback.ts` | Khai báo TypeScript interfaces (`AnswerRating`, `AnswerReport`, request/response DTOs, 8 issue types, 4 severity levels, `LOW_RATING_REPORT_THRESHOLD = 50`). |
| **API Service** | `src/api/feedback.api.ts` | Tập trung toàn bộ lời gọi HTTP qua `apiClient` (`src/api/client.ts`), tự động đính kèm JWT `Authorization: Bearer <token>` và xử lý 401/FastAPI error parsing. |
| **Isolated Dev Mock** | `src/mocks/feedback.mock.ts` | Mock cục bộ chỉ kích hoạt ở môi trường `DEV` khi đặt `VITE_ENABLE_FEEDBACK_MOCK=true`. Bị tree-shake hoàn toàn khỏi production bundle. |
| **State & Orchestration Hook** | `src/hooks/useAnswerFeedback.ts` | Quản lý trạng thái độc lập theo từng `message_id`, khôi phục trạng thái khi mở lại hội thoại, điều phối ngưỡng `< 50%`, chống trùng báo cáo và giữ draft khi lỗi. |
| **Module 01 UI** | `src/components/chat/AnswerRatingBar.tsx` + `src/components/chat/answer-feedback.css` | Thanh trượt đánh giá 0%–100% hiển thị ngay dưới Message Actions cho mỗi câu trả lời AI đã hoàn thành (`status === "completed"`). |
| **Module 02 UI** | `src/components/chat/AnswerReportModal.tsx` | Modal **Báo cáo & Góp ý** tái sử dụng shadcn/ui `Dialog` và `Button`, gồm phân loại vấn đề, mức độ ảnh hưởng, 3 trường góp ý và khối ngữ cảnh thu gọn. |
| **Chat Integration** | `src/components/chat/MessageBubble.tsx`, `src/pages/ChatPage.tsx`, `src/api/chat.api.ts` | Gắn `AnswerRatingBar` đúng vị trí sau Message Actions, cung cấp dữ liệu thực (`conversationId`, `message.id`, `precedingUserPrompt`, `replyText(steps)`, `createdAt`), không ảnh hưởng các thao tác Copy/Like/Dislike/Regenerate. |

---

## 2. Bảng ánh xạ Component ↔ API

| Component / Hook | Thời điểm gọi API (Trigger) | Hàm API (`feedbackApi`) | HTTP Endpoint | Trạng thái Loading | Xử lý Response thành công | Xử lý Error |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `useAnswerFeedback` (gắn trong `ChatPage`) | Khi mở hoặc chuyển sang một hội thoại đã tồn tại (`/c/:id`) và người dùng đã đăng nhập (`user?.id`). | `feedbackApi.getConversationFeedback(conversationId, signal)` | `GET /api/v1/feedback/conversations/{conversation_id}` | Chạy ngầm không chặn hiển thị lịch sử chat (tự hủy qua `AbortController` nếu đổi hội thoại). | Gộp danh sách `ratings` & `reports` từ BE vào `feedbackByMessageId` theo `message_id`. Đặt `ratingStatus = "submitted"` và `hasSubmittedReport = true` cho các tin nhắn tương ứng. **Không** tự mở Report Modal. | Bỏ qua nhẹ nhàng (silent fallback) nếu BE chưa triển khai hoặc trả `404`/`405`/`501`, đảm bảo không phá vỡ lịch sử chat. |
| `AnswerRatingBar` → `ChatPage` → `useAnswerFeedback.submitRating` | Khi người dùng chọn mức 0%–100% và bấm **Xác nhận đánh giá** / **Cập nhật đánh giá** / **Thử lại**. | `feedbackApi.submitRating(payload)` | `POST /api/v1/feedback/ratings` | `ratingStatus = "submitting"`: khóa tạm slider & nút xác nhận, hiển thị spinner `"Đang gửi..."`. Chặn double-click bằng `inFlightRatingsRef`. | Cập nhật `ratingId`, `submittedScore`, `ratingStatus = "submitted"`, lưu cache phiên xác nhận. Nếu `score >= 50`: hiển thị toast thành công và badge `"Đã ghi nhận · XX%"`. Nếu `score < 50`: modal báo cáo đã mở (khi chưa báo cáo) hoặc hiển thị toast cập nhật điểm (nếu đã báo cáo trước đó). | Đặt `ratingStatus = "error"`, lưu `ratingError`, **giữ nguyên `draftScore`** người dùng vừa chọn, hiển thị thông báo lỗi inline + nút **Thử lại** + `toast.error` (khi không mở modal). |
| `AnswerReportModal` → `useAnswerFeedback.submitReport` | Khi người dùng chọn ≥ 1 phân loại vấn đề, nhập mô tả vấn đề và bấm **Gửi báo cáo**. | `feedbackApi.submitReport(payload)` | `POST /api/v1/feedback/reports` | `isSubmittingReport = true`: khóa các input & nút, hiển thị spinner `"Đang gửi báo cáo..."`, chặn đóng modal trong lúc gửi. | Đánh dấu `hasSubmittedReport = true`, lưu `reportId` & `reportStatus`, xóa draft của `message_id`, đóng modal, hiển thị `toast.success` với thông điệp chuẩn: *"Cảm ơn bạn đã đóng góp! Báo cáo đã được ghi nhận và sẽ giúp Đông Đông cải thiện chất lượng phục vụ."* | - Nếu `409 Conflict`: đánh dấu `hasSubmittedReport = true`, đóng modal và thông báo `toast.info` tránh trùng lặp.<br>- Các lỗi mạng/5xx/4xx khác: **giữ nguyên modal mở**, **bảo toàn 100% dữ liệu form đã nhập**, hiển thị banner lỗi `role="alert"` ngay trong modal + `toast.error` để người dùng sửa/thử lại. |
| *(Sẵn sàng tích hợp)* `feedbackApi` | Khi giao diện quản trị/người dùng cần kiểm tra trạng thái xử lý của một báo cáo cụ thể. | `feedbackApi.getReportStatus(reportId, signal)` | `GET /api/v1/feedback/reports/{report_id}` | Do component gọi tự quản lý. | Trả `AnswerReportStatusResponse` (`status`, `sheet_sync_status`, `updated_at`). | Ném `ApiError` đã parse thông điệp qua `describeError()`. |
| *(Tùy chọn)* `feedbackApi` | Chỉ dùng nếu mở rộng tính năng đính kèm ảnh/tệp minh chứng sau khi tạo report. | `feedbackApi.uploadReportAttachment(reportId, file)` | `POST /api/v1/feedback/reports/{report_id}/attachments` | Do component gọi tự quản lý. | Trả `ReportAttachmentResponse`. | Ném `ApiError` theo chuẩn `apiClient`. |

---

## 3. Chi tiết Request Payload & Nguồn dữ liệu thực

Frontend cam kết **không hardcode `user_id`**, **không tạo `conversation_id` giả**, và **không tạo `message_id` giả** khi đã có ID thực từ hệ thống:

| Trường dữ liệu | Nguồn thực tế trong Frontend | Ghi chú |
| :--- | :--- | :--- |
| `Authorization` header | `localStorage.getItem("access_token")` qua `authHeaders()` trong `src/api/client.ts` | Backend lấy `user_id` & `user_role` từ JWT này. |
| `conversation_id` | `conversationIdRef.current ?? routeId` từ `ChatPage.tsx` (URL `/c/:id` hoặc SSE event `conversation_created`) | ID hội thoại thực từ MongoDB/Snowflake. |
| `message_id` | `item.message.id` từ `ChatMessage` (từ `GET /api/chats/:id` hoặc SSE `data.message_id`) | Với câu trả lời nhiều bước tool call, là ID của message cuối đại diện cho toàn bộ phản hồi (`groupMessages.ts`). |
| `original_question` | `precedingUserPrompt` tính trong `groupedItems` (`ChatPage.tsx`) | Nội dung tin nhắn `user` liền trước câu trả lời AI. |
| `ai_answer` | `steps ? replyText(steps) : message.content` | Toàn văn câu trả lời AI sau khi ghép các bước (`groupMessages.ts`). |
| `response_timestamp` | `message.createdAt ?? snowflakeDate(message.id)?.toISOString()` | Trích xuất trực tiếp từ Snowflake ID thực (`src/lib/snowflake.ts`) hoặc thời điểm kết thúc stream. |
| `rating_score` | Giá trị nguyên `0..100` do người dùng kéo/chọn trong `AnswerRatingBar` (`null` nếu mở qua nút Flag khi chưa chấm điểm) | Mặc định ban đầu luôn là `null` (Chưa đánh giá). |

### 3.1. Payload gửi tới `POST /api/v1/feedback/ratings`

```json
{
  "conversation_id": "<real_conversation_id>",
  "message_id": "<real_assistant_message_id>",
  "rating_score": 45
}
```

### 3.2. Payload gửi tới `POST /api/v1/feedback/reports`

```json
{
  "conversation_id": "<real_conversation_id>",
  "message_id": "<real_assistant_message_id>",
  "original_question": "<preceding_user_prompt>",
  "ai_answer": "<full_ai_reply_text>",
  "rating_score": 45,
  "issue_types": ["incorrect_information", "other"],
  "other_issue_detail": "Thiếu trích dẫn văn bản gốc",
  "severity": "high",
  "description": "Thông tin điều kiện đăng ký học phần chưa khớp với quy chế mới.",
  "expected_answer": "Cần ghi rõ mốc tín chỉ tối thiểu 14 tín chỉ/học kỳ.",
  "evidence": "Quy chế đào tạo 2026 - Điều 12",
  "response_timestamp": "2026-12-17T07:25:00.000Z"
}
```

> Các trường không bắt buộc (`other_issue_detail`, `expected_answer`, `evidence`, `response_timestamp`) chỉ được đưa vào JSON body khi có giá trị khác rỗng.

---

## 4. Vòng đời trạng thái UI (State Machine)

### 4.1. `AnswerRatingBar` (6 trạng thái)

1. **`unrated`** (*Chưa đánh giá*): Trạng thái mặc định ngay khi câu trả lời AI hoàn tất. Slider ở 0% với giao diện trung tính (`data-unrated="true"`), hiển thị nhãn `"Chưa đánh giá"`.
2. **`rating`** (*Đang thay đổi điểm*): Khi người dùng đang giữ/kéo thanh trượt (`pointerDown` + `onChange`). Hiển thị live `"Đang chọn: XX%"` và `"Giá trị hiện tại: XX%"`.
3. **`rated`** (*Đã chọn mức đánh giá*): Sau khi nhả thanh trượt hoặc chọn mốc `0%`/`100%` bằng chuột/bàn phím. Hiển thị nút **"Xác nhận đánh giá"** (hoặc **"Cập nhật đánh giá"** nếu sửa điểm đã lưu). Cho phép tiếp tục kéo chỉnh trước khi xác nhận.
4. **`submitting`** (*Đang gửi dữ liệu*): Trong khi `POST /api/v1/feedback/ratings` đang chạy. Khóa slider, hiển thị spinner `"Đang gửi..."`.
5. **`submitted`** (*Đã ghi nhận*): Khi API trả thành công. Hiển thị `"Đã ghi nhận · XX%"`. Nếu đã báo cáo, hiển thị thêm badge `"Đã báo cáo"`. Nếu điểm `< 50%` và người dùng đã đóng modal trước đó mà chưa gửi báo cáo, hiển thị nút phụ `"Báo cáo & Góp ý"` để mở lại thủ công.
6. **`error`** (*Gửi thất bại*): Khi API trả lỗi. Giữ nguyên `draftScore`, hiển thị thông báo lỗi `role="alert"` và nút **"Thử lại"**.

### 4.2. Điều kiện hiển thị & Ngưỡng mở Modal

- **Điều kiện hiển thị `AnswerRatingBar`:**
  `!isUser && !message.hidden && !isRunning && message.status === "completed" && hasDisplayableAnswer`
- **Điều kiện tự động mở `AnswerReportModal`:**
  Chỉ kích hoạt **bên trong hàm xử lý bấm nút xác nhận đánh giá** khi:
  `score < 50 && !feedbackByMessageId[messageId]?.hasSubmittedReport`
  - Không đặt trong `useEffect`, do đó re-render hoặc mở lại hội thoại cũ **không bao giờ** tự bật lại modal.

---

## 5. Tách biệt Mock API cho phát triển cục bộ

- **Mặc định (Development & Production):** Frontend luôn gọi thẳng Backend thật qua `apiClient`.
- **Bật chế độ Mock cục bộ (chỉ dùng khi dev/demo FE trước khi BE sẵn sàng):**
  Thêm vào `.env.local` (không commit lên git):
  ```env
  VITE_ENABLE_FEEDBACK_MOCK=true
  ```
- **An toàn Production:** Điều kiện kích hoạt nằm sau `import.meta.env.DEV && import.meta.env.VITE_ENABLE_FEEDBACK_MOCK === "true"`. Khi chạy `npm run build` / `pnpm build`, Vite thay tĩnh `import.meta.env.DEV` thành `false` và loại bỏ hoàn toàn `src/mocks/feedback.mock.ts` khỏi thư mục `dist/`.

---

## 6. Hướng dẫn nhanh cho Backend Developer khi tích hợp

1. Đọc đặc tả chi tiết API, MongoDB schema, Google Sheets sync và bảo mật tại [FEEDBACK_BACKEND_REQUIREMENTS.md](./FEEDBACK_BACKEND_REQUIREMENTS.md).
2. Triển khai trước 3 endpoint lõi:
   - `POST /api/v1/feedback/ratings`
   - `POST /api/v1/feedback/reports`
   - `GET /api/v1/feedback/conversations/{conversation_id}`
3. Nếu router FastAPI của dự án đặt prefix khác `/api/v1/feedback/...`, chỉ cần cập nhật duy nhất hằng số `FEEDBACK_API_ENDPOINTS` trong `src/api/feedback.api.ts`.
4. Đảm bảo trả lỗi đúng chuẩn FastAPI `{ "detail": "..." }` và mã `409` cho báo cáo trùng lặp — Frontend đã tự động xử lý và hiển thị thông báo phù hợp.
5. Kiểm thử đầu cuối trên trình duyệt với các mốc `0%`, `30%`, `49%`, `50%`, `80%`, `100%`, tải lại trang sau khi gửi để xác nhận luồng khôi phục từ MongoDB và kiểm tra dữ liệu xuất hiện trên Google Spreadsheet.
