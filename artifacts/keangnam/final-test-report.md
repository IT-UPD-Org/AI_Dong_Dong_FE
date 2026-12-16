# Final Independent QA & Architectural Verification Report
## UAI Smart Campus Map — Keangnam Landmark 72 Indoor Digital Twin (Floor 04)

- **Reviewer**: Agent 08 (`verifier` — Independent QA & Architecture Reviewer)
- **Repository & Branch**: `D:/AI_Dong_Dong_FE` (`map_cs3`)
- **Verified Head Commit**: `d4a7678`
  - Wave 1 Spatial Data & Graph Baseline: `d4951b7`
  - Wave 2 Specialist Branches: `fd18b23` (`swarm/cs3-render-2d`), `5d87443` (`swarm/cs3-render-25d`), `61327e0` (`swarm/cs3-navigation`)
  - Wave 3 Multi-Campus Integration: `69083c0`
  - Wave 5 Review Cycle 1 Polish Branches: `06aeb0a` (`swarm/cs3-cycle1-shell`) & `6b984d0` (`swarm/cs3-cycle1-renderers`)
- **Review Cycle**: Wave 5 Review Cycle 2 (Final Sign-Off)
- **Final Gate Verdict**: **PASS (`0 Blockers`, `0 Majors`, `0 Application Code Minors`)**

---

## 1. Executive Summary & Non-Negotiable Safety Audit

The **Keangnam Landmark 72 — Floor 04 Indoor Digital Twin** has undergone independent multi-wave verification across static TypeScript compilation, production Vite chunk analysis, 14 automated Vitest suites (`150/150` passing tests), mathematical geometry/topology checks against calibrated reference plans, and live multi-viewport browser verification (`360px` to `1920px`, Light & Dark themes, 2D SVG & 2.5D Three.js WebGL, plus Minh Khai campus regression).

### Non-Negotiable Spatial & Product Guardrails Verified
| Guardrail | Expected Behavior | Verification Result |
| :--- | :--- | :--- |
| **Single Canonical Spatial Dataset** | Both 2D SVG and 2.5D Three.js extrude/project directly from `KEANGNAM_FLOOR_04_DATASET` (`10000 × 6250` canonical units; `rendererWorldDivisor = 50` -> `200 × 125` world units). | **PASS** — Zero duplicate room geometry datasets; zero raster-image interactive canvas fallback; zero Y/Z axis mirroring. |
| **Zero Metric Fabrication** | `hasMetricScale: false`, `metersPerUnit: null`; no fabricated meters (`m`, `mét`) or walking-minute estimates anywhere in UI, route steps, or UAI chat responses. | **PASS** — Verified across all `59` coded rooms, `A05`, and permanent POIs in `keangnam-navigation.test.ts` and live `RoutePanel` / `/chat` UI. |
| **Zero Compass Fabrication** | `hasGeographicNorth: false`, `northBearingDeg: null`; no compass icons or cardinal directions (`Bắc/Nam/Đông/Tây`, `N/S/E/W`). | **PASS** — All directions use relative turn landmarks (`đi thẳng`, `rẽ trái`, `rẽ phải`, `tới cửa...`); reset button uses neutral `Target` icon. |
| **Zero Non-Existent Zone C Odd Codes** | Odd codes `C07, C09, C11, C13, C15, C17, C19, C21, C23, C25` do not exist on Floor 04. | **PASS** — Returns `0` matches plus explicit Vietnamese notice `"Mã phòng không tồn tại trên sơ đồ Tầng 4 Keangnam"`. |
| **Logical Group `A05` Honesty** | `A05` resolves to logical group `keangnam-f04-group-a05` highlighting both `A05-1` and `A05-2`, with unverified partition mechanics warning (`partitionMechanicsVerified: false`). | **PASS** — Dual highlight in 2D & 2.5D, individual drill-down to `A05-1`/`A05-2`, and explicit field-verification warning in `RoomDetailsPanel`. |
| **Event Overlay Isolation (`AsiaCALL 2026`)** | `eventOverlayActive` defaults to `false`; temporary `Check-in` POI and plenary/parallel badges hidden until explicitly enabled. | **PASS** — `Check-in` excluded from default canvas, search, and route endpoints; appears cleanly when `Sự kiện: AsiaCALL 2026` is toggled ON. |
| **No Fake 2.5D Furniture or Unverified Architecture** | Only verified floor slabs, categorized room slabs, extruded walls/columns, door gaps, route tubes, and projected badges. | **PASS** — Zero chairs, desks, trees, or invented interior props in `Keangnam25DRenderer`. |
| **Manual Ingress & Reference Route Disclaimers** | No live indoor GPS/BLE claim; manual start selector defaults to `Thang máy (Khu C)` / `Lối vào 4MF`; routes display `"Tuyến tham khảo từ sơ đồ – cần đối chiếu thực địa"`. | **PASS** — Deduplicated single warning banner in `RoutePanel`, `WayfindingStepsCard`, and `ChatMapCard`. |
| **Official Campus Address Consistency** | `"Tầng 4, Tòa nhà Keangnam Landmark 72 (Lô E6), Phường Yên Hòa, Hà Nội"` aligned across `CAMPUS_REGISTRY` and `TIMETABLE_CAMPUS_REGISTRY`. | **PASS** — Enforced by `timetable-architecture.test.ts` (`9/9`) and `keangnam-integration.test.tsx` (`13/13`). |
| **Minh Khai & Chat Regression Safety** | `/map` defaults to `MINH_KHAI`; existing Minh Khai 2D/2.5D map, `/chat`, and Timetable views remain intact. | **PASS** — Verified in `campus-map.test.tsx` (`12/12`), `chat-campus-map.test.tsx` (`6/6`), and live `1440×900` Minh Khai browser regression. |

