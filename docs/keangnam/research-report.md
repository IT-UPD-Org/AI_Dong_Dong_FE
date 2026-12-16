# UAI Smart Campus Map — Keangnam Indoor Digital Twin (Level 04) Research Report

- **Deliverable**: Wave 0 / Gate G0 Domain, Architectural & UX Research Synthesis
- **Author**: Agent 01 (`research`)
- **Date**: `2026-12-15`
- **Target Campus**: University of Phuong Dong (`UPD` / Trường Đại học Phương Đông) — **Keangnam Interdisciplinary Campus** (*Cơ sở liên ngành Keangnam* / *Địa điểm đào tạo Keangnam* / `CS3`)
- **Physical Venue**: Level 04 (`Tầng 4`), Keangnam Hanoi Landmark Tower (Keangnam Landmark 72), Plot E6 (`Lô E6`), Yen Hoa Ward (`Phường Yên Hòa`), Hanoi, Vietnam
- **Proposed Canonical Identifiers**: `campusId: "keangnam"`, `floorId: "keangnam-floor-04"`
- **Companion Registries**:
  - `./source-registry.md` (`SRC-01` through `SRC-08`)
  - `./room-inventory.md` (`59` coded rooms, `1` logical group `A05`, `9` POIs, `14` non-coded structural/unmapped blocks)
  - `./uncertainties.md` (`UNC-01` through `UNC-18`)

---

## 1. Executive Summary & Institutional Context

Beginning in 2026, the **University of Phuong Dong (UPD)** established its modern third training location—officially referenced across UPD portals as **`Địa điểm đào tạo Keangnam`**, **`Cơ sở 3: Keangnam Landmark 72`**, and internationally as the **`Keangnam Interdisciplinary Campus`**—on **Level 04 of Keangnam Landmark 72 (Plot E6, Yen Hoa Ward, Hanoi)** (`SRC-02`, `SRC-07`).

Cross-referencing the SHA-256-verified physical floor map poster (`SRC-01`) with official UPD and conference records (`SRC-02`..`SRC-07`) establishes four foundational facts for Gate G0:

1. **Dual-Purpose Nature of the Primary Floor Map (`SRC-01`)**: The reference photograph captures an official UPD-branded wayfinding board (*"GETTING AROUND – Floor Map – AsiaCALL 2026"*) produced when UPD hosted the **23rd AsiaCALL International Conference (14–15 November 2026)** on Level 04 (`SRC-03`). Consequently, `SRC-01` depicts **UPD's permanent architectural room layout and permanent shared facilities** overlaid with **temporary two-day conference styling** (`Check-in` desk, Plenary/Parallel session room color fills, and catering subtitles).
2. **Complete Spatial Accounting Without Fabrication**: High-zoom (`3×` and `5×`) visual inspection verifies exactly **59 readable coded rooms** distributed across five zones (`A`: 12, `B`: 13, `C`: 16, `D`: 10, `E`: 8), **1 confirmed institutional hall group** (`A05` / *Hội trường A05* uniting `A05-1` and `A05-2`, attested independently in October 2026 by UPD Academic Affairs in `SRC-05`), **8 permanent campus POIs** (with dual restroom markers in the Upper A–B Core), and **1 temporary event-only POI** (`Check-in` near `C20`).
3. **Hybrid Podium-plus-Tower Floor Plate Morphology**: Level 04 spans the structural junction of Keangnam Landmark 72's **orthogonal commercial podium (`4F Podium`, Zones C, D, E)** on the west/center and the **chamfered high-rise main tower floor plate (Zones B and A wrapping three massive concrete elevator/MEP cores)** on the east, including a direct horizontal pedestrian ingress from the multi-story **`4MF` car park** between `A05-2` and `A06` (`SRC-01`, `SRC-06`).
4. **Administrative Address Reconciliation**: UPD's 2026 portals (`phuongdong.edu.vn`, `elib.phuongdong.edu.vn`, `asiacall.info`) uniformly list Plot E6 Landmark 72 under **`Phường Yên Hòa, Thành phố Hà Nội` (`Yen Hoa Ward, Hanoi City`)** following Hanoi's ward boundary reorganization, superseding the older `"Khu vực Keangnam, Nam Từ Liêm, Hà Nội"` string currently stored in `src/features/timetable/constants/campus.ts` (`SRC-08`).

---

