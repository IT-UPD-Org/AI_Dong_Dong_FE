# UAI – University Timetable & Three-Panel Chat: UI/UX Specification (Phase 1)

- **Dự án**: UAI – University Artificial Intelligence (Trường Đại học Phương Đông)
- **Phạm vi**: Phase 1 – Đặc tả toàn bộ 8 màn hình `/timetable/*`, giao diện Chat 3 khung (Three-Panel Layout), 8 Structured Chat Cards, Time Grid, 7 trạng thái UI, Responsive & RBAC UI Visibility.
- **Nguyên tắc thiết kế**: Giữ nguyên nhận diện UAI hiện tại (`src/index.css`), không tạo design system mới, ưu tiên độ rõ ràng cho dữ liệu mật độ cao, tuyệt đối không làm vỡ trải nghiệm General AI Chat.

---

## 1. Hệ thống ngôn ngữ hình ảnh & Design Tokens

- **Màu sắc & bề mặt**: Tái sử dụng 100% CSS semantic tokens hiện có (`bg-background`, `bg-surface`, `bg-card`, `border-border`, `text-foreground`, `text-fg-secondary`, `text-muted-foreground`, `bg-brand`, `bg-brand-soft`, `text-brand-text`) để tự động tương thích hoàn toàn cả **Light Mode** và **Dark Mode**.
- **Typography**:
  - Tên môn học, tiêu đề trang: `Plus Jakarta Sans` (`font-semibold`).
  - Mã lớp (`7254801B01`), mã phòng (`PM301`), tiết/giờ (`T11–13 · 17:45–20:15`), SHA-256: `JetBrains Mono` (`font-mono tabular-nums`).
- **Hạn chế màu sắc & hiệu ứng thừa**:
  - Chỉ dùng màu nhấn có ngữ nghĩa rõ ràng:
    - `REGULAR`: Jade brand (`bg-brand-soft text-brand-text border-brand/25`)
    - `MAKEUP` (Học bù): Amber dịu (`amber-500/10`)
    - `EXAM` (Lịch thi): Rose/Crimson học vụ (`rose-500/10`)
    - `EXTERNAL_RENTAL`: Slate trung tính (`bg-muted text-fg-secondary`)
    - `ADDED` / `REMOVED` / `MODIFIED` (Diff): Emerald / Rose / Amber dịu.
  - Không lạm dụng gradient hay animation; luôn hỗ trợ `motion-reduce:transition-none`.
- **Nguyên tắc mật độ thông tin cao (High Information Density)**:
  - **Không cắt mất tên môn học** (dùng `line-clamp-2` có `title`/Tooltip đầy đủ ở Grid, hiển thị nguyên vẹn 100% ở List View và Detail Panel).
  - **Không cắt mất tên giảng viên** (khi có nhiều giảng viên, hiện dòng rõ ràng hoặc pill `+N GV` có tooltip danh sách đủ).
  - **Không tràn mã lớp ghép** (`7253201B03+B04`): hiển thị dạng chip `flex-wrap` theo `class_codes` kèm tooltip mã gốc `raw_class_code`.
  - Mọi trang lịch đều có nút chuyển đổi nhanh **Lịch tuần (Week Grid)** ↔ **Danh sách (List View)**.

---

## 2. Đặc tả 7 Trạng thái UI bắt buộc (mọi trang `/timetable/*`)

Không một trang nào được phép hiển thị màn hình trắng khi API lỗi hoặc thiếu dữ liệu:

| # | Trạng thái | Thành phần hiển thị | Hành vi & Thông điệp |
| :-: | :--- | :--- | :--- |
| 1 | **Loading** | `TimetableSkeleton` | Skeleton khung KPI + lưới lịch / bảng đúng chiều cao để tránh Layout Shift (CLS) |
| 2 | **Empty** | `TimetableEmptyState` | Biểu tượng tinh gọn + tiêu đề rõ + gợi ý đổi bộ lọc / xóa từ khóa |
| 3 | **Error** | `TimetableError` | Thông báo lỗi thân thiện (không lộ stack trace) + nút **Thử lại** |
| 4 | **No Permission** | `TimetableNoPermission` | Thông báo phân quyền rõ (*"Tài khoản hiện tại chưa được cấp quyền truy cập mục này"*) + nút quay về `/timetable` |
| 5 | **No Data for Selected Week** | `TimetableNoWeekData` | Ghi rõ cơ sở & tuần đang chọn chưa có dữ liệu + gợi ý chuyển sang tuần gần nhất có dữ liệu |
| 6 | **Data Available** | Main Content | Hiển thị đầy đủ dữ liệu chính thức kèm thời điểm đồng bộ gần nhất |
| 7 | **Demo Data** | `TimetableDemoBanner` + Badge `DEMO` | Banner mảnh phía trên trang: *"Chế độ dữ liệu mẫu (DEMO) – Chưa kết nối API chính thức của nhà trường"* (chỉ khả dụng ở môi trường Development) |

---

## 3. Đặc tả cấu trúc chung của phân hệ `/timetable/*`

### 3.1. Navigation & `TimetableLayout`

- **Trong `AppShell` Sidebar (Left Panel)**:
  - Giữ quy chuẩn căn lề phẳng tuyệt đối (`px-2 py-1.5`, không thụt lề lồng nhau).
  - Thêm mục **Thời khóa biểu** (`/timetable`) nổi bật trong thanh điều hướng chính cùng lối tắt mở nhanh 5 phân mục thường dùng (**Lịch theo lớp**, **Lịch giảng viên**, **Lịch phòng**, **Lịch thi**, **Thay đổi lịch**) theo trạng thái phân quyền từ Backend.
- **Sub-navigation bên trong `TimetableLayout`**:
  - Thanh tab ngang cuộn mượt trên mobile/tablet gồm tối đa 8 mục (chỉ hiện các mục người dùng có quyền):
    1. `Tổng quan` (`/timetable`)
    2. `Lịch theo lớp` (`/timetable/classes`)
    3. `Giảng viên` (`/timetable/lecturers`)
    4. `Phòng học` (`/timetable/rooms`)
    5. `Lịch thi` (`/timetable/exams`)
    6. `Thay đổi` (`/timetable/changes`)
    7. `Tài liệu nguồn` (`/timetable/sources`) *(chỉ hiện khi `can_view_sources`)*
    8. `Đồng bộ` (`/timetable/sync`) *(chỉ hiện khi `can_view_sync_logs`)*
  - Nút hành động nhanh góc phải: **"Hỏi UAI về TKB"** (chuyển sang `/chat` kèm ngữ cảnh tuần/cơ sở hiện tại).

### 3.2. Bộ lọc chung (`TimetableFilters` + `TimetableWeekSelector`)

- Đồng bộ 2 chiều với `URLSearchParams` (`?campus=HUNGKY&year=2025-2026&semester=HK2&week=20`) để chia sẻ link và giữ trạng thái khi quay lại.
- Gồm:
  - **Cơ sở**: Tất cả / Hưng Ký (`HUNGKY`) / Trung Kính (`TRUNGKINH`) / Keangnam (`KEANGNAM`).
  - **Năm học** & **Học kỳ**.
  - **Tuần học**: `‹ Tuần trước` | `[ Tuần 20 · 11/05 – 17/05/2026 ▼ ]` | `Tuần sau ›`.
  - Các bộ lọc chuyên biệt theo từng trang (mã lớp, họ tên GV, phòng, ngày, loại buổi, trạng thái).

### 3.3. Lưới lịch theo tuần (`TimetableWeekView`) & Chi tiết buổi (`TimetableDetailPanel`)