---

## 2. Static Compilation, Production Build & Bundle Chunk Audit

### 2.1 TypeScript & Vite Production Build
- **`npx tsc --noEmit`**: **Exit Code `0`** (`0` type errors across the entire repository).
- **`npx vite build`**: **Exit Code `0`** (`2,960` modules transformed, built in `1.36s`).

### 2.2 Before vs. After Lazy 2.5D Code-Splitting (`Major-C5` Resolution)
In Wave 5 Review Cycle 1 (`06aeb0a`), `detectWebGLSupport` was imported directly from the zero-Three.js `webglDetect.ts` module and `Keangnam25DRenderer` was wrapped in `React.lazy` + `<Suspense>` inside both `KeangnamCampusExperience.tsx` and `ChatMapCard.tsx`.

| Production Asset / Chunk | Wave 3 Baseline (`69083c0`) | Wave 5 Final (`d4a7678`) | Loading Behavior on `d4a7678` |
| :--- | :--- | :--- | :--- |
| `campus-map-*.js` *(2D core, shell, nav, JSONs)* | `170.16 kB` (`gzip: 46.61 kB`) | **`133.09 kB` (`gzip: 35.32 kB`)** | Loaded on `/map` (or `/chat` map card) — **`-37.07 kB` (`-21.8%`) smaller** |
| `Keangnam25DRenderer-*.js` *(Three.js 2.5D scene)* | *(bundled eagerly in `campus-map`)* | **`44.01 kB` (`gzip: 15.12 kB`)** | **Async on-demand** — fetched only when user activates `2.5D` |
| `vendor-three-*.js` *(Three.js runtime)* | `743.14 kB` (`gzip: 187.63 kB`) *(eager on 2D `/map`)* | **`743.14 kB` (`gzip: 187.63 kB`)** | **Async on-demand** — zero Three.js bytes downloaded in default 2D mode |
| `MapPage-*.js` | `31.89 kB` (`gzip: 9.23 kB`) | **`31.89 kB` (`gzip: 9.23 kB`)** | Route-level `/map` chunk |
| `campusCapabilities-*.js` | `1.48 kB` (`gzip: 0.69 kB`) | **`1.48 kB` (`gzip: 0.69 kB`)** | Shared campus capability registry |
| `vendor-d3-*.js` | `52.43 kB` (`gzip: 17.70 kB`) | **`52.43 kB` (`gzip: 17.70 kB`)** | 2D zoom/pan interaction utilities |
| `campus-map-*.css` | `13.06 kB` (`gzip: 3.41 kB`) | **`13.28 kB` (`gzip: 3.47 kB`)** | Scoped Light/Dark architectural tokens & responsive dock styles |
| `ChatPage-*.js` | `346.79 kB` (`gzip: 93.56 kB`) | **`347.09 kB` (`gzip: 93.67 kB`)** | Route-level `/chat` chunk |

---

## 3. Automated Test Matrix (`14/14` Suites, `150/150` Tests Passing)

Independent execution of `npx vitest run` across all 14 Campus Map, Keangnam, UAI Chat, Wayfinding, and Timetable test suites passed **100% (`14/14` files, `150/150` tests in `9.64s`)**:

| # | Test Suite (`src/__tests__/`) | Passed | Duration | Primary Verification Coverage |
| :-: | :--- | :-: | :-: | :--- |
| 1 | `keangnam-spatial-validation.test.ts` | **19 / 19** | `395 ms` | Schema integrity, `10000×6250` bounds, `81` polygons (`59` coded rooms), `0` odd `C07..C25` codes, polygon winding/area, door-to-wall proximity, `248` nav nodes & `257` edges safety. |
| 2 | `keangnam-navigation.test.ts` | **17 / 17** | `682 ms` | VI/EN alias search, `A05` group resolution, odd `C07..C25` notice, `Check-in` event gating, exhaustive A* routing from both default ingresses to all `59` coded rooms + `A05` + permanent POIs with `0` wall/core/unmapped violations, `0` meters, `0` compass terms. |
| 3 | `keangnam-renderer-2d.test.tsx` | **14 / 14** | `3,364 ms` | Strict 11-layer SVG order, zero label-label & zero label-POI-disc AABB overlap across zoom `[0.45..6.0]` (permanent & event modes), `"WC"` `< 1.55x` suppression, asymmetric HUD-safe `viewBox`, safe-inset `focusBounds`, keyboard navigation. |
| 4 | `keangnam-renderer-25d.test.tsx` | **12 / 12** | `949 ms` | Extruded Three.js geometry from `KEANGNAM_FLOOR_04_DATASET` (`divisor = 50`), `"E01"` + Library POI pin co-visibility at `1.0x`, `0` corridor zone pills at `>= 0.9x`, HUD-safe camera framing, WebGL fallback, complete GPU `geometry`/`material`/`renderer.dispose()` cleanup. |
| 5 | `keangnam-ui-shell.test.tsx` | **17 / 17** | `1,224 ms` | `CampusSelector` (`TRUNG_KINH` disabled), `RoomSearchBar` combobox ARIA, `RoomDetailsPanel`, `RoutePanel`, mobile horizontal bottom dock & post-sheet-close visibility recovery (`Major-C1`/`C2`). |
| 6 | `keangnam-integration.test.tsx` | **13 / 13** | `5,299 ms` | `/map` default `MINH_KHAI` <-> `KEANGNAM` switching, deep links (`?campus=keangnam&room=A05`, `?room=B12A`, `?from=...&to=...`), lazy `2D <-> 2.5D` state preservation, Dark Jade `ChatMapCard` + `origin_id` propagation. |
| 7 | `WayfindingStepsCard.test.tsx` | **9 / 9** | `2,875 ms` | UAI `/chat` wayfinding card, no-SSE short-circuit for local map queries, ambiguous room candidate chips, and `START_SELECTION_REQUIRED` destination (`D04`) retention on start-point click (`Major-C4`). |
| 8 | `campus-map.test.tsx` | **12 / 12** | `2,638 ms` | Minh Khai 2.5D & 2D multi-building map (`Tòa A`, `Tòa B`, `Tòa D`, `Nhà để xe`), floor viewer, and route toggle regression. |
| 9 | `chat-campus-map.test.tsx` | **6 / 6** | `1,068 ms` | Inline `ChatMapCard` and `ChatMapFullscreenModal` (`Escape` close, URL isolation) regression. |
| 10 | `timetable-architecture.test.ts` | **9 / 9** | `27 ms` | Multi-campus registry alignment (`MINH_KHAI`, `KEANGNAM`, `TRUNG_KINH`), official Yên Hòa address, capability flags. |
| 11 | `timetable-pages.test.tsx` | **7 / 7** | `1,136 ms` | Admin timetable pages, RBAC, and detail panels regression. |
| 12 | `timetable-chat-integration.test.tsx` | **4 / 4** | `1,109 ms` | Chat-native timetable cards and trust metadata regression. |
| 13 | `ChatRedesign.test.tsx` | **4 / 4** | `528 ms` | UAI chat greeting, brand mark, and layout regression. |
| 14 | `ChatScaffoldAndSkeleton.test.tsx` | **7 / 7** | `383 ms` | Chat workspace scaffold and loading states regression. |
| **Total** | **14 Suites** | **150 / 150** | **`9.64 s`** | **100% Pass Rate across all Campus Map, Keangnam, Chat, and Timetable suites** |

