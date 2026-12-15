# Keangnam Level 04 Digital Twin — Physical, Architectural & Semantic Uncertainties Registry

- **Project**: UAI Smart Campus Map – Keangnam Indoor Digital Twin (Wave 0 / Gate G0)
- **Scope**: Level 04 (`floorId: "keangnam-floor-04"`), Keangnam Landmark 72, Plot E6, Yen Hoa Ward, Hanoi
- **Primary Reference Audited**: `SRC-01` (`media_1797361184840_d45daac1.jpg`, `1024×640` px, SHA-256 `C7B1751741F589E8933A8C9873EAF938AC41FB31F4C80E5E41B1C3C1DF6F988B`)
- **Governance Principle**: Every physical, metric, operational, or legal boundary fact that cannot be proven from Tier 1–4 sources (`./source-registry.md`) is registered below with an explicit **Fabrication Trap to Avoid** and a mandatory **Spatial Schema & UI Handling Rule**.

---

## 1. Master Uncertainties Registry (`UNC-01` – `UNC-18`)

### `UNC-01` — Absence of Metric Scale Bar, Floor Area (`m²`), and Legible CAD Dimensions
- **Severity**: **Critical** (Metric & Quantitative Accuracy)
- **Observed Evidence**: `SRC-01` contains no graphic scale bar, no numeric ratio (`1:N`), and no room area schedule. At `3×`–`5×` zoom, faint rasterized dimension lines and 4-digit strings exist along interior walls of the underlying CAD base layer (e.g., inside `C01`, `C03`, `C06..C10`, `D01..D09`, `B03`, `B04`), but at `1024×640` JPEG resolution these glyphs span only `~3–4` pixels vertically and suffer JPEG block compression, making individual digits unreadable with certainty.
- **Fabrication Trap to Avoid**: Guessing millimeter strings (such as assuming `"4800"` or `"5300"` mm), computing `areaSqm` (`m²`), or outputting walking distances in meters (`m`) and walking durations in seconds/minutes.
- **Spatial Schema & UI Handling Rule**:
  - Store all polygon vertices strictly in **rectified local planar units** calibrated to `artifacts/keangnam/corrected-reference.png` (`coordinateUnit: "local_px_scaled"`, `metersPerUnit: null`).
  - Set `areaSqm: null` and `capacity: null` across all 59 rooms.
  - Omit distance/time estimates from wayfinding cards; present topological step sequences only.

---

### `UNC-02` — Absence of Geographic North Arrow & Room-Level WGS84 Coordinates
- **Severity**: **High** (Orientation & Geospatial Referencing)
- **Observed Evidence**: `SRC-01` displays **no North arrow or compass rose**. While the building complex address (Keangnam Landmark 72, Plot E6, Phạm Hùng / Yên Hòa) is geographically known (`SRC-06`, `SRC-07`), the exact rotational azimuth of the Level 04 poster layout relative to true geographic North—and which specific wing of the Plot E6 podium corresponds to the poster's top edge—is not printed on `SRC-01`.
- **Fabrication Trap to Avoid**: Adding a decorative `"N ↑"` compass icon to the map canvas, synthesizing per-room GPS `lat/lng` coordinates, or generating cardinal navigation text (*"Đi về hướng Bắc"*).
- **Spatial Schema & UI Handling Rule**:
  - Set `northBearingDeg: null` and per-room `gps: null` in the floor metadata.
  - Do not render a compass rose on Keangnam Level 04 (retain view rotation reset relative to canonical poster top-up orientation).
  - Restrict verbal directions to viewer/route-relative turns (*"đi thẳng"*, *"rẽ trái"*, *"rẽ phải"*) and named landmarks.

---

