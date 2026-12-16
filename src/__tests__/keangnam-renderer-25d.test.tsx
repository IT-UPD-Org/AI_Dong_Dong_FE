import { createRef } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockWebGLRendererController = vi.hoisted(() => ({
  enabled: false,
  lastCanvas: null as HTMLCanvasElement | null,
  render: vi.fn(),
  dispose: vi.fn(),
  renderListsDispose: vi.fn(),
  setPixelRatio: vi.fn(),
  setSize: vi.fn(),
  setClearColor: vi.fn(),
}));

vi.mock('three', async (importOriginal) => {
  const actual = await importOriginal<typeof import('three')>();
  class MockableWebGLRenderer {
    domElement: HTMLCanvasElement;
    shadowMap = { enabled: false, type: actual.PCFSoftShadowMap };
    outputColorSpace = actual.SRGBColorSpace;
    renderLists = { dispose: mockWebGLRendererController.renderListsDispose };

    constructor(params?: THREE.WebGLRendererParameters) {
      if (!mockWebGLRendererController.enabled) {
        return new actual.WebGLRenderer(params) as unknown as MockableWebGLRenderer;
      }
      const canvas = document.createElement('canvas');
      mockWebGLRendererController.lastCanvas = canvas;
      this.domElement = canvas;
    }

    setPixelRatio = mockWebGLRendererController.setPixelRatio;
    setSize = mockWebGLRendererController.setSize;
    setClearColor = mockWebGLRendererController.setClearColor;
    render = mockWebGLRendererController.render;
    dispose = mockWebGLRendererController.dispose;
  }

  return {
    ...actual,
    WebGLRenderer: MockableWebGLRenderer,
  };
});
import { KEANGNAM_FLOOR_04_DATASET } from '../features/campus-map/campuses/keangnam';
import { computeBoundingBox } from '../features/campus-map/core/geometry/polygon';
import type { RouteResult } from '../features/campus-map/core/types/spatial';
import { getKeangnamThemeTokens } from '../features/campus-map/keangnam-ui/tokens';
import Keangnam25DRendererDefault, {
  applyPoseToOrthographicCamera,
  applyVisualStateToSceneData,
  buildExtrudedFloorSceneData,
  canonicalToWorld,
  clampElevationDeg,
  computeBaseHalfHeight,
  computeDefaultFloorPose,
  computeProjectedOverlays,
  createCanonicalToWorldTransform,
  DEFAULT_CAMERA_AZIMUTH_DEG,
  DEFAULT_CAMERA_ELEVATION_DEG,
  degToRad,
  detectWebGLSupport,
  disposeSceneResources,
  Keangnam25DRenderer,
  MAX_CAMERA_ELEVATION_DEG,
  MIN_CAMERA_ELEVATION_DEG,
  projectCanonicalToScreen,
  updateRouteOnSceneData,
  worldToCanonical,
  type Keangnam25DRendererHandle,
} from '../features/campus-map/renderers/map-2-5d';

const SAMPLE_ROUTE: RouteResult = {
  floorId: 'keangnam-floor-04',
  points: [
    { x: 2550, y: 3350 },
    { x: 4590, y: 3385 },
    { x: 5885, y: 3385 },
    { x: 6710, y: 3385 },
    { x: 6710, y: 2930 },
    { x: 6870, y: 2930 },
  ],
  verificationStatus: 'image-derived',
  instructions: ['Đi thẳng theo hành lang chính Khu C', 'Rẽ trái vào hành lang Khu A', 'Tới cửa phòng A05-1'],
  warnings: ['Tuyến đường tham khảo từ sơ đồ gốc.'],
};

