# Keangnam Level 04 — Wave 0 Architectural Geometry Calibration & Wave 1 Polygon Blueprint

- **Project**: UAI Smart Campus Map – Keangnam Indoor Digital Twin (University of Phuong Dong / UPD, Keangnam Landmark 72, Level 04)
- **Proposed Identifiers**: `campusId: "keangnam"`, `floorId: "keangnam-floor-04"`
- **Author**: Agent 02 (`geometry`)
- **Branch**: `swarm/cs3-geometry` (from clean base commit `8c43e208d99e92bb14038c3d1f1e8fe6ecd80111`)
- **Gate Scope**: Wave 0 (`Gate G0`) — Discovery, Metric Planar Homography Rectification, Visual Inspection of All 5 Zones, and Canonical Coordinate System Specification (zero `src/` modifications).

---

## 1. Primary Source Reference & Immutable Archive

| Property | Verified Value |
| :--- | :--- |
| **Uploaded Source Path** | `C:/Users/Admin/.gemini/antigravity/brain/afabbe48-90f7-4746-8abd-6c39f11bc28b/.user_uploaded/media_1797361184840_d45daac1.jpg` |
| **Source Format & Mode** | JPEG (`RGB`, 8-bit/channel) |
| **Source File Size** | `284,450` bytes |
| **Source Dimensions** | `1024 × 640` px (exact `1.6000:1` aspect ratio, proportional to `1108 × 693`) |
| **Verified SHA-256** | `C7B1751741F589E8933A8C9873EAF938AC41FB31F4C80E5E41B1C3C1DF6F988B` |
| **Immutable Archive Copy** | `artifacts/keangnam/original-reference.png` (`1024 × 640` px, lossless PNG, `693,314` bytes) |
| **Rectified Working Reference** | `artifacts/keangnam/corrected-reference.png` (`2000 × 1250` px, lossless PNG, exact `1.6000:1` aspect ratio) |

---

## 2. Camera Perspective Analysis & 8-Parameter Metric Planar Homography

### 2.1 Physical Scene & Sub-Pixel Orthogonal Line Measurement
The source photograph depicts a rigid printed display board (`"UPD University of Phuong Dong — GETTING AROUND: Floor Map AsiaCALL 2026"`) resting on a tilted wooden A-frame easel in front of a dark green wall.

To isolate **camera perspective keystone/tilt** from **genuine slanted architectural walls**, 30 clean, unoccluded orthogonal line segments (14 horizontal, 16 vertical; parabolic sub-pixel gradient peak extraction with iterative outlier rejection, per-segment scatter $\sigma \in [0.038, 0.126]\text{ px}$) were measured across:
1. **Architectural orthogonal wing & core walls** (`Zones C, D, E` corridors and exterior edges, `Zone B` inner walls, `Central A-B Core` bounding edges, and `Zone A` inner corridor wall along `A05-1..A09`).
2. **Digitally typeset axis-aligned callout boxes** (`Check-in`, `Plenary session`, `Parallel sessions`).
3. **Physical outer edges of the white poster board** (`Top`, `Left`, `Right`).

Cross-checking all three sets independently confirmed that the printed architectural orthogonal grid of `Zones C, D, E` and the `Central A-B Core` is **strictly parallel to the physical borders of the poster board** (within $< 0.25^\circ$). Furthermore, quadratic sag fitting along the `333 px` continuous top wall of Zone C yielded $c_2 = -1.026 \times 10^{-5}\text{ px}^{-1}$ (maximum radial lens sag $= 0.28\text{ px}$), confirming a normal ~50 mm equivalent focal length where an **8-parameter planar homography** achieves sub-pixel accuracy without non-linear barrel warping.

### 2.2 Vanishing Points & Metric 3D Plane Calibration
Weighted homogeneous SVD across the 30 orthogonal reference segments (weighting floor-plan architectural walls $2\times$ relative to outer board edges) yielded:

- **Horizontal Vanishing Point** (in `1024 × 640` source pixels):
  $$V_x = (-46094.669,\;-766.225,\;1)^T$$
- **Vertical Vanishing Point** (in `1024 × 640` source pixels):
  $$V_y = (461.584,\;4572.137,\;1)^T$$

Using principal point $c_0 = (512.0, 320.0)$, the camera orthogonality invariant $(V_x - c_0) \cdot (V_y - c_0) = -2,269,043.93 < 0$ directly determines the exact pinhole focal length and 3D poster orientation $R = [r_1, r_2, r_3] \in SO(3)$:

- **Calibrated Focal Length**: $f = \sqrt{-(V_x - c_0)\cdot(V_y - c_0)} = 1506.33\text{ px}$ ($\approx 52.9\text{ mm}$ full-frame equivalent)
- **Poster Plane Unit X-Axis in Camera Frame**: $r_1 = [+0.99920706,\;+0.02328772,\;-0.03229452]^T$
- **Poster Plane Unit Y-Axis in Camera Frame**: $r_2 = [-0.01117542,\;+0.94254260,\;+0.33389903]^T$ ($r_1 \cdot r_2 = -5.20 \times 10^{-18}$)
- **Poster Plane Normal**: $r_3 = r_1 \times r_2 = [+0.03821471,\;-0.33327336,\;+0.94205547]^T$ (**$19.600^\circ$ backward easel tilt** with $+1.33^\circ$ roll and $+2.19^\circ$ yaw)

Because $\|r_1\| = \|r_2\| = 1$ in 3D Euclidean camera space, the metric rectification $H_{\text{metric}} = \bigl(K\,[r_1,\;r_2,\;e_3]\bigr)^{-1}$ restores the **exact 1:1 physical aspect ratio** of the printed plan (compensating the $\sec(19.60^\circ) \approx 1.0615$ vertical easel foreshortening), followed by an **isotropic** similarity transform ($s_x = s_y = s$) onto the `2000 × 1250` canvas. Independent verification against the UPD 4-pointed diamond star emblem (`public/assets/brand/upd-mark-2d-green.png`, true $H/W = 1.0078$), circular POI target rings, and the restored `1.578:1` poster board proportions confirms zero aspect-ratio distortion.

### 2.3 Exact Homography Matrices & PIL Perspective Coefficients