### `UNC-03` — Multi-Tenant Level 04 Lease Perimeter vs. Whole-Building Footprint
- **Severity**: **High** (Institutional Boundary Integrity)
- **Observed Evidence**: Keangnam Landmark 72's 4th floor is part of a massive mixed-use commercial podium and 72-story tower complex (`SRC-06`). `SRC-01` clips cleanly around the mapped Zones `A`–`E` outer wall perimeter and shades five boundary/interior blocks in unlabeled medium gray.
- **Fabrication Trap to Avoid**: Claiming that the entire Level 4 of Keangnam Landmark 72 belongs exclusively to UPD, or assuming external corridors continue beyond closed perimeter walls.
- **Spatial Schema & UI Handling Rule**:
  - Clip the campus floor slab polygon strictly to the outer wall trace visible on `SRC-01`.
  - Include an explicit floor-level `disclaimer` noting that the map represents **UPD's Level 04 training & interdisciplinary campus perimeter** within Keangnam Landmark 72.

---

### `UNC-04` — Three High-Rise A–B Structural Cores & Twin South Lift Pockets
- **Severity**: **Critical** (Wayfinding Safety & Vertical Circulation)
- **Observed Evidence**: Between Zone B and Zone A sit three thick black-walled structural cores (`keangnam-f04-core-ab-north`, `keangnam-f04-core-ab-mid`, `keangnam-f04-core-ab-south`) plus two small south-center 2-shaft pockets (`keangnam-f04-core-ab-south-pockets`) east of `A11`. At `5×` zoom, these cores contain:
  - Multiple banks of 4-to-8 high-rise elevator shafts;
  - Two internal elevator lobbies printed with tiny Vietnamese text reading **`SẢNH THANG MÁY`** (one opening west toward `B04` in `core-ab-north`, one opening east toward `A-Mid` gray block in `core-ab-south`);
  - Enclosed stairwells (one with partially obscured text resembling `THANG THOÁT HIỂM` in `core-ab-north`);
  - Only **`Restrooms AB` (`POI-03`, dual blue markers in `core-ab-north`)** is highlighted with a visitor callout on `SRC-01`—none of the A–B core elevators carry an `Elevator` callout (unlike `POI-01` in Zone C!).
- **What Is Unknown**: In super-tall towers like Landmark 72, high-rise elevator banks are zoned (express office, hotel, sky-tower, service lifts); many shafts pass blind through Level 04 or require private tenant turnstile access.
- **Fabrication Trap to Avoid**: Exposing the A–B core elevator banks as public campus elevators or routing students diagonally *through* the black core interiors between Zone B and Zone A.
- **Spatial Schema & UI Handling Rule**:
  - Model `core-ab-north`, `core-ab-mid`, `core-ab-south`, and `core-ab-south-pockets` as **non-traversable structural core blocks** (`verificationStatus: "unverified"`, `accessStatus: "unknown"`), carving out **only** the public **`Restrooms AB`** compartments (`accessStatus: "public"`).
  - Route all east–west pedestrian movement between Zone B and Zone A strictly through the **four open cross-corridors** separating the cores (north of `core-ab-north`, between `north` & `mid`, between `mid` & `south`, and south of `south` above `A11`).

---

### `UNC-05` — Five Unidentified Medium-Gray Enclosed Blocks (`Zones C, A–B, A, E`)
- **Severity**: **High** (Spatial Honesty)
- **Observed Evidence**: Five distinct enclosed polygons are shaded flat medium gray without room codes or text callouts on `SRC-01`:
  1. `keangnam-f04-unmapped-c-west`: Far north-west corner west of `C05` and north of `C24` (shows south double-door symbol).
  2. `keangnam-f04-unmapped-c-north`: Wide room on Zone C north wall between `Restrooms C` and `C03` (shows south double-door symbol).
  3. `keangnam-f04-unmapped-ab-north`: Upper core-adjacent block between `B01` and `A01`/`A02` (shows internal rectangular sub-box and south double-door symbol).
  4. `keangnam-f04-unmapped-a-mid`: East Zone A bay directly between `A07` and `A08` (shows west corridor double-door symbol).
  5. `keangnam-f04-unmapped-e-west`: Far south-west block directly below `D10` and west of `E08` (shows east double-door symbol and corner column).
