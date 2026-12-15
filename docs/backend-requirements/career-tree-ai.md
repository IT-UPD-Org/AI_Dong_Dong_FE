# Backend Technical Requirements — UAI Career Tree (AI-Powered Career Orientation)

**Module:** Định hướng Nghề nghiệp (Career Tree — `/chat/career-universe`)  
**Đối tượng sử dụng:** Sinh viên, Giảng viên / Cố vấn học tập, Quản trị viên (đã đăng nhập)  
**Nguyên tắc cốt lõi:** Progressive AI Generation (Lazy Generation theo từng cấp độ) + Knowledge-First Validation (bắt buộc có Chương trình đào tạo chính thức trong Knowledge Base).  
**Ngày tạo tài liệu:** 2026-12-15

---

## 1. Kiến trúc chung & Chuẩn tích hợp

- **Base prefix:** `/api/career/...` (FastAPI `root_path="/api"`).
- **Xác thực:** `Authorization: Bearer <access_token>` (JWT hiện hành). Mọi dữ liệu phân tích đều gắn chặt với `user_id` lấy từ token — **tuyệt đối không** cho phép người dùng A truy cập `academic_profile_id` hoặc `job_id` của người dùng B (trả `403 Forbidden` hoặc `404 Not Found`).
- **Tái sử dụng hạ tầng hiện có:**
  - `POST /api/files/upload` và `GET /api/files`: lưu trữ bảng điểm và cấp `document_id`.
  - Knowledge Base / Library Documents: nguồn lưu trữ **Chương trình đào tạo (CTĐT)** chính thức của từng Khoa/Ngành.
- **Trạng thái xử lý chuẩn (`AnalysisStatus`):**
  - `pending` — Job đã xếp hàng, chờ worker xử lý.
  - `processing` — AI đang phân tích.
  - `completed` — Đã hoàn tất và có kết quả hợp lệ.
  - `failed` — Xử lý thất bại (trả kèm `error_code` và `error_message`).
  - `knowledge_not_available` — Ngành học chưa có CTĐT chính thức trong Knowledge Base (dừng toàn bộ pipeline).

---

## 2. Quy tắc Knowledge Validation (Bắt buộc)

Trước khi tính tiến độ học tập hoặc sinh bất kỳ tầng nghề nghiệp nào:

1. BE trích xuất thông tin bảng điểm từ `document_id` (hỗ trợ PDF, DOCX, XLSX, XLS, JPG, PNG thông qua OCR/MarkItDown/parser).
2. Xác định `faculty` (Khoa) và `major` (Ngành) từ nội dung bảng điểm (hoặc từ tham số gợi ý `faculty_hint` / `major_hint` do người dùng chọn nếu bảng điểm thiếu tiêu đề).
3. Truy vấn **Knowledge Base** để tìm **CTĐT chính thức** (`curriculum_references` có trạng thái `active`) khớp với `faculty` + `major` (+ khóa học/cohort nếu có).
4. **Nếu KHÔNG tìm thấy CTĐT hợp lệ:**
   - **DỪNG NGAY** toàn bộ quy trình.
   - Trả về HTTP `200 OK` (hoặc `422`) với `status: "knowledge_not_available"` và `error_code: "KNOWLEDGE_NOT_AVAILABLE"`.
   - **Cấm tuyệt đối:** Không dùng kiến thức chung của LLM để tự suy luận danh sách môn học, tổng số tín chỉ hay phần trăm hoàn thành.
   - Các API Level 2 / 3 / 4 nếu nhận `academic_profile_id` có trạng thái `knowledge_not_available` phải lập tức từ chối với `KNOWLEDGE_NOT_AVAILABLE`.

---

## 3. Nguyên tắc Đánh giá Chỉ số (Bắt buộc phân biệt)

| Chỉ số | Định nghĩa | Nguồn tính toán |
| :--- | :--- | :--- |
| **`completion_percentage`** | Tiến độ hoàn thành CTĐT chính thức (0–100%). | Tính **tất định (deterministic)** từ đối chiếu học phần đạt trong bảng điểm với CTĐT chính thức (`completed_credits / total_credits` hoặc `completed_courses / total_courses`). |
| **`fit_score`** | Mức độ phù hợp giữa năng lực hiện tại và yêu cầu nghề nghiệp (0–100%). | AI + rubric chấm điểm có căn cứ từ: các môn liên quan đã đạt & **điểm số từng môn**, kỹ năng đã có, độ phủ học phần cốt lõi. Bắt buộc kèm `reasoning` và `evidence`. |
| **`confidence`** | Độ tin cậy của quá trình trích xuất / đánh giá (0–100% hoặc `0.0–1.0`, thống nhất chuẩn `0–100`). | Phản ánh độ đầy đủ/rõ nét của dữ liệu đầu vào (ví dụ: bảng điểm mờ, thiếu điểm số, mới học năm 1 → confidence thấp). **Không được đánh đồng với `fit_score`.** |

