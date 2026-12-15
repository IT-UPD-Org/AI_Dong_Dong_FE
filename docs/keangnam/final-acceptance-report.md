# UAI Smart Campus Map — Keangnam Landmark 72 (Level 04) Final Acceptance Report

- **Project**: UAI Smart Campus Map – Keangnam Landmark 72 Indoor Digital Twin, Floor 04 (`CS3`)
- **Institution**: University of Phuong Dong (`UPD` / Trường Đại học Phương Đông)
- **Physical Venue Scope**: Level 04 (`Tầng 4`), Keangnam Hanoi Landmark Tower (Plot E6 / `Lô E6`), Yen Hoa Ward (`Phường Yên Hòa`), Hanoi, Vietnam
- **Final Integration Branch**: `map_cs3` *(strictly isolated; never merged into `main` or `origin/map`; no production deployment triggered)*
- **Initial Base Commit**: `8c43e208d99e92bb14038c3d1f1e8fe6ecd80111` *(preserved unaltered)*
- **Wave 0 Gate G0 Commit**: `c183b73b5038f31c64c083d18767573f5dd80443`
- **Wave 1 Gate G1 Commit**: `d4951b74fde2fb5d30b9c2d14c7e39d8b3591b34`
- **Final Code Integration Commit**: `d4a7678` (`merge(keangnam): land Wave 5 Review Cycle 1 mobile dock, chat start-selection fix, and lazy 2.5D chunking`)
- **Final Artifacts & QA Report Commit**: `df7955eca03369ace5d8cb938ea25fd75502f1d7` *(with this acceptance report committed immediately atop `df7955e` as `map_cs3` HEAD)*
- **Acceptance Date**: `2026-12-16`
- **Final Acceptance Verdict**: **ACCEPTED (`0` Blockers, `0` Majors, `14/14` Vitest Suites / `150/150` Tests Passing)**

---

## 1. Swarm Recovery Summary

1. **Non-Destructive Recovery Audit**:
   - Resumed execution from interrupted Swarm session `afabbe48-90f7-4746-8abd-6c39f11bc28b` inside active session `356cbaff-2c81-4d97-825a-f5eae6b457c5` without resetting, cleaning, force-pushing, deleting worktrees, or recreating existing branches.
   - Verified `map_cs3` at `d4951b7` already contained clean merges of all Wave 0 (`swarm/cs3-research`, perspective rectification/calibration) and Wave 1 (`swarm/cs3-geometry`, `swarm/cs3-spatial-data`, `swarm/cs3-ui`) deliverables (`42` files, `+54,696` lines, `0` conflicts).
   - Verified original physical floor map poster binary (`SRC-01`, `media_1797361184840_d45daac1.jpg`): **`284,450` bytes**, SHA-256 **`C7B1751741F589E8933A8C9873EAF938AC41FB31F4C80E5E41B1C3C1DF6F988B`** (exact byte-for-byte match), alongside `artifacts/keangnam/{original-reference.png, corrected-reference.png, geometry-overlay-comparison.png}`.
   - Independently re-verified **Gate G1** on `map_cs3` (`npx tsc --noEmit` exit `0`; `60/60` Keangnam + Minh Khai Vitest assertions green).
2. **Live Active Wave 2 Worktree Preservation (`Case B + Case C`)**:
   - Detected via Git worktree porcelain checks and `ConversationService` timestamps that three background Wave 2 workers from `afabbe48` (`swarm/cs3-render-2d`, `swarm/cs3-render-25d`, `swarm/cs3-navigation`) were actively writing code in disjoint directories.
   - Refrained from spawning duplicate workers; allowed `swarm/cs3-render-2d` (`fd18b23`) and `swarm/cs3-render-25d` (`5d87443`) to finish committing cleanly, atomically preserved `5,288` uncommitted lines on `swarm/cs3-navigation` (`1d6ea7d`) once its prior worker settled idle, and spawned active Swarm Agent 07 (`navigation` on `gemini-4-neon-xhigh`) to harden and test `swarm/cs3-navigation` (`61327e0`) without losing a single line of prior work.
   - Full recovery audit trail recorded in `./swarm-recovery-report.md`.

---

## 2. Completed Waves & Quality Gate Results

