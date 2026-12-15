# Keangnam Level 04 Digital Twin — Complete Room, Functional Space & POI Inventory

- **Campus**: University of Phuong Dong (`UPD`) – Keangnam Interdisciplinary Campus (`CS3`)
- **Location**: Level 04, Keangnam Landmark 72, Plot E6, Yen Hoa Ward, Hanoi, Vietnam
- **Proposed Canonical Scope IDs**:
  - `campusId`: `"keangnam"` (bridges to timetable `CanonicalCampusCode: "KEANGNAM"`, `FrontendMapCampusId: "KEANGNAM"`)
  - `buildingId`: `"keangnam-landmark72"` (or `"landmark-72-podium-tower"`)
  - `floorId`: `"keangnam-floor-04"` (`level: 4`, Vietnamese label: `"Tầng 4"`)
- **Primary Spatial Reference**: `SRC-01` (`media_1797361184840_d45daac1.jpg`, SHA-256 `C7B1751741F589E8933A8C9873EAF938AC41FB31F4C80E5E41B1C3C1DF6F988B`)
- **Inventory Totals Verified**:
  - **59 Readable Coded Rooms** (`12` Zone A + `13` Zone B + `16` Zone C + `10` Zone D + `8` Zone E)
  - **1 Logical Hall Search Group** (`A05` / `Hội trường A05` → `[keangnam-f04-a05-1, keangnam-f04-a05-2]`)
  - **9 Labeled Callout POIs** (**8 Permanent Campus POIs** including dual-marker `Restrooms AB` + **1 AsiaCALL 2026 Event-Only Temporary POI** `Check-in`)
  - **14 Non-Coded Structural / Unmapped / Circulation Entities** (`5` unidentified gray blocks + `9` building cores, escalator bars, and MEP shaft clusters)

---

## 1. Inventory Summary & Zone Accounting

| Zone / Category | Count | Code Sequence & Topological Orientation on Floor Map (`SRC-01`) | Key Anomalies & Mandatory Modeling Rules |
| :--- | :---: | :--- | :--- |
| **Zone A** (East Tower Perimeter & South-Center Pocket) | **12** | Top-to-bottom along east curtain wall: `A01`, `A02`, `A03`, `A04`, `A05-1`, `A05-2`, *(4MF entrance gap)*, `A06`, `A07`, *(gray block)*, `A08`, `A09`, `A10`; plus **`A11`** at bottom-left of Zone A sector | `A05-1` & `A05-2` are distinct entities joined under logical group `A05` (do **not** assume movable partition mechanics). `A07` displays curved seating arcs. **`A11` is NOT below `A10`**—it sits below the Lower A–B Core, directly above `B12A` and east of `B10`/`B11`. |
| **Zone B** (Central Tower Transition Spine) | **13** | Top-to-bottom west of A–B cores: `B02` (top-left wedge), `B01` (top-center notch), `B03`, `B04`, `B05`, `B06`, `B07`, `B08`, `B09`, *(Open Space strip)*, `B10`, `B11`, `B12`, **`B12A`** | `B05` & `B06` are small connector/ancillary rooms east of `Canteen`. `B10` sits south of `Open Space` and immediately east of `E01` (`Library`). **`B12A` is offset east of `B12`** across a doorway gap, directly south of `A11`. |
| **Zone C** (North & Central Podium Wing) | **16** | North row (east-to-west odd): `C01`, `C03`, `C05`. Central-east block (east-to-west even): `C02`/`C04` (stacked), `C06`, `C08`, `C10`, `C12`/`C14` (stacked). Central-west around horizontal escalator: `C20`, `C22` (above), `C16`, `C18` (below). Far-west stacked: `C24`, `C26`. | **Odd numbers `C07..C25` do NOT exist** (north perimeter west of `C03` is occupied by an unidentified gray block, `Restrooms C`, stairs, and `Elevator` + `PS/EPS/TPS` shafts). Do **not** interpolate missing odd codes. |
| **Zone D** (Middle-South Podium Row) | **10** | **Left-to-right reverse order**: `D10` (standalone west room), *(corridor gap)*, `D09`, `D08`, `D07`, `D06`, *(central cross-corridor gap)*, `D05`, `D04`, `D03`, `D02`, `D01` | Bounded by horizontal corridors both north and south. Broken into `1 + 4 + 5` sub-blocks by two vertical cross-corridors. Preserve individual room widths and corridor breaks. |
| **Zone E** (South Podium Perimeter Row) | **8** | **Left-to-right reverse order**: *(west gray block)*, `E08`, `E07`, `E06`, *(MEP shaft cluster `EPS/TPS`)*, `E05`, `E04`, `E03`, `E02`, `E01` (`Library`) | `E01` has an enlarged double/triple-bay royal-blue footprint housing the permanent campus **Library** (*Thư viện*), immediately west of `B10` and south of `D01`/`Open Space`. |
| **Permanent Campus POIs** | **8** | `Elevator` (Zone C), `Restrooms C`, `Restrooms AB` (2 markers), `Canteen`, `Multimedia Lab`, `Library` (`→ E01`), `Open Space`, `Parking Connection` (`4MF`) | Permanent physical amenities & ingress nodes. Must render in default campus view using UAI semantic tokens (not event-poster colors). |
| **Event-Only Temporary Overlay POIs & Tags** | **1 POI** *(+12 room/amenity tags)* | Temporary `Check-in` zone near `C20` (`POI #9`); Plenary tags (`A05-1`, `A05-2`); Parallel tags (`A02, A03, A04, A05-1, A05-2, A06, A07, A08, A11`); Canteen `(Tea-break/Luncheon Area)` subtitle | Strictly isolated to optional `asiacall-2026` historical/event layer (`isPermanent: false`). Must **never** block permanent corridors or overwrite permanent room classifications. |

---

## 2. Canonical Naming, Status & Attribute Conventions