---

## 4. Đặc tả API (Request / Response JSON)

### 4.1. Lấy Academic Profile gần nhất của người dùng

`GET /api/career/academic-profile/latest`

- **Mục đích:** Khôi phục trạng thái Career Tree khi người dùng quay lại `/chat/career-universe` (kèm các tầng đã phân tích trước đó nếu có).
- **Response `200 OK`:**
```json
{
  "profile": {
    "academic_profile_id": "prof_01JXYZ...",
    "user_id": "usr_123",
    "document_id": "doc_987",
    "document_name": "BangDiem_HK1_2026.pdf",
    "status": "completed",
    "faculty": { "id": "cns-tt", "name": "Khoa Công nghệ số – Truyền thông" },
    "major": { "id": "cntt", "name": "Công nghệ thông tin" },
    "curriculum": {
      "curriculum_id": "curr_cntt_k22",
      "curriculum_version": "2022.1",
      "knowledge_source_title": "CTĐT Đại học ngành CNTT - K22"
    },
    "completed_courses": [
      { "code": "IT202", "name": "Cấu trúc Dữ liệu & Giải thuật", "credits": 3, "grade_4": 3.5, "grade_10": 8.2, "letter_grade": "B+", "status": "completed" }
    ],
    "in_progress_courses": [
      { "code": "IT304", "name": "Phát triển Web Backend", "credits": 3, "status": "in_progress" }
    ],
    "failed_courses": [],
    "remaining_courses": [
      { "code": "IT401", "name": "Kiến trúc Hệ thống Phân tán", "credits": 3, "status": "remaining" }
    ],
    "completed_courses_count": 32,
    "total_courses_count": 52,
    "completed_credits": 96,
    "total_credits": 150,
    "completion_percentage": 64.0,
    "gpa": 3.28,
    "extraction_confidence": 94,
    "updated_at": "2026-12-15T14:20:00Z"
  },
  "cached_domains": []
}
```
- Nếu người dùng chưa từng phân tích bảng điểm: trả `{ "profile": null, "cached_domains": [] }`.

---

### 4.2. Level 1 — Phân tích Bảng điểm & Dựng Academic Profile

`POST /api/career/academic-profile/analyze`

- **Request:**
```json
{
  "document_id": "doc_987",
  "faculty_hint": "cns-tt",
  "major_hint": "cntt",
  "force_regenerate": false
}
```
- **Response `200 OK` (Hoàn tất đồng bộ):** Trả đối tượng `AcademicProfileResponse` như mục 4.1 (`status: "completed"`).
- **Response `202 Accepted` (Xử lý bất đồng bộ nếu AI/OCR mất thời gian):**
```json
{
  "status": "processing",
  "job_id": "job_01JXYZ...",
  "academic_profile_id": "prof_01JXYZ...",
  "poll_after_ms": 1500
}
```
- **Response khi thiếu CTĐT trong Knowledge Base (`200 OK` hoặc `422`):**
```json
{
  "status": "knowledge_not_available",
  "error_code": "KNOWLEDGE_NOT_AVAILABLE",
  "faculty": { "id": "kt-qtkd", "name": "Khoa Kinh tế – Quản trị kinh doanh" },
  "major": { "id": "ketoan", "name": "Kế toán" },
  "message": "Hiện tại UAI chưa có dữ liệu Chương trình đào tạo (CTĐT) chính thức của ngành học này trong Kho Tri thức. Vì vậy, AI chưa thể phân tích chính xác tiến độ học tập và mức độ phù hợp nghề nghiệp của bạn. Vui lòng quay lại khi Nhà trường cập nhật dữ liệu CTĐT cho ngành này."
}
```
- **Response khi không trích xuất được bảng điểm (`422 Unprocessable Entity`):**
```json
{
  "status": "failed",
  "error_code": "TRANSCRIPT_EXTRACTION_FAILED",
  "message": "Không thể trích xuất dữ liệu bảng điểm từ tài liệu đã chọn. Vui lòng kiểm tra chất lượng file và thử lại."
}
```