- **Cấu trúc Time Grid**:
  - Trục ngang: 7 cột từ **Thứ 2** đến **Chủ nhật** (kèm ngày `DD/MM`, highlight nhẹ ngày hôm nay).
  - Trục dọc: Phân nhóm rõ theo 3 ca trong ngày (**Sáng** / **Chiều** / **Tối** — bao gồm **Tiết 11–13**) dựa trên khung giờ/tiết do Backend trả về (**không dùng bảng quy đổi giờ tĩnh ở FE**).
  - Mỗi thẻ buổi học (`TimetableSessionCard`) hiển thị rõ:
    - Khung giờ (`start_time – end_time`) & tiết (`Tiết start_period–end_period`)
    - Tên môn học (đậm, rõ) + Badge loại buổi (`Học bù`, `Lịch thi`, `Thuê ngoài` khi không phải `REGULAR`)
    - Mã lớp (`class_codes` dạng chip gọn, biểu tượng lớp ghép nếu `class_codes.length > 1`)
    - Phòng học (badge mono, có icon vị trí nếu hỗ trợ bản đồ)
    - Giảng viên (`title + name` + `group_tag`)
- **Responsive**:
  - Desktop (`>= lg`): Grid 7 cột + nút toggle sang List View.
  - Tablet (`md`): Grid cuộn ngang có cột ca cố định (sticky) hoặc Day Selector.
  - Mobile (`< md`): Tự động ưu tiên **Day Tabs (T2 → CN) + List View** để đọc mượt bằng một tay, không bị ép 7 cột.
- **Detail Panel (`TimetableDetailPanel` – Side Sheet)**:
  - Mở khi bấm vào bất kỳ buổi học/ca thi nào.
  - Hiển thị đầy đủ: môn học, mã môn, toàn bộ mã lớp ghép (`raw_class_code` & `class_codes`), danh sách giảng viên (chỉ hiện SĐT khi BE trả về), phòng & cơ sở, nút **"Xem phòng trên bản đồ"** (`/map?room=...` qua Campus Alias helper), thông tin ca thi (`exam_details` nếu là `EXAM`), và khối **Nguồn dữ liệu** (`source_file`, `source_type`, `confidence`, `warnings` nếu có).

---

## 4. Đặc tả chi tiết 8 màn hình `/timetable/*`

