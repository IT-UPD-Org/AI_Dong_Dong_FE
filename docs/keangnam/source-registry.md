# Keangnam Level 04 Digital Twin — Source & Evidence Registry

- **Project**: UAI Smart Campus Map – Keangnam Indoor Digital Twin (Wave 0 / Gate G0)
- **Institution**: University of Phuong Dong (`UPD` / Trường Đại học Phương Đông)
- **Campus**: Keangnam Interdisciplinary Campus (*Cơ sở liên ngành Keangnam* / *Địa điểm đào tạo Keangnam* / `CS3`)
- **Building & Floor**: Keangnam Hanoi Landmark Tower (Keangnam Landmark 72), Plot E6, Yen Hoa Ward, Hanoi, Vietnam — **Level 04**
- **Proposed Canonical Identifiers**: `campusId: "keangnam"`, `floorId: "keangnam-floor-04"` (bridged to timetable registry `CanonicalCampusCode: "KEANGNAM"`)
- **Verification Date**: `2026-12-15`
- **Base Repository Commit**: `8c43e208d99e92bb14038c3d1f1e8fe6ecd80111`

---

## 1. Evidence Priority Hierarchy & Anti-Fabrication Governance

All spatial, architectural, naming, and operational claims in the Keangnam Level 04 Digital Twin strictly follow the five-tier precedence order below. Higher-tier evidence overrides lower-tier interpretations whenever a discrepancy arises; absent evidence must remain `null` or `unverified` rather than interpolated.

| Priority Tier | Evidence Category | Status in Wave 0 (Gate G0) | Permitted Schema `verificationStatus` |
| :--- | :--- | :--- | :--- |
| **Tier 1** | Official architectural CAD / BIM / as-built engineering plan of matching scope and date | **Not available** (faint underlying CAD lines/ticks are rasterized inside `SRC-01`, but no native vector CAD/PDF or scale legend exists) | `confirmed` *(none present at Tier 1)* |
| **Tier 2** | User-provided official UPD Floor Map photograph (`SRC-01`) | **Available & SHA-256 verified** (`1024×640` px JPEG, proportional 1.60:1 to `1108×693`) | `image-derived` (elevated to `confirmed` when cross-verified by Tier 4) |
| **Tier 3** | Cross-referenced real on-site interior/corridor photographs | **Limited to `SRC-01` physical poster context** (no separate room-interior photo set supplied in Wave 0) | `confirmed` / `image-derived` |
| **Tier 4** | Verified official public records (`phuongdong.edu.vn`, `elib.phuongdong.edu.vn`, `cdt.phuongdong.edu.vn`, `asiacall.info`, `landmark72.com`) | **Available & audited** via passive read-only HTTP checks and grounded web search index | `confirmed` (when corroborating Tier 2 spatial entities) |
| **Tier 5** | Topological or architectural convention inference (e.g., standard high-rise MEP shaft acronyms `PS`/`EPS`/`TPS`) | **Restricted to explicit uncertainty documentation** | `unverified` *(never promoted to confirmed fact)* |

### Verification Policy Notes
1. **Zero Gate-Bypass Guarantee**: External URLs were checked solely via passive, standard read-only HTTP `GET` requests and grounded web search (`search_web`). No CAPTCHAs, anti-bot challenges, rate-limit workarounds, or origin bypasses were attempted. Where a live server timed out (`SRC-06`) or returned an upstream `HTTP 500` error (`SRC-05`), that exact HTTP outcome is recorded alongside the indexed public search record.
2. **Dual-Confirmation Rule**: A room or POI receives `verificationStatus: "confirmed"` only when its code/function on `SRC-01` (Tier 2) is independently corroborated by at least one Tier 4 official institutional or conference record (`SRC-02`..`SRC-07`). Entities attested solely by `SRC-01` carry `verificationStatus: "image-derived"`. Unlabeled gray blocks, building cores, and ambiguous technical marks carry `verificationStatus: "unverified"`.

---

## 2. Master Source Summary Table