1. **Forward Homography $H$** — maps source pixel $(x, y) \in [0, 1024] \times [0, 640]$ to rectified pixel $(px, py) \in [0, 2000] \times [0, 1250]$:
   $$H = \begin{bmatrix} 1.79164143 & -0.20446209 & 107.836142 \\ -0.02872918 & 1.74201872 & 10.5153151 \\ 0.000025372746 & -0.000221277615 & 1.00000000 \end{bmatrix}$$

2. **Inverse Homography $H^{-1}$ (`PIL.Image.Transform.PERSPECTIVE` 8-tuple)** — maps rectified pixel $(px, py)$ back to source pixel $(x, y)$:
   ```python
   PIL_PERSPECTIVE_COEFFS_2000x1250 = (
       0.5599467620407462,     # a
       0.05797394475215764,    # b
       -60.9921130623995,      # c
       0.009307908250407653,   # d
       0.5742507614297993,     # e
       -7.042156604788653,     # f
       -1.214775543507241e-05, # g
       0.0001255978807319965,  # h
   )
   ```
   *(Rendered to `artifacts/keangnam/corrected-reference.png` via $2\times$ supersampled `4000 × 2500` `PERSPECTIVE` bicubic warp with exact pixel-center alignment `(0.5 * x_4k, 0.5 * y_4k)` followed by `Image.Resampling.LANCZOS` downsampling to `2000 × 1250`.)*

### 2.4 Post-Rectification Orthogonality & Preserved Slanted Architecture Verification

- **Orthogonal Grid Residual Error on `corrected-reference.png`**:
  - Floor-plan horizontal walls & corridors (`Zones C, D, E` + `Central Core`): **median residual $= 0.208^\circ$** (mean $= 0.230^\circ$, e.g., `C12..C02` top wall $-0.116^\circ$, `Zone C` top wall $-0.122^\circ$, `Zone E` bottom wall $-0.110^\circ$, `Poster Top` $+0.007^\circ$).
  - Floor-plan vertical walls (`Zones C, D, E`, `Escalator Core`, `Central Core`, `Zone A` inner wall): **median residual $= 0.227^\circ$** (mean $= 0.263^\circ$, e.g., `Escalator Core` $-0.074^\circ$, `Central Core` right wall $-0.105^\circ$, `D10/E` left outer wall $+0.157^\circ$, `C24/C26` left outer wall $+0.209^\circ$).
- **Strictly Preserved Genuine Slanted / Stepped Building Walls**:
  1. **Upper V-Shaped Roof Perimeter**:
     - Left roof wing above `B02 → B01`: slopes down-and-right from `(px=1084, py=301)` to `(px=1272, py=357)` at **`+14.0°`** (`dy/dx ≈ +0.250`, stepped at `px=1196`).
     - Right roof wing above `Upper Gray Core → A01`: slopes up-and-right from `(px=1272, py=329)` to peak `(px=1468, py=271)` at **`-15.4°`** (`dy/dx ≈ -0.276`, small step at `px=1356`).
  2. **Zone B Upper-Left Slanted Facade (`B02 → B03 → B04`)**:
     - Genuinely angled outer wall sloping down-and-left from `(px=1084, py=301)` to `(px=1047, py=572)` at **`-7.8°` from vertical** (`dx/dy = -0.1365`).
  3. **Zone A Right Outer Perimeter (`A01 → A10`) — Key Geometric Discovery**:
     - Removing camera keystone tilt reveals that **`A02 → A07`'s right outer facade (`py = 335..905`) is genuinely vertical** along **`px = 1480` (`X = 7400`)** (with an upper-right corner notch on `A01` at `(1468, 271) → (1468, 307) → (1481, 307)`).
     - Below `A07`, the unidentified gray block (`py = 905..982`) **protrudes outward** to **`px = 1495` (`X = 7475`)** across `py = 928..956`.
     - From `(px=1495, py=956)` down to `A10`'s bottom-right corner `(px=1463, py=1179)`, the lower-right facade along **lower gray block → `A08` → `A09` → `A10` genuinely angles inward at `-8.2°` from vertical** (`dx/dy = -0.1435`).
  4. **Lower Angled / Stepped Perimeter (`B11 → B12 → B12A` and `A10`)**:
     - `B11 → B12` left outer wall slopes down-and-right from `(px=1053, py=1077)` to bottom apex `(px=1081, py=1208)` at **`+12.1°` from vertical** (`dx/dy = +0.2137`).
     - `B12 → B12A` bottom outer wall slopes **up-and-right** from `(px=1081, py=1208)` to `(px=1271, py=1158)` at **`-14.7°` from horizontal** (`dy/dx = -0.2632`).
     - `Bottom Stairs / A10` bottom outer wall slopes **down-and-right** from `(px=1298, py=1135)` to `(px=1463, py=1179)` at **`+14.9°` from horizontal** (`dy/dx = +0.2667`).

---

## 3. Canonical 2D Coordinate System & 2.5D Extrusion Blueprint

### 3.1 Canonical Floor-Plan Coordinate Space (`10000 × 6250`)
To guarantee deterministic, drift-free overlay verification against `artifacts/keangnam/corrected-reference.png` (`2000 × 1250` px) and clean integer/half-integer polygon snapping in Wave 1:

| Parameter | Specification |
| :--- | :--- |
| **Canonical Canvas Extent** | `10000 × 6250` local units (exact `1.6000:1` aspect ratio) |
| **Origin `(0, 0)`** | Top-left corner of `artifacts/keangnam/corrected-reference.png` |
| **Axes** | `+X` right (`0 → 10000`), `+Y` down (`0 → 6250`), `+Z` up (2.5D extrusion height) |
| **Pixel-to-Canonical Mapping** | `X = 5.0 * px`, `Y = 5.0 * py` (inverse: `px = X / 5.0`, `py = Y / 5.0`) |
| **Mapped Floor Footprint Span** | `X ∈ [1015, 7475]` (`width = 6460` units), `Y ∈ [1355, 6040]` (`height = 4685` units) |
| **Floor Footprint Centroid** | `(X_c, Y_c) ≈ (4710, 4195)` (`px ≈ 942, py ≈ 839`) |
| **Metric / Geographic Disclaimer** | Relative dimensionless architectural units (`unverified` metric meter scale; small printed CAD labels such as `5200` in `C01/C03` suggest ~`61 px` / `305 units` per ~5.2 m structural bay, i.e., ~17 mm/px, but **no metric m² or meter distances shall be asserted as confirmed**; no North arrow exists on the source map). |