- **What Is Unknown**: Whether these house building AHU/mechanical plants, landlord/other-tenant spaces, UPD storage/admin back-of-house rooms, or future expansion bays.
- **Fabrication Trap to Avoid**: Assigning guessed codes (e.g., `"C07"`, `"A07B"`, `"E09"`), labeling them `"Storage"` or `"Mechanical Room"`, or omitting them as empty holes in the floor slab.
- **Spatial Schema & UI Handling Rule**:
  - Represent all five polygons in `floor.unmapped_areas[]` (`verificationStatus: "unverified"`, `accessStatus: "unknown"`), rendered with UAI's neutral unmapped hatch (`url(#hatch)`) and tooltip/note `"Khu vực chưa xác định công năng trên sơ đồ gốc"` (*Unidentified area on source floor map*).
  - Exclude all five from destination search and walkable routing graphs.

---

### `UNC-06` — Technical MEP Shaft Abbreviations (`PS`, `EPS`, `TPS`, and Sub-Legible Adjacent Boxes)
- **Severity**: **Medium** (Technical Annotation Fidelity)
- **Observed Evidence**: Small gray utility shaft compartments bear uppercase abbreviations in three clusters:
  - **North of Zone C `Elevator` (`core-c-north`)**: Four side-by-side gray boxes reading `PS`, `EPS`, `TPS`, and a narrow 4th box whose 2-letter text (`DS` or `DB`?) is sub-legible at `5×` zoom.
  - **Zone E Gap between `E06` and `E05` (`core-e-mep`)**: Vertically stacked boxes reading `EPS`, `TPS`, and a 3rd lower box (`GB` / `PS`? sub-legible) beside dark service/stair graphics.
  - **Inside A–B High-Rise Cores (`core-ab-north`, `core-ab-mid`, `core-ab-south`)**: Multiple corner/flanking shaft cells labeled `PS`, `EPS`, and `TPS`.
- **What Is Unknown**: In standard Korean/international high-rise MEP engineering (Keangnam Enterprises CAD convention), `PS` = *Pipe Shaft* (plumbing/fire riser), `EPS` = *Electrical Pipe/Power Shaft*, and `TPS` = *Telecom/Telephone Pipe Shaft*, but no legend appears on `SRC-01`, and the tiny adjacent 2-letter boxes in Zones C and E cannot be read with 100% certainty.
- **Fabrication Trap to Avoid**: Treating these bays as occupiable rooms or inventing expansions for the blurred 2-letter boxes.
- **Spatial Schema & UI Handling Rule**:
  - Group these cells into non-interactive technical core obstacles (`accessStatus: "restricted"`, `verificationStatus: "unverified"`).
  - Document `PS / EPS / TPS` as Tier 5 architectural MEP riser conventions in technical notes only; do not clutter student-facing map labels with MEP shaft acronyms.

---

### `UNC-07` — Boundary Mechanics Between `A05-1` and `A05-2` (`Hội trường A05`)
- **Severity**: **Medium-High** (Room Entity Modeling)
- **Observed Evidence**: `SRC-01` draws a horizontal dashed/zig-zag divider line separating `A05-1` (north half) and `A05-2` (south half) within a unified terracotta fill, and both `SRC-01` and `SRC-03` write `A05-1 & A05-2` together while `SRC-05` refers to `Hội trường A05`.
- **What Is Unknown**: Whether the physical boundary is an operable acoustic folding partition, double connecting doors inside a fixed wall, an open archway, or permanently combined hall space—and whether `A05-1` and `A05-2` are booked independently or jointly on normal academic timetables.
- **Fabrication Trap to Avoid**: Asserting that a *"movable folding partition"* exists, merging them into a single polygon that deletes `A05-1` / `A05-2`, or allowing internal cross-room shortcut routing between them.
- **Spatial Schema & UI Handling Rule**:
  - Model **`keangnam-f04-a05-1`** and **`keangnam-f04-a05-2`** as **two distinct adjacent room polygons** sharing their East–West boundary edge (rendered with a subtle dashed shared-hall divider style if desired), **plus** register the logical group **`keangnam-f04-group-a05` (`code: "A05"`, `nameVi: "Hội trường A05"`)** so searches/timetables referencing `"A05"`, `"A05-1"`, or `"A05-2"` all resolve deterministically.
  - Connect both `A05-1` and `A05-2` independently to the Zone A west corridor for wayfinding.