| Source ID | Title / Resource Description | Path or Canonical URL | Tier | Verification Date & Checksum / Metadata | Direct Access Result | Primary Substantiated Scope |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`SRC-01`** | Physical UPD-branded Floor Map poster (*"GETTING AROUND – Floor Map – AsiaCALL 2026"*) | Local uploaded image (`media_1797361184840_d45daac1.jpg` in conversation upload store; copied in Wave 0 geometry artifacts as `artifacts/keangnam/original-reference.png`) | **Tier 2** | Verified `2026-12-15`; JPEG `1024×640` px (`284,450` bytes; 1.60:1 aspect ratio matching `1108×693`); sRGB ICC; SHA-256: `C7B1751741F589E8933A8C9873EAF938AC41FB31F4C80E5E41B1C3C1DF6F988B` | **Verified Local Binary** (`read_file` + Python `PIL` 3×/5× zoom crops) | Floor plate geometry, 5 zones (`A`–`E`), all **59 room codes**, **9 labeled POIs**, building cores, escalators, doorways, UPD jade-green branding, and AsiaCALL 2026 visual overlay |
| **`SRC-02`** | UPD Electronic Library announcement (*"Future Fest Hub"*, `id=48`) & official 3-campus library footer | `https://elib.phuongdong.edu.vn/NDetail.aspx?id=48` | **Tier 4** | Published `2026-04-17` (event `2026-04-24..25`); verified `2026-12-15` | **HTTP 200 OK** (Direct passive `GET` + `search_web`) | Confirms UPD Campus 3 official address (`Cơ sở 3: Keangnam Landmark 72, E6, Phường Yên Hoà, Tp Hà Nội`), Level 4 training space (`Tầng 4, Tòa E6, Keangnam Landmark Tower 72`), and UPD Library presence |
| **`SRC-03`** | Official AsiaCALL 2026 Conference Archive & Full Program Schedule | `https://asiacall.info/asiacall2026/` | **Tier 4** | Archive dated `2026-11-17` (event held `2026-11-14..15`); verified `2026-12-15` | **HTTP 200 OK** (Direct passive `GET` + `search_web`) | Confirms UPD host venue at Keangnam Landmark 72 (`Lo E, Khu Do Thi Moi, Ward Yen Hoa, Hanoi`), Plenary room `A05-1&A05-2`, Parallel rooms `A02, A03, A04, A05-1&A05-2, A06, A07, A08, A11`, and morning `Check-in` window |
| **`SRC-04`** | AsiaCALL Official Accommodation & Venue Travel Page | `https://asiacall.info/accommodation/` | **Tier 4** | Verified `2026-12-15` | **HTTP 200 OK — Rolled Over to 2027** on live URL; 2026 state corroborated via `search_web` | Live URL now displays AsiaCALL 2027 (HaUI, 23–24 Oct 2027); indexed search archive confirms 2026 travel guidance for Keangnam Landmark 72 (Phạm Hùng / Mễ Trì / Cầu Giấy / Yên Hòa corridor) |
| **`SRC-05`** | UPD Academic Affairs (`Phòng Đào tạo`) Workshop Report on Exam Matrix Design (`id=14023`) | `https://cdt.phuongdong.edu.vn/Phong-Dao-tao/Truong-Dai-hoc-Phuong-Dong-tap-huan-Xay-dung-ma-tran-de-thi-kiem-tra-21102026-14023.html` | **Tier 4** | Slug date `2026-10-21` (workshop held `2026-10-10`); verified `2026-12-15` | **Direct GET: HTTP 500 Internal Server Error**; verified via grounded `search_web` cache | Confirms **`Hội trường A05, Keangnam Landmark 72`** as an active permanent UPD institutional hall used for university-wide faculty training prior to AsiaCALL 2026 |
| **`SRC-06`** | Keangnam Hanoi Landmark Tower Official Portal & Building Reference Corpus | `https://landmark72.com/` *(corroborated via `search_web` grounding on `landmark72.com` & public building specifications)* | **Tier 4** | Verified `2026-12-15` | **Direct GET: Connection Timeout (`8s`)**; verified via grounded `search_web` index | Confirms mixed-use complex at Plot E6, Phạm Hùng Road, Cầu Giấy New Urban Area, Hanoi, comprising a 72-story main tower connected to a multi-story commercial podium (`4F Podium`) and `4MF` mezzanine parking structure |
| **`SRC-07`** | UPD Official Main Portal Homepage & Campus Directory Footer | `https://phuongdong.edu.vn/` | **Tier 4** | Copyright `2026`; verified `2026-12-15` | **HTTP 200 OK** (Direct passive `GET` + `search_web`) | Confirms official English/Vietnamese designation **`Địa điểm đào tạo Keangnam: Level 4, Plot E6, Landmark Tower, Yen Hoa Ward, Hanoi City`** and UPD's 6 interdisciplinary faculties |
| **`SRC-08`** | UAI Smart Campus Map Existing Codebase & Theme Baseline | Repository commit `8c43e208d99e92bb14038c3d1f1e8fe6ecd80111` (`src/index.css`, `docs/UPD_REDESIGN.md`, `docs/THEME_REFACTOR.md`, `src/features/campus-map/**`, `src/features/timetable/constants/campus.ts`) | **Internal Baseline** | Audited `2026-12-15` (read-only) | **Verified Local Git Tree** | Defines UPD "Color of Jade" tokens (`#04714a`, `#00a86b`), `Campus` JSON contract (`schema_version: 1`), `RoomType` palette, and existing timetable registry entry `KEANGNAM` (`CS3`) |

