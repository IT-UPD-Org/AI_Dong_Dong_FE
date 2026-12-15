# UAI – University Timetable Module: Phase 0 Frontend Repository Audit

- **Dự án**: UAI – University Artificial Intelligence (Trường Đại học Phương Đông)
- **Repository**: `AI_Dong_Dong_FE`
- **Phạm vi**: Phase 0 – Repository Audit & Integration Architecture Proposal
- **Trạng thái**: Hoàn thành khảo sát hiện trạng (chưa chỉnh sửa mã nguồn runtime)

---

## 1. Mục tiêu khảo sát

Trước khi thiết kế hợp đồng API (Phase 1) và triển khai mã nguồn (Phase 2–6), Phase 0 khảo sát toàn diện kiến trúc Frontend hiện tại của UAI nhằm đảm bảo module **Thời khóa biểu (`/timetable/*`)** và **Giao diện Chat 3 khung (Three-Panel Chat Layout)**:

1. Tái sử dụng tối đa kiến trúc, design tokens, routing, authentication và component sẵn có.
2. Không làm thay đổi hay ảnh hưởng tới trải nghiệm **General AI Assistant** hiện tại trên `/chat` và `/c/:id`.
3. Xử lý chính xác các mã nguồn prototype thời khóa biểu đã tồn tại sẵn trong repository.
4. Chuẩn hóa sẵn cầu nối tích hợp với **Bản đồ trường (`campus-map`)** (đặc biệt là alias `HUNGKY ↔ MINH_KHAI`).
5. Không cài đặt thêm thư viện không cần thiết.

---

## 2. Tech Stack & Dependencies hiện tại (`package.json`)

| Nhóm | Thư viện / Công cụ | Phiên bản hiện tại | Ghi chú sử dụng cho Timetable |
| :--- | :--- | :--- | :--- |
| Core | `react`, `react-dom` | `19.2.4` | Tận dụng React 19, `lazy()`, `Suspense`, `memo` |
| Language & Build | `typescript`, `vite` | `5.7.2`, `8.3.0` | TypeScript strict + Vite Rolldown code-splitting |
| Styling | `tailwindcss`, `@tailwindcss/vite` | `4.3.0` | Tailwind CSS v4 với `@theme inline` và semantic CSS tokens |
| Routing | `react-router-dom` | `7.18.0` | Nested routes, `useSearchParams`, `NavLink`, `Outlet` |
| UI Primitives | `@base-ui/react`, `shadcn` (CLI) | `1.5.0`, `4.21.1` | Xây dựng Dialog/Sheet/Tabs/Popover/Tooltip không cần cài thêm lib |
| Icons | `lucide-react` | `1.16.0` | Toàn bộ icon TKB, lịch, lọc, panel controls |
| Date / Time | `date-fns` | `4.4.0` | Format ngày hiển thị theo locale `vi`; không tự suy diễn giờ học từ tiết |
| Theme & Toast | `next-themes`, `sonner` | `0.4.6`, `2.0.7` | Hỗ trợ Light/Dark mode và thông báo trạng thái |
| Testing | `vitest`, `@testing-library/react` | `5.0.0`, `16.3.2` | Component & service tests ở Phase 6 |

**Kết luận dependencies**: Không cần cài thêm bất kỳ package npm mới nào để triển khai Phase 2–6.

---

## 3. Hiện trạng kiến trúc các phân hệ liên quan

### 3.1. Routing (`src/router/AppRouter.tsx`)

- Tất cả các trang sử dụng `lazy()` + `Suspense` để tối ưu initial bundle.
- Ba nhánh route chính:
  1. **Public**: `/` (`LandingPage`), `/about`, `/donate`, `/development`, `/visionary`, `/contributors`, `/login`, `/register`, `/approve`, `/auth/verify`, `/create-account`.
  2. **Hybrid Map**: `/map` qua `MapShellSwitch` (dùng `AppShell` khi đã đăng nhập, `PublicLayout` khi chưa đăng nhập).
  3. **Protected (`<ProtectedRoute><AppShell /></ProtectedRoute>`)**: `/chat`, `/c/:id`, `/chat/career-universe`, `/chat/contributors`, `/history`, `/documents`, `/knowledge`, `/academic`, `/profile`, `/settings`, và `<AdminRoute>` cho `/admin`, `/admin/academic`.