> **Baseline Note on Unrelated Pre-Existing Repo Tests**: Verified directly against pre-Wave-2 commit `d4951b7` that `src/__tests__/LoginPage.test.tsx` (legacy password-form assertions vs Microsoft-only SSO screen) and `src/__tests__/ReportCenter.test.tsx` (1 unrelated assertion) are pre-existing failures outside Campus Map, Chat, and Timetable scope; zero files in those modules were modified.

---

## 4. Spatial Geometry, Topology & Navigation Graph Metrics

All spatial primitives in `src/features/campus-map/campuses/keangnam/floor-04/` were audited programmatically and visually against `artifacts/keangnam/corrected-reference.png` (`SRC-01`, `2000 × 1250 px`, SHA-256 `C7B1751741F589E8933A8C9873EAF938AC41FB31F4C80E5E41B1C3C1DF6F988B`) and `artifacts/keangnam/geometry-overlay-comparison.png`:

- **Coordinate System**: Canonical `10000 × 6250` (`pixelToCanonicalScale = 5.0`), `origin = top-left`, `+X = right`, `+Y = down`; 2.5D Three.js world projection `(x / 50, extrusionY, y / 50)` (`200 × 125` world units, `0` axis inversions).
- **Zones (`5`)**:
  - **Zone A (East Wing — 11 coded rooms)**: `A01, A02, A03, A04, A05-1, A05-2, A06, A07, A08, A09, A10` + logical group `A05` (`keangnam-f04-group-a05`) + `6` amphitheater `decorativeArcs` inside `A07`. *(Note: `A11` is physically situated in the southern Zone B cluster per `SRC-01` and indexed with `zoneId: "zone-b"`, `displayZoneLabel: "Cụm phòng khu B (mã A11)"`.)*
  - **Zone B (Central-East Wing — 14 coded rooms incl. `A11` & `B12A`)**: `B01, B02, B03, B04, B05, B06, B07, B08, B09, B10, B11, B12, B12A, A11`.
  - **Zone C (North-West & Central Island — 16 coded rooms)**: `C01, C03, C05` and even rooms `C02, C04, C06, C08, C10, C12, C14, C16, C18, C20, C22, C24, C26` (`0` odd codes `C07..C25`).
  - **Zone D (South-Central Row — 10 coded rooms)**: `D01..D10`.
  - **Zone E (South Wing — 8 coded rooms)**: `E01` (`Thư viện` / `Library`) + `E02..E08`.
- **Complete Polygon Breakdown (`81` polygons)**:
  - `59` `coded_room` polygons (`100%` of coded rooms on `SRC-01`)
  - `8` `functional_space` polygons (`Multimedia Lab`, `Căn tin`, `Không gian mở`, `Lối vào 4MF`, Zone C `Thang máy` lobby, `3` `WC` spaces)
  - `5` hatched `unmapped_area` polygons (`routingPolicy: "disallow"`, `accessLevel: "unknown"`)
  - `9` `building_core` polygons (`PS/EPS/TPS` shafts, escalators, A-B tower lift cores; `routingPolicy: "disallow"`, `accessLevel: "restricted"`)
- **Walls, Columns, Doors & Corridors**:
  - `414` architectural wall/column segments (`74` exterior perimeter segments, `277` interior partitions, `56` building-core walls, `1` dashed partition between `A05-1` and `A05-2`, and `6` structural columns inside `A01`, `A09`, `A10`, `B02`, `B12`, `C22`)
  - `71` door openings (`70` room/corridor portals + `1` `4MF Car Park` entrance portal)
  - `11` named walkable corridor polygons
- **POIs (`9` entities)**:
  - `8` permanent POIs (`Library E01`, `Multimedia Lab`, `Canteen`, `Elevator Zone C`, `Restrooms Zone C`, `Restrooms AB` with dual west/east `visualAnchors`, `Open Space`, `4MF Car Park Entrance`) -> `9` rendered markers in default mode
  - `1` event-only POI (`Check-in`, `isTemporaryOverlay: true`, strictly gated by `asiacall-2026` event overlay)
- **Navigation Graph (`248` nodes, `257` undirected edges)**:
  - `100%` deterministic A* reachability from both default manual ingress points (`keangnam-f04-poi-elevator-c` and `keangnam-f04-poi-parking-4mf`) to all `59` coded rooms, logical group `A05`, and all permanent POIs.
  - `0` edge intersections against `blocksNavigation: true` walls; `0` nodes or edges traversing `unmapped_area`, `building_core`, or `restricted`/`unknown` spaces.