---

## 3. Detailed Source Audit & Substantiated Facts

### `SRC-01` — Primary Floor Map Poster Photograph (Tier 2)
- **Local Source Path**: `C:/Users/Admin/.gemini/antigravity/brain/afabbe48-90f7-4746-8abd-6c39f11bc28b/.user_uploaded/media_1797361184840_d45daac1.jpg`
- **Binary Integrity**:
  - Format: `JPEG` (`JFIF 1.1`, `RGB`, Google Inc. 2016 sRGB ICC profile)
  - File Size: `284,450` bytes
  - Pixel Dimensions: `1024 × 640` px (exact `1.6000:1` aspect ratio, proportional to `1108 × 693`)
  - SHA-256: `C7B1751741F589E8933A8C9873EAF938AC41FB31F4C80E5E41B1C3C1DF6F988B`
- **Physical Context**: Front-facing photograph of a printed white foamboard wayfinding sign resting on a wooden easel ledge (visible at bottom center) with a top mounting clip against a dark emerald-green backdrop. Mild camera perspective/keystone tilt is present and addressed via planar homography by Agent 02 (`geometry`).
- **Substantiated Facts**:
  1. **Official Branding**: Top-left displays the official 4-pointed UPD jade emblem, serif `UPD` display wordmark, and subtitle `University of Phuong Dong`. Top-right reads `GETTING AROUND / Floor Map / AsiaCALL 2026`.
  2. **59 Legible Room Codes**:
     - Zone A (`12`): `A01`, `A02`, `A03`, `A04`, `A05-1`, `A05-2`, `A06`, `A07`, `A08`, `A09`, `A10`, `A11` (placed bottom-left of Zone A sector above `B12A`, non-sequential).
     - Zone B (`13`): `B01`, `B02`, `B03`, `B04`, `B05`, `B06`, `B07`, `B08`, `B09`, `B10` (below `Open space`, right of `E01`), `B11`, `B12`, `B12A` (offset right of `B12`, below `A11`).
     - Zone C (`16`): `C01`, `C02`, `C03`, `C04`, `C05`, `C06`, `C08`, `C10`, `C12`, `C14`, `C16`, `C18`, `C20`, `C22`, `C24`, `C26` (odd codes `C07..C25` absent by architectural layout).
     - Zone D (`10`, reverse left-to-right): `D10` (standalone west block), gap, `D09`, `D08`, `D07`, `D06`, gap, `D05`, `D04`, `D03`, `D02`, `D01`.
     - Zone E (`8`, reverse left-to-right): `E08`, `E07`, `E06`, technical shaft cluster, `E05`, `E04`, `E03`, `E02`, `E01` (`Library`).
  3. **9 Callout POIs & Functional Labels**: `Elevator` (near `C05`), `Check-in` (dark callout card pointing to orange corridor zone near `C20`), `Restrooms` (Zone C north), `Canteen (Tea-break/Luncheon Area)` (east of `C01`), `Restrooms` (top callout with two leader lines into Upper A–B Core), `Entrance from 4MF car park` (dashed ingress arrow between `A05-2` and `A06`), `Multimedia Lab` (burgundy text in west Zone C), `Open space` (blue strip below `B09`), and `Library` (callout pointing into blue room `E01`).
  4. **Event Session Callout Cards**:
     - Dark card 1: `Plenary session / Meeting rooms / A05-1 & A05-2` (leader line to terracotta pair `A05-1` / `A05-2`).
     - Dark card 2: `Parallel sessions / Meeting rooms / A02 · A03 · A04 / A05-1 & A05-2 / A06 · A07 · A08 / A11` (leader line to sage-green room `A07` showing concentric curved seating arcs).
  5. **Structural & MEP Graphics**: Three dark-walled high-rise cores between Zones B and A (containing elevator banks, `PS`/`EPS`/`TPS` shafts, and small internal Vietnamese CAD text legible at 5× zoom as `SẢNH THANG MÁY` in the upper-left and lower-right core lobbies), two escalator/moving-walkway cores (horizontal in Zone C, vertical between Zones C/D and B), five unlabeled medium-gray blocks, and doorway swing ticks.
  6. **Confirmed Omissions**: No metric scale bar, no room area (`m²`) table, no room capacity counts, no North arrow, no wheelchair/accessibility symbols, and sub-legible (~3–4 px) underlying CAD dimension numbers.