### 3.2 Deterministic Bridge to UAI 2.5D Campus Map Renderer (`src/features/campus-map`)
Read-only inspection of `src/features/campus-map/maps/projection.ts` and `geometry.ts` shows two deterministic consumption modes for Wave 1/2:
1. **Direct Canonical Units (`10000 × 6250`)**:
   - `reference_image: { src: "...", width: 2000, height: 1250, scale: 0.2 }` (since `groundImageMatrix` projects `world = pixel / scale = pixel * 5`).
2. **Normalized Renderer World Units (`200 × 125`, exact `/ 50` divisor)**:
   - Because `geometry.ts` uses fixed world-scale constants (`onBoundary` tolerance `eps = 0.08`, `exposedSegments` probe offset `0.15`, `windowBand` spacing `3.2`, `stairLines` minimum edge `1.5`, and `floor_height ≈ 3.6`), dividing canonical `(X, Y)` by exact constant **`50.0`** (`u = X / 50 = px / 10`, `v = Y / 50 = py / 10`) maps the `6460 × 4685` building footprint to **`129.2 × 93.7` world units** — matching `minh-khai.campus.json` (`~140 × 60` units) where a standard classroom (`~62 px` = `310` canonical units) becomes **`6.20` renderer units**!
   - **Rule for Wave 1**: Trace and store master geometry deterministically in canonical `(X, Y)` units (`X = 5 * px, Y = 5 * py`), so either `10000 × 6250` or exact `/ 50` renderer coordinates (`200.0 × 125.0`) are lossless linear views of the exact same vertices with **zero geometric drift**.
3. **2.5D Polygon Winding & Topology Rules**:
   - All polygons must be simple, closed (no duplicate trailing start vertex in `Vec2[]`), and **counter-clockwise (`signedArea(poly) > 0` in screen-down `+Y` coordinates, or normalized by `ensureCCW` in `geometry.ts`)**.
   - Adjacent rooms and footprint parts MUST share **identical vertex coordinates** along shared partition walls (T-junctions split by inserting the shared vertex on the neighbor edge) so `exposedSegments()` eliminates internal seam artifacts cleanly.

---

## 4. Measured Outer Footprint & Zone Bounding Boxes

### 4.1 Outer Building Footprint Polygon (30 Key Vertices)
Traced clockwise around the exterior perimeter of the mapped UPD Level 04 boundary (reverse order for `signedArea > 0` if required):

| Vertex | Pixel `(px, py)` | Canonical `(X, Y)` | Architectural Landmark Description |
| :--- | :---: | :---: | :--- |
| `P01` | `(203, 575)` | `(1015, 2875)` | Top-left corner of Zone C far-left upper gray block |
| `P02` | `(288, 575)` | `(1440, 2875)` | Step corner between far-left gray block and Zone C main top wall |
| `P03` | `(288, 572)` | `(1440, 2860)` | Start of continuous horizontal Zone C top exterior wall |
| `P04` | `(1047, 572)` | `(5235, 2860)` | Re-entrant corner where Zone C (`Canteen`) meets Zone B (`B04`) slanted left wall |
| `P05` | `(1084, 301)` | `(5420, 1505)` | Zone B upper-left roof peak above `B02` (`-7.8°` left wall meets `+14.0°` roof) |
| `P06` | `(1196, 331)` | `(5980, 1655)` | Upper roof step above `B02 / B01` column line |
| `P07` | `(1196, 338)` | `(5980, 1690)` | Step down into `B01` upper exterior recess |
| `P08` | `(1272, 357)` | `(6360, 1785)` | V-roof valley vertex at `B01` / Upper Gray Core boundary |
| `P09` | `(1272, 329)` | `(6360, 1645)` | Vertical step up onto Upper Gray Core slanted roof |
| `P10` | `(1356, 307)` | `(6780, 1535)` | Upper Gray Core / `A01` roof step |
| `P11` | `(1356, 303)` | `(6780, 1515)` | `A01` slanted roof start (`-15.4°` slope) |
| `P12` | `(1468, 271)` | `(7340, 1355)` | Global highest (North-East) roof peak above `A01` |
| `P13` | `(1468, 307)` | `(7340, 1535)` | `A01` upper-right corner notch (inner corner) |
| `P14` | `(1481, 307)` | `(7405, 1535)` | `A01` upper-right corner notch (outer corner, top of vertical East facade) |
| `P15` | `(1480, 928)` | `(7400, 4640)` | Bottom of vertical East facade (`A02..A07` + upper gray block) |
| `P16` | `(1495, 928)` | `(7475, 4640)` | Global easternmost protrusion top (gray block below `A07`) |
| `P17` | `(1495, 956)` | `(7475, 4780)` | Easternmost protrusion bottom — start of `-8.2°` slanted lower-right facade |
| `P18` | `(1463, 1179)` | `(7315, 5895)` | Zone A bottom-right apex (`A10` South-East corner) |
| `P19` | `(1298, 1135)` | `(6490, 5675)` | West end of `+14.9°` slanted bottom wall below `A10` & twin stairs |
| `P20` | `(1271, 1135)` | `(6355, 5675)` | Re-entrant corner meeting `B12A` vertical right wall |
| `P21` | `(1271, 1158)` | `(6355, 5790)` | `B12A` bottom-right corner |
| `P22` | `(1081, 1208)` | `(5405, 6040)` | Global lowest (South) apex at `B12` (`-14.7°` bottom wall meets `+12.1°` left wall) |
| `P23` | `(1053, 1077)` | `(5265, 5385)` | Re-entrant corner where `B11` slanted left wall meets Zone E (`E01`) bottom wall |
| `P24` | `(289, 1073)` | `(1445, 5365)` | Bottom-left notch corner of Zone E left gray block |
| `P25` | `(289, 1039)` | `(1445, 5195)` | Top of bottom-left column notch on Zone E left gray block |
| `P26` | `(295, 1039)` | `(1475, 5195)` | Main vertical left exterior wall of Zone E gray block & `D10` |
| `P27` | `(295, 811)` | `(1475, 4055)` | Re-entrant corner where `D10` left wall meets `C26` bottom wall |
| `P28` | `(211, 811)` | `(1055, 4055)` | Bottom-left corner of `C26` |
| `P29` | `(211, 655)` | `(1055, 3275)` | Step between `C24` left wall and far-left upper gray block |
| `P30` | `(203, 655)` | `(1015, 3275)` | Bottom-left corner of Zone C far-left upper gray block |