---

### 4.3. Level 2 — Sinh / Phân tích Career Domain (Lazy)

`POST /api/career/tree/domains/generate`

- **Request:**
  - Nếu **không truyền `domain_id`**: trả danh sách các nhóm Domain phù hợp với ngành học của `academic_profile_id` (có thể ở trạng thái `idle` chưa phân tích chi tiết, hoặc chỉ sinh danh mục Domain cấp cao).
  - Nếu **truyền `domain_id`**: AI phân tích chi tiết **đúng Domain đó** dựa trên `academic_profile_id`.
```json
{
  "academic_profile_id": "prof_01JXYZ...",
  "domain_id": "domain-se",
  "force_regenerate": false
}
```
- **Response `200 OK`:**
```json
{
  "status": "completed",
  "academic_profile_id": "prof_01JXYZ...",
  "from_cache": false,
  "version": 1,
  "domains": [
    {
      "domain_id": "domain-se",
      "name": "Software Engineering",
      "vietnamese_name": "Kỹ nghệ Phần mềm",
      "icon": "Code2",
      "description": "Thiết kế, xây dựng, kiểm thử và vận hành hệ thống phần mềm.",
      "status": "completed",
      "fit_score": 78,
      "confidence": 89,
      "reasoning": "Sinh viên đạt điểm tốt ở Cấu trúc Dữ liệu & Giải thuật (3.5/4.0) và OOP (3.7/4.0), đáp ứng nền tảng cốt lõi của Kỹ nghệ Phần mềm.",
      "related_courses": [
        { "code": "IT202", "name": "Cấu trúc Dữ liệu & Giải thuật", "credits": 3, "status": "completed", "grade_4": 3.5 },
        { "code": "IT304", "name": "Phát triển Web Backend", "credits": 3, "status": "in_progress" }
      ],
      "existing_skills": ["Cấu trúc dữ liệu", "Lập trình hướng đối tượng", "SQL cơ bản"],
      "skill_gaps": ["Kiến trúc hệ thống phân tán", "Kiểm thử tự động (CI/CD)"],
      "potential_occupations": [
        { "occupation_id": "occ-backend", "name": "Backend Developer", "vietnamese_name": "Lập trình viên Backend", "status": "idle" },
        { "occupation_id": "occ-frontend", "name": "Frontend Developer", "vietnamese_name": "Lập trình viên Frontend", "status": "idle" }
      ],
      "generated_at": "2026-12-15T14:21:05Z"
    }
  ]
}
```

---

### 4.4. Level 3 — Sinh / Phân tích Occupation (Lazy)

`POST /api/career/tree/occupations/generate`

- **Request:**
```json
{
  "academic_profile_id": "prof_01JXYZ...",
  "domain_id": "domain-se",
  "occupation_id": "occ-backend",
  "force_regenerate": false
}
```
- **Response `200 OK`:**
```json
{
  "status": "completed",
  "academic_profile_id": "prof_01JXYZ...",
  "domain_id": "domain-se",
  "from_cache": false,
  "version": 1,
  "occupations": [
    {
      "occupation_id": "occ-backend",
      "domain_id": "domain-se",
      "name": "Backend Developer",
      "vietnamese_name": "Lập trình viên Backend",
      "description": "Xây dựng API, kiến trúc dịch vụ, cơ sở dữ liệu và bảo mật hệ thống.",
      "status": "completed",
      "fit_score": 82,
      "confidence": 86,
      "reasoning": "Điểm mạnh ở lập trình thuật toán và CSDL; cần bổ sung thực hành REST API và thiết kế hệ thống phân tán.",
      "required_skills": ["RESTful API", "Database Design", "Authentication/RBAC", "Caching"],
      "existing_skills": ["Java/C++ OOP", "SQL cơ bản", "Cấu trúc dữ liệu"],
      "skill_gaps": ["Redis Caching", "Docker & CI/CD", "Hệ thống phân tán"],
      "related_courses": [
        { "code": "IT202", "name": "Cấu trúc Dữ liệu & Giải thuật", "credits": 3, "status": "completed", "grade_4": 3.5 },
        { "code": "IT301", "name": "Hệ Quản trị Cơ sở Dữ liệu", "credits": 4, "status": "remaining" }
      ],
      "suggested_learning_path": [
        { "step": 1, "title": "Hoàn thành IT301 - Hệ Quản trị CSDL", "detail": "Nắm vững thiết kế chuẩn hóa, index và transaction." },
        { "step": 2, "title": "Xây dựng REST API chuẩn hóa", "detail": "Thực hành xác thực JWT, phân quyền và viết integration test." }
      ],
      "potential_specializations": [
        { "specialization_id": "spec-java-backend", "name": "Java Backend Developer", "vietnamese_name": "Lập trình viên Java Backend", "status": "idle" },
        { "specialization_id": "spec-python-backend", "name": "Python Backend Developer", "vietnamese_name": "Lập trình viên Python Backend", "status": "idle" }
      ],
      "generated_at": "2026-12-15T14:22:10Z"
    }
  ]
}
```