| Wave / Quality Gate | Scope | Status | Verification Evidence |
| :--- | :--- | :-: | :--- |
| **Pre-flight** | Repo baseline audit (`8c43e20`), `map_cs3` branch, `SRC-01` SHA-256 checksum, live model & quota audit (`87%` available) | **VERIFIED** | `docs/keangnam/source-registry.md`, `docs/keangnam/swarm-recovery-report.md` |
| **Wave 0 & Gate G0** | Official source registry (`SRC-01`..`SRC-08`), 59-room inventory, 18 documented uncertainties, planar homography rectification (`2000×1250`) | **VERIFIED** | Merged at `c183b73`; `docs/keangnam/{research-report,room-inventory,uncertainties}.md`, `artifacts/keangnam/geometry-wave0-calibration.md` |
| **Wave 1 & Gate G1** | Watertight floor outline, `81` spatial polygons, `414` walls/columns, `71` doors, `248`-node nav graph, TypeScript spatial contract, spatial index/validator, `KeangnamMapShell` UI & tokens | **VERIFIED** | Merged at `d4951b7`; `tsc --noEmit` exit `0`; `keangnam-spatial-validation.test.ts` (`19/19`) + `keangnam-ui-shell.test.tsx` (`16/16`) |
| **Wave 2** | Parallel 11-layer 2D SVG renderer (`fd18b23`), Three.js extruded 2.5D axonometric renderer (`5d87443`), search + safety-constrained A* routing + UAI tools (`61327e0`) | **VERIFIED** | `31` new files across 3 isolated branches with `0` file collisions |
| **Gate G2** | Independent QA audit of all 3 Wave 2 branches by Agent 08 (`gemini-4-carbon-high`) | **PASS** | `0` Blockers, `0` Majors; merged into `map_cs3` at `6959b98` (`101/101` Vitest tests green) |
| **Wave 3** | Multi-campus `MapPage`, `campusCapabilities`, `KeangnamCampusExperience`, Timetable address sync, `ChatMapCard`, `ChatMapFullscreenModal`, `WayfindingStepsCard`, Minh Khai preservation | **VERIFIED** | Merged at `69083c0`; `tsc` exit `0`, `vite build` exit `0`, `12/12` suites (`132/132` tests green) |
| **Wave 4** | Independent 4-pillar QA (static, functional, 6-viewport live browser Light/Dark visual inspection, performance & console telemetry) | **VERIFIED** | Completed on `http://127.0.0.1:4173`; identified `6` Major & `4` Minor visual/UX items for Wave 5 Cycle 1 |
| **Wave 5 (Cycle 1 & Cycle 2)** | Parallel specialist fixes (`6b984d0` Neon XHigh + `06aeb0a` Carbon High -> merged `d4a7678`), live Cycle 2 browser re-verification, Before/After visual comparison & final sign-off | **PASS** | All `10/10` Cycle 1 items resolved; **`0` Blockers, `0` Majors, `0` app console errors**; `14/14` suites (`150/150` tests green) |

---

## 3. Agent Assignments & Actual Runtime Models Used

All models were verified live via `swarm{action:"models", all:true}` without silent downgrading:

| Agent ID | Role | Swarm Roster / Subagent Name | Required Model | Actual Runtime Model Used | Scope Delivered |
| :-: | :--- | :--- | :--- | :--- | :--- |
| **00** | Leader / Principal Architect & Orchestrator | `coordinator` | Gemini 4 Carbon High | **`gemini-4-carbon-high`** | Recovery audit, Gate G1 verification, branch merges, Swarm orchestration, final acceptance |
| **01** | Research & Source Verification | `research` *(Wave 0, prior session)* | Gemini 4 Carbon High | **`gemini-4-carbon-high`** | `source-registry.md`, `room-inventory.md`, `uncertainties.md`, `research-report.md` (`701903d`) |
| **02** | Architectural Geometry Engineer | `geometry` *(Wave 0–1, prior session)* | Gemini 4 Carbon High | **`gemini-4-carbon-high`** | Homography rectification (`5aed0a6`), watertight floor outline, `81` polygons & overlay (`28ca601`) |
| **03** | Spatial Data Engineer | `spatial-data` *(Wave 1, prior session)* | Gemini 4 Carbon High | **`gemini-4-carbon-high`** | Canonical spatial schema, `floor-04/*.json`, `248`-node nav graph, spatial index & validator (`50340d8`) |
| **04** | Senior Product Designer | `product-design` *(Wave 1, prior session)* | Gemini 4 Neon Extra High | **`gemini-4-neon-xhigh`** | `KeangnamMapShell`, HUD controls, panels, legend, Light/Dark architectural tokens (`ccd3a58`) |
| **05** | 2D Rendering Engineer | `renderer-2d` (`fd18b23`) & `polish-renderers` (`6b984d0`) | Gemini 4 Neon Extra High | **`gemini-4-neon-xhigh`** | 11-layer 2D vector SVG renderer, `d3-zoom`, semantic POI-aware label layout, HUD-safe framing |
| **06** | 2.5D Rendering Engineer | `renderer-25d` (`5d87443`) & `polish-renderers` (`6b984d0`) | Gemini 4 Neon Extra High | **`gemini-4-neon-xhigh`** | Three.js extruded 2.5D renderer, orthographic camera, lighting, projected badges, GPU disposal, WebGL fallback |
| **07** | Navigation & AI Integration Engineer | `navigation-uai` (`1d6ea7d`) -> `navigation` (`61327e0`) | Gemini 4 Neon Extra High | **`gemini-4-neon-xhigh`** | VI/EN search, `A05` grouping, `C07..C25` guard, safety-constrained A* router, deep links, UAI tools |
| **08** | Independent QA & Architecture Reviewer | `verifier` | Gemini 4 Carbon High | **`gemini-4-carbon-high`** | Independent Gate G2, Wave 4 4-pillar multimodal visual audit, Wave 5 Cycle 2 sign-off & `final-test-report.md` |
| **Aux-1** | Wave 3 & Wave 5 Shell/Chat Integrator | `integrator` | Gemini 4 Carbon High *(Wave 3 Coordinator tier)* | **`gemini-4-carbon-high`** | Multi-campus `MapPage`, `KeangnamCampusExperience`, `ChatMapCard`, lazy 2.5D chunking, mobile dock (`13a087e`, `06aeb0a`) |
| **Aux-2** | Swarm Stall Monitor | `monitor` | Coordinator model | **`gemini-4-carbon-high`** | Native Swarm board stall monitoring (`swarm_monitor`) |
| **Aux-3** | Live Webview Browser Actuator *(capturing raw screenshots & DOM dimensions for Agent 08)* | `browser` subagent (`7c3ec361`, `206637e6`) | Platform Webview Actuator | **`flash`** *(built-in `browser` subagent default; all visual judgment & QA sign-off performed by `verifier` on **`gemini-4-carbon-high`**)* | Live `http://127.0.0.1:4173` navigation, 6-viewport resizing, interaction execution & raw PNG capture |

---

## 4. Commit History on `map_cs3` (`8c43e20..df7955e`)