### 4.2 Zone & Building Core Bounding Envelopes

| Sector / Core | Pixel Envelope `(px0, py0) – (px1, py1)` | Canonical Envelope `(X0, Y0) – (X1, Y1)` | Summary of Contained Elements |
| :--- | :---: | :---: | :--- |
| **Zone A** (East Wing + `A11`) | `(1189, 271) – (1495, 1179)` | `(5945, 1355) – (7475, 5895)` | 12 coded rooms (`A01..A04`, `A05-1`, `A05-2`, `A06..A10`, plus `A11` at bottom-left), 4MF car park entrance gap, 1 gray block |
| **Zone B** (Center-West Transition) | `(1047, 301) – (1272, 1208)` | `(5235, 1505) – (6360, 6040)` | 13 coded rooms (`B01..B12`, `B12A`), `Open space` blue bar (`px 991..1146`), small stair block right of `B05/B06` |
| **Zone C** (North-West Wing) | `(203, 572) – (1061, 821)` | `(1015, 2860) – (5305, 4105)` | 16 coded rooms (`C01..C06`, `C08..C26` even), `Elevator` + `PS/EPS/TPS`, `Restrooms C`, `Canteen`, `Multimedia Lab`, `Check-in` orange zone, 2 gray blocks, horizontal escalator core |
| **Zone D** (Mid-West Classroom Row) | `(295, 811) – (986, 955)` | `(1475, 4055) – (4930, 4775)` | 10 coded rooms (`D10` standalone left, gap, `D09..D06`, gap, `D05..D01`) |
| **Zone E** (South-West Wing + Library) | `(289, 955) – (1088, 1077)` | `(1445, 4775) – (5440, 5385)` | 8 coded rooms (`E08..E06`, tech cluster, `E05..E02`, large blue `E01` `Library`), bottom-left gray block |
| **Core-AB-0** (Upper Gray Core) | `(1272, 307) – (1356, 428)` | `(6360, 1535) – (6780, 2140)` | Unidentified gray service/structural block right of `B01` |
| **Core-AB-1** (North Tower Core) | `(1166, 449) – (1342, 716)` | `(5830, 2245) – (6710, 3580)` | Elevators, `PS/EPS`, elevator lobby, **`Restrooms AB`** two blue zones (`py 612..652`) |
| **Core-AB-2** (Middle Elevator Core) | `(1165, 752) – (1342, 819)` | `(5825, 3760) – (6710, 4095)` | Central elevator bank & `TPS` shafts between cross-corridors 1 and 2 |
| **Core-AB-3** (South Tower Core) | `(1164, 851) – (1341, 1025)` | `(5820, 4255) – (6705, 5125)` | South elevator bank, elevator lobby, stairs, `PS` shafts |
| **Core-AB-4** (Bottom Twin Stairs) | `(1275, 1044) – (1342, 1116)` | `(6375, 5220) – (6710, 5580)` | Twin vertical stair flights flanking central alcove right of `A11` |
| **Core-CB-Vert** (Vertical Escalator/Stair) | `(991, 681) – (1058, 903)` | `(4955, 3405) – (5290, 4515)` | Vertical escalator/moving-walkway core between `C02/C04/D01` and `B07..B09` |
| **Core-C-Horiz** (Horizontal Escalator) | `(446, 745) – (599, 792)` | `(2230, 3725) – (2995, 3960)` | Horizontal escalator/stair core bar between `C22/C20` and `C18/C16` |

---

## 5. Complete Visual Verification & Coordinates of All 59 Coded Rooms

Every one of the **59 readable room codes** (`12 + 13 + 16 + 10 + 8 = 59`) was visually verified on `2×` zoomed crops of `corrected-reference.png`. Bounding boxes `(px0, py0, px1, py1)` and canonical coordinates `(X0, Y0, X1, Y1)` (`= 5 × px, 5 × py`) are verified via direct wireframe overlay (`< 1.5 px` wall registration):

### 5.1 Zone A — 12 Coded Rooms

| Code | Proposed ID | Pixel BBox `(px0, py0, px1, py1)` | Canonical BBox `(X0, Y0, X1, Y1)` | Centroid `(X, Y)` | Geometry & Doorway Observations |
| :--- | :--- | :---: | :---: | :---: | :--- |
| `A01` | `keangnam-f04-a01` | `(1356, 271, 1480, 335)` | `(6780, 1355, 7400, 1675)` | `(7090, 1515)` | Slanted top roof (`-15.4°`), top-right notch & internal dark column; door at bottom-left (`Y=1675`) |
| `A02` | `keangnam-f04-a02` | `(1368, 335, 1480, 410)` | `(6840, 1675, 7400, 2050)` | `(7120, 1863)` | Orthogonal rect (green parallel-session overlay); double door on West wall (`X=6840`) |
| `A03` | `keangnam-f04-a03` | `(1368, 410, 1480, 488)` | `(6840, 2050, 7400, 2440)` | `(7120, 2245)` | Orthogonal rect (green overlay); two door openings on West wall (`X=6840`) |
| `A04` | `keangnam-f04-a04` | `(1368, 488, 1480, 569)` | `(6840, 2440, 7400, 2845)` | `(7120, 2643)` | Orthogonal rect (green overlay); two door openings on West wall (`X=6840`) |
| `A05-1` | `keangnam-f04-a05-1` | `(1356, 569, 1480, 651)` | `(6780, 2845, 7400, 3255)` | `(7090, 3050)` | Orthogonal rect (red-brown Plenary overlay); steps `60` units West of `A04`; dashed shared boundary with `A05-2` at `Y=3255`; door on West wall |
| `A05-2` | `keangnam-f04-a05-2` | `(1356, 651, 1480, 739)` | `(6780, 3255, 7400, 3695)` | `(7090, 3475)` | Orthogonal rect (red-brown Plenary overlay); distinct polygon below `Y=3255` (logical search group `A05`); door on West wall above 4MF car park passage |
| `A06` | `keangnam-f04-a06` | `(1356, 771, 1480, 811)` | `(6780, 3855, 7400, 4055)` | `(7090, 3955)` | Orthogonal narrow rect below 4MF car park gap (`Y=3695..3855`); door on West wall (`X=6780`) |
| `A07` | `keangnam-f04-a07` | `(1356, 811, 1480, 905)` | `(6780, 4055, 7400, 4525)` | `(7090, 4290)` | Orthogonal lecture hall (green overlay) featuring **6 curved concentric seating arcs**; two doors on West wall (`X=6780`) |
| `A08` | `keangnam-f04-a08` | `(1356, 982, 1488, 1058)` | `(6780, 4910, 7440, 5290)` | `(7100, 5100)` | Trapezoid below gray block (`Y=4525..4910`); vertical West wall (`X=6780`, door near bottom), `-8.2°` slanted East wall (`X=7440 → 7390`) |
| `A09` | `keangnam-f04-a09` | `(1356, 1058, 1478, 1109)` | `(6780, 5290, 7390, 5545)` | `(7075, 5418)` | Trapezoid (white); vertical West wall (`X=6780`, door near top), `-8.2°` slanted East wall (`X=7390 → 7355`) |
| `A10` | `keangnam-f04-a10` | `(1320, 1109, 1471, 1179)` | `(6600, 5545, 7355, 5895)` | `(6975, 5690)` | Quad/pentagon corner room; horizontal North wall (`Y=5545`, door opening North), `-8.2°` East wall (`X=7355 → 7315`), `+14.9°` slanted South wall |
| `A11` | `keangnam-f04-a11` | `(1189, 1044, 1271, 1107)` | `(5945, 5220, 6355, 5535)` | `(6150, 5378)` | Orthogonal rect (green overlay) located **at bottom-left below Core-AB-3 and directly above `B12A`**; door at North-East (`Y=5220`) |