---

### 4.5. Level 4 — Sinh / Phân tích Specialization (Lazy)

`POST /api/career/tree/specializations/generate`

- **Request:**
```json
{
  "academic_profile_id": "prof_01JXYZ...",
  "domain_id": "domain-se",
  "occupation_id": "occ-backend",
  "specialization_id": "spec-python-backend",
  "force_regenerate": false
}
```
- **Response `200 OK`:**
```json
{
  "status": "completed",
  "academic_profile_id": "prof_01JXYZ...",
  "domain_id": "domain-se",
  "occupation_id": "occ-backend",
  "from_cache": false,
  "version": 1,
  "specializations": [
    {
      "specialization_id": "spec-python-backend",
      "domain_id": "domain-se",
      "occupation_id": "occ-backend",
      "name": "Python Backend Developer",
      "vietnamese_name": "Lập trình viên Python Backend",
      "description": "Phát triển API hiệu năng cao với FastAPI/Django và tích hợp pipeline AI/LLM.",
      "status": "completed",
      "fit_score": 79,
      "confidence": 84,
      "reasoning": "Phù hợp tốt với nền tảng lập trình hiện có và nhu cầu tích hợp AI.",
      "required_technologies": ["Python 3.12", "FastAPI", "SQLAlchemy", "PostgreSQL", "Redis", "Docker"],
      "required_skills": ["Async I/O", "API Design", "Database Migration", "Background Workers"],
      "skill_gaps": ["Asyncio concurrency", "Celery/RabbitMQ worker queue"],
      "suggested_projects": [
        {
          "title": "Hệ thống API Quản lý Tài liệu & Tìm kiếm Ngữ nghĩa",
          "description": "Xây dựng FastAPI + PostgreSQL + vector search với JWT auth và streaming SSE.",
          "difficulty": "intermediate",
          "tech_stack": ["FastAPI", "PostgreSQL", "Redis", "Docker"]
        }
      ],
      "learning_roadmap": [
        { "phase": "Giai đoạn 1 (1–2 tháng)", "focus": "FastAPI, Pydantic v2, SQLAlchemy Async & Alembic" },
        { "phase": "Giai đoạn 2 (2–3 tháng)", "focus": "Testing (pytest), Redis caching, Docker Compose & triển khai" }
      ],
      "recommended_resources": [
        { "title": "FastAPI Official Documentation", "type": "docs", "note": "Tập trung phần Async, Dependency Injection và Security" },
        { "title": "Giáo trình Hệ Quản trị CSDL - UPD", "type": "curriculum", "note": "Ôn tập transaction và tối ưu truy vấn" }
      ],
      "generated_at": "2026-12-15T14:23:00Z"
    }
  ]
}
```

---

### 4.6. Theo dõi Async Job (Polling / SSE)

`GET /api/career/jobs/{job_id}`

- **Response `200 OK`:**
```json
{
  "job_id": "job_01JXYZ...",
  "job_type": "academic_profile | domain | occupation | specialization",
  "status": "pending | processing | completed | failed | knowledge_not_available",
  "progress_percent": 65,
  "stage_message": "Đang đối chiếu bảng điểm với CTĐT chính thức...",
  "result": { "...": "Payload tương ứng của endpoint gọi gốc khi completed" },
  "error_code": null,
  "error_message": null,
  "updated_at": "2026-12-15T14:20:30Z"
}
```
*(Tùy chọn mở rộng: `GET /api/career/jobs/{job_id}/stream` dùng SSE giống `/api/files/upload`.)*