## 2. Architectural & Spatial Synthesis of Level 04

### 2.1 Macro-Morphology: Two Structural Regimes Joined at a Central Spine

Unlike standalone academic buildings (such as Tòa A at Minh Khai Campus in `minh-khai.campus.json`), Keangnam Level 04 is an **indoor single-level adaptive academic campus** integrated inside a super-tall mixed-use complex (`SRC-06`):

| Structural Regime | Covered Zones | Architectural Characteristics on `SRC-01` | Circulation & Core Features |
| :--- | :--- | :--- | :--- |
| **West / Central Orthogonal Podium (`4F Podium`)** | **Zones C, D, E** | Strict rectilinear column grid; parallel east–west corridors; multi-bay perimeter and interior islands (`C24/C26`, `Multimedia Lab`, `C22/C20/C18/C16`, `C12..C02`, `D10`, `D09..D06`, `D05..D01`, `E08..E01`). | Served on the north by the 4-car public **`Elevator`** (`POI-01`) and `Restrooms C` (`POI-02`); contains two former/podium dual-track **escalator/moving-walkway wells** (one horizontal between `C22/C20` and `C18/C16`; one vertical separating `C02/C04/D01` from `B07..B09`). |
| **East Faceted High-Rise Tower Plate** | **Zones B, A & A–B Cores** | Characteristic V-notched / slanted north perimeter (`B02`–`B01`–`A01`), slightly angled east curtain wall (`A01`–`A10`), and stepped/angled south perimeter (`B12`–`B12A`–`A10`). | Wraps **three heavy black-walled high-rise structural cores** (`core-ab-north`, `core-ab-mid`, `core-ab-south`) housing high-rise lift banks, `PS/EPS/TPS` shafts, internal `SẢNH THANG MÁY` lobbies, and **`Restrooms AB`** (`POI-03`). Direct east-wall **`Entrance from 4MF car park`** (`POI-08`) between `A05-2` and `A06`. |

### 2.2 Critical Numbering & Topological Quirks (Must Be Preserved Verbatim)

Downstream geometry, search, and wayfinding modules must never assume sequential grid numbering:

1. **Non-Sequential `A11` & Offset `B12A`**: `A01` through `A10` run sequentially top-to-bottom along the east curtain wall, but **`A11` jumps west across the south-east recess** to sit directly below the South A–B Core and directly **above `B12A`** (which itself is offset east of `B12` across a short south doorway passage).
2. **Paired Hall Entities `A05-1` & `A05-2` + Logical Group `A05`**: Both `SRC-01` and `SRC-03` treat `A05-1` and `A05-2` as addressable sub-halls while `SRC-05` confirms UPD's permanent institutional name **`Hội trường A05`**. Both sub-rooms must exist as separate selectable polygons linked to a shared logical search group `A05`—without fabricating movable-wall hardware assumptions.
3. **Zone C Absent Odd Numbers (`C07..C25`)**: North-wall odd numbering stops at `C01`, `C03`, and `C05` because `unmapped-c-north`, `Restrooms C`, stairs, and the `Elevator`/`PS-EPS-TPS` cluster occupy the intervening bays. Even numbers `C02..C26` occupy the central and west bays.
4. **Reverse Left-to-Right Numbering in Zones D & E**: Both `D10 → D01` and `E08 → E01` decrease numerically from west (left) to east (right), interrupted by two vertical cross-corridors in Zone D (`D10 | D09..D06 | D05..D01`) and one MEP shaft bay (`core-e-mep`) in Zone E (`E08..E06 | EPS/TPS | E05..E01`).
5. **Campus Hub Triangle (`E01 Library` – `Open Space` – `B10`)**: At the south-east hinge where the podium meets the tower spine, the enlarged **`E01` (`Library`)**, **`Open space`** lounge strip (below `B09`), and **`B10`** converge around a primary multi-directional corridor junction.

---

## 3. UPD Brand & Color Alignment with Existing UAI Theme

### 3.1 Visual Audit: Poster Palette (`SRC-01`) vs. UAI Global Theme (`SRC-08`)

Inspecting `SRC-01` alongside `src/index.css`, `docs/UPD_REDESIGN.md`, `docs/THEME_REFACTOR.md`, `src/features/campus-map/campus-map.css`, and `src/features/campus-map/data/index.ts` reveals:

- **Exact Emblem & Identity Match**: The physical poster's top-left mark—a 4-pointed emerald/jade star beside the condensed serif `UPD` wordmark and `University of Phuong Dong` subtitle—matches the exact brand assets already shipped in UAI (`public/assets/brand/upd-mark-2d-green.png`, `Roslindale Cyrillic` display serif, `LC Possible Sans` UI sans, and `--brand: #04714a` / `--brand-bright: #00a86b`).
- **Why Poster Room Fills Must NOT Be Copied Verbatim as Permanent Colors**:
  On `SRC-01`, room colors encode **AsiaCALL 2026 conference roles** rather than permanent architectural room types:
  - Terracotta brown (`~#8b433b`) = AsiaCALL Plenary rooms (`A05-1`, `A05-2`)
  - Olive/sage green (`~#9cb869`) = AsiaCALL Parallel session rooms (`A02..A04`, `A06..A08`, `A11`)
  - Amber orange (`~#d88438`) = Temporary AsiaCALL `Check-in` desk
  - Saturated royal blue (`~#1e469a`) = Highlighted visitor facilities (`Elevator`, `Restrooms`, `Canteen`, `Open space`, `E01 Library`)

Hard-coding terracotta, olive green, bright orange, and saturated royal blue into the default permanent map would violate UAI's **"UPD Color of Jade"** aesthetic and falsely imply that `A02` is functionally different from `B03` or `D04` on ordinary academic days.

### 3.2 Recommended UAI Semantic Palette Mapping for Keangnam Level 04

To maintain seamless visual continuity between the Minh Khai 2.5D map (`MapPage.tsx`) and the new Keangnam Level 04 Digital Twin across both Light (`Moonlit Cream`) and Dark (`Black Jade`) modes:

| Spatial Element on Keangnam Level 04 | Permanent UAI Semantic Token / `ROOM_TYPE_META` Role | Light / Map Stage Fill & Stroke | Rationale |
| :--- | :--- | :--- | :--- |
| **UPD Brand Accents, Active Route & `4MF` / `Elevator` Ingress Arrows** | `--brand` (`#04714a`), `--brand-bright` (`#00a86b`), `.route-line`, `.entrance-shaft` | `#04714a` primary / `#00a86b` animated route dash | Preserves signature UPD Jade wayfinding identity across all campuses. |
| **Selected / Focused Room Highlight & Pin** | `.room-glow`, `.pin-body` (`campus-map.css`) | Warm amber glow `#ff9a1f` / hover stroke `#e48a17` | Consistent interactive selection affordance already tested in `campus-map.css`. |
| **`E01` — Library (`POI-06`)** | `ROOM_TYPE_META.library` | Pastel jade-sage `#d4efcf` (or `--brand-soft: #dcebd0`) | Aligns `E01` directly with UPD Jade and existing `library` legend entry (`Thư viện`). |
| **`A05-1`, `A05-2` (`Hội trường A05`) & `A07` (Tiered Hall)** | `ROOM_TYPE_META.hall` | Soft lavender `#e2d9f6` | Matches existing UAI `Hội trường` semantic category without AsiaCALL terracotta clutter. |
| **`Multimedia Lab` (`POI-05`)** | `ROOM_TYPE_META.studio` or `computer_lab` | Soft rose `#f9d8e4` (`studio`) or sky `#cde2fa` (`computer_lab`) | Distinguishes creative/media lab space cleanly within existing legend vocabulary. |
| **`Restrooms C` & `Restrooms AB` (`POI-02`, `POI-03`)** | `ROOM_TYPE_META.restroom` | Soft mint-teal `#cfeee7` | Matches existing UAI `Nhà vệ sinh` fill. |
| **`Open Space` (`POI-07`) & `Canteen` (`POI-04`)** | `ROOM_TYPE_META.lobby` (+ new `canteen` / `amenity` token if extended) | Soft cerulean `#d8ecf8` (`Open Space`) & warm sand `#fde6c2` (`Canteen`) | Differentiates open student lounge from dining service while staying pastel and legible under dark text labels. |
| **Zone C Public `Elevator` (`POI-01`)** | Vertical circulation accent (`pill-blue` / `staircase` family) | Crisp steel-blue `#cde2fa` with elevator glyph | Clearly visible as primary vertical ingress without overpowering room labels. |
| **48 Unspecified Coded Rooms (`A01`, `A09..A10`, `B01..B12A`, `C01..C26`, `D01..D10`, `E02..E08`) + Event Rooms in Default Mode** | `ROOM_TYPE_META.unspecified` *(or `classroom` neutral once scheduled)* | Cool slate-tint `#e2e8f1` on `#fbfcfd` floor slab | Honest representation: avoids inventing room types while keeping room code typography high-contrast (`#1e293b`). |
| **5 Unidentified Gray Blocks & 3 High-Rise A–B Cores / `PS-EPS-TPS` Shafts** | `.unmapped` (`url(#hatch)` `#cdbf9f`) for gray blocks; muted charcoal-slate `#cbd5e1` / `#94a3b8` walls for structural cores | Hatched warm neutral (unmapped) & non-interactive structural slate (cores) | Visually communicates *"non-accessible / unverified structure"* so users never mistake cores or gray blocks for clickable classrooms. |