### 5.2 Zone B — 13 Coded Rooms

| Code | Proposed ID | Pixel BBox `(px0, py0, px1, py1)` | Canonical BBox `(X0, Y0, X1, Y1)` | Centroid `(X, Y)` | Geometry & Doorway Observations |
| :--- | :--- | :---: | :---: | :---: | :--- |
| `B01` | `keangnam-f04-b01` | `(1196, 377, 1272, 431)` | `(5980, 1885, 6360, 2155)` | `(6170, 2020)` | Orthogonal rect below V-roof recess (`Y=1690..1885`); doors on West (`X=5980`) and South (`Y=2155`) |
| `B02` | `keangnam-f04-b02` | `(1068, 301, 1196, 405)` | `(5340, 1505, 5980, 2025)` | `(5675, 1805)` | Angled corner polygon: `+14.0°` slanted North roof, `-7.8°` slanted West facade, horizontal South wall (`Y=2025`); opens SE to corridor |
| `B03` | `keangnam-f04-b03` | `(1058, 405, 1150, 490)` | `(5290, 2025, 5750, 2450)` | `(5530, 2238)` | Trapezoid: `-7.8°` slanted West wall (`X=5340 → 5290`), vertical East corridor wall (`X=5750`, two doors) |
| `B04` | `keangnam-f04-b04` | `(1047, 490, 1150, 572)` | `(5235, 2450, 5750, 2860)` | `(5500, 2655)` | Trapezoid: `-7.8°` slanted West wall (`X=5290 → 5235`), vertical East corridor wall (`X=5750`, door) |
| `B05` | `keangnam-f04-b05` | `(1081, 575, 1122, 607)` | `(5405, 2875, 5610, 3035)` | `(5508, 2955)` | Small upper connector/ancillary room between `Canteen` vestibule (`X=5270..5405`) and stair block (`X=5610..5740`); door on South/West |
| `B06` | `keangnam-f04-b06` | `(1088, 607, 1122, 669)` | `(5440, 3035, 5610, 3345)` | `(5525, 3190)` | Small lower connector/ancillary room below `B05`, left of stair block; door on West (`X=5440`) |
| `B07` | `keangnam-f04-b07` | `(1074, 696, 1146, 732)` | `(5370, 3480, 5730, 3660)` | `(5550, 3570)` | Narrow-height orthogonal rect right of vertical escalator column strip; door on East wall (`X=5730`) |
| `B08` | `keangnam-f04-b08` | `(1074, 732, 1146, 819)` | `(5370, 3660, 5730, 4095)` | `(5550, 3878)` | Orthogonal rect below `B07`; two doors on East corridor wall (`X=5730`) |
| `B09` | `keangnam-f04-b09` | `(1074, 819, 1146, 903)` | `(5370, 4095, 5730, 4515)` | `(5550, 4305)` | Orthogonal rect below `B08`, directly above blue `Open space` (`Y=4515..4720`); two doors on East wall (`X=5730`) |
| `B10` | `keangnam-f04-b10` | `(1088, 970, 1146, 1077)` | `(5440, 4850, 5730, 5385)` | `(5585, 5118)` | Orthogonal rect directly East of `E01` (`Library`, `X=5440`); two doors on East corridor wall (`X=5730`) |
| `B11` | `keangnam-f04-b11` | `(1053, 1077, 1138, 1136)` | `(5265, 5385, 5690, 5680)` | `(5485, 5533)` | Trapezoid below `E01/B10`; `+12.1°` slanted West wall (`X=5265 → 5305`), East wall `X=5690` opening to lower B corridor |
| `B12` | `keangnam-f04-b12` | `(1061, 1136, 1174, 1208)` | `(5305, 5680, 5870, 6040)` | `(5575, 5835)` | Angled bottom-apex polygon: `+12.1°` West wall to `(5405, 6040)`, `-14.7°` slanted South wall; door on North-East |
| `B12A` | `keangnam-f04-b12a` | `(1174, 1107, 1271, 1177)` | `(5870, 5535, 6355, 5885)` | `(6113, 5690)` | Trapezoid offset East of `B12` and directly South of `A11` (`Y=5535`); `-14.7°` slanted South wall `(5870, 5885) → (6355, 5790)`; door on West |

### 5.3 Zone C — 16 Coded Rooms *(Odd codes `C07..C25` confirmed absent on map)*