| # | Route | Mục tiêu & Thành phần chính | Tương tác & Quy tắc nghiệp vụ |
| :-: | :--- | :--- | :--- |
| 1 | `/timetable`<br>**Overview** | Header + Week Selector + Filter Cơ sở/Năm/Học kỳ + 6 KPI Cards (*Tổng buổi học, Tổng lớp, Giảng viên có lịch, Phòng đang dùng, Ca thi, Học bù*) + Banner trạng thái đồng bộ gần nhất + Lịch tuần nhanh (Week/List) | Khi chọn tuần chưa có dữ liệu → hiện trạng thái `No data for selected week`. Bấm KPI dẫn nhanh sang trang chi tiết tương ứng. |
| 2 | `/timetable/classes`<br>**Class Timetable** | Thanh tìm kiếm mã lớp (`7254801B01`, `7265101A02`, `7253201B03+B04`) + Filter cơ sở/tuần/ngày + Banner thông tin lớp ghép (nếu có) + Week View / List View + Detail Panel | Không tách mã lớp ghép ở FE; gửi thẳng `class_code` lên BE và render `class_codes`. Hỗ trợ chuyển nhanh sang Bản đồ phòng. |
| 3 | `/timetable/lecturers`<br>**Lecturer Timetable** | Ô tìm giảng viên theo họ tên + danh sách kết quả bên trái (hoặc dropdown picker) + lịch giảng dạy bên phải (Week/List) + thống kê môn & số buổi trong tuần | **Bảo mật**: Không hiện trường SĐT nếu BE trả `null`/ẩn. Hiển thị đầy đủ môn, lớp, phòng, tiết, giờ và nhóm thực hành (`group_tag`). |
| 4 | `/timetable/rooms`<br>**Room Timetable** | 2 chế độ tab nhỏ: **(1) Lịch sử dụng phòng** & **(2) Tra cứu phòng trống**; Filter cơ sở, ngày, tuần, ca, loại phòng (*Lý thuyết / Phòng máy*); Nút **"Xem trên bản đồ"** | Dùng `TIMETABLE_CAMPUS_REGISTRY` ánh xạ `HUNGKY → MINH_KHAI` khi mở `/map?room=...`. Với `TRUNGKINH`/`KEANGNAM`, hiện tooltip *"Sơ đồ cơ sở đang được cập nhật"*. |
| 5 | `/timetable/exams`<br>**Exam Timetable** | Bảng/Danh sách ca thi độc lập (`entry_type = EXAM`), Filter cơ sở/tuần/ngày thi/lớp/môn/phòng + hiển thị Giờ thi, Thời lượng, Hình thức thi, Phòng thi | Tách biệt hoàn toàn với lịch học. Chỉ hiện cột *Số lượng sinh viên* khi có `can_view_exam_student_count` và BE trả về giá trị. |
| 6 | `/timetable/changes`<br>**Timetable Changes** | Chọn tuần & 2 phiên bản so sánh (`v2 → v3`) hoặc 2 tuần khác nhau + 4 bộ đếm summary (`ADDED`, `REMOVED`, `MODIFIED`, `UNCHANGED`) + Bộ lọc loại thay đổi & trường thay đổi (*Phòng / Giảng viên / Thời gian*) + Diff Cards hiển thị rõ `Trước → Sau` | Không tự tính diff ở FE. Highlight chính xác từng trường trong `changed_fields` từ BE. |
| 7 | `/timetable/sources`<br>**Timetable Sources** | Bảng tài liệu nguồn (`*_SoTruc1_IN_*.xls`, `LICHCHITIET_*.pdf`, `GIANGDUONG*.pdf`, `PHONGMAY*.pdf`, `LICHTHI_*.pdf`, `.zip/.rar`) với: Tên file, Loại, Cơ sở, Tuần, Ngày tải, Nguồn gửi, SHA-256 (rút gọn + nút copy), Trạng thái, Số dòng/trang đọc, Bản ghi tạo ra, Lỗi/Cảnh báo + Side Sheet xem `TimetableIssueList` | Yêu cầu `can_view_sources`. Read-only hoàn toàn (không cho sửa trực tiếp dữ liệu nguồn). |
| 8 | `/timetable/sync`<br>**Timetable Sync** | Lịch sử đồng bộ (`TimetableSyncHistory`): Thời gian bắt đầu/kết thúc, Email nguồn & tệp đính kèm, Cơ sở, Tuần, Badge 7 trạng thái (`PENDING`..`WAITING_FOR_REVIEW`), số buổi/ca thi, lỗi/cảnh báo + Detail Sheet + Action Bar **Duyệt phát hành** / **Từ chối** (có Dialog xác nhận & nhập lý do bắt buộc) | Yêu cầu `can_view_sync_logs`. Nút **Duyệt / Từ chối** CHỈ hiển thị khi `can_approve_sync === true` VÀ trạng thái là `WAITING_FOR_REVIEW`. |

---

## 5. Đặc tả Giao diện Chat 3 Khung (Three-Panel Chat Layout)

### 5.1. Kiến trúc 3 Panel & Phối hợp với `ChatPage` hiện tại

1. **Left Panel – Navigation (`AppShell` Sidebar)**:
   - Không tạo sidebar trùng lặp. Tái sử dụng trực tiếp `AppShell` kèm lối tắt **Thời khóa biểu** (`Lịch theo lớp`, `Lịch giảng viên`, `Lịch phòng`, `Lịch thi`, `Thay đổi lịch`).
   - Đồng bộ trạng thái mở/đóng qua `WorkspaceLayoutContext` (`leftPanelOpen` ↔ `localStorage["app_sidebar_collapsed"]`).