```text
df7955e docs(keangnam): add verified Wave 4-5 browser screenshot artifacts and final QA test report
d4a7678 merge(keangnam): land Wave 5 Review Cycle 1 mobile dock, chat start-selection fix, and lazy 2.5D chunking
726ac7c merge(keangnam): land Wave 5 Review Cycle 1 2D/2.5D HUD-safe framing and POI-aware label layout
6b984d0 fix(campus-map): polish 2D/2.5D HUD-safe framing and POI-aware label layout (Wave 5 Cycle 1)
06aeb0a fix(campus-map): resolve Wave 5 Cycle 1 responsive HUD, start-selection wayfinding, and lazy 2.5D loading
69083c0 merge(keangnam): land Wave 3 multi-campus system integration, MapPage, and UAI chat actions
13a087e feat(campus-map): integrate multi-campus Keangnam Level 04 experience and UAI chat/wayfinding
6959b98 merge(keangnam): land Wave 2 Three.js orthographic 2.5D renderer (Gate G2)
05e5b17 merge(keangnam): land Wave 2 11-layer architectural 2D vector renderer (Gate G2)
6383e74 merge(keangnam): land Wave 2 search, safety-constrained navigation, and UAI tools (Gate G2)
61327e0 feat(campus-map): complete Keangnam Level 04 search, safety-constrained wayfinding, and UAI integration
1d6ea7d wip(keangnam): preserve recovered Wave 2 search, navigation, and UAI adapters
5d87443 feat(campus-map): add orthographic 2.5D Three.js renderer for Keangnam Level 04
fd18b23 feat(campus-map): implement 11-layer Keangnam Level 04 2D architectural SVG renderer
65608af docs(keangnam): record Case C live Wave 2 worktree recovery state
2b4e968 chore(keangnam): add Swarm recovery audit report and Wave 2 shared renderer contract
d4951b7 merge(keangnam): land Wave 1 architectural UI shell and theme tokens (Gate G1)
dbec4c5 merge(keangnam): freeze Wave 1 spatial schema, dataset, and validators (Gate G1)
da6c56f merge(keangnam): land Wave 1 verified floor geometry and overlay (Gate G1)
50340d8 feat(campus-map): add Keangnam Level 04 spatial contract, dataset, validator, and index
28ca601 feat(keangnam): add Wave 1 watertight floor outline, 81-polygon geometry draft, and overlay QA
ccd3a58 feat(campus-map): build Keangnam indoor UI shell and design token system
c183b73 merge(keangnam): land Wave 0 rectified floor reference and calibration (Gate G0)
b829257 merge(keangnam): land Wave 0 research inventory and uncertainties (Gate G0)
5aed0a6 chore(keangnam): add Wave 0 perspective-rectified reference and geometry calibration
701903d docs(keangnam): add Wave 0 Gate G0 research, source registry, room inventory, and uncertainties
8c43e20 (base) feat(timetable): add utility functions for timetable filtering, formatting, and validation
```

---

## 5. Implemented Features & Multi-Campus Architecture

1. **Multi-Campus UAI Map Architecture (`MapPage.tsx`, `campusCapabilities.ts`, `timetable/constants/campus.ts`)**:
   - Seamless campus switcher across **`Cơ sở Minh Khai`** (default on `/map`, 100% preserved), **`Cơ sở Keangnam (Tầng 4 Landmark 72)`** (`available: true`), and **`Cơ sở Trung Kính`** (`coming-soon` badge, disabled).
   - Unified official post-reorganization address (`"Tầng 4, Tòa nhà Keangnam Landmark 72 (Lô E6), Phường Yên Hòa, Hà Nội"`) across Campus Map and Timetable modules.
   - Bidirectional URL deep-linking (`/map?campus=keangnam&floor=4&room=A05&mode=2.5d&from=...&to=...&event=asiacall-2026`) while preserving legacy Minh Khai links (`/map?room=A402`).
2. **11-Layer Architectural 2D Vector Renderer (`renderers/map-2d/`)**:
   - Pure vector SVG driven from `KEANGNAM_FLOOR_04_DATASET` (`10000 × 6250` canonical planar coordinates; zero raster floor-map canvas).
   - Renders outer slab, corridors, `81` categorized room/functional/hatched-unmapped/core polygons, `6` curved seating arcs in `A07`, `414` walls/columns (including dashed `A05-1/A05-2` divider and `6` structural columns), `71` doorway thresholds + `4MF` ingress portal, route polyline + beacons, vector POI discs, and 3-tier POI-collision-free semantic zoom labels.
   - Smooth `d3-zoom` (`[0.45, 6.0]`), asymmetric HUD-safe `fitFloor`, panel-aware `focusRoom`/`focusBounds`, keyboard navigation (`+`, `-`, `0`, arrows, `Enter`/`Space`, `Escape`), and WAI-ARIA live announcements.
3. **Lazy-Loaded Three.js 2.5D Axonometric Renderer (`renderers/map-2-5d/`)**:
   - True 3D `ExtrudeGeometry` floor slab, merged corridors, `81` room slabs, door-jamb-aware extruded walls & columns, `A07` 3D seating tiers, and elevated 3D route ribbon generated directly from `KEANGNAM_FLOOR_04_DATASET` (`rendererWorldDivisor = 50`, zero duplicate geometry, zero fake furniture).
   - `OrthographicCamera` axonometric projection (`42°` default, clamped `35°–55°`), 3-point soft architectural lighting, collision-culled projected HTML room/POI badges (`"E01"` and `[📖]` co-visible), demand-driven rendering, in-place Light/Dark material updates, exhaustive GPU disposal (`>160` geometries & materials + `renderer.dispose()`), and WebGL2/WebGL1 probe + `webglcontextlost` fallback to 2D.
   - Code-split via `React.lazy` so `Keangnam25DRenderer` (`44.01 kB`) and `vendor-three` (`743.14 kB`) load strictly on demand when `2.5D` is selected.