- **Điểm tích hợp đề xuất**:
  - Đặt phân hệ `/timetable/*` bên trong `<ProtectedRoute><AppShell /></ProtectedRoute>` với `TimetableLayout` làm nested layout route để giữ nguyên shell điều hướng chính, sub-navigation TKB, và trạng thái bộ lọc (URL query params).
  - Các route nhạy cảm (`/timetable/sources`, `/timetable/sync`) được kiểm soát hiển thị và truy cập dựa trên permission do Backend cung cấp (không chỉ dựa trên hardcode role FE).

### 3.2. AppShell & Sidebar (`src/components/layout/AppShell.tsx`)

- `AppShell` hiện đang đóng vai trò **Left Navigation Panel** cho toàn bộ ứng dụng sau đăng nhập:
  - Desktop (`>= md`): Sidebar thu gọn/mở rộng (`md:w-60` mở / `md:w-[3.75rem]` thu gọn), lưu bền vững tại `localStorage["app_sidebar_collapsed"]`.
  - Mobile (`< md`): Top header `h-14` + Off-canvas slide-over Drawer (`w-[min(19rem,84vw)] max-w-[300px]`), hỗ trợ phím `Escape` và đóng tự động khi đổi route.
  - Quy chuẩn căn lề nghiêm ngặt (`sideNavClass`): tất cả mục điều hướng có **cùng lề trái tuyệt đối (`px-2 py-1.5`)**, không thụt lề lồng nhau.
  - Cơ chế `isViewportLockedRoute`: khóa chiều cao viewport `h-[100dvh] overflow-hidden` cho `/chat`, `/c/:id`, `/chat/career-universe`, `/map`; các trang nội dung khác cuộn dọc trong `<main className="overflow-y-auto">`.
- **Điểm cần lưu ý cho Three-Panel Chat**:
  - Hiện tại `sidebarCollapsed` là state cục bộ bên trong `AppShell`. Để thanh công cụ của Chat (hoặc Workspace Controls) có thể toggle **Left Panel**, **Right Context Panel**, **Reset Layout**, và **Fullscreen Chat**, cần trích xuất một `WorkspaceLayoutContext` nhẹ bọc `AppShell` (hoặc truyền qua React Context từ `AppShell` xuống `<Outlet />`) để đồng bộ trạng thái `leftPanelOpen` (`!sidebarCollapsed`) mà **không tạo thêm sidebar thứ hai**.

### 3.3. Authentication & RBAC (`src/contexts/AuthContext.tsx`, `src/api/types.ts`)

- Xác thực hiện tại dùng JWT Bearer lưu trong `localStorage.access_token`, đọc user qua `GET /api/auth/me`, và xử lý phiên hết hạn `401` qua custom event `auth:unauthorized`.
- **Khoảng trống RBAC phát hiện được**:
  - `src/api/types.ts` hiện chỉ khai báo `UserRole = 'student' | 'teacher' | 'admin'`, và `AuthContext` chỉ expose `isAdmin = user?.role === 'admin'`.
  - Chưa có trường `permissions` chi tiết cho phân hệ Thời khóa biểu hay 5 nhóm vai trò dự kiến (`PDlearner`, `PDteacher`, `PDaccountant`, `PDheadleader`, `Admin`).
  - **Giải pháp Phase 1**: Đề xuất endpoint `GET /api/timetable/permissions` trả về danh sách quyền cụ thể (capability flags + field-level visibility như `can_view_lecturer_phone`, `can_view_exam_student_count`, `can_approve_sync`). Frontend **chỉ render theo permission flags** từ Backend, không hardcode logic phân quyền theo tên role.

### 3.4. API Client & Response Convention (`src/api/client.ts`, `src/api/pagination.ts`)

- `fetchApi` và `apiClient` sử dụng `VITE_API_BASE_URL` (mặc định relative `/api/*`), tự động gắn `Authorization: Bearer <token>`, xử lý lỗi FastAPI chuẩn `{ detail: string | ValidationError[] }` qua class `ApiError`.
- Phân trang hiện tại trong toàn repo dùng `PageResponse<T>` (`src/api/pagination.ts`):
  ```ts
  export interface PageResponse<T> {
    items: T[];
    total: number;
  }
  ```