2. **Center Panel – Chat (`ChatPage`)**:
   - Bổ sung thanh tiêu đề gọn (`h-11 border-b border-border/70`) phía trên vùng tin nhắn trên Desktop/Tablet chứa:
     - Nút **Toggle Left Sidebar** (`leftPanelOpen`)
     - Tiêu đề cuộc trò chuyện hiện tại
     - Cụm nút phải: **Toggle Context Panel** (`rightPanelOpen`), **Fullscreen Chat** (ẩn đồng thời cả 2 panel phụ), **Reset Layout** (khi ở chế độ tùy chỉnh).
   - Giữ nguyên toàn bộ luồng General AI Assistant (streaming, markdown, attachments, `WayfindingStepsCard`, `ChatMapCard`, `ChatQuickActions`, `ModifiedPromptInput`).
   - Bổ sung **Suggested Timetable Prompts** (chọn 1 chạm để điền hoặc gửi):
     - *"Thứ 4 lớp 7254801B01 học phòng nào?"*
     - *"Tuần 20 lớp 7265101A02 học những môn gì?"*
     - *"Giảng viên Nguyễn Thị A có lịch dạy ngày mai không?"*
     - *"Phòng PM301 còn trống vào chiều thứ 5 không?"*
     - *"Lịch thi tuần 20 tại Hưng Ký như thế nào?"*
     - *"Tuần này lớp CNTT có những lịch học bù nào?"*
     - *"So sánh lịch tuần 20 và tuần 21."*
3. **Right Panel – Context Panel (`TimetableContextPanel`)**:
   - Chia sẻ vùng bên phải một cách ngăn nắp với `FilePreviewPanel` (chỉ hiển thị 1 chế độ tại một thời điểm, có nút chuyển nếu cả hai đều có dữ liệu).
   - Lưu trạng thái tùy chọn vào `localStorage["uai_chat_right_panel_open"]` (mặc định `false` để người dùng hỏi General AI không bị thu hẹp khung chat).
   - Nội dung tự động biến đổi theo ngữ cảnh đang xem (`CLASS`, `ROOM`, `LECTURER`, `EXAM`, `CHANGE`, `SOURCE`, `OVERVIEW`), kèm:
     - Nút mở trang `/timetable/...` đầy đủ tương ứng
     - Liên kết bản đồ phòng (`/map?room=...`) nếu có
     - Nhãn nguồn dữ liệu (Chính thức vs `DEMO`) và thời điểm cập nhật.

### 5.2. Responsive Breakpoints (Chống vỡ giao diện)

| Màn hình | Left Panel | Center Chat | Right Context Panel |
| :--- | :--- | :--- | :--- |
| **Desktop (`>= 1280px / xl`)** | Sidebar inline (`240px` hoặc rail `60px`) | Flex-1 chiếm phần giữa (luôn `>= 480px`) | Docked pane bên phải (`360px–420px`, có nút mở rộng / đóng) |
| **Compact Desktop / Tablet (`768px – 1279px`)** | Sidebar thu gọn mặc định khi mở Right Panel | Chiếm toàn bộ phần giữa | Chuyển sang **Slide-over Sheet** (`fixed inset-y-0 right-0 z-40 w-[min(26rem,92vw)]`) có backdrop |
| **Mobile (`< 768px`)** | **Off-canvas Drawer** (`AppShell` hiện có) | Chiếm 100% chiều rộng | **Full/Bottom Sheet** (`fixed inset-0 z-50`), đóng bằng nút X / backdrop / `Escape` |

### 5.3. Đặc tả 8 Structured Chat Cards (`src/features/timetable/chat/`)

Mỗi card xuất hiện ngay bên dưới câu trả lời văn bản trong `MessageBubble` đều tuân thủ 4 hành động tiêu chuẩn: **(1) Hiển thị thông tin cốt lõi**, **(2) Xem chi tiết**, **(3) Mở trong Right Context Panel**, **(4) Đi tới trang `/timetable/...` tương ứng** + hiển thị trạng thái nguồn dữ liệu (`Chính thức` / `DEMO`).