---

### `SRC-02` — UPD Electronic Library Portal (`elib.phuongdong.edu.vn`, Tier 4)
- **URL**: `https://elib.phuongdong.edu.vn/NDetail.aspx?id=48`
- **Access Status**: `HTTP 200 OK` on `2026-12-15` (no authentication wall on public notice `id=48`).
- **Article Metadata**: Title *"FUTURE FEST HUB - BỨC TRANH NGHỀ NGHIỆP GIÚP BẠN NHÌN RÕ CON ĐƯỜNG TRƯỚC KHI LỰA CHỌN"*, dated `17/04/2026`.
- **Substantiated Facts**:
  1. Explicitly identifies the venue as **`Tầng 4, Tòa E6, Keangnam Landmark Tower 72 (Không gian đào tạo mới của UPD)`** (operating at least from April 2026).
  2. Global library footer enumerates UPD's three official library/campus branches:
     - `Cơ sở 1: 171 Đường Trung Kính, Phường Yên Hòa, Tp Hà Nội.`
     - `Cơ sở 2: 228 Đường Minh Khai, Phường Tương Mai, Tp Hà Nội.`
     - `Cơ sở 3: Keangnam Landmark 72, E6, Phường Yên Hoà, Tp Hà Nội.`
  3. Corroborates `E01` (`Library` on `SRC-01`) as UPD's permanent Campus 3 library facility (`verificationStatus: "confirmed"`).
  4. Portal header states general UPD Library hours (`Thứ Hai đến Thứ Sáu, 7:30 đến 17:00`), though branch-specific hours for `E01` at Keangnam are not separately itemized.

---