- **Lưu ý quan trọng về Response Envelope (mục 5.3 & 7.3)**:
  - Toàn bộ API FastAPI hiện tại của UAI trả về JSON payload trực tiếp (không bọc `{ success, data, meta }`).
  - Tuy nhiên, nếu Backend xây dựng sub-service Thời khóa biểu theo chuẩn envelope `{ success, data, message?, meta? }`, Frontend nên chuẩn bị sẵn lớp chuẩn hóa response trong `timetableApi.ts` và thống nhất một chuẩn duy nhất với đội Backend trước khi tích hợp (được đánh dấu rõ trong mục Quyết định mở ở `timetable-backend-requirements.md`).

### 3.5. Chat Workspace, SSE Streaming & Structured Blocks (`src/pages/ChatPage.tsx`, `MessageBubble.tsx`, `FilePreviewPanel.tsx`, `chat.api.ts`, `wayfinding.api.ts`)

Đây là khu vực có mức độ liên kết cao nhất — cần bảo toàn 100% hành vi hiện có:

1. **Streaming & Structured `ui_blocks` đã có sẵn**:
   - `src/api/chat.api.ts` đã hỗ trợ SSE event `ui_blocks`, lưu vào `ChatMessage.ui_blocks` và `BEAgentMessage.ui_blocks`.
   - `src/components/chat/MessageBubble.tsx` hiện đang lọc `ui_blocks` có `type === 'campus_map'` để render `<ChatMapCard />`.
   - `src/features/campus-map/types/chatMap.ts` đã chủ đích khai báo:
     ```ts
     export type ChatUIBlock = ChatMapBlock; // Extensible union for structured UI blocks
     ```
   - **Cơ hội kiến trúc**: Mở rộng `ChatUIBlock` thành discriminated union bổ sung các Timetable Structured Cards (`timetable_session`, `class_timetable`, `lecturer_timetable`, `room_availability`, `exam_schedule`, `timetable_change`, `timetable_source`, và tái sử dụng `campus_map`).
2. **Tiền lệ truy vấn có cấu trúc trước LLM (`wayfindingApi.query`)**:
   - `ChatPage.tsx` (dòng 540–572) đã có cơ chế gọi `wayfindingApi.query` trước khi fallback sang `processStream` (General AI Assistant).
   - Với Timetable, luồng ưu tiên là Backend tự điều phối truy vấn có cấu trúc bên trong pipeline chat (trả về `answer` + `ui_blocks` qua SSE) HOẶC qua `POST /api/timetable/query` cho các hành động tra cứu trực tiếp / Context Panel. Dù theo cơ chế nào, General AI Assistant vẫn hoạt động nguyên vẹn khi câu hỏi không thuộc phạm vi TKB.
3. **Right Split-Pane hiện có (`FilePreviewPanel`)**:
   - `ChatPage.tsx` (dòng 871–1049) đang chia cột bằng Flexbox:
     - Khi `previewFile != null`: Chat thu gọn về `lg:w-[58%] xl:w-[60%]` (hoặc `lg:w-[35%]` khi mở rộng), `FilePreviewPanel` chiếm phần còn lại (`lg:flex-1` trên `>= lg`, full-viewport fixed overlay trên `< lg`).
   - `chat-workspace.css` đã dùng **CSS Container Queries (`@container (min-width: 640px)`)** trên `.chat-composer-form` nên ô nhập chat tự động co giãn đẹp khi cột giữa bị hẹp bởi Right Panel!
   - **Cách phối hợp Three-Panel Layout**:
     - Hợp nhất vùng bên phải của `ChatPage` thành **Right Workspace Slot** hỗ trợ chuyển đổi mượt giữa `TimetableContextPanel` và `FilePreviewPanel` (không bao giờ mở đồng thời 2 right-panel chồng chéo nhau).

### 3.6. Các mã nguồn Timetable đã tồn tại sẵn trong repository (Phát hiện quan trọng)

Quá trình khảo sát phát hiện **đã có sẵn một số file prototype thời khóa biểu** từ giai đoạn trước:

| Đường dẫn hiện có | Vai trò hiện tại | Trạng thái sử dụng | Kế hoạch xử lý ở Phase 2–5 |
| :--- | :--- | :--- | :--- |
| `src/components/chat/quick-actions/ChatQuickActions.tsx` | Thanh 3 gợi ý nhanh trên màn hình chào Chat | Đang mount trong `ChatPage.tsx` | **Giữ nguyên tương thích**, nâng cấp điều hướng/context mượt mà |
| `src/components/chat/quick-actions/TimetableQuickAction.tsx` | Card "Hỏi về thời khóa biểu" + badge `MỚI` từ BE | Đang mount trong `ChatQuickActions` | Giữ nguyên quy tắc chỉ hiện badge khi BE xác nhận |
| `src/components/chat/quick-actions/CampusSelectorDialog.tsx` | Hộp thoại chọn cơ sở khi bấm Quick Action | Đang dùng `timetableCampuses.ts` | Cập nhật sử dụng bộ chuẩn hóa Campus Alias tập trung |
| `src/config/timetableCampuses.ts` | Map `CAMPUS_REGISTRY` → danh sách `Campus` | Thiếu cơ sở `KEANGNAM` và mã `HUNGKY` | Tích hợp/đồng bộ với `src/features/timetable/constants/campus.ts` |
| `src/services/timetable/timetableApi.ts` | Client gọi `/api/timetable/status`, `/api/admin/timetable/gmail/*`, `terms`, `weeks`, `rules`, `retention` (cờ `VITE_TIMETABLE_API_READY`) | Dùng bởi `ChatQuickActions` & `CampusSelectorDialog` | **Không xóa đột ngột**; tách bạch giữa legacy Gmail/admin quick-action adapter và `src/features/timetable/services/timetableApi.ts` mới, sau đó hợp nhất sạch ở Phase 5 |
| `src/services/timetable/timetableTypes.ts` | Types camelCase cho Gmail/PDF prototype | Dùng bởi `timetableApi.ts` cũ | Bảo toàn cho quick-action cũ; định nghĩa canonical contract mới trong `src/features/timetable/types/` |
| `src/services/timetable/chatIntentAdapter.ts` | Chuyển `QuickActionIntent` thành prompt | Dùng bởi `ChatPage.tsx` | Mở rộng hỗ trợ context (`campus`, `week`) ở Phase 4 |
| `src/components/admin/timetable/*` (`TimetableOverview.tsx`, `GmailIntegrationCard.tsx`, `TimetableSkeleton.tsx`, `TimetableStatusNotice.tsx`) | Bộ component admin Gmail/PDF prototype | **Chưa được mount** trong `AdminPage.tsx` | Tham khảo pattern UI & tái sử dụng concept trạng thái (`not_configured`, `empty`, `error`), không làm xung đột với `/timetable/sources` & `/timetable/sync` |

### 3.7. Tích hợp Bản đồ trường (`src/features/campus-map/`)

- `CAMPUS_REGISTRY` (`src/features/campus-map/config/campusCapabilities.ts`) hiện có:
  - `MINH_KHAI`: `"Cơ sở Minh Khai (Số 4 ngõ Chùa Hưng Ký)"` — `available: true`, chi tiết Tòa A.
  - `TRUNG_KINH`: `"Cơ sở Trung Kính (171 Trung Kính)"` — `available: false`.
  - Chưa có mục `KEANGNAM`.
- `src/features/campus-map/data/index.ts` cung cấp hàm `getRoomRef(roomIdOrCode)` cho phép tra cứu phòng theo `room_id` hoặc `code` (không phân biệt hoa thường), và `src/features/campus-map/utils/sceneView.ts` có sẵn `buildRoomMapHref(roomId)` tạo URL `/map?room=<id>`.
- `src/pages/MapPage.tsx` đã tự động đọc query param `?room=...` để focus thẳng vào phòng và vẽ lộ trình 2.5D!
- **Yêu cầu chuẩn hóa Campus Alias**:
  - Backend Timetable dùng mã cơ sở: `HUNGKY`, `TRUNGKINH`, `KEANGNAM`.
  - Frontend Campus Map dùng mã cơ sở: `MINH_KHAI`, `TRUNG_KINH`.
  - Bắt buộc xây dựng bảng ánh xạ tập trung duy nhất tại `src/features/timetable/constants/campus.ts` (`HUNGKY ↔ MINH_KHAI`, `TRUNGKINH ↔ TRUNG_KINH`, `KEANGNAM ↔ KEANGNAM`), tuyệt đối không hardcode `if (campus === 'HUNGKY')` rải rác trong component.