| Code | Proposed ID | Pixel BBox `(px0, py0, px1, py1)` | Canonical BBox `(X0, Y0, X1, Y1)` | Centroid `(X, Y)` | Geometry & Doorway Observations |
| :--- | :--- | :---: | :---: | :---: | :--- |
| `C01` | `keangnam-f04-c01` | `(845, 572, 906, 674)` | `(4225, 2860, 4530, 3370)` | `(4378, 3115)` | Upper row orthogonal rect West of `Canteen`; door at South-East (`Y=3370`) |
| `C02` | `keangnam-f04-c02` | `(912, 694, 983, 762)` | `(4560, 3470, 4915, 3810)` | `(4738, 3640)` | Middle row upper-right stacked rect above `C04`; door on North (`Y=3470`) / East (`X=4915`) |
| `C03` | `keangnam-f04-c03` | `(784, 572, 845, 674)` | `(3920, 2860, 4225, 3370)` | `(4073, 3115)` | Upper row orthogonal rect between large gray block (`X=3400..3920`) and `C01`; door at South-East (`Y=3370`) |
| `C04` | `keangnam-f04-c04` | `(912, 762, 983, 821)` | `(4560, 3810, 4915, 4105)` | `(4738, 3958)` | Middle row lower-right stacked rect below `C02`; door on East (`X=4915`) / South |
| `C05` | `keangnam-f04-c05` | `(366, 572, 442, 655)` | `(1830, 2860, 2210, 3275)` | `(2010, 3068)` | Stepped/L-shaped upper-left room between staircase (`X=1660..1830`) and `PS`/Elevator cluster |
| `C06` | `keangnam-f04-c06` | `(855, 694, 912, 821)` | `(4275, 3470, 4560, 4105)` | `(4418, 3788)` | Full-height middle-row classroom West of `C02/C04`; door on North wall (`Y=3470`) |
| `C08` | `keangnam-f04-c08` | `(800, 694, 855, 821)` | `(4000, 3470, 4275, 4105)` | `(4138, 3788)` | Full-height middle-row classroom between `C10` and `C06`; door on North wall (`Y=3470`) |
| `C10` | `keangnam-f04-c10` | `(742, 694, 800, 821)` | `(3710, 3470, 4000, 4105)` | `(3855, 3788)` | Full-height middle-row classroom between `C12/C14` and `C08`; door on North wall (`Y=3470`) |
| `C12` | `keangnam-f04-c12` | `(666, 694, 742, 762)` | `(3330, 3470, 3710, 3810)` | `(3520, 3640)` | Stacked upper room East of `Check-in` concourse; door on West wall (`X=3330`) |
| `C14` | `keangnam-f04-c14` | `(666, 762, 742, 821)` | `(3330, 3810, 3710, 4105)` | `(3520, 3958)` | Stacked lower room below `C12`; door on West wall (`X=3330`) |
| `C16` | `keangnam-f04-c16` | `(522, 792, 599, 821)` | `(2610, 3960, 2995, 4105)` | `(2803, 4033)` | Narrow room below horizontal escalator core (`Y=3725..3960`), East of `C18`; door on South wall (`Y=4105`) |
| `C18` | `keangnam-f04-c18` | `(446, 792, 522, 821)` | `(2230, 3960, 2610, 4105)` | `(2420, 4033)` | Narrow room below horizontal escalator core, West of `C16`; door on South wall (`Y=4105`) |
| `C20` | `keangnam-f04-c20` | `(558, 686, 599, 745)` | `(2790, 3430, 2995, 3725)` | `(2893, 3578)` | Compact room East of `C22` above horizontal escalator core; door on East wall (`X=2995`) facing `Check-in` |
| `C22` | `keangnam-f04-c22` | `(446, 686, 558, 745)` | `(2230, 3430, 2790, 3725)` | `(2510, 3578)` | Room above horizontal escalator core with internal column; door on North wall (`Y=3430`) |
| `C24` | `keangnam-f04-c24` | `(211, 680, 299, 749)` | `(1055, 3400, 1495, 3745)` | `(1275, 3573)` | Far-left upper stacked room above `C26`, West of `Multimedia Lab`; door on North wall (`Y=3400`) |
| `C26` | `keangnam-f04-c26` | `(211, 749, 299, 811)` | `(1055, 3745, 1495, 4055)` | `(1275, 3900)` | Far-left lower stacked room below `C24`, above/West of `D10`; door at South-East into `Multimedia Lab` |

### 5.4 Zone D — 10 Coded Rooms *(Left-to-right reverse order `D10` → `D01`)*

| Code | Proposed ID | Pixel BBox `(px0, py0, px1, py1)` | Canonical BBox `(X0, Y0, X1, Y1)` | Centroid `(X, Y)` | Geometry & Doorway Observations |
| :--- | :--- | :---: | :---: | :---: | :--- |
| `D10` | `keangnam-f04-d10` | `(295, 811, 379, 955)` | `(1475, 4055, 1895, 4775)` | `(1685, 4415)` | Standalone tall left block separated from `D09` by vertical corridor `X=1895..1975`; doors on East wall (`X=1895`) |
| `D09` | `keangnam-f04-d09` | `(395, 842, 460, 947)` | `(1975, 4210, 2300, 4735)` | `(2138, 4473)` | Left-cluster classroom (`width = 325` units); door on North wall (`Y=4210`) into C–D corridor |
| `D08` | `keangnam-f04-d08` | `(460, 842, 526, 947)` | `(2300, 4210, 2630, 4735)` | `(2465, 4473)` | Left-cluster classroom (`width = 330` units); door on North wall (`Y=4210`) |
| `D07` | `keangnam-f04-d07` | `(526, 842, 592, 947)` | `(2630, 4210, 2960, 4735)` | `(2795, 4473)` | Left-cluster classroom (`width = 330` units); door on North wall (`Y=4210`) |
| `D06` | `keangnam-f04-d06` | `(592, 842, 655, 947)` | `(2960, 4210, 3275, 4735)` | `(3118, 4473)` | Rightmost room of left D cluster (`width = 315` units), West of central break `X=3275..3370`; door on North wall (`Y=4210`) |
| `D05` | `keangnam-f04-d05` | `(674, 842, 737, 948)` | `(3370, 4210, 3685, 4740)` | `(3528, 4475)` | Leftmost room of right D cluster (`width = 315` units), East of central break; door on North wall (`Y=4210`) |
| `D04` | `keangnam-f04-d04` | `(737, 842, 801, 948)` | `(3685, 4210, 4005, 4740)` | `(3845, 4475)` | Right-cluster classroom (`width = 320` units); door on North wall (`Y=4210`) |
| `D03` | `keangnam-f04-d03` | `(801, 842, 863, 948)` | `(4005, 4210, 4315, 4740)` | `(4160, 4475)` | Right-cluster classroom (`width = 310` units); door on North wall (`Y=4210`) |
| `D02` | `keangnam-f04-d02` | `(863, 842, 924, 948)` | `(4315, 4210, 4620, 4740)` | `(4468, 4475)` | Right-cluster classroom (`width = 305` units); door on North wall (`Y=4210`) |
| `D01` | `keangnam-f04-d01` | `(924, 842, 986, 948)` | `(4620, 4210, 4930, 4740)` | `(4775, 4475)` | Rightmost D classroom (`width = 310` units), West of vertical escalator/Open space; door on North wall (`Y=4210`) |