---

## 5. Đề xuất Database Schema

```sql
-- 1. Tham chiếu CTĐT chính thức trong Knowledge Base
CREATE TABLE curriculum_references (
  id              VARCHAR(64) PRIMARY KEY,
  faculty_id      VARCHAR(64) NOT NULL,
  faculty_name    VARCHAR(255) NOT NULL,
  major_id        VARCHAR(64) NOT NULL,
  major_name      VARCHAR(255) NOT NULL,
  version         VARCHAR(32) NOT NULL,
  knowledge_doc_id VARCHAR(64) NOT NULL,
  total_courses   INT NOT NULL,
  total_credits   INT NOT NULL,
  courses_json    JSONB NOT NULL, -- Danh sách học phần chuẩn của CTĐT
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_curr_faculty_major ON curriculum_references (faculty_id, major_id, is_active);

-- 2. Hồ sơ học tập đã phân tích của từng sinh viên
CREATE TABLE academic_profiles (
  id                    VARCHAR(64) PRIMARY KEY,
  user_id               VARCHAR(64) NOT NULL,
  document_id           VARCHAR(64) NOT NULL,
  document_name         VARCHAR(255),
  faculty_id            VARCHAR(64),
  faculty_name          VARCHAR(255),
  major_id              VARCHAR(64),
  major_name            VARCHAR(255),
  curriculum_id         VARCHAR(64) REFERENCES curriculum_references(id),
  curriculum_version    VARCHAR(32),
  completed_courses_cnt INT NOT NULL DEFAULT 0,
  total_courses_cnt     INT NOT NULL DEFAULT 0,
  completed_credits     INT NOT NULL DEFAULT 0,
  total_credits         INT NOT NULL DEFAULT 0,
  completion_percentage NUMERIC(5,2) NOT NULL DEFAULT 0,
  gpa                   NUMERIC(3,2),
  extraction_confidence NUMERIC(5,2),
  status                VARCHAR(32) NOT NULL, -- pending|processing|completed|failed|knowledge_not_available
  error_code            VARCHAR(64),
  error_message         TEXT,
  profile_hash          VARCHAR(64) NOT NULL, -- SHA-256 của document_id + curriculum_version để cache/invalidate
  version               INT NOT NULL DEFAULT 1,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_profiles_user_updated ON academic_profiles (user_id, updated_at DESC);

-- 3. Chi tiết từng môn học trong hồ sơ học tập
CREATE TABLE academic_course_records (
  id                  BIGSERIAL PRIMARY KEY,
  academic_profile_id VARCHAR(64) NOT NULL REFERENCES academic_profiles(id) ON DELETE CASCADE,
  course_code         VARCHAR(32) NOT NULL,
  course_name         VARCHAR(255) NOT NULL,
  credits             INT NOT NULL,
  status              VARCHAR(24) NOT NULL, -- completed|in_progress|failed|remaining
  grade_4             NUMERIC(3,2),
  grade_10            NUMERIC(4,2),
  letter_grade        VARCHAR(8),
  semester            VARCHAR(32)
);
CREATE INDEX idx_course_records_profile ON academic_course_records (academic_profile_id, status);

-- 4–6. Danh mục chuẩn Career Domains, Occupations, Specializations (có thể quản trị theo Ngành)
CREATE TABLE career_domains (
  id              VARCHAR(64) PRIMARY KEY,
  major_id        VARCHAR(64) NOT NULL,
  name            VARCHAR(255) NOT NULL,
  vietnamese_name VARCHAR(255) NOT NULL,
  icon            VARCHAR(64),
  description     TEXT,
  sort_order      INT NOT NULL DEFAULT 0
);

CREATE TABLE career_occupations (
  id              VARCHAR(64) PRIMARY KEY,
  domain_id       VARCHAR(64) NOT NULL REFERENCES career_domains(id) ON DELETE CASCADE,
  name            VARCHAR(255) NOT NULL,
  vietnamese_name VARCHAR(255) NOT NULL,
  description     TEXT,
  sort_order      INT NOT NULL DEFAULT 0
);

CREATE TABLE career_specializations (
  id              VARCHAR(64) PRIMARY KEY,
  occupation_id   VARCHAR(64) NOT NULL REFERENCES career_occupations(id) ON DELETE CASCADE,
  name            VARCHAR(255) NOT NULL,
  vietnamese_name VARCHAR(255) NOT NULL,
  description     TEXT,
  sort_order      INT NOT NULL DEFAULT 0
);

-- 7. Kết quả phân tích AI theo từng cấp độ (Cache + Versioning + User isolation)
CREATE TABLE career_analysis_results (
  id                  VARCHAR(64) PRIMARY KEY,
  user_id             VARCHAR(64) NOT NULL,
  academic_profile_id VARCHAR(64) NOT NULL REFERENCES academic_profiles(id) ON DELETE CASCADE,
  level               VARCHAR(24) NOT NULL, -- domain|occupation|specialization
  target_id           VARCHAR(64) NOT NULL, -- domain_id / occupation_id / specialization_id
  parent_id           VARCHAR(64),
  profile_hash        VARCHAR(64) NOT NULL,
  version             INT NOT NULL DEFAULT 1,
  fit_score           NUMERIC(5,2) NOT NULL,
  confidence          NUMERIC(5,2) NOT NULL,
  payload_json        JSONB NOT NULL,       -- reasoning, skills, skill_gaps, projects, roadmap...
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, academic_profile_id, level, target_id, version)
);
CREATE INDEX idx_analysis_lookup ON career_analysis_results (user_id, academic_profile_id, level, target_id);

-- 8. Hàng đợi AI Generation Jobs
CREATE TABLE career_ai_jobs (
  id                  VARCHAR(64) PRIMARY KEY,
  user_id             VARCHAR(64) NOT NULL,
  academic_profile_id VARCHAR(64),
  job_type            VARCHAR(24) NOT NULL, -- academic_profile|domain|occupation|specialization
  target_id           VARCHAR(64),
  status              VARCHAR(32) NOT NULL, -- pending|processing|completed|failed|knowledge_not_available
  progress_percent    INT NOT NULL DEFAULT 0,
  stage_message       TEXT,
  result_json         JSONB,
  error_code          VARCHAR(64),
  error_message       TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_career_jobs_user ON career_ai_jobs (user_id, created_at DESC);
```