---

### `UNC-08` — Horizontal (`Zone C`) & Vertical (`Zone B–C`) Escalator / Moving-Walkway Wells
- **Severity**: **High** (Circulation & Inter-Floor Assumption Risk)
- **Observed Evidence**: Two prominent dark-framed rectangular cores show parallel dual-lane ribbed escalator/travelator graphics:
  1. `keangnam-f04-core-c-escalator-h`: Horizontal bar between `C22`/`C20` (north) and `C18`/`C16` (south).
  2. `keangnam-f04-core-bc-escalator-v`: Long vertical bar between `C02`/`C04`/`D01` (west) and `B07`/`B08`/`B09` (east), terminating just north of `Open space`.
- **What Is Unknown**: Neither core has a callout label on `SRC-01` (whereas `Elevator` and `4MF` entrance do!). Because Level 04 of the Landmark 72 podium historically served commercial/retail circulation (`SRC-06`), it is **unknown** whether these escalators are currently active, shut down/enclosed behind glass partitions for campus security, which lower/upper floors (`3F` / `5F`) they connect to, or their travel direction.
- **Fabrication Trap to Avoid**: Labeling them as active campus entrances/exits or routing students onto escalators to enter/exit Level 04.
- **Spatial Schema & UI Handling Rule**:
  - Render both wells truthfully as architectural core geometry (`verificationStatus: "image-derived"`, operational status `unverified`, `accessStatus: "unknown"`), styled as non-clickable structural voids.
  - Exclude them from active ingress/egress routing until on-site survey confirms whether they operate for UPD students.

---

### `UNC-09` — Doorway Swing Clearances, Leaf Types, Lock States & Access Permissions
- **Severity**: **Medium** (Micro-Geometry & Access Control)
- **Observed Evidence**: `SRC-01` depicts standard architectural quarter-circle single and double door-swing arcs along room walls (e.g., north corridor doors on `E08..E01`, north and south corridor doors on `D10..D01` and `C06..C10`, west corridor doors on `A02..A10`, east corridor doors on `B03..B11`, and corridor double-doors across passages near `C22`/`Elevator` and `B11`/`A11`/`A09`).
- **What Is Unknown**:
  - At `1024×640` resolution, small door ticks (`~4–7 px`) indicate approximate doorway centroids, not exact clear-opening widths or whether corridor fire doors are held open by magnetic hold-opens.
  - Day-to-day **access permissions** (open student study room vs scheduled-only locked classroom vs restricted faculty/admin office vs badge-gated lab) are unknown for all coded rooms except public `E01` (`Library`).
- **Fabrication Trap to Avoid**: Claiming specific rooms are open drop-in spaces or locked faculty offices, or treating corridor fire-door symbols (e.g., between `B11` and `A11` or north of `C22`) as blocked dead-ends when they sit across main circulation corridors.
- **Spatial Schema & UI Handling Rule**:
  - Snap room-entry wayfinding connectors to the **visible corridor-facing doorway edge** of each room polygon where legible (falling back to nearest corridor-facing wall midpoint where micro-ticks blur).
  - Set `accessStatus: "unknown"` on all 58 non-library coded rooms (`public` only on `E01 Library` and public amenities; `restricted` on MEP shafts).
  - Keep primary corridor double-door thresholds traversable in the pedestrian graph while noting `fireDoorThreshold: "unverified"` for future accessibility audits.

---