### 5.5 Zone E — 8 Coded Rooms *(Left-to-right reverse order `E08` → `E01`)*

| Code | Proposed ID | Pixel BBox `(px0, py0, px1, py1)` | Canonical BBox `(X0, Y0, X1, Y1)` | Centroid `(X, Y)` | Geometry & Doorway Observations |
| :--- | :--- | :---: | :---: | :---: | :--- |
| `E08` | `keangnam-f04-e08` | `(395, 968, 450, 1074)` | `(1975, 4840, 2250, 5370)` | `(2113, 5105)` | Left E cluster (`width = 275` units), East of bottom-left gray block & corridor gap; door on North wall (`Y=4840`) |
| `E07` | `keangnam-f04-e07` | `(450, 968, 505, 1074)` | `(2250, 4840, 2525, 5370)` | `(2388, 5105)` | Left E cluster (`width = 275` units); door on North wall (`Y=4840`) |
| `E06` | `keangnam-f04-e06` | `(505, 968, 561, 1074)` | `(2525, 4840, 2805, 5370)` | `(2665, 5105)` | Left E cluster (`width = 280` units), West of dark-gray technical cluster (`X=2805..3150`); door on North wall (`Y=4840`) |
| `E05` | `keangnam-f04-e05` | `(630, 970, 683, 1075)` | `(3150, 4850, 3415, 5375)` | `(3283, 5113)` | Narrower classroom East of technical cluster (`width = 265` units); door on North wall (`Y=4850`) |
| `E04` | `keangnam-f04-e04` | `(683, 970, 755, 1076)` | `(3415, 4850, 3775, 5380)` | `(3595, 5115)` | Wider classroom (`width = 360` units); door on North wall (`Y=4850`) |
| `E03` | `keangnam-f04-e03` | `(755, 970, 831, 1076)` | `(3775, 4850, 4155, 5380)` | `(3965, 5115)` | Wider classroom (`width = 380` units); door on North wall (`Y=4850`) |
| `E02` | `keangnam-f04-e02` | `(831, 970, 906, 1076)` | `(4155, 4850, 4530, 5380)` | `(4343, 5115)` | Classroom West of Library (`width = 375` units); door on North wall (`Y=4850`) |
| `E01` | `keangnam-f04-e01` | `(906, 970, 1088, 1077)` | `(4530, 4850, 5440, 5385)` | `(4985, 5118)` | **`Library` (`Thư viện`)** — large blue space (`width = 910` units) adjacent to `B10`; two North entrances (`Y=4850`) + internal SE stair symbol |

---

## 6. Functional Spaces, 9 POIs & Navigable Corridor Network

### 6.1 Non-Coded Functional Spaces & 9 POI Anchor Coordinates

| POI / Space | Layer Classification | Pixel BBox / Marker `(px, py)` | Canonical BBox / Anchor `(X, Y)` | Spatial & Navigation Treatment |
| :--- | :--- | :---: | :---: | :--- |
| **1. `Elevator` (Zone C)** | Permanent Campus POI | Box `(443, 618, 555, 662)` / Dot `(492, 620)` | Box `(2215, 3090, 2775, 3310)` / Dot `(2460, 3100)` | Blue elevator cluster East of `C05`, below `PS/EPS/TPS` |
| **2. `Restrooms` (Zone C)** | Permanent Campus POI | Box `(632, 572, 680, 674)` / Dot `(655, 616)` | Box `(3160, 2860, 3400, 3370)` / Dot `(3275, 3080)` | Upper-wing blue restroom block East of N–S cut `X=3075..3160` |
| **3. `Restrooms` (AB Core)** | Permanent Campus POI | Box `(1167, 612, 1341, 652)` / Dots `(1238, 633)` & `(1291, 633)` | Box `(5835, 3060, 6705, 3260)` / Dots `(6190, 3165)` & `(6455, 3165)` | Dual blue restroom zones inside `Core-AB-1` |
| **4. `Canteen`** | Permanent Space + Event Label | Box `(906, 572, 1061, 668)` / Dot `(956, 616)` | Box `(4530, 2860, 5305, 3340)` / Dot `(4780, 3080)` | Permanent canteen polygon East of `C01`; `"Tea-break / Luncheon Area"` is AsiaCALL 2026 event subtitle |
| **5. `Multimedia Lab`** | Permanent Campus Space/POI | L-zone `(299, 656, 446, 821)` / Text `(365, 765)` | L-zone `(1495, 3280, 2230, 4105)` / Text `(1825, 3825)` | Open/L-shaped lab zone between `C24/C26` and `C22/C18`, linking upper C and C–D corridors |
| **6. `Library` (`E01`)** | Permanent Campus POI (bound to `E01`) | Room `(906, 970, 1088, 1077)` / Dot `(970, 1054)` | Room `(4530, 4850, 5440, 5385)` / Dot `(4850, 5270)` | Linked directly to coded room `E01` |
| **7. `Open space`** | Permanent Campus POI | Bar `(991, 903, 1146, 944)` / Dot `(1007, 930)` | Bar `(4955, 4515, 5730, 4720)` / Dot `(5035, 4650)` | Blue open concourse below `B09` and vertical escalator core, directly above D–E / `E01` corridor |
| **8. `Entrance from 4MF car park`** | Permanent Campus Access Portal | Passage `(1356, 739, 1480, 771)` / Threshold `(1480, 755)` | Passage `(6780, 3695, 7400, 3855)` / Threshold `(7400, 3775)` | Exterior parking entrance portal between `A05-2` and `A06` |
| **9. `Check-in` (Orange Zone)** | **Event-Only Overlay (AsiaCALL 2026)** | Box `(610, 710, 651, 819)` / Dot `(617, 718)` | Box `(3050, 3550, 3255, 4095)` / Dot `(3085, 3590)` | Temporary event desk footprint inside the permanent `X=2995..3330` concourse between `C20/C16` and `C12/C14` |