---

## 5. Live Multi-Viewport Browser Verification & Honest Performance Telemetry

### 5.1 Multi-Viewport Live Browser Matrix (`http://127.0.0.1:4173`)
| Viewport | Theme & Mode | Tested Flows & Visual Assertions | Horizontal Overflow | Result |
| :--- | :--- | :--- | :-: | :-: |
| **`1920 × 1080`** (Desktop FHD) | Light · `2D` & `2.5D` WebGL | Full floor framing, all 59 room labels + functional spaces, `2.5D` extruded Three.js mesh, `"E01"` + `[📖]` co-visibility, `0` corridor zone pills at `1.0x`. | `0 px` | **PASS** |
| **`1440 × 900`** (Desktop Laptop) | Light & Dark (`Black Jade`) · `2D` & `2.5D` | `A01` & `B12` HUD clearance, `"A05"` search dropdown + dual room highlight + `RoomDetailsPanel`, `Thang máy -> E01` route with unobstructed origin beside `RoutePanel`, `AsiaCALL 2026` overlay toggle, Dark Mode contrast, Minh Khai switch regression. | `0 px` | **PASS** |
| **`1024 × 768`** (Compact Laptop) | Light · `2D` | Top HUD 3-zone grid (`CampusSelector` + `RoomSearchBar`/quick-filters + `FloorSelector`), `A01` clears `Tầng 4` card (`>= 88 px`), bottom disclaimer hidden below `xl` so `MapToolbar` clears `B12` (`>= 68 px`). | `0 px` | **PASS** |
| **`768 × 1024`** (Tablet Portrait) | Light · `2D` | Responsive tablet HUD wrapping, unobstructed canvas pan/zoom, quick-filter horizontal scroll with fade mask. | `0 px` | **PASS** |
| **`390 × 844`** (Mobile iPhone Portrait) | Light · `2D` & `2.5D` WebGL | Compact horizontal bottom floating dock (`inset-x-2.5 bottom-3`), East Wing Zone A (`A01..A10`) `100%` unobstructed, real Three.js `2.5D` WebGL mode active with semantic mobile badges. | `0 px` | **PASS** |
| **`360 × 800`** (Narrow Android Portrait) | Light · `2D` + Bottom Sheet | Search & select room -> mobile peek bar lifts bottom dock -> expand sheet hides dock -> close sheet cleanly restores bottom dock (`toolbarVisAfterClose === true`). | `0 px` | **PASS** |

### 5.2 Honest Performance & Console Telemetry
All metrics below report **only genuinely measured values** from live browser instrumentation on `http://127.0.0.1:4173` (`1440 × 900`) and Vite production build output. Metrics blocked by the browser sandbox policy are explicitly marked rather than estimated.

| Telemetry Metric | Measured Value | Notes / Methodology |
| :--- | :--- | :--- |
| **Route Load to Interactive 2D SVG & 2.5D Ready** | **`658 ms`** | Measured end-to-end on `/map?campus=keangnam` (`1440 × 900`). |
| **Initial `2D -> 2.5D` Switch Latency** | **`698 ms`** | Includes lazy chunk load + Three.js scene extrusion & first WebGL frame. |
| **Initial `2.5D -> 2D` Switch Latency** | **`457 ms`** | Includes deterministic Three.js GPU resource disposal & 2D SVG mount. |
| **5-Cycle Rapid `2D <-> 2.5D` Stress Test** | **`1,455 ms` mean (`2D->2.5D`) / `842 ms` mean (`2.5D->2D`)** | 5 consecutive round-trip switches (`10` transitions); **`0` WebGL context losses/leaks**, **`0` state drops** (selection, search, route, overlay preserved). |
| **Uncaught Page Exceptions (`pageerror`)** | **`0`** | Zero runtime exceptions across all desktop/mobile flows and `/chat` wayfinding. |
| **Application Console Errors (Cycle 2 `d4a7678`)** | **`0`** | React 19 `BrowserRouter` `setState-in-render` error from Cycle 1 completely eliminated (`0` campus-map console errors/warnings; only global `next-themes` dev FOUC `<script>` notice exists app-wide). |
| **JS Heap (`performance.memory`), `rAF` FPS, Paint `FCP`** | **Not measurable in browser sandbox** | Direct `execute_browser_javascript` evaluation of `performance.memory` / `requestAnimationFrame` counters is blocked by sandbox security policy; intentionally omitted per anti-fabrication rules. |