### `UNC-10` — Missing Odd Room Codes `C07..C25` in Zone C
- **Severity**: **Medium** (Search & Timetable Validation)
- **Observed Evidence**: Zone C contains `16` codes: odd `C01, C03, C05` and even `C02, C04, C06, C08, C10, C12, C14, C16, C18, C20, C22, C24, C26`. Odd numbers `C07..C25` are completely absent on `SRC-01`.
- **What Is Unknown**: Whether `C07` (or another odd code) was ever internally assigned by facilities to `unmapped-c-north` (the unlabeled gray block west of `C03`) without being printed on the public map.
- **Fabrication Trap to Avoid**: Labelling `unmapped-c-north` as `"C07"` or interpolating phantom odd rooms.
- **Spatial Schema & UI Handling Rule**:
  - Include **only** the 16 verified Zone C codes in `rooms[]`.
  - Configure search/timetable resolution (`resolveTimetableRoomMapTarget`) to reject `C07..C25` cleanly with an explicit unmapped-code message rather than guessing.

---

### `UNC-11` — Non-Sequential Placement of `A11` and Alphanumeric `B12A`
- **Severity**: **Medium** (Wayfinding UX Confusion Risk)
- **Observed Evidence**: `A11` is located at the bottom-left of the Zone A/Core sector (south of `core-ab-south`, directly north of `B12A`, separated from `A09`/`A10` by twin shaft pockets and a recessed south wall). `B12A` sits east of `B12` below `A11`.
- **What Is Unknown**: Historical numbering rationale for why `A11` and `B12A` were numbered across the A/B boundary line.
- **Fabrication Trap to Avoid**: Relocating `A11` below `A10` for "tidiness" or stripping the `"A"` suffix from `B12A`.
- **Spatial Schema & UI Handling Rule**:
  - Trace `A11` and `B12A` at their exact physical positions on `SRC-01`.
  - Add `"B12-A"` to `B12A` aliases and add a short location hint in `A11`'s `note` field (*"Nằm phía nam lõi thang khu A–B, giáp phòng B12A và hành lang khu B10/B11"*).

---

### `UNC-12` — Reverse Left-to-Right Numbering & Dual-Side Doorways in Zones D and E
- **Severity**: **Low-Medium** (Digitization Ordering & Entry Routing)
- **Observed Evidence**: `D10..D01` and `E08..E01` run in descending numerical order from left (west) to right (east). Furthermore, rooms in `D09..D01` appear to sit between an upper horizontal corridor (facing Zone C) and a lower horizontal corridor (facing Zone E), with door ticks primarily visible along the **upper (north) wall** of `D09..D01` (and north wall of `E08..E01`), while the south wall of `D09..D01` shows solid partition lines with structural column blocks!
- **What Is Unknown**: Whether any rooms in `D09..D01` also possess secondary south doors opening directly onto the Zone D–E corridor, or if all `D09..D01` rooms enter exclusively from their north corridor.
- **Fabrication Trap to Avoid**: Reversing `D01..D10` left-to-right during polygon generation, or connecting `D09..D01` room doors to the south corridor where `SRC-01` draws a solid south wall.
- **Spatial Schema & UI Handling Rule**:
  - Verify every Zone D and Zone E room label 1-to-1 against `corrected-reference.png` (`D10` far left → `D01` right; `E08` left → `E01` right).
  - Attach `D09..D01` entry nodes to the **upper (Zone C–D) horizontal corridor** (and `D10` to its east vertical cross-corridor) matching visible door ticks on `SRC-01`; attach `E08..E01` entry nodes to the **lower (Zone D–E) horizontal corridor**.

---

### `UNC-13` — Functional Classification & Departmental Ownership of 48 Neutral Coded Rooms
- **Severity**: **Medium** (Semantic Metadata Completeness)
- **Observed Evidence**: Only `11` of the `59` coded rooms carry functional cues across `SRC-01`..`SRC-05`: `E01` (`Library`), `A05-1` & `A05-2` (`Hội trường A05` / Plenary & Parallel Meeting Rooms), `A07` (curved-arc lecture/meeting hall), and `A02, A03, A04, A06, A08, A11` (used as Parallel session meeting rooms during AsiaCALL 2026). The remaining **48 coded rooms** (`A01, A09, A10`, all `13` Zone B rooms, all `16` Zone C rooms, all `10` Zone D rooms, and `E02..E08`) have **no printed function, faculty/department unit, or equipment tag**.
- **Fabrication Trap to Avoid**: Randomly labeling Zone B rooms `"Faculty Office"`, Zone C rooms `"Classroom"`, or assigning UPD departments (`unit`) without official schedule/facilities data.
- **Spatial Schema & UI Handling Rule**:
  - Set `room_type: "unspecified"`, `unit: null`, and generic bilingual names (`"Phòng <CODE>"` / `"Room <CODE>"`) for all 48 unannotated coded rooms (as well as `A02, A03, A04, A06, A08, A11` unless a `"classroom"` / `"meeting_room"` type is explicitly designated as neutral academic space), mirroring the exact honest pattern in `minh-khai.campus.json` (`"note": "Chưa có thông tin công năng chi tiết."`).