*(Optional Historical / Event Toggle)*: If product requirements later expose an **"AsiaCALL 2026 Event Overlay"** toggle, the poster's plenary (`A05-1/A05-2`), parallel (`A02..A04, A06..A08, A11`), and `Check-in` highlights can be applied dynamically as a secondary presentation layer without mutating underlying permanent `room_type` values.

---

## 4. Permanent Campus Baseline vs. AsiaCALL 2026 Event-Only Overlay

A strict boundary must govern what enters the permanent campus dataset versus what is archived as event context:

| Dimension | Permanent Campus Baseline (`Default ON`) | AsiaCALL 2026 Event Overlay (`Default OFF` / Historical Metadata) |
| :--- | :--- | :--- |
| **Room Codes & Polygons** | All **59 coded rooms** (`A01..E01`), logical group **`A05` (`Hội trường A05`)**, and curved seating arc detail in **`A07`**. | Plenary assignment (`A05-1 & A05-2`) and Parallel track assignments (`A02, A03, A04, A05-1, A05-2, A06, A07, A08, A11`). |
| **Points of Interest (POIs)** | **8 Permanent POIs**: `Elevator` (Zone C), `Restrooms C`, `Restrooms AB` (2 markers), `Canteen`, `Multimedia Lab`, `Library` (`E01`), `Open Space`, `Entrance from 4MF car park`. | **1 Event-Only POI**: `Check-in` registration desk near `C20` (`keangnam-f04-event-asiacall2026-checkin`), plus `(Tea-break/Luncheon Area)` subtitle on `Canteen`. |
| **Corridor Passability** | Central vertical cross-corridor between `C20/C16` and `C12/C14` is **open pedestrian circulation** connecting Zone C north corridor to Zone D middle corridor. | Orange `Check-in` rectangle occupies part of that cross-corridor strictly as a temporary event booth overlay (never a permanent wall). |
| **Poster Title & Framing** | Display campus title as **`Cơ sở Keangnam – Tầng 4 (Landmark 72)`** / **`Keangnam Campus – Level 04`**. | Record `"Floor Map – AsiaCALL 2026"` solely as provenance metadata on `SRC-01`. |

---

## 5. Navigation & Wayfinding Safety Constraints

Because Level 04 sits inside a multi-tenant high-rise podium/tower and `SRC-01` lacks engineering scale and life-safety certification, the wayfinding engine and AI chat assistant must enforce **seven mandatory safety constraints**:

1. **Ingress Anchor Policy**:
   - Default intra-floor routes on Level 04 must originate from **verified campus arrival nodes**—primarily **`POI-01` (`Elevator` near `C05`)** for main building elevator arrivals or **`POI-08` (`Entrance from 4MF car park` between `A05-2` and `A06`)** for vehicle/parking arrivals—never from unverified high-rise elevator banks inside the three A–B tower cores (`UNC-04`).
2. **Forbidden Traversal Zones (Hard Obstacles)**:
   - The routing graph must place **zero walkable edges** through:
     - Any of the **5 unidentified gray blocks** (`unmapped-c-west`, `unmapped-c-north`, `unmapped-ab-north`, `unmapped-a-mid`, `unmapped-e-west`);
     - Any **`PS` / `EPS` / `TPS` MEP utility shaft** or `core-e-mep`;
     - Internal elevator lobbies (`SẢNH THANG MÁY`) or enclosed stairwells of the **three A–B High-Rise Cores** (except the public corridor access into **`Restrooms AB`**);
     - The two **escalator/moving-walkway wells** (`core-c-escalator-h` and `core-bc-escalator-v`), whose active operational state and travel direction are `unverified` (`UNC-08`).