| # | Component | `card.type` | Nội dung hiển thị chính |
| :-: | :--- | :--- | :--- |
| 1 | `TimetableSessionCard` | `TIMETABLE_SESSION` | 1 buổi học: môn, tiết & giờ, phòng (link bản đồ), lớp ghép, giảng viên, badge loại buổi |
| 2 | `ClassTimetableCard` | `CLASS_TIMETABLE` | Tóm tắt lịch theo lớp (`class_code`, cơ sở, tuần, danh sách buổi rút gọn + mở đầy đủ) |
| 3 | `LecturerTimetableCard` | `LECTURER_TIMETABLE` | Lịch dạy của giảng viên (tên, học vị, môn, lớp, phòng, tiết/giờ; ẩn SĐT theo quyền) |
| 4 | `RoomAvailabilityCard` | `ROOM_AVAILABILITY` | Tên phòng, cơ sở, badge **Còn trống / Đang sử dụng**, danh sách khung giờ trống & ca bận |
| 5 | `ExamScheduleCard` | `EXAM_SCHEDULE` | Ca thi: môn thi, lớp, ngày & giờ thi, phòng thi, hình thức thi (ẩn sĩ số nếu không có quyền) |
| 6 | `TimetableChangeCard` | `TIMETABLE_CHANGE` | So sánh `vOld → vNew`, đếm `Thêm / Xóa / Đổi`, liệt kê các mục thay đổi nổi bật |
| 7 | `TimetableSourceCard` | `TIMETABLE_SOURCE` | Tệp nguồn liên quan (tên file, cơ sở, tuần, trạng thái xử lý — chỉ hiện theo quyền nguồn) |
| 8 | `CampusMapCard` | `CAMPUS_MAP` | Adapter gọn kết nối `ChatMapCard` sẵn có + Campus Alias (`HUNGKY → MINH_KHAI`) và deep-link `/map?room=...` |

---

## 6. Lộ trình triển khai các Phase tiếp theo (Chờ xác nhận sau Phase 1)

| Phase | Phạm vi công việc chính | Đầu ra kiểm chứng |
| :--- | :--- | :--- |
| **Phase 2 – UI Foundation** | Tạo UI primitives thiếu (`sheet`, `tabs`, `tooltip`, `badge`), `campus.ts`, `timetable.types.ts`, `TimetableLayout`, routes `/timetable/*`, bộ lọc chung, 7 UI states, `TimetableWeekView` / `TimetableListView` / `TimetableDetailPanel` | Điều hướng `/timetable/*` hoạt động sạch, responsive, không lỗi TS |
| **Phase 3 – Timetable Pages** | Triển khai đầy đủ 8 trang: Overview, Classes, Lecturers, Rooms (kèm Availability), Exams, Changes, Sources, Sync (kèm Approve/Reject dialogs) | Đủ 8 màn hình kết nối qua `ITimetableService` |
| **Phase 4 – Chat Integration** | `WorkspaceLayoutContext`, Three-Panel Chat Layout (coexist `FilePreviewPanel`), `TimetableContextPanel`, 8 Structured Chat Cards, Suggested Prompts, Responsive Drawers/Sheets | Chat 3 khung mượt trên Desktop/Tablet/Mobile, General AI Chat không đổi |
| **Phase 5 – Integration Preparation** | Hoàn thiện `TimetableMockApi` (đủ 10 kịch bản mẫu), `HttpTimetableService`, env flag guard cấm mock trên Production, xử lý lỗi & phân quyền động | Chuyển đổi `mock ↔ api` chỉ bằng env flag |
| **Phase 6 – Testing & Review** | `tsc --noEmit`, `pnpm build`, Vitest component & service tests, kiểm tra responsive & hồi quy General AI Chat | Báo cáo nghiệm thu 20 tiêu chí Part 10 |