---

### `UNC-14` — `A07` Concentric Curved Arc Symbolism
- **Severity**: **Low** (Interior Layout Interpretation)
- **Observed Evidence**: Inside `A07`, `SRC-01` renders 5–6 concentric curved lines sweeping across the room width facing the east exterior wall.
- **What Is Unknown**: Exact seat capacity, whether tiers are stepped concrete risers or flat-floor curved tables, and AV/stage configuration.
- **Fabrication Trap to Avoid**: Quoting an auditorium seat capacity (e.g., *"150 seats"*).
- **Spatial Schema & UI Handling Rule**:
  - Classify `A07` as `room_type: "hall"` (or tiered lecture room) with `capacity: null` and `note: "Sơ đồ gốc thể hiện ký hiệu dãy ghế vòng cung (giảng đường/phòng hội thảo); chưa có số liệu sức chứa."`

---

### `UNC-15` — `Entrance from 4MF Car Park` Vertical Alignment & Access Control
- **Severity**: **Medium** (Arrival Wayfinding Accuracy)
- **Observed Evidence**: `SRC-01` shows a white callout card `Entrance from 4MF car park` with a car icon and dashed arrow entering westbound through a doorway gap between `A05-2` and `A06`. `SRC-06` confirms Landmark 72 designates multi-story/mezzanine parking levels using `*MF` notation (`4MF`).
- **What Is Unknown**: Operating hours of the `4MF` doorway, whether student/visitor keycards are required, whether the `4MF → 4F` transition involves stairs/ramps outside the door, and vehicle vs motorcycle parking rules.
- **Fabrication Trap to Avoid**: Promising 24/7 open entry or step-free wheelchair parking access via `4MF`.
- **Spatial Schema & UI Handling Rule**:
  - Model `keangnam-f04-poi-parking-4mf` as a secondary named floor `Entrance` node (`verificationStatus: "confirmed"`, threshold accessibility `unverified`) with advisory note `"Lối kết nối từ khu đỗ xe tầng 4MF tòa nhà Landmark 72"`.

---

### `UNC-16` — Emergency Exits, Fire Safety Equipment & Wheelchair Accessibility (`ADA`)
- **Severity**: **Critical** (Life-Safety & Accessibility Liability)
- **Observed Evidence**: No emergency exit signs, evacuation route arrows, assembly points, ramp slopes, tactile paving, or accessible-toilet icons appear anywhere on `SRC-01`.
- **Fabrication Trap to Avoid**: Inferring fire exits from enclosed core stair drawings or marking `Restrooms C` / `Restrooms AB` as wheelchair-accessible.
- **Spatial Schema & UI Handling Rule**:
  - Set `accessibilityStatus: "unverified"` and `emergencyEgressVerified: false` at the floor level.
  - Suppress any emergency-exit or ADA-compliant route filters on Keangnam Level 04 until certified life-safety plans (Tier 1) are supplied.

---

### `UNC-17` — Unexplained Micro-CAD Symbols on Base Plan (Green Diamond, Green Dot, Red Corner Mark)
- **Severity**: **Low** (Visual Artifact Hygiene)
- **Observed Evidence**: High-zoom (`5×`) inspection reveals three tiny unlabelled marks on the underlying rasterized plan:
  1. A small **green rotated diamond** in the cross-corridor immediately south-east of `core-ab-north` (west of `A05-2`);
  2. A faint **light-green circular dot** in the Zone C north corridor between `Elevator` (`POI-01`) and `C22`;
  3. A tiny **red orthogonal cross/hydrant mark** on the exterior wall corner between `Open space` and `E01`/`B10`.