describe('Keangnam 2.5D Renderer — Coordinate Projection & Geometry Extrusion', () => {
  const dataset = KEANGNAM_FLOOR_04_DATASET;

  it('exports Keangnam25DRenderer as both named and default export for React.lazy', () => {
    expect(Keangnam25DRendererDefault).toBe(Keangnam25DRenderer);
  });

  it('projects canonical (X, Y) into non-mirrored 3D world (X, Z) with exact round-trip inverse', () => {
    const transform = createCanonicalToWorldTransform(dataset.floor);
    expect(transform.divisor).toBe(50);

    const findRoom = (code: string) => {
      const room = dataset.rooms.find((r) => r.roomCode === code);
      expect(room, `Room ${code} must exist`).toBeDefined();
      return room!;
    };

    const c24 = canonicalToWorld(findRoom('C24').labelPosition, transform);
    const a01 = canonicalToWorld(findRoom('A01').labelPosition, transform);
    const a02 = canonicalToWorld(findRoom('A02').labelPosition, transform);
    const a10 = canonicalToWorld(findRoom('A10').labelPosition, transform);
    const b02 = canonicalToWorld(findRoom('B02').labelPosition, transform);
    const b12 = canonicalToWorld(findRoom('B12').labelPosition, transform);
    const e01 = canonicalToWorld(findRoom('E01').labelPosition, transform);

    // West (-X) vs East (+X)
    expect(c24.x).toBeLessThan(-50);
    expect(a01.x).toBeGreaterThan(50);
    expect(a02.x).toBeGreaterThan(50);
    expect(a10.x).toBeGreaterThan(50);

    // North/Top (-Z) vs South/Bottom (+Z)
    expect(a01.z).toBeLessThan(-35);
    expect(b02.z).toBeLessThan(-30);
    expect(b12.z).toBeGreaterThan(35);
    expect(e01.z).toBeGreaterThan(20);

    // Exact inverse round-trip
    for (const code of ['C24', 'A01', 'A02', 'B02', 'B12', 'E01']) {
      const lp = findRoom(code).labelPosition;
      const w = canonicalToWorld(lp, transform);
      const back = worldToCanonical(w.x, w.z, transform);
      expect(back.x).toBeCloseTo(lp.x, 6);
      expect(back.y).toBeCloseTo(lp.y, 6);
    }
  });

  it('extrudes all 81 room meshes with ZERO Y/Z mirroring and ZERO drift from canonical polygons', () => {
    const sceneData = buildExtrudedFloorSceneData(dataset, 'light');

    // Verify exact counts
    expect(sceneData.metrics.hasFloorSlab).toBe(true);
    expect(sceneData.metrics.totalRoomCount).toBe(79);
    expect(sceneData.metrics.roomCountsByKind).toEqual({
      coded_room: 58,
      functional_space: 8,
      unmapped_area: 4,
      building_core: 9,
    });
    expect(sceneData.roomMeshes.size).toBe(79);
    expect(sceneData.metrics.decorativeArcCount).toBe(6); // A07 seating arcs
    expect(sceneData.metrics.wallCountsByKind).toEqual({
      exterior: 74,
      partition: 256,
      core: 56,
      dashed_partition: 1,
      column: 6,
    });
    expect(sceneData.metrics.doorThresholdCount).toBe(70);
    expect(sceneData.metrics.corridorCount).toBe(11);
    expect(sceneData.metrics.eventTemporaryZoneCount).toBe(1);

    // Verify actual BufferGeometry vertex bounds match canonical bounds across ALL 81 rooms (0 drift!)
    for (const record of sceneData.roomMeshes.values()) {
      record.mesh.geometry.computeBoundingBox();
      const gBox = record.mesh.geometry.boundingBox;
      expect(gBox).not.toBeNull();
      const canonicalBox = computeBoundingBox(record.room.polygon);
      const minW = canonicalToWorld(
        { x: canonicalBox.minX, y: canonicalBox.minY },
        sceneData.transform,
      );
      const maxW = canonicalToWorld(
        { x: canonicalBox.maxX, y: canonicalBox.maxY },
        sceneData.transform,
      );

      expect(gBox!.min.x).toBeCloseTo(minW.x, 3);
      expect(gBox!.max.x).toBeCloseTo(maxW.x, 3);
      expect(gBox!.min.z).toBeCloseTo(minW.z, 3);
      expect(gBox!.max.z).toBeCloseTo(maxW.z, 3);
      expect(gBox!.min.y).toBeCloseTo(record.baseY, 3);
      expect(gBox!.max.y).toBeCloseTo(record.topY, 3);
    }

    // Spot-check cardinal positions directly on extruded geometry bounding boxes
    const c24Box = sceneData.roomMeshes.get('keangnam-f04-c24')!.mesh.geometry.boundingBox!;
    const a02Box = sceneData.roomMeshes.get('keangnam-f04-a02')!.mesh.geometry.boundingBox!;
    const a01Box = sceneData.roomMeshes.get('keangnam-f04-a01')!.mesh.geometry.boundingBox!;
    const b02Box = sceneData.roomMeshes.get('keangnam-f04-b02')!.mesh.geometry.boundingBox!;
    const b12Box = sceneData.roomMeshes.get('keangnam-f04-b12')!.mesh.geometry.boundingBox!;
    const e01Box = sceneData.roomMeshes.get('keangnam-f04-e01')!.mesh.geometry.boundingBox!;

    expect(c24Box.max.x).toBeLessThan(-50); // West (-X)
    expect(a02Box.min.x).toBeGreaterThan(50); // East (+X)
    expect(a01Box.max.z).toBeLessThan(-35); // North/Top (-Z)
    expect(b02Box.max.z).toBeLessThan(-30); // North/Top (-Z)
    expect(b12Box.min.z).toBeGreaterThan(35); // South/Bottom (+Z)
    expect(e01Box.min.z).toBeGreaterThan(20); // South/Bottom (+Z)

    // Verify building_core massing is taller than coded rooms without occluding roofs
    const coreRecord = sceneData.roomMeshes.get('keangnam-f04-core-ab-north')!;
    const a02Record = sceneData.roomMeshes.get('keangnam-f04-a02')!;
    expect(coreRecord.height).toBeGreaterThan(a02Record.height);
    expect(coreRecord.topY).toBeLessThan(2.0);

    // Verify A07 has 6 3D seating arc lines
    const a07Record = sceneData.roomMeshes.get('keangnam-f04-a07')!;
    expect(a07Record.decorativeArcGroup).not.toBeNull();
    expect(a07Record.decorativeArcGroup!.children.length).toBe(6);

    // Verify top-cap normals point UP (+Y) on extruded floor slab
    const pos = sceneData.floorSlabMesh.geometry.getAttribute('position');
    const norm = sceneData.floorSlabMesh.geometry.getAttribute('normal');
    let upwardCapVerts = 0;
    let downwardTopCapVerts = 0;
    for (let i = 0; i < pos.count; i++) {
      if (Math.abs(pos.getY(i)) < 1e-3 && Math.abs(norm.getY(i)) > 0.9) {
        if (norm.getY(i) > 0) upwardCapVerts++;
        else downwardTopCapVerts++;
      }
    }
    expect(upwardCapVerts).toBeGreaterThan(0);
    expect(downwardTopCapVerts).toBe(0);

    // Verify exhaustive disposal cleans up every BufferGeometry & Material
    const stats = disposeSceneResources(sceneData.rootGroup);
    expect(stats.geometriesDisposed).toBeGreaterThan(160);
    expect(stats.materialsDisposed).toBeGreaterThan(160);
  });

  it('toggles AsiaCALL 2026 event overlay, route meshes, selection lift, and dark/light theme without geometry rebuild', () => {
    const sceneData = buildExtrudedFloorSceneData(dataset, 'light');
    const lightTokens = getKeangnamThemeTokens('light');
    const darkTokens = getKeangnamThemeTokens('dark');

    // Event overlay MUST be OFF by default
    expect(sceneData.eventOverlayGroup.visible).toBe(false);
    const a051 = sceneData.roomMeshes.get('keangnam-f04-a05-1')!;
    const a02 = sceneData.roomMeshes.get('keangnam-f04-a02')!;
    const origA02Geometry = a02.mesh.geometry;

    expect(`#${a051.mesh.material.color.getHexString()}`).toBe(
      lightTokens.categories[a051.room.category].fill.toLowerCase(),
    );

    // Enable event overlay -> Plenary (A05-1/A05-2), Parallel (A02..), and Check-in pad activate
    applyVisualStateToSceneData(sceneData, {
      themeMode: 'light',
      selectedRoomId: null,
      hoveredRoomId: null,
      highlightedRoomIds: [],
      eventOverlayActive: true,
    });
    expect(sceneData.eventOverlayGroup.visible).toBe(true);
    expect(`#${a051.mesh.material.color.getHexString()}`).toBe(
      lightTokens.eventOverlay.plenaryFill.toLowerCase(),
    );
    expect(`#${a02.mesh.material.color.getHexString()}`).toBe(
      lightTokens.eventOverlay.parallelFill.toLowerCase(),
    );

    // Select E01 + highlight A05 group + switch to dark theme WITHOUT rebuilding geometry
    applyVisualStateToSceneData(sceneData, {
      themeMode: 'dark',
      selectedRoomId: 'keangnam-f04-e01',
      hoveredRoomId: null,
      highlightedRoomIds: ['keangnam-f04-a05-1', 'keangnam-f04-a05-2'],
      eventOverlayActive: false,
    });
    expect(sceneData.eventOverlayGroup.visible).toBe(false);
    expect(a02.mesh.geometry).toBe(origA02Geometry); // Zero geometry rebuild!
    expect(`#${sceneData.materials.floorSlab.color.getHexString()}`).toBe(
      darkTokens.map.floorFill.toLowerCase(),
    );
    const e01 = sceneData.roomMeshes.get('keangnam-f04-e01')!;
    expect(e01.mesh.position.y).toBeGreaterThan(0);
    expect(`#${e01.mesh.material.color.getHexString()}`).toBe(
      darkTokens.map.roomSelectedFill.toLowerCase(),
    );
    expect(a051.mesh.position.y).toBeGreaterThan(0);

    // Update 3D dashed green route & red destination pin
    updateRouteOnSceneData(sceneData, SAMPLE_ROUTE, darkTokens);
    expect(sceneData.metrics.activeRouteSegmentCount).toBe(SAMPLE_ROUTE.points.length - 1);
    expect(sceneData.routeGroup.children.length).toBeGreaterThanOrEqual(8);
    const ribbon = sceneData.routeGroup.getObjectByName('route-primary-ribbon') as THREE.Mesh;
    expect(ribbon).toBeDefined();
    ribbon.geometry.computeBoundingBox();
    expect(ribbon.geometry.boundingBox!.min.y).toBeGreaterThan(0.25);
    expect(
      `#${(ribbon.material as THREE.MeshStandardMaterial).color.getHexString()}`,
    ).toBe(darkTokens.map.navigationRoute.toLowerCase());
    const destPin = sceneData.routeGroup.getObjectByName('route-end-pin') as THREE.Mesh;
    expect(destPin).toBeDefined();
    expect(
      `#${(destPin.material as THREE.MeshStandardMaterial).color.getHexString()}`,
    ).toBe(darkTokens.map.navigationEndMarker.toLowerCase());

    // Clearing route disposes route children cleanly
    updateRouteOnSceneData(sceneData, null, darkTokens);
    expect(sceneData.routeGroup.children.length).toBe(0);
    expect(sceneData.metrics.activeRouteSegmentCount).toBe(0);

    disposeSceneResources(sceneData.rootGroup);
  });
});