---

## 6. Wave 5 Review Cycle 1 -> Cycle 2 Before/After Visual Audit

### 6.1 Side-by-Side Comparison (`visual-review-before.png` vs `visual-review-after.png`) Across All 8 Priority Criteria
1. **Geometry Fidelity**: Both before and after preserve exact `10000 × 6250` architectural topology (`59` coded rooms, `A07` `6` curved arcs, `5` hatched unmapped blocks, `6` structural columns, `71` doors). Cycle 2 (`visual-review-after.png`) unveils the northeast `A01` corner and column previously sliced by the top-right `Tầng 4` card.
2. **Functional Correctness**: Cycle 2 resolves `/chat` `START_SELECTION_REQUIRED` destination retention (`"Chỉ đường đến phòng D04"` -> click `"Thang máy (Khu C)"` -> full route to `D04`), propagates `origin_id` into `ChatMapCard`, and restores mobile `MapToolbar` visibility after bottom-sheet close.
3. **Consistency with UAI**: Preserves UAI `Moonlit Cream` (Light) and `Black Jade` (Dark) tokens, `Be Vietnam Pro` typography, quiet floating hairline surfaces, and seamless `Minh Khai <-> Keangnam` campus switching.
4. **Premium Visual Quality**: `visual-review-after.png` eliminates every HUD/canvas overlap (`A01` top-right clearance, `B12` bottom-toolbar clearance), shifts `"Căn tin"` cleanly right of its orange `[🍴]` POI disc (`0` glyph overlap), suppresses redundant `"WC"` text under restroom discs at `1.0x` zoom, widens the quick-filter track so `"🍴 Căn tin"` and `"🚻 Nhà vệ sinh"` render unclipped with a soft right-edge fade mask, and keeps `"E01"` + `[📖]` co-visible in `2.5D` without corridor-cluttering zone pills.
5. **Smooth Interactions**: Panel-aware camera framing (`computeSafeViewBox` + `padBoundsForOpenPanels`) shifts the floor cleanly away from open `RoutePanel` (`"Thang máy"` route origin has `>200 px` clearance) and `RoomDetailsPanel` (`Hội trường A05`), while mobile `< md` uses a compact horizontal bottom dock that leaves East Wing Zone A completely unobstructed.
6. **Accessibility**: Full WAI-ARIA combobox (`RoomSearchBar`), listbox (`CampusSelector`), `aria-pressed` toggles (`2D`/`2.5D`, `AsiaCALL 2026`), keyboard shortcuts (`/` search, `+`/`-`/`0` zoom/fit, arrow pan & room cycling, `Enter`/`Space` select, `Escape` close), `>= 44 px` mobile touch targets, and `prefers-reduced-motion` compliance.
7. **Performance**: Lazy `React.lazy` splitting of `Keangnam25DRenderer` removes `743.14 kB` (`vendor-three`) from eager 2D `/map` and `/chat` loads and cuts eager `campus-map` JS from `170.16 kB` to `133.09 kB`.
8. **Maintainability**: Clean modular separation across `campuses/keangnam/floor-04/` (pure data), `core/` (campus-agnostic search & A* routing), `renderers/map-2d/`, `renderers/map-2-5d/`, `keangnam-ui/`, and `integrations/uai/` with `150` automated regression tests.