- **What Is Unknown**: Whether the green diamond/dot were `"You Are Here"` markers from an earlier poster template or CAD block origin markers, and whether the red mark is a CAD fire-hydrant symbol.
- **Fabrication Trap to Avoid**: Turning the green diamond into a `"You Are Here"` kiosk pin or the red mark into a confirmed fire-hose station POI.
- **Spatial Schema & UI Handling Rule**:
  - Ignore all three micro-artifacts during vector room/POI digitization; record them solely in this registry.

---

### `UNC-18` — Camera Perspective / Keystone Distortion & Wall Thickness Tolerance
- **Severity**: **Medium** (Geometric Vectorization Precision)
- **Observed Evidence**: `SRC-01` is a handheld camera photograph of a physical easel-mounted board (`1024×640` px), introducing slight perspective convergence along the board borders alongside genuine non-orthogonal architectural chamfers on the east/north/south tower walls (`B02–B01–A01`, `A01–A10`, `B12–B12A–A10`).
- **What Is Unknown**: Exact millimeter wall thicknesses and whether the subtle slant of the east `A01..A10` facade is a pure continuous line or micro-stepped curtain-wall bays.
- **Fabrication Trap to Avoid**: Over-rectifying genuine chamfered tower facades into `90°` rectangles, OR leaving camera keystone tilt uncorrected in the orthogonal podium wing (Zones C, D, E).
- **Spatial Schema & UI Handling Rule**:
  - Bind all Wave 1 polygon coordinates strictly to Agent 02's planar-homography-corrected reference (`artifacts/keangnam/corrected-reference.png`), enforcing orthogonal X/Y alignment in the podium wing (`Zones C, D, E`) while preserving true chamfered angles in `Zones A & B`, and annotate floor `plan_status: "simulated"` (derived from rectified wayfinding map, not engineering CAD).

---

## 2. Consolidated Spatial Schema Guardrail Matrix (For Wave 1+ Validation)

| Schema Domain | Permitted Values / Contract | Explicitly Prohibited Fabrications |
| :--- | :--- | :--- |
| **`campusId` / `floorId`** | `"keangnam"` / `"keangnam-floor-04"` (bridged to `TIMETABLE_CAMPUS_REGISTRY.KEANGNAM`) | Inventing other Landmark 72 floors (`floor-01`, `floor-03`, `floor-05`) without sources |
| **Coded Rooms (`rooms[]`)** | Exactly **59** coded room records (`12` A + `13` B + `16` C + `10` D + `8` E) + logical group `A05` | Odd codes `C07..C25`, `"Room A4.8"`, merged deletion of `A05-1`/`A05-2`, sequential relocation of `A11` |
| **Quantitative Fields** | `capacity: null`, `areaSqm: null`, `metersPerUnit: null`, `northBearingDeg: null`, `gps: null` | Any numeric `m²`, seat count, meter route length, walk duration, or compass bearing |
| **POIs (`pois[]`)** | **8** permanent campus POIs (`isPermanent: true`) separated cleanly from **1** AsiaCALL 2026 temporary `Check-in` POI (`isPermanent: false`, default hidden) | Blocking permanent central cross-corridor with event `Check-in` booth; keeping event colors as permanent room types |
| **Unmapped & Core Polygons** | **5** gray blocks in `unmapped_areas[]` + **9** structural/MEP/escalator cores (`verificationStatus: "unverified"`, non-routable) | Routing through gray blocks, `PS/EPS/TPS` shafts, A–B high-rise elevator banks, or unverified escalators |
| **Life-Safety & ADA** | `emergencyEgressVerified: false`, `accessibilityStatus: "unverified"`, explicit floor `disclaimer` | Fire-exit labels, evacuation routing, or wheelchair-accessibility badges |