- **Canonical ID Pattern**:
  - Coded rooms: `keangnam-f04-<lowercase-code>` (e.g., `keangnam-f04-a01`, `keangnam-f04-a05-1`, `keangnam-f04-b12a`, `keangnam-f04-e01`).
  - Logical room groups: `keangnam-f04-group-<lowercase-code>` (e.g., `keangnam-f04-group-a05`).
  - Permanent POIs: `keangnam-f04-poi-<slug>` (e.g., `keangnam-f04-poi-library`, `keangnam-f04-poi-parking-4mf`).
  - Event-only overlay entities: `keangnam-f04-event-asiacall2026-<slug>`.
  - Unmapped/core areas: `keangnam-f04-unmapped-<slug>` and `keangnam-f04-core-<slug>`.
- **`verificationStatus` Enum**:
  - `confirmed`: Attested on `SRC-01` (Tier 2) **and** independently corroborated by at least one Tier 4 public record (`SRC-02`, `SRC-03`, `SRC-05`).
  - `image-derived`: Clearly legible on `SRC-01` (Tier 2), with no separate room-level mention in external Tier 4 texts.
  - `unverified`: Unlabeled gray zones, high-rise structural cores, internal MEP shafts, or inferred architectural details.
- **`accessStatus` Enum**:
  - `public`: Open circulation, shared student/visitor amenities (`Library E01`, `Canteen`, `Open Space`, `Multimedia Lab`, `Restrooms`, Zone C `Elevator`, `4MF` entrance vestibule) during campus operating hours.
  - `restricted`: MEP utility shafts (`PS`, `EPS`, `TPS`) and non-public building service spaces.
  - `unknown`: Coded rooms (`A01..E08` except `E01`) whose day-to-day lock/keycard policy (scheduled classroom vs faculty office vs locked hall) is not published, as well as unidentified gray blocks and high-rise tower elevator lobbies.
- **Unverified Quantitative Fields**: For **all 59 rooms**, `capacity: null`, `areaSqm: null`, and `gpsCoordinates: null` are mandatory in Gate G0 to uphold anti-fabrication rules.

---

## 3. Complete Coded Room Inventory (All 59 Readable Room Codes)

### 3.1 Zone A — East High-Rise Wing & South-Center Pocket (12 Room Codes + 1 Logical Group)

> **Logical Search Group (`keangnam-f04-group-a05`)**:
> - **Group Code**: `A05`
> - **Vietnamese / English Name**: `Hội trường A05 (Cụm phòng A05-1 & A05-2)` / `Hall A05 (Rooms A05-1 & A05-2)`
> - **Member Room IDs**: `["keangnam-f04-a05-1", "keangnam-f04-a05-2"]`
> - **Aliases**: `["A05", "Hội trường A05", "Hoi truong A05", "Hall A05", "A05-1 & A05-2", "A05-1&A05-2"]`
> - **Verification**: `confirmed` (`SRC-01`, `SRC-03`, `SRC-05`). Used when a user or timetable queries `"A05"` or `"Hội trường A05"` without a `-1`/`-2` suffix. Divider line between `A05-1` and `A05-2` is drawn as a dashed/zig-zag graphic on `SRC-01`, but movable partition mechanics are **unverified** and must not be assumed.

| # | Canonical ID | Code | Vietnamese Name (`nameVi`) | English Name (`nameEn`) | Proposed `roomType` | Verified Aliases | Spatial Topology & Visual Features (`SRC-01`) | `verificationStatus` | `accessStatus` | Sources |
| :-: | :--- | :---: | :--- | :--- | :---: | :--- | :--- | :---: | :---: | :--- |
| 1 | `keangnam-f04-a01` | `A01` | Phòng A01 | Room A01 | `unspecified` | `["A01", "Phòng A01"]` | Northernmost room on east perimeter; angled north curtain wall; neutral fill; opens west to north-east corridor adjacent to `AB-North` gray block. | `image-derived` | `unknown` | `SRC-01` |
| 2 | `keangnam-f04-a02` | `A02` | Phòng A02 | Room A02 | `unspecified` *(meeting / classroom)* | `["A02", "Phòng A02", "Room A02"]` | Below `A01`, above `A03` along east wall; opens west into Zone A corridor; sage-green fill in AsiaCALL 2026 overlay (Parallel session room). | `confirmed` | `unknown` | `SRC-01`, `SRC-03` |
| 3 | `keangnam-f04-a03` | `A03` | Phòng A03 | Room A03 | `unspecified` *(meeting / classroom)* | `["A03", "Phòng A03", "Room A03"]` | Below `A02`, above `A04` along east wall; opens west into Zone A corridor opposite Upper A–B Core; sage-green event fill. | `confirmed` | `unknown` | `SRC-01`, `SRC-03` |
| 4 | `keangnam-f04-a04` | `A04` | Phòng A04 | Room A04 | `unspecified` *(meeting / classroom)* | `["A04", "Phòng A04", "Room A04"]` | Below `A03`, above `A05-1` along east wall; opens west into Zone A corridor opposite Upper A–B Core; sage-green event fill. | `confirmed` | `unknown` | `SRC-01`, `SRC-03` |
| 5 | `keangnam-f04-a05-1` | `A05-1` | Hội trường / Phòng họp A05-1 | Hall / Meeting Room A05-1 | `hall` | `["A05-1", "A05.1", "Phòng A05-1", "Hội trường A05-1", "A05"]` | Upper chamber of paired hall complex below `A04` and above `A05-2`; terracotta event fill; west doorway(s) to Zone A corridor; dashed/zig-zag boundary line shared with `A05-2` (partition mechanics `unverified`). | `confirmed` | `unknown` | `SRC-01`, `SRC-03`, `SRC-05` |
| 6 | `keangnam-f04-a05-2` | `A05-2` | Hội trường / Phòng họp A05-2 | Hall / Meeting Room A05-2 | `hall` | `["A05-2", "A05.2", "Phòng A05-2", "Hội trường A05-2", "A05"]` | Lower chamber of paired hall complex below `A05-1` and immediately north of the `Entrance from 4MF car park` vestibule; terracotta event fill; west doorway(s) to Zone A corridor. | `confirmed` | `unknown` | `SRC-01`, `SRC-03`, `SRC-05` |
| 7 | `keangnam-f04-a06` | `A06` | Phòng A06 | Room A06 | `unspecified` *(meeting / classroom)* | `["A06", "Phòng A06", "Room A06"]` | Compact rectangular room immediately south of the `4MF` car park entrance vestibule and north of `A07`; opens west to Zone A corridor opposite Middle A–B Core; sage-green event fill. | `confirmed` | `unknown` | `SRC-01`, `SRC-03` |
| 8 | `keangnam-f04-a07` | `A07` | Giảng đường / Phòng họp A07 | Tiered Lecture / Meeting Room A07 | `hall` | `["A07", "Phòng A07", "Room A07"]` | Below `A06` and north of `A-Mid` gray block; displays **5–6 concentric curved seating arc symbols** oriented toward the east wall (auditorium/tiered seating graphic; exact seat count & fixed vs movable seating `unverified`); sage-green event fill. | `confirmed` | `unknown` | `SRC-01`, `SRC-03` |
| 9 | `keangnam-f04-a08` | `A08` | Phòng A08 | Room A08 | `unspecified` *(meeting / classroom)* | `["A08", "Phòng A08", "Room A08"]` | South of the unidentified `A-Mid` gray block and north of `A09` along east perimeter; opens west to Zone A corridor opposite Lower A–B Core; sage-green event fill. | `confirmed` | `unknown` | `SRC-01`, `SRC-03` |
| 10 | `keangnam-f04-a09` | `A09` | Phòng A09 | Room A09 | `unspecified` | `["A09", "Phòng A09"]` | Narrow neutral-fill room below `A08` and above `A10` near south-east corner; opens west to Zone A south corridor. | `image-derived` | `unknown` | `SRC-01` |
| 11 | `keangnam-f04-a10` | `A10` | Phòng A10 | Room A10 | `unspecified` | `["A10", "Phòng A10"]` | Southernmost east-wing corner room below `A09` with angled south curtain wall; neutral fill; opens west into south-east corridor pocket. | `image-derived` | `unknown` | `SRC-01` |
| 12 | `keangnam-f04-a11` | `A11` | Phòng A11 | Room A11 | `unspecified` *(meeting / classroom)* | `["A11", "Phòng A11", "Room A11"]` | **Non-sequential placement**: situated at bottom-left of the Zone A/Core sector, directly south of Lower A–B Core, **north of `B12A`**, east of `B10`/`B11` corridor, and west of a small 2-car lift/shaft pocket; north corridor doorways; sage-green event fill. | `confirmed` | `unknown` | `SRC-01`, `SRC-03` |