3. **No Metric Distance or Walking-Time Fabrication**:
   - Because `SRC-01` has no scale bar and underlying CAD dimension numbers are sub-legible (`~3–4 px`), UI route steps and chat responses must **never** display fabricated distances in meters (e.g., *"đi 45m"*) or walking durations. Express routes strictly via **topological landmarks and relative turns** (e.g., *"Từ Thang máy Khu C, đi sang phải dọc hành lang phía bắc qua khu Nhà vệ sinh, rẽ xuống hành lang giữa cạnh C12/C14 để tới Khu D"*).
4. **No Geographic Compass Bearings**:
   - Because `SRC-01` contains **no North arrow** (`UNC-02`), never emit cardinal instructions (*"đi hướng Bắc/Đông"*). Use **map-relative or ego-centric directions** (*"rẽ trái / rẽ phải / đi thẳng"*, *"về phía Thư viện E01"*, *"đối diện Khu Không gian mở"*). *(Note: Where this technical documentation uses "north/south/west/east", it refers strictly to planar top/bottom/left/right edges of the rectified map sheet, never compass azimuth.)*
5. **No Emergency Exit or Fire-Egress Guidance**:
   - Although enclosed stair graphics appear inside cores (`core-c-north`, `core-b-mid-stair`, `core-ab-north`, `core-ab-south`), none are verified public fire exits on `SRC-01` (`UNC-16`). The digital twin must display an explicit disclaimer that it is an **academic wayfinding aid only** and must never generate fire-evacuation routing.
6. **No Unverified Wheelchair / Accessibility (`ADA`) Claims**:
   - `SRC-01` contains no wheelchair symbols, ramp annotations, or threshold-step indicators (`UNC-15`, `UNC-16`). While `Elevator` (`POI-01`) provides lift access vs stairs, step-free accessibility across `4MF` or specific doorways must remain `unverified` until physically surveyed.
7. **Disambiguated Search & Timetable Resolution for Anomalous Codes**:
   - Queries for `"A05"` or `"Hội trường A05"` must highlight/resolve the logical pair `A05-1` + `A05-2` rather than failing on exact string match.
   - Queries for `"A11"` or `"B12A"` must focus the camera directly on the **south-center pocket** below the South A–B Core so students walking down `A01..A10` do not overshoot to the south-east corner.
   - Queries for missing Zone C odd numbers (`C07..C25`) must return a clean *"Mã phòng không tồn tại trên sơ đồ Tầng 4 Keangnam"* notice rather than fuzzy-matching to an unrelated even room.

---

## 6. Codebase Alignment Notes for Post-Gate-G0 Implementation Waves

*(Documented strictly for Wave 1+ planning; zero `src/` files were modified in Wave 0 Gate G0.)*

1. **Identifier Bridging (`"keangnam"` ↔ `"KEANGNAM"`)**:
   - `src/features/timetable/constants/campus.ts` already resolves `"KEANGNAM"`, `"KEANG_NAM"`, `"CS3"`, and `"Keangnam"` to `CanonicalCampusCode: "KEANGNAM"` and `FrontendMapCampusId: "KEANGNAM"`.
   - When Wave 2+ wires the new floor dataset (`campusId: "keangnam"`, `floorId: "keangnam-floor-04"`) into `src/features/campus-map/`, `campusCapabilities.ts` should register `KEANGNAM` (bridging `"keangnam"` ↔ `"KEANGNAM"` case-insensitively) and update the display address in `TIMETABLE_CAMPUS_REGISTRY.KEANGNAM` to **`"Tầng 4, Tòa nhà Keangnam Landmark 72 (Lô E6), Phường Yên Hòa, Hà Nội"`**.
2. **Coordinate System Alignment with Agent 02 (`geometry`)**:
   - Following `minh-khai.campus.json` (`coordinate_system.reference_image`), `keangnam-floor-04` should bind deterministically to Agent 02's perspective-rectified reference image (`artifacts/keangnam/corrected-reference.png`) using normalized local planar units (`non-GPS`), preserving the orthogonal grid of Zones C/D/E alongside the true architectural chamfers of Zones A/B.