### `SRC-03` — AsiaCALL 2026 Conference Official Page & Program (`asiacall.info/asiacall2026/`, Tier 4)
- **URL**: `https://asiacall.info/asiacall2026/`
- **Access Status**: `HTTP 200 OK` on `2026-12-15`.
- **Substantiated Facts**:
  1. Confirms the **23rd AsiaCALL International Conference (AsiaCALL 2026)**, theme *"AI for Language Assessment and Academic Integrity"*, took place **14–15 November 2026** in hybrid mode, hosted in person by **University of Phuong Dong (UPD)** at **Keangnam Landmark Tower 72, Lo E, Khu Do Thi Moi, Ward Yen Hoa, Hanoi, Vietnam**.
  2. Program schedule explicitly names **`Room A05-1&A05-2`** for the Opening Ceremony, Keynotes, Featured Talks, and Parallel Session 4.
  3. Program schedule explicitly names **`Room A02`**, **`Room A03`**, **`Room A04`**, **`Room A05-1&A05-2`**, **`Room A06`**, **`Room A07`**, **`Room A08`**, and **`Room A11`** across parallel session tracks (`18 Parallel Slots / 108 Sessions`), matching the exact list printed on the `SRC-01` poster.
  4. Confirms morning `Check-in` (`07:30–08:05 Registration / Check-in`), proving that the `Check-in` callout and orange corridor zone on `SRC-01`, along with Plenary/Parallel color fills and Tea-break/Luncheon labels, represent **temporary event overlay metadata** for the 14–15 November 2026 conference.
  5. Note on minor schedule string inconsistency: one afternoon tea-break entry in the web HTML text reads `"Room A4.8"` (and shorthand `"Room A4"`), whereas `SRC-01` places tea-break/luncheon at `Canteen`. Following the priority hierarchy, Tier 2 (`SRC-01`) governs spatial layout and `Room A4.8` is not imported as a room code.

---

### `SRC-04` — AsiaCALL Accommodation Page (`asiacall.info/accommodation/`, Tier 4)
- **URL**: `https://asiacall.info/accommodation/`
- **Access Status**: `HTTP 200 OK` on `2026-12-15`, **content rolled over to AsiaCALL 2027**.
- **Substantiated Facts & Honest Rollover Note**:
  1. Live inspection on `2026-12-15` shows the shared `/accommodation/` slug has already been updated for the **24th AsiaCALL International Conference (23–24 October 2027 at Hanoi University of Industry — HaUI, Bac Tu Liem, Hanoi)**.
  2. Grounded web search records from the 2026 cycle confirm this page previously provided hotel/travel proximity guidance around Keangnam Landmark 72 (Phạm Hùng, Mễ Trì, Cầu Giấy, Mỹ Đình). No floor-level room geometry is derived from `SRC-04`.

---

### `SRC-05` — UPD Academic Affairs Training Report (`cdt.phuongdong.edu.vn`, Tier 4)
- **URL**: `https://cdt.phuongdong.edu.vn/Phong-Dao-tao/Truong-Dai-hoc-Phuong-Dong-tap-huan-Xay-dung-ma-tran-de-thi-kiem-tra-21102026-14023.html`
- **Access Status**: Direct passive `GET` on `2026-12-15` returned **`HTTP 500 Internal Server Error`** from the origin ASP.NET/CMS server (no retry flood or workaround attempted). Verified via grounded `search_web` index of `phuongdong.edu.vn`.
- **Substantiated Facts**:
  1. Documents the university-wide faculty training workshop *"Xây dựng ma trận đề thi kiểm tra, đánh giá kết thúc học phần"* chaired by UPD Academic Affairs (`Phòng Đào tạo`) with Rector Assoc. Prof. Dr. Nguyễn Hữu Cương on the morning of **`10/10/2026`**.
  2. Explicitly names the venue **`Hội trường A05, Keangnam Landmark 72`**.
  3. Proves that `A05` (`Hội trường A05` / `Hall A05`) is a permanent UPD institutional designation for the combined/paired hall complex `A05-1` and `A05-2`, justifying a permanent logical search alias `A05` / `Hội trường A05` while keeping `A05-1` and `A05-2` as distinct physical polygons.

---

### `SRC-06` — Keangnam Landmark 72 Complex Reference (`landmark72.com` & Public Building Corpus, Tier 4)
- **URL**: `https://landmark72.com/`
- **Access Status**: Direct passive `GET` on `2026-12-15` experienced a **connection timeout (`8s`)**; corroborated passively via grounded `search_web` results indexing `landmark72.com` and public architectural summaries.
- **Substantiated Facts**:
  1. Confirms Keangnam Hanoi Landmark Tower sits on **Plot E6 (Lô E6), Phạm Hùng Road / Cầu Giấy New Urban Area, Hanoi**, consisting of the 72-story mixed-use main tower linked to an orthogonal multi-story commercial podium (`4F Podium`) and multi-level mezzanine/basement parking (`4MF`).
  2. Explains why Level 04 exhibits two distinct structural morphologies: an orthogonal commercial podium grid on the west/center (Zones `C`, `D`, `E` with retail-style escalator wells) joined seamlessly to the chamfered, core-wrapped high-rise tower floor plate on the east (Zones `B` and `A` with three heavy elevator/MEP cores and direct `4MF` car park bridge entry).
  3. Reinforces the boundary constraint: Landmark 72 is a multi-tenant mega-complex; UPD occupies the mapped Level 04 interdisciplinary campus boundary, **not** necessarily unmapped external zones or upper-tower elevator banks passing through the A–B cores.