4. **Diacritic-Insensitive VI/EN Search, `A05` Grouping & Event Overlay (`core/search/`, `keangnam-ui/`)**:
   - Instant search across all `59` coded rooms (`A01..E01`, including non-sequential `A11` and `B12A`), logical group **`A05` (`Hội trường A05` -> dual highlight of `A05-1` & `A05-2` + drill-down chips)**, `8` permanent POIs (`E01` unified with `Library`; `Restrooms AB` dual-compartment highlight), and explicit rejection notice (`"Mã phòng không tồn tại trên sơ đồ Tầng 4 Keangnam"`) for non-existent Zone C odd codes (`C07..C25`).
   - Optional **`AsiaCALL 2026` Event Overlay** (`OFF` by default; reveals plenary/parallel session badges and temporary `Check-in` zone near `C20` only when toggled ON).
5. **Safety-Constrained Wayfinding & UAI Chat Integration (`core/navigation/`, `integrations/uai/`, `ChatMapCard.tsx`, `WayfindingStepsCard.tsx`, `ChatPage.tsx`)**:
   - Multi-endpoint A* over `248` validated nodes and `257` edges (`0` wall crossings, `0` classroom shortcuts, `0` routes into `unmapped_area`, `building_core`, escalators, or `restricted`/`unknown` spaces).
   - Zero metric distance (`m`) or walking-minute fabrication; zero compass bearings (`Bắc/Nam/Đông/Tây`); relative turn-by-turn landmark steps (`đi thẳng`, `rẽ trái`, `rẽ phải`) with deduplicated reference-route warning (`"Tuyến tham khảo từ sơ đồ – cần đối chiếu thực địa"`).
   - Interactive inline `ChatMapCard` (with `origin_id` route sync, 2D/2.5D toggle, Dark Jade pills, mobile touch guard, and fullscreen modal) and deterministic local `WayfindingStepsCard` resolution (including destination-preserving `START_SELECTION_REQUIRED` start-point candidate selection).

---

## 6. Geometry Inventory (`KEANGNAM_FLOOR_04_DATASET`)

| Spatial Entity Class | Count | Verified Breakdown |
| :--- | --: | :--- |
| **Total Polygons (`rooms.json`)** | **`81`** | `59` coded rooms + `8` functional spaces + `5` hatched `unmapped_area` blocks + `9` `building_core` blocks |
| **Coded Rooms (`A01..E01`)** | **`59`** | Poster visual wing breakdown: Zone A (`12`: `A01..A11`, incl. `A05-1` & `A05-2`), Zone B (`13`: `B01..B12A`), Zone C (`16`: `C01,C03,C05` + even `C02..C26`), Zone D (`10`: `D01..D10`), Zone E (`8`: `E01..E08`). *(Note: `A11` sits physically in the south pocket above `B12A` and carries `zoneId: "zone-b"` with explicit `mã A11` label.)* |
| **Logical Room Groups** | **`1`** | `keangnam-f04-group-a05` (`Hội trường A05` / `Hall A05` uniting `A05-1` & `A05-2`, `partitionMechanicsVerified: false`) |
| **Decorative Architectural Arcs** | **`6`** | Concentric tiered seating arcs inside `A07` |
| **Points of Interest (`poi.json`)** | **`9`** | `8` permanent POIs (`Elevator C`, `Restrooms C`, `Restrooms AB` [2 markers], `Canteen`, `Multimedia Lab`, `Library E01`, `Open Space`, `4MF Car Park Entrance`) + `1` temporary event-only POI (`Check-in`) |
| **Walls & Columns (`walls.json`)** | **`414`** | `74` exterior perimeter walls, `277` interior partitions, `56` core walls, `1` dashed `A05-1/A05-2` divider, `6` interior structural columns |
| **Doors & Portals (`doors.json`)** | **`71`** | `70` room/corridor doorways + `1` `4MF` car-park ingress portal |
| **Walkable Corridors (`corridors.json`)** | **`11`** | Named podium & tower circulation corridors |
| **Navigation Graph (`navigation.json`)** | **`248` nodes / `257` edges** | `100%` A* reachability from both default ingresses (`Elevator C` & `4MF Entrance`) to all `59` coded rooms, `A05`, and permanent POIs; `0` safety violations |