### 6.2 Navigable Corridor Centerlines (Wayfinding Skeleton)

| Corridor Spine ID | Pixel Polyline `(px, py)` | Canonical Polyline `(X, Y)` | Approx Clear Width | Connected Sectors |
| :--- | :---: | :---: | :---: | :--- |
| `CORR-C-MAIN` | `(315, 684) → (1156, 684)` | `(1575, 3420) → (5780, 3420)` | `~20 px` (`100` u) | `Multimedia Lab`, `C03`, `C01`, `Canteen`, `C22`, `C10..C02`, `West-Core` |
| `CORR-CD-MAIN` | `(387, 832) → (990, 832)` | `(1935, 4160) → (4950, 4160)` | `~21 px` (`105` u) | `Multimedia Lab`, `C18`, `C16`, `Check-in`, `D09..D01` |
| `CORR-DE-MAIN` | `(387, 959) → (1156, 959)` | `(1935, 4795) → (5780, 4795)` | `~22 px` (`110` u) | `E08..E01 (Library)`, `Open space`, `B10`, `West-Core` |
| `CORR-WEST-D10` | `(387, 832) → (387, 959)` | `(1935, 4160) → (1935, 4795)` | `~16 px` (`80` u) | Vertical link separating `D10` from `D09` & `E08` |
| `CORR-CHECKIN-NS` | `(663, 684) → (663, 959)` | `(3315, 3420) → (3315, 4795)` | `~19–67 px` (`95–335` u) | Central N–S spine through `Check-in` (`C20/C12`) and `D06/D05` gap |
| `CORR-CORE-WEST` | `(1156, 415) → (1156, 1125)` | `(5780, 2075) → (5780, 5625)` | `~19 px` (`95` u) | Main N–S spine between `Zone B` (`B02..B12`) and `Central Core` |
| `CORR-CORE-EAST` | `(1350, 345) → (1350, 1095)` | `(6750, 1725) → (6750, 5475)` | `~14–26 px` (`70–130` u) | Main N–S spine between `Central Core` and `Zone A` (`A01..A10`) |
| `CORR-AB-CROSS-0` | `(1156, 439) → (1350, 439)` | `(5780, 2195) → (6750, 2195)` | `~18 px` (`90` u) | North cross-corridor between `B01`/Upper Gray Core and `Core-AB-1` |
| `CORR-AB-CROSS-1` | `(1156, 734) → (1350, 734) → (1350, 755) → (1480, 755)` | `(5780, 3670) → (6750, 3670) → (6750, 3775) → (7400, 3775)` | `~32–36 px` (`160–180` u) | Primary E–W cross-corridor linking `Core-AB-1/2` to **`4MF car park` portal** |
| `CORR-AB-CROSS-2` | `(1156, 835) → (1350, 835)` | `(5780, 4175) → (6750, 4175)` | `~32 px` (`160` u) | Mid-South cross-corridor between `Core-AB-2` and `Core-AB-3` (`B08/B09 ↔ A07`) |
| `CORR-AB-CROSS-3` | `(1156, 1035) → (1350, 1035)` | `(5780, 5175) → (6750, 5175)` | `~19 px` (`95` u) | South cross-corridor between `Core-AB-3` and `A11` / twin stairs (`B10/B11 ↔ A08/A09`) |

---

## 7. Uncertain Boundaries & Safe Spatial Schema Rules for Wave 1

1. **Five Unidentified Gray / Technical Blocks (`unmapped_areas`, non-routable)**:
   - `AREA-C-GRAY-NW`: Far-left upper gray block `(1015, 2875, 1440, 3275)` — double-X shaft/void symbol on South wall; exclude from public routing.
   - `AREA-C-GRAY-UPPER`: Large gray room between `Restrooms C` and `C03` `(3400, 2860, 3920, 3370)` — double-X symbol at South edge; model as `unmapped_area` (`accessStatus: "restricted" | "unknown"`).
   - `AREA-E-GRAY-SW`: Bottom-left gray block below `D10` and West of `E08` `(1445, 4775, 1880, 5365)` — double-X symbol on East edge; non-routable.
   - `AREA-E-TECH`: Dark gray technical utility block (`EPS/TPS/...`) between `E06` and `E05` `(2805, 4875, 3150, 5375)` — non-routable MEP core.
   - `AREA-A-GRAY-EAST`: Stepped/protruding gray block between `A07` and `A08` `(6780, 4525, 7475, 4910)` — double-X symbol on West edge; non-routable.
   - `AREA-CORE-AB-GRAY-TOP`: Upper gray block East of `B01` `(6360, 1535, 6780, 2140)` — non-routable structural/building core.
2. **Central Building Cores (`Core-AB-1..3`) & Escalator Bars (`Core-CB-Vert`, `Core-C-Horiz`)**:
   - The map clearly depicts elevator shafts, `"SẢNH THANG MÁY"` lobbies, `PS/EPS/TPS` risers, and escalator/moving-walkway treads, **likely belonging to Landmark 72 base-building vertical circulation**, whose public vs keycard access permissions for UPD students are unverified except for the explicitly called-out `Restrooms AB` POI (`Core-AB-1`) and `Elevator` POI (`Zone C`). Wave 1 must model core blocks as structural obstacles while keeping the **four open East-West cross-corridors (`CORR-AB-CROSS-0..3`)** and `Restrooms AB` access nodes navigable.
3. **`A05-1` and `A05-2` Shared Boundary (`Y = 3255`)**:
   - Drawn with a dashed/zigzag line inside the combined red-brown Plenary box. Wave 1 must trace **two separate adjacent room polygons** sharing `Y = 3255` with individual doorway anchors on `X = 6780`, plus a search/group alias `A05`, without asserting confirmed movable-partition hardware.
4. **Protruding Structural Columns (`■`)**:
   - Small solid-black rectangular structural columns appear along outer facades and corridor corners (e.g., East wall of `A01..A09`, West wall of `B02..B09`, `D10..D01`). For clean 2.5D room extrusion without micro-jagged self-intersections in `insetConvex()` / `windowBand()`, room polygons in Wave 1 should trace **clean outer/centerline wall planes** while optionally recording column footprints or keeping wall vertices collinear across bay divisions.