---

### `SRC-07` — UPD Main Website Portal (`phuongdong.edu.vn`, Tier 4)
- **URL**: `https://phuongdong.edu.vn/`
- **Access Status**: `HTTP 200 OK` on `2026-12-15`.
- **Substantiated Facts**:
  1. Official site footer lists UPD's three training locations verbatim:
     - `Cơ sở Trung Kính (Cơ sở chính): Số 171 Phố Trung Kính, Phường Yên Hòa, Thành phố Hà Nội`
     - `Cơ sở Minh Khai: Số 4/228 Phố Minh Khai, Phường Tương Mai, Thành phố Hà Nội`
     - `Địa điểm đào tạo Keangnam: Level 4, Plot E6, Landmark Tower, Yen Hoa Ward, Hanoi City`
  2. Confirms post-2025 Hanoi ward-reorganization administrative naming (**`Phường Yên Hòa, Thành phố Hà Nội`** / `Yen Hoa Ward, Hanoi City`), clarifying why older internal timetable constants (`SRC-08`) still reference `"Khu vực Keangnam, Nam Từ Liêm, Hà Nội"`.
  3. Lists UPD's six faculties served by its interdisciplinary infrastructure: *Công nghệ số - Truyền thông*, *Kiến trúc - Công trình*, *Kinh tế - Quản trị Kinh doanh*, *Ngoại ngữ*, *Công nghệ - Kĩ thuật*, and *Ngôn ngữ & Văn hoá Hàn Quốc*.

---

### `SRC-08` — Existing UAI Smart Campus Map Repository Baseline (Internal Baseline)
- **Repository State**: Commit `8c43e208d99e92bb14038c3d1f1e8fe6ecd80111` (inspected read-only on `swarm/cs3-research`).
- **Inspected Files**:
  - `src/index.css`, `docs/UPD_REDESIGN.md`, `docs/THEME_REFACTOR.md`
  - `src/features/campus-map/types/campus.ts`, `src/features/campus-map/data/index.ts`, `src/features/campus-map/data/minh-khai.campus.json`
  - `src/features/campus-map/config/campusCapabilities.ts`, `src/features/campus-map/campus-map.css`
  - `src/features/timetable/constants/campus.ts`
- **Substantiated Integration Contracts**:
  1. **Brand & Theme Tokens**: UAI uses the **"UPD Color of Jade"** palette (`--brand: #04714a`, `--brand-bright: #00a86b`, `--brand-soft: #dcebd0`, light `--background: #f5f7ec`, dark `--background: #121311`) with `LC Possible Sans` body typography and `Roslindale Cyrillic` display headings.
  2. **Campus Registry Bridge**: `TIMETABLE_CAMPUS_REGISTRY.KEANGNAM` already defines `code: "KEANGNAM"`, `mapCode: "KEANGNAM"`, `displayName: "Cơ sở Keangnam"`, `shortName: "Keangnam"`, and `aliases: ["KEANGNAM", "KEANG_NAM", "CS3", "Keangnam"]`, whereas `campusCapabilities.ts` currently only enables `MINH_KHAI` (`TRUNG_KINH` false, `KEANGNAM` not yet added).
  3. **Map Schema Baseline**: Existing `Campus` JSON (`schema_version: 1`) uses relative local 2D polygon coordinates (`Vec2[]`, non-GPS) with explicit `disclaimer`, `rooms[]`, and `unmapped_areas[]` hatching (`url(#hatch)`), providing a proven pattern for honest representation of unverified blocks on Keangnam Level 04.