---

### 3.2 Zone B — Central Tower Transition Spine (13 Room Codes)

| # | Canonical ID | Code | Vietnamese Name (`nameVi`) | English Name (`nameEn`) | Proposed `roomType` | Verified Aliases | Spatial Topology & Visual Features (`SRC-01`) | `verificationStatus` | `accessStatus` | Sources |
| :-: | :--- | :---: | :--- | :--- | :---: | :--- | :--- | :---: | :---: | :--- |
| 13 | `keangnam-f04-b01` | `B01` | Phòng B01 | Room B01 | `unspecified` | `["B01", "Phòng B01"]` | Upper-center rectangular room below north perimeter V-notch, east of `B02`, west of `AB-North` gray block, and directly north of Upper A–B Core across corridor. | `image-derived` | `unknown` | `SRC-01` |
| 14 | `keangnam-f04-b02` | `B02` | Phòng B02 | Room B02 | `unspecified` | `["B02", "Phòng B02"]` | Large north-west angled trapezoidal corner room above `B03` and west of `B01`; shows internal structural column and small architectural line symbols. | `image-derived` | `unknown` | `SRC-01` |
| 15 | `keangnam-f04-b03` | `B03` | Phòng B03 | Room B03 | `unspecified` | `["B03", "Phòng B03"]` | Below `B02` and above `B04` along angled north-west tower wall; opens east into Zone B vertical corridor opposite Upper A–B Core. | `image-derived` | `unknown` | `SRC-01` |
| 16 | `keangnam-f04-b04` | `B04` | Phòng B04 | Room B04 | `unspecified` | `["B04", "Phòng B04"]` | Below `B03` and above `B05`/podium junction; opens east into Zone B vertical corridor opposite Upper A–B Core (`SẢNH THANG MÁY`). | `image-derived` | `unknown` | `SRC-01` |
| 17 | `keangnam-f04-b05` | `B05` | Phòng B05 | Room B05 | `unspecified` | `["B05", "Phòng B05"]` | Small ancillary/connector room immediately south of `B04`, east of `Canteen`, north of `B06`, and west of a small internal stair/service block (`core-b-mid-stair`). | `image-derived` | `unknown` | `SRC-01` |
| 18 | `keangnam-f04-b06` | `B06` | Phòng B06 | Room B06 | `unspecified` | `["B06", "Phòng B06"]` | Small ancillary/connector room directly below `B05`, east of `Canteen` corridor junction, north of `B07` cross-corridor, and west of `core-b-mid-stair`. | `image-derived` | `unknown` | `SRC-01` |
| 19 | `keangnam-f04-b07` | `B07` | Phòng B07 | Room B07 | `unspecified` | `["B07", "Phòng B07"]` | Narrow horizontal room south of `B06` cross-corridor and north of `B08`; backed on the west by the vertical escalator/stair core (`core-bc-escalator-v`); opens east to Zone B corridor. | `image-derived` | `unknown` | `SRC-01` |
| 20 | `keangnam-f04-b08` | `B08` | Phòng B08 | Room B08 | `unspecified` | `["B08", "Phòng B08"]` | Mid-spine room below `B07` and above `B09`; backed on the west by `core-bc-escalator-v`; opens east to Zone B corridor opposite Middle A–B Core. | `image-derived` | `unknown` | `SRC-01` |
| 21 | `keangnam-f04-b09` | `B09` | Phòng B09 | Room B09 | `unspecified` | `["B09", "Phòng B09"]` | Below `B08` and directly north of the royal-blue `Open space` area; backed on the west by `core-bc-escalator-v`; opens east to Zone B corridor opposite Lower A–B Core. | `image-derived` | `unknown` | `SRC-01` |
| 22 | `keangnam-f04-b10` | `B10` | Phòng B10 | Room B10 | `unspecified` | `["B10", "Phòng B10"]` | South of the `Open space` corridor, **immediately east of `E01` (`Library`)**, north of `B11`, and west of Lower A–B Core across Zone B corridor. | `image-derived` | `unknown` | `SRC-01` |
| 23 | `keangnam-f04-b11` | `B11` | Phòng B11 | Room B11 | `unspecified` | `["B11", "Phòng B11"]` | Below `B10` (extending slightly west past `B10`'s left wall beneath the south-east corner of `E01`) and north of `B12`; opens east toward `A11` junction. | `image-derived` | `unknown` | `SRC-01` |
| 24 | `keangnam-f04-b12` | `B12` | Phòng B12 | Room B12 | `unspecified` | `["B12", "Phòng B12"]` | South-western angled wedge room at bottom of Zone B below `B11`; separated on the east from `B12A` by a short north–south vestibule/doorway passage. | `image-derived` | `unknown` | `SRC-01` |
| 25 | `keangnam-f04-b12a` | `B12A` | Phòng B12A | Room B12A | `unspecified` | `["B12A", "B12-A", "Phòng B12A"]` | **Alphanumeric suffix & offset placement**: positioned east of `B12` across a short passage and **directly south of `A11`**, with an angled south exterior wall. | `image-derived` | `unknown` | `SRC-01` |

---

### 3.3 Zone C — North & Central Podium Wing (16 Room Codes)

> **Missing Odd Codes Rule (`C07..C25`)**: In Zone C, odd room codes (`C01`, `C03`, `C05`) are assigned strictly along the north exterior wall from east to west. West of `C03`, the north wall is occupied by an unidentified gray room (`unmapped-c-north`), `Restrooms C`, stairs/service rooms, and the `Elevator` + `PS/EPS/TPS` cluster before reaching `C05`. Consequently, **odd codes `C07`, `C09`, `C11`, `C13`, `C15`, `C17`, `C19`, `C21`, `C23`, and `C25` do not exist** on Level 04 and must never be fabricated.

| # | Canonical ID | Code | Vietnamese Name (`nameVi`) | English Name (`nameEn`) | Proposed `roomType` | Verified Aliases | Spatial Topology & Visual Features (`SRC-01`) | `verificationStatus` | `accessStatus` | Sources |
| :-: | :--- | :---: | :--- | :--- | :---: | :--- | :--- | :---: | :---: | :--- |
| 26 | `keangnam-f04-c01` | `C01` | Phòng C01 | Room C01 | `unspecified` | `["C01", "Phòng C01"]` | North row; immediately west of blue `Canteen` block and east of `C03`; opens south onto Zone C north corridor. | `image-derived` | `unknown` | `SRC-01` |
| 27 | `keangnam-f04-c02` | `C02` | Phòng C02 | Room C02 | `unspecified` | `["C02", "Phòng C02"]` | Central-east island, upper-right stacked room; south of `Canteen` corridor, north of `C04`, east of `C06`, and west of vertical escalator core (`core-bc-escalator-v`). | `image-derived` | `unknown` | `SRC-01` |
| 28 | `keangnam-f04-c03` | `C03` | Phòng C03 | Room C03 | `unspecified` | `["C03", "Phòng C03"]` | North row; west of `C01` and east of the large unidentified gray room (`unmapped-c-north`); opens south onto Zone C north corridor. | `image-derived` | `unknown` | `SRC-01` |
| 29 | `keangnam-f04-c04` | `C04` | Phòng C04 | Room C04 | `unspecified` | `["C04", "Phòng C04"]` | Central-east island, lower-right stacked room; directly south of `C02`, east of `C06`, west of `core-bc-escalator-v`, and north of `D01` across middle corridor. | `image-derived` | `unknown` | `SRC-01` |
| 30 | `keangnam-f04-c05` | `C05` | Phòng C05 | Room C05 | `unspecified` | `["C05", "Phòng C05"]` | North-west room; west of the `PS/EPS/TPS` & `Elevator` cluster and east of a small 2-lift/stair shaft + far-west gray block (`unmapped-c-west`); opens south to north corridor. | `image-derived` | `unknown` | `SRC-01` |
| 31 | `keangnam-f04-c06` | `C06` | Phòng C06 | Room C06 | `unspecified` | `["C06", "Phòng C06"]` | Central-east island; full-depth vertical bay west of `C02`/`C04` and east of `C08`; doorways onto north/south Zone C corridors. | `image-derived` | `unknown` | `SRC-01` |
| 32 | `keangnam-f04-c08` | `C08` | Phòng C08 | Room C08 | `unspecified` | `["C08", "Phòng C08"]` | Central-east island; full-depth vertical bay west of `C06` and east of `C10`. | `image-derived` | `unknown` | `SRC-01` |
| 33 | `keangnam-f04-c10` | `C10` | Phòng C10 | Room C10 | `unspecified` | `["C10", "Phòng C10"]` | Central-east island; full-depth vertical bay west of `C08` and east of stacked pair `C12`/`C14`. | `image-derived` | `unknown` | `SRC-01` |
| 34 | `keangnam-f04-c12` | `C12` | Phòng C12 | Room C12 | `unspecified` | `["C12", "Phòng C12"]` | Central-east island, upper-left stacked room; west of `C10`, north of `C14`, and immediately east of the central cross-corridor (where temporary event `Check-in` is drawn); opens west. | `image-derived` | `unknown` | `SRC-01` |
| 35 | `keangnam-f04-c14` | `C14` | Phòng C14 | Room C14 | `unspecified` | `["C14", "Phòng C14"]` | Central-east island, lower-left stacked room; south of `C12`, west of `C10`, north of `D05` across corridor, and east of central cross-corridor; opens west. | `image-derived` | `unknown` | `SRC-01` |
| 36 | `keangnam-f04-c16` | `C16` | Phòng C16 | Room C16 | `unspecified` | `["C16", "Phòng C16"]` | Central-west cluster; narrow horizontal room directly **below** the horizontal escalator bar (`core-c-escalator-h`), east of `C18`, west of central cross-corridor, and north of `D07`/`D06` corridor. | `image-derived` | `unknown` | `SRC-01` |
| 37 | `keangnam-f04-c18` | `C18` | Phòng C18 | Room C18 | `unspecified` | `["C18", "Phòng C18"]` | Central-west cluster; narrow horizontal room directly **below** `core-c-escalator-h`, west of `C16`, east of `Multimedia Lab`, and north of `D09`/`D08` corridor. | `image-derived` | `unknown` | `SRC-01` |
| 38 | `keangnam-f04-c20` | `C20` | Phòng C20 | Room C20 | `unspecified` | `["C20", "Phòng C20"]` | Compact room **above** the east end of `core-c-escalator-h`, immediately east of `C22` and north-west of the temporary orange `Check-in` zone. | `image-derived` | `unknown` | `SRC-01` |
| 39 | `keangnam-f04-c22` | `C22` | Phòng C22 | Room C22 | `unspecified` | `["C22", "Phòng C22"]` | Larger horizontal room **above** `core-c-escalator-h` (contains internal column square), west of `C20`, east of `Multimedia Lab`, and directly south of the blue `Elevator` bank across north corridor. | `image-derived` | `unknown` | `SRC-01` |
| 40 | `keangnam-f04-c24` | `C24` | Phòng C24 | Room C24 | `unspecified` | `["C24", "Phòng C24"]` | Far-west stacked pair, upper room; south of far-west gray block (`unmapped-c-west`), north of `C26`, and immediately west of `Multimedia Lab`. | `image-derived` | `unknown` | `SRC-01` |
| 41 | `keangnam-f04-c26` | `C26` | Phòng C26 | Room C26 | `unspecified` | `["C26", "Phòng C26"]` | Far-west stacked pair, lower room; directly south of `C24`, west of `Multimedia Lab`, and north-west of `D10`. | `image-derived` | `unknown` | `SRC-01` |

---

### 3.4 Zone D — Middle-South Podium Row (10 Room Codes, Listed Left-to-Right `D10` → `D01`)

> **Reverse Left-to-Right Order & Corridor Breaks**: On `SRC-01`, Zone D runs west-to-east in descending numerical order (`D10` on the far left to `D01` on the right) between two continuous horizontal east–west corridors, divided by **two vertical cross-corridors**: one between standalone `D10` and `D09`, and a second wider central cross-corridor between `D06` and `D05` (aligned beneath the orange `Check-in` passage).

| # | Canonical ID | Code | Vietnamese Name (`nameVi`) | English Name (`nameEn`) | Proposed `roomType` | Verified Aliases | Spatial Topology & Visual Features (`SRC-01`) | `verificationStatus` | `accessStatus` | Sources |
| :-: | :--- | :---: | :--- | :--- | :---: | :--- | :--- | :---: | :---: | :--- |
| 42 | `keangnam-f04-d10` | `D10` | Phòng D10 | Room D10 | `unspecified` | `["D10", "Phòng D10"]` | **Standalone west block** of Zone D; south of `C26`/`Multimedia Lab`, north of far-west lower gray block (`unmapped-e-west`), and separated from `D09` on the east by a vertical cross-corridor. | `image-derived` | `unknown` | `SRC-01` |
| 43 | `keangnam-f04-d09` | `D09` | Phòng D09 | Room D09 | `unspecified` | `["D09", "Phòng D09"]` | Westmost room of the 4-room `D09..D06` island; east of `D10` cross-corridor, west of `D08`, south of `C18` corridor, north of `E08` corridor. | `image-derived` | `unknown` | `SRC-01` |
| 44 | `keangnam-f04-d08` | `D08` | Phòng D08 | Room D08 | `unspecified` | `["D08", "Phòng D08"]` | Second room from left in `D09..D06` island; east of `D09`, west of `D07`, south of `C18` corridor, north of `E07` corridor. | `image-derived` | `unknown` | `SRC-01` |
| 45 | `keangnam-f04-d07` | `D07` | Phòng D07 | Room D07 | `unspecified` | `["D07", "Phòng D07"]` | Third room from left in `D09..D06` island; east of `D08`, west of `D06`, south of `C16` corridor, north of `E06` corridor. | `image-derived` | `unknown` | `SRC-01` |
| 46 | `keangnam-f04-d06` | `D06` | Phòng D06 | Room D06 | `unspecified` | `["D06", "Phòng D06"]` | Eastmost room of `D09..D06` island; east of `D07`, **separated from `D05` on the east by the central vertical cross-corridor**, north of `core-e-mep`. | `image-derived` | `unknown` | `SRC-01` |
| 47 | `keangnam-f04-d05` | `D05` | Phòng D05 | Room D05 | `unspecified` | `["D05", "Phòng D05"]` | Westmost room of the 5-room `D05..D01` island; east of central vertical cross-corridor, west of `D04`, south of `C14` corridor, north of `E05` corridor. | `image-derived` | `unknown` | `SRC-01` |
| 48 | `keangnam-f04-d04` | `D04` | Phòng D04 | Room D04 | `unspecified` | `["D04", "Phòng D04"]` | Second room from left in `D05..D01` island; east of `D05`, west of `D03`, north of `E04` corridor. | `image-derived` | `unknown` | `SRC-01` |
| 49 | `keangnam-f04-d03` | `D03` | Phòng D03 | Room D03 | `unspecified` | `["D03", "Phòng D03"]` | Middle room in `D05..D01` island; east of `D04`, west of `D02`, north of `E03` corridor. | `image-derived` | `unknown` | `SRC-01` |
| 50 | `keangnam-f04-d02` | `D02` | Phòng D02 | Room D02 | `unspecified` | `["D02", "Phòng D02"]` | Fourth room from left in `D05..D01` island; east of `D03`, west of `D01`, north of `E02`/`E01` corridor. | `image-derived` | `unknown` | `SRC-01` |
| 51 | `keangnam-f04-d01` | `D01` | Phòng D01 | Room D01 | `unspecified` | `["D01", "Phòng D01"]` | Eastmost room of Zone D; east of `D02`, immediately west of `core-bc-escalator-v` and the blue `Open space` zone, south of `C04` corridor, north of `E01` (`Library`). | `image-derived` | `unknown` | `SRC-01` |

---

### 3.5 Zone E — South Podium Perimeter Row (8 Room Codes, Listed Left-to-Right `E08` → `E01`)

> **Reverse Left-to-Right Order & Technical Gap**: Zone E runs along the south podium perimeter from `E08` (west, right of `unmapped-e-west`) down to `E01` (east, `Library`), interrupted between `E06` and `E05` by an unidentified gray MEP shaft/service cluster (`core-e-mep` containing `EPS` and `TPS` boxes).

| # | Canonical ID | Code | Vietnamese Name (`nameVi`) | English Name (`nameEn`) | Proposed `roomType` | Verified Aliases | Spatial Topology & Visual Features (`SRC-01`) | `verificationStatus` | `accessStatus` | Sources |
| :-: | :--- | :---: | :--- | :--- | :---: | :--- | :--- | :---: | :---: | :--- |
| 52 | `keangnam-f04-e08` | `E08` | Phòng E08 | Room E08 | `unspecified` | `["E08", "Phòng E08"]` | Westmost coded room of Zone E; east of `unmapped-e-west` gray block (across narrow passage), west of `E07`, opens north to Zone D–E lower corridor opposite `D09`. | `image-derived` | `unknown` | `SRC-01` |
| 53 | `keangnam-f04-e07` | `E07` | Phòng E07 | Room E07 | `unspecified` | `["E07", "Phòng E07"]` | East of `E08`, west of `E06`; opens north to Zone D–E lower corridor opposite `D08`. | `image-derived` | `unknown` | `SRC-01` |
| 54 | `keangnam-f04-e06` | `E06` | Phòng E06 | Room E06 | `unspecified` | `["E06", "Phòng E06"]` | East of `E07` and **immediately west of the `EPS/TPS` technical cluster (`core-e-mep`)**; opens north opposite `D07`. | `image-derived` | `unknown` | `SRC-01` |
| 55 | `keangnam-f04-e05` | `E05` | Phòng E05 | Room E05 | `unspecified` | `["E05", "Phòng E05"]` | **Immediately east of `core-e-mep`**, west of `E04`; opens north to Zone D–E lower corridor opposite `D05`. | `image-derived` | `unknown` | `SRC-01` |
| 56 | `keangnam-f04-e04` | `E04` | Phòng E04 | Room E04 | `unspecified` | `["E04", "Phòng E04"]` | East of `E05`, west of `E03`; opens north opposite `D04`. | `image-derived` | `unknown` | `SRC-01` |
| 57 | `keangnam-f04-e03` | `E03` | Phòng E03 | Room E03 | `unspecified` | `["E03", "Phòng E03"]` | East of `E04`, west of `E02`; opens north opposite `D03`. | `image-derived` | `unknown` | `SRC-01` |
| 58 | `keangnam-f04-e02` | `E02` | Phòng E02 | Room E02 | `unspecified` | `["E02", "Phòng E02"]` | Narrower bay east of `E03` and immediately west of `E01` (`Library`); opens north opposite `D02`. | `image-derived` | `unknown` | `SRC-01` |
| 59 | `keangnam-f04-e01` | `E01` | Thư viện (Phòng E01) | Library (Room E01) | `library` | `["E01", "Phòng E01", "Thư viện", "Thu vien", "Library", "Thư viện Keangnam", "Thư viện CS3"]` | **Enlarged royal-blue footprint** (~2.5× standard room width) east of `E02`, **immediately west of `B10`** (and north-west of `B11`), south of `D01`/`Open space` corridor; linked directly to `Library` callout POI (`keangnam-f04-poi-library`). Internal stair/shelving hatch block at south-east corner. | `confirmed` | `public` | `SRC-01`, `SRC-02` |

---

## 4. Points of Interest (9 POIs — Permanent vs. AsiaCALL 2026 Event Overlay Separated)

### 4.1 Permanent Campus POIs (8 Permanent POIs; 9 Spatial Pin Markers Including Dual `Restrooms AB`)

| POI # | Canonical POI ID | Linked Room / Space ID | Vietnamese Name (`nameVi`) | English Name (`nameEn`) | Category / `roomType` | Verified Search Aliases | Spatial Location & Marker Topology (`SRC-01`) | `verificationStatus` | `accessStatus` | Sources |
| :-: | :--- | :--- | :--- | :--- | :---: | :--- | :--- | :---: | :---: | :--- |
| **POI-01** | `keangnam-f04-poi-elevator-c` | `keangnam-f04-space-elevator-c` | Thang máy (Khu C) | Elevator (Zone C) | `elevator` *(vertical circulation)* | `["Thang máy", "Elevator", "Lift", "Thang máy Khu C"]` | Blue 4-car horizontal elevator bank in upper Zone C east of `C05`, directly south of `PS/EPS/TPS` shafts and north of `C22` across north corridor. | `image-derived` | `public` | `SRC-01` |
| **POI-02** | `keangnam-f04-poi-restrooms-c` | `keangnam-f04-space-restrooms-c` | Nhà vệ sinh (Khu C) | Restrooms (Zone C) | `restroom` | `["Nhà vệ sinh", "Nha ve sinh", "WC", "Restrooms", "Toilet", "WC Khu C"]` | Royal-blue block on Zone C north perimeter, east of Zone C elevator/stair block and immediately west of `unmapped-c-north` gray block (west of `C03`). | `image-derived` | `public` | `SRC-01` |
| **POI-03** | `keangnam-f04-poi-restrooms-ab` *(sub-markers: `-w` & `-e`)* | `keangnam-f04-space-restrooms-ab-w`, `keangnam-f04-space-restrooms-ab-e` | Nhà vệ sinh (Khu A–B) | Restrooms (Zone A–B Core) | `restroom` | `["Nhà vệ sinh Khu A", "Nhà vệ sinh Khu B", "WC A-B", "Restrooms", "WC"]` | **Dual spatial markers**: Top `Restrooms` card extends **two parallel leader lines** to two adjacent blue restroom compartments (west & east halves, likely gender-separated; exact gender assignment `unverified`) embedded mid-way inside the Upper A–B High-Rise Core between `B05`/`B06` and `A05-1`. | `image-derived` | `public` | `SRC-01` |
| **POI-04** | `keangnam-f04-poi-canteen` | `keangnam-f04-space-canteen` | Căn tin | Canteen | `canteen` / `lobby` | `["Căn tin", "Can tin", "Căng tin", "Canteen", "Cafeteria"]` | Large royal-blue block on north perimeter immediately **east of `C01`**, **west of `B05`/`B06`**, and north of `C02`/vertical escalator core. *(Note: Poster subtitle `(Tea-break/Luncheon Area)` belongs exclusively to the AsiaCALL 2026 event overlay.)* | `image-derived` | `public` | `SRC-01` |
| **POI-05** | `keangnam-f04-poi-multimedia-lab` | `keangnam-f04-space-multimedia-lab` | Phòng Lab Đa phương tiện (Multimedia Lab) | Multimedia Lab | `studio` / `computer_lab` | `["Multimedia Lab", "Phòng Multimedia", "Lab Đa phương tiện"]` | Open/L-shaped non-coded functional zone in west Zone C labeled in burgundy text `Multimedia Lab`; bounded by `C24`/`C26` (west), north corridor/`C05` (north), `C22`/`core-c-escalator-h`/`C18` (east), and `D10`/`D09` (south). | `image-derived` | `public` *(or scheduled academic)* | `SRC-01` |
| **POI-06** | `keangnam-f04-poi-library` | `keangnam-f04-e01` (`E01`) | Thư viện (Phòng E01) | Library (Room E01) | `library` | `["Thư viện", "Library", "E01", "Thư viện Phương Đông Keangnam"]` | Leader line from bottom `Library` callout card into royal-blue room **`E01`** (east end of Zone E, adjacent to `B10`). | `confirmed` | `public` | `SRC-01`, `SRC-02` |
| **POI-07** | `keangnam-f04-poi-open-space` | `keangnam-f04-space-open-space` | Không gian mở (Open Space) | Open Space | `lobby` | `["Open space", "Không gian mở", "Khu sinh hoạt chung", "Sảnh mở"]` | Royal-blue horizontal common/lounge strip situated **immediately south of `B09` and `core-bc-escalator-v`**, east of `D01`, and north of `E01`/`B10` across the main south-east corridor. | `image-derived` | `public` | `SRC-01` |
| **POI-08** | `keangnam-f04-poi-parking-4mf` | `keangnam-f04-entrance-4mf` | Lối vào từ nhà để xe tầng 4MF | Entrance from 4MF Car Park (Parking Connection) | `entrance` | `["Entrance from 4MF car park", "4MF", "Nhà để xe 4MF", "Bãi đỗ xe 4MF", "Parking"]` | East exterior wall ingress threshold between **`A05-2` (north) and `A06` (south)** marked with a car icon and dashed westward entry arrow directly into the Zone A east corridor. | `confirmed` *(4MF complex parking corroborated)* | `public` *(threshold rules unknown)* | `SRC-01`, `SRC-06` |

---

### 4.2 AsiaCALL 2026 Event-Only Overlay (`layer: "event_overlay"`, `eventId: "asiacall-2026"`, `isPermanent: false`)

> **Strict Separation Rule**: None of the items below may be hard-coded into permanent room names, permanent corridor obstacles, or default permanent color fills.

| Event Entity / Overlay ID | Poster Callout Label (`SRC-01`) | Mapped Permanent Target(s) | Event Role (`14–15 Nov 2026`) | Handling in Permanent Digital Twin |
| :--- | :--- | :--- | :--- | :--- |
| **`POI-09`**: `keangnam-f04-event-asiacall2026-checkin` | **`Check-in`** *(dark charcoal badge + amber/orange floor rectangle)* | Central vertical cross-corridor southeast of `C20`, between `C20`/`C16` (west) and `C12`/`C14` (east) | Temporary conference registration desk (`07:30–08:05`, `SRC-03`) | **Omit by default**; keep the underlying cross-corridor open for permanent pedestrian wayfinding between north Zone C and south Zone D. |
| `keangnam-f04-event-asiacall2026-plenary` | **`Plenary session – Meeting rooms A05-1 & A05-2`** *(dark badge + terracotta fill)* | `keangnam-f04-a05-1`, `keangnam-f04-a05-2` (logical group `A05`) | Opening ceremony, Keynotes 1–4, Featured Talks (`SRC-03`) | Store permanent type as `hall` (`Hội trường A05`); strip terracotta event fill and `"Plenary session"` badge from permanent baseline. |
| `keangnam-f04-event-asiacall2026-parallel` | **`Parallel sessions – Meeting rooms A02 · A03 · A04 / A05-1 & A05-2 / A06 · A07 · A08 / A11`** *(dark badge + sage-green fill)* | `A02`, `A03`, `A04`, `A05-1`, `A05-2`, `A06`, `A07`, `A08`, `A11` | 18 parallel session slots / 108 research presentations (`SRC-03`) | Strip sage-green event fill and `"Parallel sessions"` grouping from permanent baseline; retain permanent room codes and `A07` tiered-hall type. |
| `keangnam-f04-event-asiacall2026-canteen-note` | **`(Tea-break/Luncheon Area)`** *(subtitle inside `Canteen` card)* | `keangnam-f04-poi-canteen` | Conference catering & networking breaks (`SRC-01`, `SRC-03`) | Permanent POI label must be **`Căn tin` / `Canteen`** without the temporary conference catering subtitle. |

---

## 5. Non-Coded Structural, Circulation & Unidentified Areas (`unmapped_areas` & Building Cores)

To prevent geometric voids or fabricated rooms during Wave 1 vectorization, every non-coded enclosure on `SRC-01` is cataloged below with a deterministic ID and safety rule:

| Canonical Area / Core ID | Classification | Zone / Adjacency on `SRC-01` | Visual Evidence Observed | `verificationStatus` | `accessStatus` | Wayfinding & Schema Rule |
| :--- | :--- | :--- | :--- | :---: | :---: | :--- |
| `keangnam-f04-unmapped-c-west` | Unidentified Gray Block | Far north-west corner of Zone C, west of `C05` and north of `C24` | Medium-gray rectangle; double-door symbol on south wall toward `C24`/corridor; no label. | `unverified` | `unknown` | Render as `unmapped_area` (hatched/neutral gray); **no routing inside**. |
| `keangnam-f04-unmapped-c-north` | Unidentified Gray Block | North Zone C row, between `Restrooms C` (west) and `C03` (east) | Large medium-gray room; double-door symbol on south wall onto Zone C north corridor; no label. | `unverified` | `unknown` | Render as `unmapped_area`; accounts partially for absent odd codes `C07..C25`; **no routing inside**. |
| `keangnam-f04-unmapped-ab-north` | Unidentified Gray Block | Upper Zone A–B junction, east of `B01`, west of `A01`/`A02`, north of Upper A–B Core | Medium-gray polygon with internal rectangular sub-partition and south double-door symbol; no code. | `unverified` | `unknown` | Render as `unmapped_area`; **no routing inside**. |
| `keangnam-f04-unmapped-a-mid` | Unidentified Gray Block | East Zone A perimeter, directly south of `A07` and north of `A08` | Medium-gray room with slight east-wall step and west corridor double-door symbol; no code. | `unverified` | `unknown` | Render as `unmapped_area`; **no routing inside**. |
| `keangnam-f04-unmapped-e-west` | Unidentified Gray Block | Far south-west corner, directly south of `D10` and west of `E08` | Large medium-gray rectangle with east doorway symbol facing `E08` passage and small corner column box. | `unverified` | `unknown` | Render as `unmapped_area`; **no routing inside**. |
| `keangnam-f04-core-c-north` | Podium Lift, Stair & MEP Cluster | North Zone C between `C05` and `Restrooms C` (wrapping `POI-01 Elevator`) | Contains 2-car west shaft next to `C05`, top row of gray technical boxes labeled `PS`, `EPS`, `TPS` (+ small 4th shaft), blue 4-car `Elevator` bank, and enclosed stair flights to the east. | `image-derived` *(shafts `unverified`)* | `restricted` *(except public `Elevator` lobby)* | Only the public `Elevator` lobby front is routable; `PS/EPS/TPS` and enclosed service stairs are non-routable obstacles. |
| `keangnam-f04-core-c-escalator-h` | Horizontal Escalator / Moving-Walkway Core | Central-west Zone C, sandwiched between `C22`/`C20` (north) and `C18`/`C16` (south) | Dark-bordered horizontal rectangular well showing parallel dual escalator/travelator tracks. | `image-derived` *(operational status `unverified`)* | `unknown` | Model as non-traversable structural void on Level 04; do **not** route inter-floor trips through it until active operation is surveyed. |
| `keangnam-f04-core-bc-escalator-v` | Vertical Escalator / Moving-Walkway Core | Vertical boundary between `C02`/`C04`/`D01` (west) and `B07`/`B08`/`B09` (east), directly north of `Open space` | Long dark-bordered vertical rectangular well showing parallel dual escalator/travelator tracks. | `image-derived` *(operational status `unverified`)* | `unknown` | Model as non-traversable structural wall/void between Zone C/D east edge and `B07..B09`; pedestrians circulate around its north (`Canteen`) or south (`Open space`) ends. |
| `keangnam-f04-core-b-mid-stair` | Internal Stair / Service Pocket | East of `B05`/`B06` and west of Zone B main vertical corridor | Compact dark-outlined stair/utility block tucked behind `B05` and `B06`. | `unverified` | `unknown` | Non-routable structural block; do not label as emergency egress. |
| `keangnam-f04-core-e-mep` | Zone E MEP & Service Cluster | South podium row between `E06` (west) and `E05` (east) | Gray service bay containing three vertically stacked technical boxes (`EPS`, `TPS`, and sub-legible 3rd box) alongside dark stair/equipment graphics. | `unverified` | `restricted` | Non-routable technical block (`accessStatus: "restricted"`). |
| `keangnam-f04-core-ab-north` | High-Rise Tower Core (North) | Central spine between `B03..B07` (west) and `A03..A05-2` (east) | Heavy black structural core walls enclosing multiple high-rise elevator banks, `PS`/`EPS`/`TPS` shafts, internal elevator lobby (`SẢNH THANG MÁY`), enclosed fire stair, and **blue `Restrooms AB` band (`POI-03`)**. | `image-derived` *(lift access `unverified`)* | `unknown` *(Restrooms AB `public`)* | Route pedestrians **around** the perimeter corridors of the core and **into `Restrooms AB` only**; do **not** route through high-rise tower elevator banks (`unverified` whether they serve UPD). |
| `keangnam-f04-core-ab-mid` | High-Rise Tower Core (Middle) | Central spine between `B08` (west) and `A06` (east) | Heavy black core island enclosing two horizontal rows of 4 high-rise elevator shafts (`8` cars) flanked by `TPS`/`EPS` end shafts. | `unverified` | `unknown` | Solid non-routable core island; east–west cross-corridors north and south of this island are fully open and routable. |
| `keangnam-f04-core-ab-south` | High-Rise Tower Core (South) | Central spine between `B09`/`B10` (west) and `A07..A08` (east), north of `A11` | Heavy black core island enclosing elevator rows, enclosed dual stairs, east-side `SẢNH THANG MÁY` lobby, and `PS`/`EPS` utility shafts. | `unverified` | `unknown` | Solid non-routable core island; do not expose internal tower lifts as public campus elevators without on-site verification. |
| `keangnam-f04-core-ab-south-pockets` | Twin South Lift / Shaft Pockets | Flanking the south-center recess between `A11` (west) and `A09`/`A10` corridor (east) | Two symmetrical small vertical 2-shaft dark blocks protruding north of the south perimeter wall. | `unverified` | `restricted` | Non-routable structural/shaft obstacles. |