### 3.8. Design System, Theme, i18n & UI Primitives

- **Design Tokens (`src/index.css`)**:
  - Đầy đủ semantic tokens cho Light và Dark mode: `--background`, `--surface`, `--card`, `--elevated`, `--field`, `--muted`, `--hover`, `--active`, `--border`, `--border-subtle`, `--foreground`, `--fg-secondary`, `--muted-foreground`, `--brand` (`#00794d` light / `#10b981` dark), `--brand-soft`, `--brand-text`, `--destructive`, `--overlay`.
  - Typography: `Plus Jakarta Sans` (body/heading), `Instrument Serif` (display), `JetBrains Mono` (mã lớp, mã phòng, tiết/giờ, SHA-256).
- **UI Primitives (`src/components/ui/`)**:
  - Hiện có: `alert-dialog.tsx`, `button.tsx`, `dialog.tsx`, `dropdown-menu.tsx`, `table.tsx`.
  - **Còn thiếu cho Timetable**: `sheet.tsx` (Drawer/Side Sheet cho detail panel & responsive chat context), `tabs.tsx`, `popover.tsx`, `tooltip.tsx`, `badge.tsx`.
  - **Giải pháp**: Tạo các primitive gọn nhẹ, chuẩn accessibility bằng `@base-ui/react` 1.5.0 (đã cài sẵn) + Tailwind v4 ngay trong `src/components/ui/` ở Phase 2.
- **Đa ngôn ngữ (`src/contexts/LanguageContext.tsx`)**:
  - Ứng dụng hỗ trợ `vi` / `en`; giao diện Timetable ưu tiên tiếng Việt chuẩn học vụ Đại học Phương Đông và có cấu trúc label tách biệt dễ mở rộng i18n.

---

## 4. Kiến trúc tích hợp đề xuất (Target Architecture)

### 4.1. Cấu trúc thư mục Feature Module (`src/features/timetable/`)

Theo quy ước feature-based đang áp dụng thành công cho `src/features/campus-map/`:

```text
src/features/timetable/
├── constants/
│   ├── campus.ts                  # Campus alias registry (HUNGKY ↔ MINH_KHAI, TRUNGKINH, KEANGNAM)
│   ├── timetable-status.ts        # Labels/styles cho EntryType, SessionCategory, DiffStatus, SyncStatus
│   └── suggested-prompts.ts       # Câu hỏi mẫu TKB cho Chat & Context Panel
├── types/
│   ├── timetable.types.ts         # Canonical domain types (TimetableEntry, Lecturer, Metadata, Diff, Source, Sync)
│   ├── timetable-api.types.ts     # Request/Response DTOs, Pagination, Permissions, AI Query contracts
│   └── timetable-chat.types.ts    # 8 Structured Chat Card payloads & Context Panel state
├── services/
│   ├── timetableApi.interface.ts  # ITimetableService contract chung cho Real & Mock
│   ├── timetableApi.ts            # Real HTTP adapter dùng fetchApi (src/api/client.ts)
│   ├── timetableMockApi.ts        # Mock service cho Dev/Demo mode (tách hoàn toàn khỏi UI)
│   └── timetableService.ts        # Factory chọn Real vs Mock theo env flag (chặn Mock ở production)
├── mocks/
│   └── timetable.mock.ts          # Dữ liệu mẫu đại diện HUNGKY/KEANGNAM/TRUNGKINH, Tuần 20, học bù, lớp ghép, nhiều GV, tiết 11–13, lịch thi
├── hooks/
│   ├── useTimetablePermissions.ts # Đọc permissions từ BE (không hardcode role)
│   ├── useTimetableFilters.ts     # Đồng bộ filter với URLSearchParams
│   ├── useTimetableQuery.ts       # Generic fetch + AbortController + 7 UI states
│   └── useTimetableContext.ts     # Quản lý trạng thái Right Context Panel & localStorage panel prefs
├── components/
│   ├── TimetableLayout.tsx        # Shell chung của phân hệ /timetable/* (sub-nav + Demo banner)
│   ├── TimetableHeader.tsx        # Header trang + thông tin tuần + trạng thái đồng bộ
│   ├── TimetableFilters.tsx       # Bộ lọc cơ sở, năm học, học kỳ, tuần, ngày, từ khóa
│   ├── TimetableWeekSelector.tsx  # Chọn tuần học + điều hướng tuần trước/sau
│   ├── TimetableStats.tsx         # KPI cards tổng quan
│   ├── TimetableWeekView.tsx      # Time Grid theo tuần (Thứ 2 → CN, tách ca/tiết từ BE)
│   ├── TimetableListView.tsx      # Chế độ danh sách dễ đọc cho màn hình hẹp / mật độ cao
│   ├── TimetableSessionCard.tsx   # Thẻ một buổi học/ca thi (không cắt tên môn/GV, hỗ trợ lớp ghép)
│   ├── TimetableDetailPanel.tsx   # Side Sheet xem chi tiết buổi học + link bản đồ + metadata nguồn
│   ├── TimetableStateViews.tsx    # Đủ 7 trạng thái: Loading, Empty, Error, NoPermission, NoDataForWeek, DemoBanner
│   ├── ClassTimetableView.tsx
│   ├── LecturerTimetableView.tsx
│   ├── RoomTimetableView.tsx
│   ├── ExamTimetableView.tsx
│   ├── TimetableChangesView.tsx
│   ├── TimetableSourceTable.tsx
│   ├── TimetableSyncHistory.tsx
│   └── TimetableIssueList.tsx
├── chat/
│   ├── TimetableChatCardRenderer.tsx # Dispatcher render 8 Structured Chat Cards
│   ├── TimetableSessionCard.tsx
│   ├── ClassTimetableCard.tsx
│   ├── LecturerTimetableCard.tsx
│   ├── RoomAvailabilityCard.tsx
│   ├── ExamScheduleCard.tsx
│   ├── TimetableChangeCard.tsx
│   ├── TimetableSourceCard.tsx
│   ├── CampusMapCard.tsx          # Adapter kết nối ChatMapCard + Campus Alias
│   ├── TimetableContextPanel.tsx  # Right Panel cho Three-Panel Chat Layout
│   └── ChatLayoutControls.tsx     # Toggle Left/Right Panel, Reset Layout, Fullscreen
└── pages/
    ├── TimetableOverviewPage.tsx  # /timetable
    ├── ClassTimetablePage.tsx     # /timetable/classes
    ├── LecturerTimetablePage.tsx  # /timetable/lecturers
    ├── RoomTimetablePage.tsx      # /timetable/rooms
    ├── ExamTimetablePage.tsx      # /timetable/exams
    ├── TimetableChangesPage.tsx   # /timetable/changes
    ├── TimetableSourcesPage.tsx   # /timetable/sources
    └── TimetableSyncPage.tsx      # /timetable/sync
```

### 4.2. Kiến trúc định tuyến đề xuất (`/timetable/*`)

| Route | Component | Nhóm chức năng | Quyền tối thiểu (từ BE) |
| :--- | :--- | :--- | :--- |
| `/timetable` | `TimetableOverviewPage` | Tổng quan tuần, KPI, lịch nhanh, trạng thái đồng bộ | `can_view_overview` |
| `/timetable/classes` | `ClassTimetablePage` | Tra cứu lịch theo lớp (hỗ trợ lớp ghép `class_codes`) | `can_view_classes` |
| `/timetable/lecturers` | `LecturerTimetablePage` | Tra cứu lịch giảng dạy theo giảng viên | `can_view_lecturers` |
| `/timetable/rooms` | `RoomTimetablePage` | Lịch sử dụng phòng, khung giờ trống, link bản đồ | `can_view_rooms` |
| `/timetable/exams` | `ExamTimetablePage` | Lịch thi độc lập (`entry_type = EXAM`) | `can_view_exams` |
| `/timetable/changes` | `TimetableChangesPage` | So sánh 2 phiên bản (`ADDED / REMOVED / MODIFIED / UNCHANGED`) | `can_view_changes` |
| `/timetable/sources` | `TimetableSourcesPage` | Quản lý tệp nguồn XLS/PDF/ZIP/RAR, SHA-256, cảnh báo | `can_view_sources` |
| `/timetable/sync` | `TimetableSyncPage` | Lịch sử đồng bộ email, trạng thái xử lý, duyệt/từ chối | `can_view_sync_logs` (`can_approve_sync` cho duyệt) |