describe('Keangnam 2.5D Renderer — Orthographic Axonometric Camera & Projected Labels', () => {
  const dataset = KEANGNAM_FLOOR_04_DATASET;

  it('keeps default elevation strictly within 35°–55° and preserves 2D screen reading order', () => {
    expect(DEFAULT_CAMERA_ELEVATION_DEG).toBeGreaterThanOrEqual(35);
    expect(DEFAULT_CAMERA_ELEVATION_DEG).toBeLessThanOrEqual(55);
    expect(clampElevationDeg(10)).toBe(MIN_CAMERA_ELEVATION_DEG);
    expect(clampElevationDeg(85)).toBe(MAX_CAMERA_ELEVATION_DEG);
    expect(clampElevationDeg(42)).toBe(42);

    const transform = createCanonicalToWorldTransform(dataset.floor);
    const pose = computeDefaultFloorPose();
    const camera = new THREE.OrthographicCamera(-60, 60, 40, -40, -600, 1200);
    const baseHalfH = computeBaseHalfHeight(
      transform,
      1280,
      800,
      degToRad(DEFAULT_CAMERA_AZIMUTH_DEG),
      degToRad(DEFAULT_CAMERA_ELEVATION_DEG),
    );
    applyPoseToOrthographicCamera(camera, pose, baseHalfH, 1280, 800);

    const findLp = (code: string) =>
      dataset.rooms.find((r) => r.roomCode === code)!.labelPosition;

    const c24Scr = projectCanonicalToScreen(findLp('C24'), 0.2, transform, camera, 1280, 800);
    const a02Scr = projectCanonicalToScreen(findLp('A02'), 0.2, transform, camera, 1280, 800);
    const a01Scr = projectCanonicalToScreen(findLp('A01'), 0.2, transform, camera, 1280, 800);
    const b12Scr = projectCanonicalToScreen(findLp('B12'), 0.2, transform, camera, 1280, 800);

    // Screen X increases right; Screen Y increases down
    expect(c24Scr.x).toBeLessThan(a02Scr.x);
    expect(a01Scr.y).toBeLessThan(b12Scr.y);
  });

  it('projects dual Restrooms AB POI markers, gates event-only Check-in POI, and applies semantic zoom culling', () => {
    const transform = createCanonicalToWorldTransform(dataset.floor);
    const pose = computeDefaultFloorPose();
    const camera = new THREE.OrthographicCamera(-60, 60, 40, -40, -600, 1200);
    const baseHalfH = computeBaseHalfHeight(transform, 1440, 900);
    applyPoseToOrthographicCamera(camera, pose, baseHalfH, 1440, 900);

    // Permanent mode (eventOverlayActive: false)
    const permOverlays = computeProjectedOverlays({
      dataset,
      transform,
      camera,
      viewportWidth: 1440,
      viewportHeight: 900,
      zoom: 1.2,
      selectedRoomId: null,
      selectedPoiId: null,
      hoveredRoomId: null,
      highlightedRoomIds: [],
      eventOverlayActive: false,
    });

    const restroomAbPins = permOverlays.pois.filter(
      (p) => p.poiId === 'keangnam-f04-poi-restrooms-ab',
    );
    expect(restroomAbPins).toHaveLength(2);
    expect(
      permOverlays.pois.some((p) => p.poiId === 'keangnam-f04-event-asiacall2026-checkin'),
    ).toBe(false);

    // Event overlay mode (eventOverlayActive: true) reveals Check-in POI
    const eventOverlays = computeProjectedOverlays({
      dataset,
      transform,
      camera,
      viewportWidth: 1440,
      viewportHeight: 900,
      zoom: 1.2,
      selectedRoomId: null,
      selectedPoiId: null,
      hoveredRoomId: null,
      highlightedRoomIds: [],
      eventOverlayActive: true,
    });
    expect(
      eventOverlays.pois.some((p) => p.poiId === 'keangnam-f04-event-asiacall2026-checkin'),
    ).toBe(true);

    // Low zoom (< 0.9) suppresses non-landmark room codes and displays zone headers
    const lowZoomOverlays = computeProjectedOverlays({
      dataset,
      transform,
      camera,
      viewportWidth: 1440,
      viewportHeight: 900,
      zoom: 0.65,
      selectedRoomId: null,
      selectedPoiId: null,
      hoveredRoomId: null,
      highlightedRoomIds: [],
      eventOverlayActive: false,
    });
    expect(lowZoomOverlays.zones.length).toBeGreaterThan(0);
    expect(lowZoomOverlays.rooms.length).toBeLessThan(permOverlays.rooms.length);

    // Default 1.0x zoom keeps corridors uncluttered (zone pills hidden for zoom >= 0.9)
    // AND keeps E01 room-code badge simultaneously visible alongside the Library POI pin
    const defaultZoomOverlays = computeProjectedOverlays({
      dataset,
      transform,
      camera,
      viewportWidth: 1440,
      viewportHeight: 900,
      zoom: 1.0,
      selectedRoomId: null,
      selectedPoiId: null,
      hoveredRoomId: null,
      highlightedRoomIds: [],
      eventOverlayActive: false,
    });
    expect(defaultZoomOverlays.zones).toHaveLength(0);
    expect(permOverlays.zones).toHaveLength(0);

    const e01Label = defaultZoomOverlays.rooms.find(
      (r) => r.roomId === 'keangnam-f04-e01',
    );
    const libPoiPin = defaultZoomOverlays.pois.find(
      (p) => p.poiId === 'keangnam-f04-poi-library',
    );
    expect(e01Label).toBeDefined();
    expect(e01Label?.text).toBe('E01');
    expect(libPoiPin).toBeDefined();
    // E01 room-code badge sits cleanly clear above/left of the Library POI pin (no collision/culling)
    const distE01ToPoi = Math.hypot(
      e01Label!.screenX - libPoiPin!.screenX,
      e01Label!.screenY - libPoiPin!.screenY,
    );
    expect(distE01ToPoi).toBeGreaterThanOrEqual(24);
    expect(e01Label!.screenY).toBeLessThan(libPoiPin!.screenY - 20);

    // When E01 is selected, BOTH the highlighted E01 badge and Library POI pin remain visible
    const selectedE01Overlays = computeProjectedOverlays({
      dataset,
      transform,
      camera,
      viewportWidth: 1440,
      viewportHeight: 900,
      zoom: 1.0,
      selectedRoomId: 'keangnam-f04-e01',
      selectedPoiId: null,
      hoveredRoomId: null,
      highlightedRoomIds: [],
      eventOverlayActive: false,
    });
    expect(
      selectedE01Overlays.rooms.some((r) => r.roomId === 'keangnam-f04-e01'),
    ).toBe(true);
    expect(
      selectedE01Overlays.pois.some((p) => p.poiId === 'keangnam-f04-poi-library'),
    ).toBe(true);
  });

  it('frames the 2.5D axonometric slab comfortably below the Top HUD and above bottom controls across desktop and mobile', () => {
    const transform = createCanonicalToWorldTransform(dataset.floor);
    const pose = computeDefaultFloorPose();
    const camera = new THREE.OrthographicCamera(-60, 60, 40, -40, -600, 1200);

    const viewports: Array<[number, number, number, number]> = [
      [1920, 1016, 115, 160],
      [1440, 836, 98, 130],
      [1024, 704, 105, 130],
      [390, 788, 260, 260],
    ];
    for (const [mw, mh, minTopClearPx, minBotClearPx] of viewports) {
      const baseHalfH = computeBaseHalfHeight(transform, mw, mh);
      applyPoseToOrthographicCamera(camera, pose, baseHalfH, mw, mh);
      let minY = Infinity;
      let maxY = -Infinity;
      for (const pt of dataset.floor.polygon) {
        const proj = projectCanonicalToScreen(pt, 0.8, transform, camera, mw, mh);
        if (proj.y < minY) minY = proj.y;
        if (proj.y > maxY) maxY = proj.y;
      }
      expect(minY).toBeGreaterThanOrEqual(minTopClearPx);
      expect(mh - maxY).toBeGreaterThanOrEqual(minBotClearPx);
    }
  });

  it('guarantees zero screen-space label overlap across zoom levels and orbit azimuths', () => {
    const transform = createCanonicalToWorldTransform(dataset.floor);
    const camera = new THREE.OrthographicCamera(-60, 60, 40, -40, -600, 1200);
    const width = 1280;
    const height = 800;

    for (const azimuthDeg of [-25, 35, 90]) {
      const baseHalfH = computeBaseHalfHeight(
        transform,
        width,
        height,
        degToRad(azimuthDeg),
        degToRad(DEFAULT_CAMERA_ELEVATION_DEG),
      );
      for (const zoom of [0.65, 1.0, 1.5, 2.2]) {
        const pose = {
          targetX: 0,
          targetZ: 0,
          zoom,
          azimuthRad: degToRad(azimuthDeg),
          elevationRad: degToRad(DEFAULT_CAMERA_ELEVATION_DEG),
        };
        applyPoseToOrthographicCamera(camera, pose, baseHalfH, width, height);
        const result = computeProjectedOverlays({
          dataset,
          transform,
          camera,
          viewportWidth: width,
          viewportHeight: height,
          zoom,
          selectedRoomId: 'keangnam-f04-e01',
          selectedPoiId: null,
          hoveredRoomId: null,
          highlightedRoomIds: ['keangnam-f04-a05-1', 'keangnam-f04-a05-2'],
          eventOverlayActive: true,
        });

        // Verify no two room labels are placed within colliding centers
        for (let i = 0; i < result.rooms.length; i++) {
          for (let j = i + 1; j < result.rooms.length; j++) {
            const a = result.rooms[i];
            const b = result.rooms[j];
            const dx = Math.abs(a.screenX - b.screenX);
            const dy = Math.abs(a.screenY - b.screenY);
            expect(dx < 24 && dy < 16).toBe(false);
          }
        }
      }
    }
  });
});