---

## 7. Build, TypeScript, Vitest, Browser & Performance Results

### 7.1 TypeScript & Vite Production Build
- **TypeScript (`npx tsc --noEmit`)**: **PASS (`Exit Code 0`, `0` errors)**.
- **Production Build (`npx vite build`)**: **PASS (`Exit Code 0`, `2,960` modules transformed in `1.04s–1.36s`)**:
  - `MapPage-*.js`: `31.89 kB` (`gzip: 9.23 kB`)
  - `campus-map-*.js` *(eager 2D + shell + spatial data + router)*: **`133.09 kB` (`gzip: 35.32 kB`)** *(reduced by `-37.07 kB` / `-21.8%` from Wave 3 `170.16 kB`)*
  - `campus-map-*.css`: `13.28 kB` (`gzip: 3.47 kB`)
  - `vendor-d3-*.js`: `52.43 kB` (`gzip: 17.70 kB`)
  - `Keangnam25DRenderer-*.js` *(lazy async chunk)*: **`44.01 kB` (`gzip: 15.12 kB`)**
  - `vendor-three-*.js` *(lazy async chunk, `0` bytes loaded in default 2D `/map` or `/chat`)*: `743.14 kB` (`gzip: 187.63 kB`)

### 7.2 Vitest Automated Verification (`14/14` Suites, `150/150` Tests Green)
- `keangnam-spatial-validation.test.ts`: **19/19**
- `keangnam-navigation.test.ts`: **17/17**
- `keangnam-renderer-2d.test.tsx`: **14/14**
- `keangnam-renderer-25d.test.tsx`: **12/12**
- `keangnam-ui-shell.test.tsx`: **17/17**
- `keangnam-integration.test.tsx`: **13/13**
- `WayfindingStepsCard.test.tsx`: **9/9**
- `campus-map.test.tsx` *(Minh Khai regression)*: **12/12**
- `chat-campus-map.test.tsx`: **6/6**
- `timetable-architecture.test.ts`: **9/9**
- `timetable-pages.test.tsx`: **7/7**
- `timetable-chat-integration.test.tsx`: **4/4**
- `ChatRedesign.test.tsx`: **4/4**
- `ChatScaffoldAndSkeleton.test.tsx`: **7/7**
*(Note: Two unrelated pre-existing baseline test files outside map/chat/timetable scope — `LoginPage.test.tsx` and `ReportCenter.test.tsx` — were verified failing identically on pre-Wave-2 commit `d4951b7` and left untouched per scope isolation rules.)*

### 7.3 Live Multi-Viewport Browser & Performance Verification (`http://127.0.0.1:4173`)
- **Viewports Verified (`0 px` horizontal overflow on all 6)**:
  - Desktop `1920 × 1080` (`2D` & `2.5D` WebGL) — **PASS**
  - Desktop `1440 × 900` (Light & `Black Jade` Dark, `2D` & `2.5D`, search, selection, route, event overlay, Minh Khai switch) — **PASS**
  - Laptop `1024 × 768` (`2D` HUD clearance & toolbar framing) — **PASS**
  - Tablet `768 × 1024` (`2D` responsive HUD & canvas pan/zoom) — **PASS**
  - Mobile `390 × 844` (`2D` & active `2.5D` WebGL with compact horizontal bottom dock & unobstructed East Wing Zone A) — **PASS**
  - Mobile `360 × 800` (Bottom peek/expand sheet + confirmed `MapToolbar` recovery after sheet close) — **PASS**