### 6.2 Complete Resolution Matrix of Wave 5 Cycle 1 Findings (`#15`)
| ID | Severity | Cycle 1 Issue Summary | Fix Commit & Mechanism | Cycle 2 Verification |
| :--- | :-: | :--- | :--- | :-: |
| **`Major-A1`** | Major | Top-right `Tầng 4` HUD sliced `A01`, bottom toolbar touched `B12`, and open `RoutePanel` clipped `"Thang máy"` route origin. | `6b984d0` — Asymmetric HUD-safe `computeFloorViewBox` (`16%` top, `12.5%` bottom, `6.5%` sides) + live panel-safe `focusBounds`. | **RESOLVED** |
| **`Major-A2`** | Major | 2D `Căn tin` POI disc overlapped `"Că"` (`"[🍴]ăn tin"`) and `Restrooms AB` discs crowded `"WC"`. | `6b984d0` — Seeded `placedBoxes` with active POI disc AABBs (`r = 68`), free-side anchor shift for `"Căn tin"`, suppressed `"WC"` `< 1.55x`. | **RESOLVED** |
| **`Major-C1`** | Major | Mobile `MapToolbar` stayed permanently hidden after closing expanded `RoomDetailsPanel` or `RoutePanel`. | `06aeb0a` — Derived `mobileSheetExpanded` from active panel open state and reset sheet expansion on close (`toolbarVisAfterClose === true`). | **RESOLVED** |
| **`Major-C2`** | Major | Tall vertical right-edge mobile `MapToolbar` covered East Wing Zone A (`A01..A08`) on `360px` & `390px`. | `06aeb0a` — Reflowed `< md` `MapToolbar` into a compact horizontal bottom dock (`inset-x-2.5 bottom-3`), lifting above peek sheets. | **RESOLVED** |
| **`Major-C3`** | Major | React 19 dev console error (`Cannot update BrowserRouter while rendering KeangnamCampusExperienceCore`) on `AsiaCALL 2026` toggle. | `06aeb0a` — Moved `syncUrl(...)` outside `setEventOverlayActive` state updater (`0` console errors in Cycle 2). | **RESOLVED** |
| **`Major-C4`** | Major | `/chat` `"Chỉ đường đến phòng D04"` showed wrong heading and dropped destination `D04` when clicking a start-point candidate. | `06aeb0a` — Rendered `"Chọn điểm xuất phát để chỉ đường"` and passed `(candidate, wayfinding)` so clicking `"Thang máy (Khu C)"` routes directly to `D04`. | **RESOLVED** |
| **`Major-C5`** | Major | Static `Keangnam25DRenderer` import pulled `vendor-three` (`743.14 kB`) eagerly into 2D `/map` and `/chat`. | `06aeb0a` — Direct `webglDetect` import + `React.lazy` / `<Suspense>` split `Keangnam25DRenderer` (`44.01 kB`) & `vendor-three` into async chunks. | **RESOLVED** |
| **`Minor-B1`** | Minor | 2.5D `[📖]` Library pin culled `"E01"` badge and `"KHU B"`/`"KHU C"` zone pills crowded `1.0x` corridors. | `6b984d0` — Offset `"E01"` badge clear of `[📖]` pin, lowered zone pill threshold to `zoom < 0.9`, increased framing `paddingFactor` to `1.25`. | **RESOLVED** |
| **`Minor-C6`** | Minor | Quick-filter chip `"Căn tin"` truncated mid-word (`"🍴 Căn t"`). | `06aeb0a` — Widened desktop center HUD column (`34rem`/`38rem`) and added `.kgn-pill-fade` mask. | **RESOLVED** |
| **`Minor-C7/C8`** | Minor | `ChatMapBlock` lacked `origin_id` and `KeangnamChatMapCard` pills stayed white in Dark Mode. | `06aeb0a` — Added `origin_id?: string \| null` end-to-end and Dark Jade token styling on embedded map pills. | **RESOLVED** |

### 6.3 Artifact Inventory in `artifacts/keangnam/`
| File | Size (Bytes) | Description & Audit Status |
| :--- | ---: | :--- |
| `original-reference.png` | `693,314` | Raw input floor-plan reference image. |
| `corrected-reference.png` | `2,201,421` | Calibrated `2000 × 1250` architectural reference (`SRC-01`). |
| `geometry-wave0-calibration.md` | `39,925` | Wave 0 coordinate & room-inventory calibration specification. |
| `floor-outline.json` | `4,853` | Outer building slab boundary polygon (`10000 × 6250`). |
| `geometry-draft.json` | `464,053` | Wave 1 canonical draft geometry snapshot. |
| `geometry-overlay-comparison.png` | `2,165,690` | Vector polygon/wall/door overlay plotted directly over `SRC-01`. |
| `visual-review-before.png` | `161,025` | Wave 4 Cycle 1 baseline (`1440 × 900` Light 2D) showing pre-fix HUD/POI overlaps. |
| `visual-review-after.png` | `144,673` | Wave 5 Cycle 2 polished (`1440 × 900` Light 2D) confirming all HUD/POI/chip fixes. |
| `desktop-2d.png` | `115,887` | `1920 × 1080` Light 2D full architectural floor view. |
| `desktop-2-5d.png` | `177,132` | `1920 × 1080` Light 2.5D Three.js WebGL view (`"E01"` + `[📖]` co-visible, `0` corridor pills). |
| `mobile-2d.png` | `105,082` | `390 × 844` Light 2D view with horizontal bottom dock & unobstructed Zone A. |
| `mobile-2-5d.png` | `104,324` | `390 × 844` Light 2.5D Three.js WebGL active view with horizontal bottom dock. |
| `room-selected.png` | `196,061` | `1440 × 900` `Hội trường A05` dual highlight (`A05-1` + `A05-2`) + `RoomDetailsPanel`. |
| `route-preview.png` | `193,474` | `1440 × 900` `Thang máy (Khu C) -> E01` corridor route + `RoutePanel` with unobstructed origin. |
| `room-search.png` | `150,441` | `1440 × 900` Light 2D search with `"A05"` typed and `Hội trường A05` (`A05-1` & `A05-2`) grouped dropdown visibly open. |
| `dark-mode.png` | `136,378` | `1440 × 900` settled `Black Jade` Dark Mode 2D architectural floor view with crisp light HUD text and dark semantic fills. |