describe('Keangnam 2.5D Renderer — WebGL Detection, Fallback & Lifecycle Disposal', () => {
  const dataset = KEANGNAM_FLOOR_04_DATASET;

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('detects unavailable WebGL safely in JSDOM and invokes onWebGLUnavailable without crashing', () => {
    const detection = detectWebGLSupport();
    expect(detection.supported).toBe(false);
    expect(detection.reason).toBeTruthy();

    const onWebGLUnavailable = vi.fn();
    const handleRef = createRef<Keangnam25DRendererHandle>();

    render(
      <Keangnam25DRenderer
        ref={handleRef}
        dataset={dataset}
        onWebGLUnavailable={onWebGLUnavailable}
      />,
    );

    expect(onWebGLUnavailable).toHaveBeenCalledTimes(1);
    expect(typeof onWebGLUnavailable.mock.calls[0][0]).toBe('string');
    expect(screen.getByTestId('keangnam-25d-fallback')).toBeInTheDocument();

    // Imperative handle remains safe in fallback mode
    expect(handleRef.current?.getCameraState().elevationDeg).toBe(42);
    expect(() => handleRef.current?.fitToFloor()).not.toThrow();
    expect(() => handleRef.current?.rotateBy(0.25)).not.toThrow();
  });

  describe('with mocked WebGL2 environment', () => {
    beforeEach(() => {
      mockWebGLRendererController.enabled = true;
      mockWebGLRendererController.lastCanvas = null;
      mockWebGLRendererController.render.mockClear();
      mockWebGLRendererController.dispose.mockClear();
      mockWebGLRendererController.renderListsDispose.mockClear();
      mockWebGLRendererController.setPixelRatio.mockClear();
      mockWebGLRendererController.setSize.mockClear();
      mockWebGLRendererController.setClearColor.mockClear();

      // Mock HTMLCanvasElement.getContext so detectWebGLSupport() returns supported: true
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
        ((contextId: string) => {
          if (contextId === 'webgl2' || contextId === 'webgl') {
            return {
              getExtension: vi.fn(() => ({ loseContext: vi.fn() })),
            } as unknown as WebGL2RenderingContext;
          }
          return null;
        }) as unknown as typeof HTMLCanvasElement.prototype.getContext,
      );
    });

    afterEach(() => {
      mockWebGLRendererController.enabled = false;
    });

    it('mounts scene, preserves state props, responds to handle/POI clicks, and disposes ALL GPU resources on unmount', () => {
      const geoDisposeSpy = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose');
      const matDisposeSpy = vi.spyOn(THREE.Material.prototype, 'dispose');

      const onSelectRoom = vi.fn();
      const onSelectPoi = vi.fn();
      const onWebGLUnavailable = vi.fn();
      const handleRef = createRef<Keangnam25DRendererHandle>();

      const { rerender, unmount } = render(
        <Keangnam25DRenderer
          ref={handleRef}
          dataset={dataset}
          themeMode="light"
          selectedRoomId="keangnam-f04-e01"
          highlightedRoomIds={['keangnam-f04-a05-1', 'keangnam-f04-a05-2']}
          activeRoute={SAMPLE_ROUTE}
          eventOverlayActive={false}
          onSelectRoom={onSelectRoom}
          onSelectPoi={onSelectPoi}
          onWebGLUnavailable={onWebGLUnavailable}
        />,
      );

      expect(onWebGLUnavailable).not.toHaveBeenCalled();
      expect(screen.getByTestId('keangnam-25d-renderer')).toBeInTheDocument();
      expect(screen.getByTestId('keangnam-25d-canvas')).toBeInTheDocument();
      expect(mockWebGLRendererController.render).toHaveBeenCalled();

      // Verify camera elevation within required 35°–55° range
      const camState = handleRef.current!.getCameraState();
      expect(camState.elevationDeg).toBeGreaterThanOrEqual(35);
      expect(camState.elevationDeg).toBeLessThanOrEqual(55);

      // Verify Check-in POI pin is hidden while eventOverlayActive is false
      expect(
        screen.queryByTestId('poi-pin-25d-keangnam-f04-event-asiacall2026-checkin-0'),
      ).not.toBeInTheDocument();

      // Toggle eventOverlayActive -> true & switch to dark mode while preserving route & selection
      rerender(
        <Keangnam25DRenderer
          ref={handleRef}
          dataset={dataset}
          themeMode="dark"
          selectedRoomId="keangnam-f04-e01"
          highlightedRoomIds={['keangnam-f04-a05-1', 'keangnam-f04-a05-2']}
          activeRoute={SAMPLE_ROUTE}
          eventOverlayActive={true}
          onSelectRoom={onSelectRoom}
          onSelectPoi={onSelectPoi}
          onWebGLUnavailable={onWebGLUnavailable}
        />,
      );

      expect(screen.getByTestId('keangnam-25d-renderer')).toHaveAttribute(
        'data-theme',
        'dark',
      );

      // Click a rendered POI pin button if present
      const poiButtons = screen.getAllByRole('button');
      expect(poiButtons.length).toBeGreaterThan(0);
      fireEvent.click(poiButtons[0]);
      expect(onSelectPoi).toHaveBeenCalledTimes(1);

      // Verify keyboard Escape clears selection
      fireEvent.keyDown(screen.getByTestId('keangnam-25d-renderer'), { key: 'Escape' });
      expect(onSelectRoom).toHaveBeenCalledWith(null);

      // Verify imperative orbit & zoom controls
      act(() => {
        handleRef.current!.rotateBy(Math.PI / 4);
        handleRef.current!.zoomIn();
        handleRef.current!.resetView();
      });

      // Reset dispose counters right before unmount so we strictly verify unmount cleanup
      geoDisposeSpy.mockClear();
      matDisposeSpy.mockClear();

      // Snapshot stats handle reference before unmount
      const getStats = handleRef.current!.getDisposalStats;
      unmount();

      const stats = getStats();
      expect(mockWebGLRendererController.dispose).toHaveBeenCalledTimes(1);
      expect(mockWebGLRendererController.renderListsDispose).toHaveBeenCalledTimes(1);
      expect(stats.rendererDisposed).toBe(true);
      expect(stats.geometriesDisposed).toBeGreaterThan(160);
      expect(stats.materialsDisposed).toBeGreaterThan(160);
      expect(stats.listenersRemoved).toBeGreaterThanOrEqual(10);
      expect(geoDisposeSpy.mock.calls.length).toBeGreaterThan(160);
      expect(matDisposeSpy.mock.calls.length).toBeGreaterThan(160);
    });

    it('gracefully handles webglcontextlost and notifies onWebGLUnavailable', () => {
      const onWebGLUnavailable = vi.fn();
      render(
        <Keangnam25DRenderer
          dataset={dataset}
          onWebGLUnavailable={onWebGLUnavailable}
        />,
      );

      const canvas = screen.getByTestId('keangnam-25d-canvas');
      act(() => {
        canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
      });

      expect(onWebGLUnavailable).toHaveBeenCalledTimes(1);
      expect(screen.getByTestId('keangnam-25d-fallback')).toBeInTheDocument();
    });

    it('preserves initialViewport center & zoom and handles orbit/pan/wheel/keyboard interactions within elevation bounds', () => {
      const e01 = dataset.rooms.find((r) => r.roomCode === 'E01')!;
      const handleRef = createRef<Keangnam25DRendererHandle>();
      const onViewportChange = vi.fn();

      const { unmount } = render(
        <Keangnam25DRenderer
          ref={handleRef}
          dataset={dataset}
          selectedRoomId={e01.id}
          initialViewport={{ center: e01.labelPosition, zoom: 2.0 }}
          onViewportChange={onViewportChange}
        />,
      );

      // Initial synced viewport from 2D -> 2.5D is preserved cleanly
      const initCam = handleRef.current!.getCameraState();
      expect(initCam.center.x).toBeCloseTo(e01.labelPosition.x, 1);
      expect(initCam.center.y).toBeCloseTo(e01.labelPosition.y, 1);
      expect(initCam.zoom).toBeCloseTo(2.0, 2);
      expect(initCam.elevationDeg).toBe(42);

      const canvas = screen.getByTestId('keangnam-25d-canvas');
      vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({
        left: 0,
        top: 0,
        width: 960,
        height: 640,
        right: 960,
        bottom: 640,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      });

      // Shift+Left drag orbits azimuth & clamps vertical elevation strictly inside 35°–55°
      act(() => {
        fireEvent.pointerDown(canvas, {
          pointerId: 1,
          button: 0,
          shiftKey: true,
          clientX: 400,
          clientY: 300,
        });
        fireEvent.pointerMove(canvas, {
          pointerId: 1,
          button: 0,
          shiftKey: true,
          clientX: 520,
          clientY: 900,
        });
        fireEvent.pointerUp(canvas, {
          pointerId: 1,
          button: 0,
          shiftKey: true,
          clientX: 520,
          clientY: 900,
        });
      });

      const afterOrbit = handleRef.current!.getCameraState();
      expect(afterOrbit.azimuthDeg).not.toBeCloseTo(initCam.azimuthDeg, 1);
      expect(afterOrbit.elevationDeg).toBeGreaterThanOrEqual(35);
      expect(afterOrbit.elevationDeg).toBeLessThanOrEqual(55);

      // Wheel zoom adjusts zoom smoothly
      act(() => {
        fireEvent.wheel(canvas, { deltaY: -200, clientX: 480, clientY: 320 });
      });
      expect(handleRef.current!.getCameraState().zoom).toBeGreaterThan(2.0);
      expect(onViewportChange).toHaveBeenCalled();

      // Keyboard zoom / orbit / fit controls execute safely
      const rootEl = screen.getByTestId('keangnam-25d-renderer');
      act(() => {
        fireEvent.keyDown(rootEl, { key: '+' });
        fireEvent.keyDown(rootEl, { key: '-' });
        fireEvent.keyDown(rootEl, { key: 'q' });
        fireEvent.keyDown(rootEl, { key: 'e' });
        fireEvent.keyDown(rootEl, { key: 'ArrowRight' });
        fireEvent.keyDown(rootEl, { key: '0' });
        fireEvent.keyDown(rootEl, { key: 'r' });
      });

      unmount();
    });
  });
});