---

## 6. Cơ chế Cache, Versioning & Đồng bộ Dữ liệu

1. **Cache key:** `(user_id, academic_profile_id, level, target_id, profile_hash)`.
2. **Tái sử dụng:** Khi FE gọi `/generate` với `force_regenerate: false` (mặc định), nếu có bản ghi `completed` khớp `profile_hash`, BE trả ngay `from_cache: true` mà không gọi LLM.
3. **Regenerate:** Khi người dùng yêu cầu phân tích lại (`force_regenerate: true`), BE tăng `version = max(version) + 1` và lưu bản mới.
4. **Invalidation:** Khi người dùng upload bảng điểm mới hoặc CTĐT cập nhật `curriculum_version`, `academic_profile_id` / `profile_hash` thay đổi → các tầng L2/L3/L4 cũ không bị dùng nhầm cho hồ sơ mới.

---

## 7. Danh mục Mã lỗi chuẩn

| `error_code` | HTTP | Mô tả & Hành vi FE mong đợi |
| :--- | :--- | :--- |
| `KNOWLEDGE_NOT_AVAILABLE` | `200` / `422` | Ngành học chưa có CTĐT trong Knowledge Base. FE hiển thị thông báo chuẩn và **khóa toàn bộ tầng L2–L4**. |
| `TRANSCRIPT_EXTRACTION_FAILED` | `422` | Không đọc/trích xuất được dữ liệu bảng điểm (file hỏng, ảnh mờ, sai định dạng). FE báo lỗi và cho chọn/upload lại. |
| `DOCUMENT_NOT_FOUND` | `404` | `document_id` không tồn tại hoặc không thuộc quyền sở hữu của `user_id`. |
| `PROFILE_NOT_FOUND` | `404` | `academic_profile_id` không tồn tại hoặc không thuộc `user_id`. |
| `AI_GENERATION_FAILED` | `500` / `502` | Lỗi gọi model LLM / parse structured output. FE đánh dấu **chỉ node đó** ở trạng thái `error` kèm nút Retry. |
| `AI_TIMEOUT` | `504` | Quá thời gian xử lý. FE hiển thị nút Retry cho node bị timeout. |
| `RATE_LIMITED` | `429` | Vượt giới hạn gọi AI. FE hiển thị thông báo chờ và cho phép thử lại. |