### 4.3. Kiến trúc Three-Panel Chat Workspace

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ AppShell (ProtectedRoute) + WorkspaceLayoutContext                           │
├──────────────────┬──────────────────────────────────┬────────────────────────┤
│ LEFT PANEL       │ CENTER PANEL (ChatPage)          │ RIGHT PANEL (Optional) │
│ (AppShell Aside) │                                  │                        │
│ - Logo UAI       │ - Slim Workspace Header Bar:     │ Active mode:           │
│ - + Hội thoại    │   [Toggle Left] [Title]          │  A) TimetableContext   │
│ - Lịch sử        │   [Toggle Context] [Fullscreen]  │     Panel              │
│ - Tài liệu       │ - Scrollable Messages:           │     (Class / Room /    │
│ - Thời khóa biểu │   • General AI Markdown          │      Lecturer / Exam / │
│   (lối tắt nhanh │   • WayfindingStepsCard          │      Changes / Source) │
│    Lớp/GV/Phòng/ │   • ChatMapCard                  │  B) FilePreviewPanel   │
│    Thi/Thay đổi) │   • Timetable Structured Cards   │     (PDF/Excel/Docx)   │
│ - Thêm...        │ - ChatQuickActions & Prompts     │                        │
│ - Gần đây        │ - ModifiedPromptInput Dock       │                        │
└──────────────────┴──────────────────────────────────┴────────────────────────┘
```

- **Đảm bảo không phá vỡ Chat hiện tại**:
  - `rightPanelOpen` mặc định `false` khi vào cuộc trò chuyện General AI thông thường → giao diện Chat giữ nguyên 100% độ rộng và trải nghiệm hiện tại.
  - Chỉ khi người dùng nhấn nút **Mở Panel ngữ cảnh**, hoặc bấm **"Xem trong bảng ngữ cảnh"** trên một Timetable Chat Card, hoặc nhận phản hồi có ngữ cảnh TKB thì Right Context Panel mới mở ra (và trên Tablet/Mobile tự động chuyển thành Sheet có backdrop).

---

## 5. Rủi ro kỹ thuật & Điểm cần lưu ý từ Phase 0

1. **Chưa có API Timetable ở Backend**: Toàn bộ endpoint `/api/timetable/*` hiện chưa tồn tại hoặc chưa thống nhất contract cuối cùng. Phải dùng cơ chế env flag (`VITE_TIMETABLE_MODE=mock|api`, mặc định `api` ở production build — **cấm hiển thị mock data trên production**).
2. **Mâu thuẫn chuẩn Response Envelope**: Backend FastAPI hiện tại trả raw JSON / `{ items, total }`, trong khi đặc tả đề xuất `{ success, data, meta }`. Cần chốt 1 chuẩn thống nhất với đội Backend (xem `timetable-backend-requirements.md` §1.2).
3. **Đồng bộ danh sách vai trò & quyền**: `AuthUser.role` hiện chỉ có 3 giá trị (`student | teacher | admin`). Backend cần cung cấp endpoint/payload permissions ánh xạ 5 vai trò trường (`PDlearner`, `PDteacher`, `PDaccountant`, `PDheadleader`, `Admin`).
4. **Dữ liệu sơ đồ phòng bản đồ mới có Tòa A – Cơ sở Minh Khai (`HUNGKY`)**: Khi lịch học thuộc `TRUNGKINH`, `KEANGNAM`, hoặc các tòa chưa chi tiết tại `HUNGKY`, liên kết sang bản đồ phải hiển thị thông báo rõ ràng/fallback an toàn, không dẫn tới lỗi 404 hay trang trống.
5. **Tương thích `src/services/timetable/` cũ**: Không xóa file cũ ở Phase 2–3 để không làm vỡ `ChatQuickActions` và test hiện tại; thực hiện quy hoạch sạch và hợp nhất có kiểm soát ở Phase 4–5.