- **Measured Performance & Stability Telemetry**:
  - Route load to interactive 2D SVG + 2.5D ready (`1440 × 900`): **`658 ms`**
  - Initial `2D -> 2.5D` switch (lazy load + Three.js extrusion): **`698 ms`**; initial `2.5D -> 2D` switch (GPU disposal + SVG mount): **`457 ms`**
  - 5-cycle rapid `2D <-> 2.5D` stress test (`10` switches): **`1,455 ms`** mean (`-> 2.5D`) / **`842 ms`** mean (`-> 2D`), **`0` WebGL context losses/leaks**, **`0` state drops**
  - Application console errors & uncaught `pageerror` exceptions in Wave 5 Cycle 2: **`0`**
  - *Honest Telemetry Note*: Direct guest-context JS evaluation of `performance.memory` (JS heap), `requestAnimationFrame` FPS counters, and Paint `FCP` is blocked by the browser sandbox policy and is therefore reported as **not measurable in sandbox** rather than estimated.

---

## 8. Final Deliverables & Real Screenshot Artifacts (`artifacts/keangnam/`)

All screenshots were captured directly from the live running application on `http://127.0.0.1:4173` (zero AI-generated images):

| Artifact Path | Size (Bytes) | Description |
| :--- | --: | :--- |
| `artifacts/keangnam/original-reference.png` | `693,314` | Lossless PNG copy of SHA-256 verified `SRC-01` physical poster photograph |
| `artifacts/keangnam/corrected-reference.png` | `2,201,421` | Planar-homography perspective-rectified `2000 × 1250` floor reference |
| `artifacts/keangnam/geometry-overlay-comparison.png` | `2,165,690` | Reconstructed `81`-polygon / `414`-wall / `71`-door vector overlay on `corrected-reference.png` |
| `artifacts/keangnam/desktop-2d.png` | `115,887` | Live `1920 × 1080` Light 2D vector indoor map |
| `artifacts/keangnam/desktop-2-5d.png` | `177,132` | Live `1920 × 1080` Light 2.5D Three.js axonometric map (`E01` + `[📖]` co-visible) |
| `artifacts/keangnam/mobile-2d.png` | `105,082` | Live `390 × 844` Light 2D mobile view with horizontal bottom dock & unobstructed Zone A |
| `artifacts/keangnam/mobile-2-5d.png` | `104,324` | Live `390 × 844` Light 2.5D Three.js WebGL mobile view with active `2.5D` bottom dock |
| `artifacts/keangnam/room-selected.png` | `196,061` | Live `1440 × 900` `Hội trường A05` dual highlight (`A05-1` + `A05-2`) & `RoomDetailsPanel` |
| `artifacts/keangnam/room-search.png` | `150,441` | Live `1440 × 900` `"A05"` search combobox with open grouped dropdown & sub-items |
| `artifacts/keangnam/route-preview.png` | `193,474` | Live `1440 × 900` corridor route (`Thang máy Khu C -> E01 Thư viện`) with unobstructed origin & `RoutePanel` |
| `artifacts/keangnam/dark-mode.png` | `136,378` | Live `1440 × 900` settled `Black Jade` Dark Mode 2D architectural floor view |
| `artifacts/keangnam/visual-review-before.png` | `161,025` | Pre-Wave-5 baseline (`1440 × 900` Light 2D) before HUD/POI polish |
| `artifacts/keangnam/visual-review-after.png` | `144,673` | Post-Wave-5 Cycle 2 (`1440 × 900` Light 2D) confirming resolution of all HUD/POI/chip collisions |
| `artifacts/keangnam/final-test-report.md` | `29,031` | Full independent QA, bundle, Vitest, multi-viewport browser & Cycle 1->2 audit report |

---

## 9. Epistemic Verification Classification (6-Tier Matrix)

Every architectural, spatial, and functional aspect of the module is strictly partitioned across six distinct evidentiary levels:

| Verification Level | Exact Scope & Claims Substantiated |
| :--- | :--- |
| **1. `Implemented`** | Canonical `floor-04` spatial dataset (`campus`, `floor`, `zones`, `rooms`, `walls`, `doors`, `corridors`, `poi`, `navigation`, `event-overlays`); 11-layer 2D vector SVG renderer; lazy-loaded Three.js 2.5D axonometric renderer + WebGL fallback; spatial grid index & validator; VI/EN search & `A05` grouping; safety-constrained A* router; `KeangnamMapShell` + `KeangnamCampusExperience`; multi-campus `MapPage`, `ChatMapCard`, `ChatMapFullscreenModal`, `WayfindingStepsCard`, and UAI spatial tools. |
| **2. `Tested`** | `tsc --noEmit` (`0` errors); `vite build` (`0` errors, verified async `Keangnam25DRenderer` / `vendor-three` split); `14/14` Vitest suites (`150/150` tests passing); live Chromium verification across `1920px`, `1440px`, `1024px`, `768px`, `390px`, and `360px` in Light & Dark modes, `2D` & `2.5D` WebGL, `5×` rapid `2D <-> 2.5D` context-disposal cycles, `/chat` start-point selection, and Minh Khai regression. |
| **3. `Verified against image`** | Outer floor slab outline, `59` coded room polygons (`A01..E01`, non-sequential `A11` & `B12A`, absent odd `C07..C25`), `8` functional spaces (`Multimedia Lab`, `Canteen`, `Open Space`, `4MF Entrance`, `Elevator C`, `3` `WC` compartments), `5` gray `unmapped_area` blocks, `9` `building_core` blocks (`PS/EPS/TPS`, escalators, A–B lift cores), `6` curved `A07` arcs, dashed `A05-1/A05-2` divider, `6` interior structural columns, `71` door markers, and `11` corridors verified against `SRC-01` (`corrected-reference.png`). |
| **4. `Verified against official source`** | Official UPD Campus 3 name & Yên Hòa ward address (`SRC-02` `elib.phuongdong.edu.vn`, `SRC-07` `phuongdong.edu.vn`); permanent Library `E01` presence (`SRC-02`); permanent institutional designation `Hội trường A05` (`SRC-05` `cdt.phuongdong.edu.vn`); AsiaCALL 2026 conference dates (`14–15 Nov 2026`), Plenary `A05-1&A05-2`, Parallel rooms `A02..A08, A11`, and temporary `Check-in` registration context (`SRC-03` `asiacall.info`); Landmark 72 podium + tower + `4MF` car-park complex morphology (`SRC-06`). |
| **5. `Verified in real-world survey`** | **NONE (`0` items).** No physical on-site laser/tape measurement, door-access walk-through, or facility inspection has been conducted at Keangnam Landmark 72 Floor 04. |
| **6. `Not verified`** | Engineering metric scale (`metersPerUnit`, room areas in `m²`, corridor widths in meters, walking times); true geographic North / compass azimuth (`northBearingDeg`); room seating capacities; physical partition hardware mechanics between `A05-1` and `A05-2`; live door lock/badge schedules; internal occupancy of the `5` gray `unmapped_area` blocks; multi-tenant elevator stop access inside the three A–B tower cores; active operating status/direction of the two escalator wells; certified fire-evacuation (`PCCC`) egress routes; and step-free wheelchair (`ADA`) compliance. |

---

## 10. Known Limitations, Unverified Physical Information & Remaining Risks

1. **No Metric Scale or Walking-Duration Display**: Because `SRC-01` contains no scale bar and underlying rasterized CAD numbers (~3–4 px) are illegible, `hasMetricScale` is `false` and `metersPerUnit` is `null`. All routes use relative landmarks and turns until an official CAD/as-built scale drawing or physical laser measurement is supplied.
2. **Reference-Only Doorways & Indoor Routes**: Door swing ticks and corridor connectivity are derived from `SRC-01` (`verificationStatus: "image-derived"`). Real-world doors may be locked, badge-restricted, or reconfigured by UPD administration; therefore every route displays the amber field-verification notice and excludes all `unmapped_area`, `building_core`, and escalator zones.
3. **No Live Indoor Positioning (GPS / BLE / Wi-Fi RTT)**: Indoor positioning hardware is not deployed; users choose their starting anchor manually (defaulting to verified arrival portals `Thang máy (Khu C)` or `Lối vào bãi đỗ xe 4MF`).
4. **Trung Kính Campus (`CS1`) Map Pending**: `CAMPUS_REGISTRY.TRUNG_KINH` remains `available: false` (`Sắp ra mắt`) with graceful UI fallback cards in both `CampusSelector` and `ChatMapCard` until official Trung Kính floor plans are provided.