---

## 7. Strict Verification Tier Classification (Epistemic Honesty Matrix)

In compliance with UAI engineering truth standards, every capability of the Keangnam Floor 04 Digital Twin is classified strictly by its actual evidentiary basis:

| Verification Tier | Scope & Capabilities Substantiated at This Tier |
| :--- | :--- |
| **1. `Implemented`** | Canonical `floor-04` JSON spatial dataset (`floor`, `rooms`, `walls`, `doors`, `corridors`, `pois`, `navigation-graph`, `labels`, `metadata`, `sources`); 11-layer 2D SVG renderer; lazy-loaded Three.js 2.5D extruded axonometric renderer + WebGL capability detector; deterministic A* indoor router & VI/EN search engine; floating architectural HUD shell (`CampusSelector`, `FloorSelector`, `RoomSearchBar`, `MapToolbar`, `MapLegend`, `RoomDetailsPanel`, `RoutePanel`); deep-link URL sync; UAI `/chat` spatial tools, `WayfindingStepsCard`, and `ChatMapCard`. |
| **2. `Tested`** | TypeScript strict compilation (`tsc --noEmit` exit `0`); Vite production bundle (`vite build` exit `0`, async 2.5D chunk isolation); `14/14` Vitest suites (`150/150` passing tests); live multi-viewport Chromium browser checks across `1920×1080`, `1440×900`, `1024×768`, `768×1024`, `390×844`, and `360×800` in Light & Dark modes, 2D & 2.5D WebGL, `5×` rapid `2D <-> 2.5D` context-disposal stress test, `/chat` start-point clarification flow, and Minh Khai campus regression. |
| **3. `Verified against image`** | Building floor outline, `59` coded room polygons (`A01..A10`, `A11`, `B01..B12A`, `C01/C03/C05`, even `C02..C26`, `D01..D10`, `E01..E08`), absence of odd `C07..C25` codes, `8` functional spaces (`Multimedia Lab`, `Căn tin`, `Không gian mở`, `Lối vào 4MF`, Zone C `Thang máy`, `3` `WC` areas), `5` hatched unmapped blocks, `9` building-core blocks (`PS/EPS/TPS`, escalators, lift lobbies), `6` `A07` curved arcs, `6` structural columns, `71` door openings, and `11` corridors verified against `SRC-01` (`corrected-reference.png`); temporary `Check-in`, plenary, and parallel-session overlays verified against `SRC-02` (`AsiaCALL 2026` floor guide). |
| **4. `Verified against official source`** | Official Phuong Dong University (PDU / UAI) Keangnam campus name and address: `"Tầng 4, Tòa nhà Keangnam Landmark 72 (Lô E6), Phường Yên Hòa, Hà Nội"` (consistent across `CAMPUS_REGISTRY.KEANGNAM` and `TIMETABLE_CAMPUS_REGISTRY.KEANGNAM`). |
| **5. `Verified in real-world survey`** | **NONE (`0` items).** No physical on-site laser/tape measurement, walk-test survey, or facility-management inspection has been performed at Keangnam Landmark 72 Floor 04. |
| **6. `Not verified`** | Real-world metric scale (`metersPerUnit`, room areas in `m²`, corridor widths in meters, walking times in minutes/seconds); geographic North / true compass orientation (`northBearingDeg`); physical mechanics or current open/closed state of the dashed partition between `A05-1` and `A05-2`; real-time door lock states, badge access permissions, or operating hours; internal contents/functions of the `5` gray hatched `unmapped_area` zones; Keangnam building-core elevator dispatch rules and `4MF` car-park ramp access; and official PCCC fire-evacuation routes (explicitly disclaimed in UI). |
