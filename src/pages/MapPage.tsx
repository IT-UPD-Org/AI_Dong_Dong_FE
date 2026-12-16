import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowLeft, Info } from "lucide-react";
import { KEANGNAM_FLOOR_04_DATASET } from "../features/campus-map/campuses/keangnam";
import {
  normalizeCampusId as normalizeCapabilityCampusId,
  type CampusId,
} from "../features/campus-map/config/campusCapabilities";
import { resolveCanonicalSearchEntity } from "../features/campus-map/core";
import { campus, getBuilding, getRoomRef } from "../features/campus-map/data";
import {
  buildKeangnamMapSearchParams,
  parseKeangnamMapDeepLink,
} from "../features/campus-map/integrations/uai";
import {
  buildMapCampusOptions,
  CampusSelector,
  KeangnamCampusExperience,
  useUaiThemeMode,
} from "../features/campus-map/keangnam-ui";
import "../features/campus-map/keangnam-ui/keangnam-map.css";
import type { MapView, RoomType } from "../features/campus-map/types/campus";
import {
  MapCanvas,
  type MapCanvasHandle,
} from "../features/campus-map/components/MapCanvas";
import { Campus } from "../features/campus-map/components/Campus";
import {
  BuildingScene,
  floorLayout,
  routeLevels,
  type FloorMode,
} from "../features/campus-map/components/BuildingScene";
import {
  CampusLegend,
  FloorBar,
  Legend,
  ViewControls,
} from "../features/campus-map/components/Controls";
import { InfoPanel } from "../features/campus-map/components/InfoPanel";
import { SearchBox } from "../features/campus-map/components/SearchBox";
import { useTween } from "../features/campus-map/hooks/useTween";
import type { ProjectionMode } from "../features/campus-map/maps/projection";
import { buildRouteToRoom } from "../features/campus-map/maps/wayfinding";
import {
  DEFAULT_PHI,
  computeSceneCamera,
  getUnavailableBuildingNotice,
  hasRouteToRoom,
  projectRoomFocusPoint,
} from "../features/campus-map/utils/sceneView";
import "../features/campus-map/campus-map.css";

interface MapPageProps {
  embedded?: boolean;
}

function resolveCampusFromSearchParams(searchParams: URLSearchParams): CampusId {
  const explicit = normalizeCapabilityCampusId(searchParams.get("campus"));
  if (explicit === "KEANGNAM") return "KEANGNAM";
  if (explicit === "MINH_KHAI") return "MINH_KHAI";
  if (explicit === "TRUNG_KINH") return "MINH_KHAI";

  const roomParam = searchParams.get("room")?.trim();
  if (roomParam) {
    if (getRoomRef(roomParam)) {
      return "MINH_KHAI";
    }
    if (
      resolveCanonicalSearchEntity(KEANGNAM_FLOOR_04_DATASET, roomParam, {
        eventOverlayActive: true,
      })
    ) {
      return "KEANGNAM";
    }
  }

  const deepLink = parseKeangnamMapDeepLink(searchParams);
  if (deepLink.campus === "keangnam") {
    return "KEANGNAM";
  }

  return "MINH_KHAI";
}

export function MapPage({ embedded = false }: MapPageProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const themeMode = useUaiThemeMode();
  const [activeCampusId, setActiveCampusId] = useState<CampusId>(() =>
    resolveCampusFromSearchParams(searchParams),
  );
  const [view, setView] = useState<MapView>("campus");
  const [buildingId, setBuildingId] = useState<string | null>(null);
  const [mode, setMode] = useState<FloorMode>("floor");
  const [level, setLevel] = useState(1);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [phiTarget, setPhiTarget] = useState(DEFAULT_PHI);
  const [projection, setProjection] = useState<ProjectionMode>("iso");
  const [showReference, setShowReference] = useState(false);
  const [showRoute, setShowRoute] = useState(true);
  const [mobileSheetExpanded, setMobileSheetExpanded] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [focusReq, setFocusReq] = useState(0);
  const canvas = useRef<MapCanvasHandle>(null);

  const phi = useTween(phiTarget, 700);
  const explode = useTween(
    view === "building" && mode === "exploded" && projection !== "top" ? 1 : 0,
    650,
  );

  const building = buildingId ? (getBuilding(buildingId) ?? null) : null;
  const detailBuilding =
    view === "building" && building?.detail_available ? building : null;
  const roomRef = selectedRoomId ? (getRoomRef(selectedRoomId) ?? null) : null;

  /** Lộ trình của phòng đang chọn (luôn tính để nút Ẩn/Hiện đường trong InfoPanel không bị biến mất). */
  const route = useMemo(() => {
    if (!roomRef) return null;
    return buildRouteToRoom(roomRef.building, roomRef.floor, roomRef.room);
  }, [roomRef]);

  const activeRoute = showRoute ? route : null;

  const layout = useMemo(
    () =>
      detailBuilding
        ? floorLayout(detailBuilding, mode, explode, activeRoute, projection)
        : null,
    [detailBuilding, mode, explode, activeRoute, projection],
  );

  // ---- camera & khung nhìn ----
  const { cam, viewBox } = useMemo(
    () => computeSceneCamera(campus, detailBuilding, layout, phi, projection),
    [detailBuilding, layout, phi, projection],
  );

  // ---- toast ----
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  // ---- đồng bộ URL ?room=... ----
  const selectRoom = useCallback(
    (roomId: string | null) => {
      setSelectedRoomId(roomId);
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (roomId) next.set("room", roomId);
          else next.delete("room");
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  // ---- hành động ----
  const goCampus = useCallback(() => {
    setView("campus");
    selectRoom(null);
    setBuildingId(null);
    canvas.current?.reset(false);
  }, [selectRoom]);

  const openBuilding = useCallback(
    (id: string) => {
      const b = getBuilding(id);
      if (!b) return;
      const notice = getUnavailableBuildingNotice(b);
      if (notice) {
        setBuildingId(id);
        setView("campus");
        setToast(notice);
        return;
      }
      setToast(null);
      setBuildingId(id);
      setView("building");
      setMode("floor");
      setLevel(1);
      selectRoom(null);
      canvas.current?.reset(false);
    },
    [selectRoom],
  );

  const pickLevel = useCallback(
    (l: number) => {
      setLevel(l);
      // Nếu đang xem lộ trình tách tầng và bấm vào 1 tầng nằm trên lộ trình → giữ lộ trình, chuyển nhãn sang tầng đó
      if (layout?.routeStack && routeLevels(activeRoute).includes(l)) {
        return;
      }
      const keepRoom = roomRef && roomRef.floor.level === l;
      if (!keepRoom) selectRoom(null);
      // Nếu thoát khỏi routeStack sang tầng khác → mở phẳng 1 tầng đó cho gọn
      setMode((m) => (m === "exploded" && !layout?.routeStack ? "exploded" : "floor"));
    },
    [activeRoute, layout?.routeStack, roomRef, selectRoom],
  );

  /**
   * Chọn một phòng (từ ô tìm kiếm, lối tắt, URL hoặc bấm trên bản đồ):
   * hiển thị thẳng lộ trình ở dạng 2.5D tách tầng — tầng xuất phát và tầng đích tách rời nhau.
   */
  const showRoomRoute = useCallback(
    (roomId: string) => {
      const ref = getRoomRef(roomId);
      if (!ref) return;
      const hasRoute = hasRouteToRoom(ref);
      setToast(null);
      setBuildingId(ref.building.building_id);
      setView("building");
      setLevel(ref.floor.level);
      selectRoom(roomId);
      setShowRoute(true);
      setMode(hasRoute ? "exploded" : "floor");
      if (hasRoute) setProjection("iso");
      setFocusReq((n) => n + 1);
    },
    [selectRoom],
  );

  const handleToggleRoute = useCallback(() => {
    setShowRoute((prev) => {
      const next = !prev;
      if (next && route) {
        setMode("exploded");
        setProjection("iso");
        setFocusReq((n) => n + 1);
      } else if (!next && layout?.routeStack) {
        setMode("floor");
      }
      return next;
    });
  }, [layout?.routeStack, route]);

  const handleToggleExplode = useCallback(() => {
    setMode((m) => {
      const next = m === "exploded" && projection !== "top" ? "floor" : "exploded";
      if (next === "exploded") setProjection("iso");
      return next;
    });
  }, [projection]);

  const searchKey = searchParams.toString();
  useEffect(() => {
    const resolved = resolveCampusFromSearchParams(searchParams);
    setActiveCampusId(resolved);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchKey]);

  const minhKhaiCampusOptions = useMemo(
    () => buildMapCampusOptions("MINH_KHAI"),
    [],
  );

  const handleSwitchCampus = useCallback(
    (nextRaw: string) => {
      const normalized = normalizeCapabilityCampusId(nextRaw);
      if (!normalized || normalized === "TRUNG_KINH") return;
      if (normalized === "KEANGNAM") {
        setActiveCampusId("KEANGNAM");
        setSearchParams(
          buildKeangnamMapSearchParams({
            campus: "keangnam",
            floor: KEANGNAM_FLOOR_04_DATASET.floor.id,
          }),
          { replace: true },
        );
        return;
      }

      setActiveCampusId("MINH_KHAI");
      setView("campus");
      setBuildingId(null);
      setSelectedRoomId(null);
      const nextParams = new URLSearchParams();
      nextParams.set("campus", "minh-khai");
      setSearchParams(nextParams, { replace: true });
    },
    [setSearchParams],
  );

  // Mở thẳng phòng nếu có ?room=... trên URL (chỉ áp dụng cho CS Minh Khai)
  const initialRoomParam = searchParams.get("room");
  const handledRoomParamRef = useRef<string | null>(null);
  useEffect(() => {
    if (
      activeCampusId !== "MINH_KHAI" ||
      !initialRoomParam ||
      handledRoomParamRef.current === initialRoomParam
    )
      return;
    const ref = getRoomRef(initialRoomParam);
    if (ref) {
      handledRoomParamRef.current = initialRoomParam;
      showRoomRoute(ref.room.room_id);
    }
  }, [activeCampusId, initialRoomParam, showRoomRoute]);

  // Sau khi chọn phòng: lộ trình tách tầng → khớp toàn cảnh; còn lại → phóng tới phòng
  useEffect(() => {
    if (!focusReq || !roomRef || !detailBuilding || !layout) return;
    const t = setTimeout(() => {
      if (layout.routeStack) {
        canvas.current?.reset(true);
        return;
      }
      const [sx, sy] = projectRoomFocusPoint(
        detailBuilding,
        roomRef,
        layout,
        cam,
        projection,
      );
      const focusZoom = window.innerWidth < 768 ? 1.55 : 2.3;
      canvas.current?.focus(sx, sy, focusZoom);
    }, 60);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusReq]);

  // Esc bỏ chọn (chỉ gắn khi đang xem CS Minh Khai để không đè lên Keangnam panels)
  useEffect(() => {
    if (activeCampusId !== "MINH_KHAI") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        selectRoom(null);
        if (view === "campus") setBuildingId(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeCampusId, selectRoom, view]);

  // Chú giải loại phòng đang hiển thị
  const legendTypes = useMemo<RoomType[]>(() => {
    if (!detailBuilding || mode === "whole") return [];
    const seen = new Set<RoomType>();
    const shownLevels =
      mode === "exploded" && projection !== "top"
        ? (layout?.levels ?? [])
        : [level];
    for (const f of detailBuilding.floors) {
      if (!shownLevels.includes(f.level)) continue;
      for (const r of f.rooms) seen.add(r.room_type);
    }
    return [...seen];
  }, [detailBuilding, mode, projection, level, layout]);

  if (activeCampusId === "KEANGNAM") {
    return (
      <div
        className={`flex w-full min-w-0 flex-col overflow-hidden bg-slate-50 dark:bg-slate-950 ${
          embedded
            ? "h-full min-h-0 md:rounded-2xl md:border md:border-slate-200"
            : "h-[calc(100dvh-var(--public-header-height)-env(safe-area-inset-top,0px)-1px)] min-h-0"
        }`}
      >
        <KeangnamCampusExperience
          embedded={true}
          syncUrlParams={!embedded}
          onSwitchCampus={handleSwitchCampus}
        />
      </div>
    );
  }

  return (
    <div
      className={`flex w-full max-w-full min-w-0 flex-col overflow-hidden bg-slate-50 ${
        embedded
          ? "h-full min-h-0 md:rounded-2xl md:border md:border-slate-200"
          : "h-[calc(100dvh-var(--public-header-height)-env(safe-area-inset-top,0px)-1px)] min-h-0"
      }`}
    >
      {/* Bản đồ chiếm toàn bộ khung; mọi điều khiển nổi bên trên */}
      <div className="campus-map-stage relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden">
        <MapCanvas
          ref={canvas}
          viewBox={viewBox}
          onBackgroundClick={() => {
            if (view === "campus") setBuildingId(null);
            else selectRoom(null);
          }}
        >
          {detailBuilding ? (
            <BuildingScene
              building={detailBuilding}
              cam={cam}
              mode={mode}
              activeLevel={level}
              explode={explode}
              selectedRoomId={selectedRoomId}
              route={activeRoute}
              onSelectRoom={showRoomRoute}
              onPickLevel={pickLevel}
            />
          ) : (
            <Campus
              campus={campus}
              cam={cam}
              selectedBuildingId={buildingId}
              showReference={showReference}
              onBuildingClick={openBuilding}
            />
          )}
        </MapCanvas>

        {/* Hàng nổi trên cùng: quay lại + chọn cơ sở + tìm kiếm */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex flex-wrap items-center gap-2 p-2 md:flex-nowrap md:p-3">
          {view === "building" && (
            <button
              type="button"
              onClick={goCampus}
              aria-label="Về tổng mặt bằng"
              title="Về tổng mặt bằng"
              className="map-float pointer-events-auto inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-slate-800 transition hover:text-[#04714a] cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" />
              <span className="hidden whitespace-nowrap sm:inline">
                Tổng mặt bằng
              </span>
            </button>
          )}
          <div
            className="kgn-theme-scope pointer-events-auto shrink-0"
            data-theme={themeMode}
          >
            <CampusSelector
              campuses={minhKhaiCampusOptions}
              activeCampusId="MINH_KHAI"
              onSelectCampus={handleSwitchCampus}
            />
          </div>
          <div className="pointer-events-auto min-w-0 flex-1 md:flex-none">
            <SearchBox onPick={showRoomRoute} />
          </div>
        </div>

        {/* Thanh tầng khi xem chi tiết tòa */}
        {detailBuilding && (
          <FloorBar
            building={detailBuilding}
            mode={mode}
            activeLevel={level}
            onLevel={pickLevel}
            onWhole={() => {
              setMode("whole");
              selectRoom(null);
            }}
            onToggleExplode={handleToggleExplode}
          />
        )}

        <InfoPanel
          campus={campus}
          view={view}
          roomRef={roomRef}
          building={building}
          route={route}
          showRoute={showRoute}
          onToggleRoute={handleToggleRoute}
          onCloseRoom={() => selectRoom(null)}
          onCloseBuilding={() => setBuildingId(null)}
          onOpenBuilding={openBuilding}
          onPickQuickRoom={showRoomRoute}
          onMobileExpandedChange={setMobileSheetExpanded}
        />

        {view === "campus" ? <CampusLegend /> : <Legend types={legendTypes} />}

        <ViewControls
          projection={projection}
          phi={phiTarget}
          hiddenOnMobile={mobileSheetExpanded}
          showReference={view === "campus" ? showReference : undefined}
          onToggleReference={() => setShowReference((v) => !v)}
          onToggleProjection={() =>
            setProjection((p) => (p === "iso" ? "top" : "iso"))
          }
          onZoomIn={() => canvas.current?.zoomBy(1.35)}
          onZoomOut={() => canvas.current?.zoomBy(1 / 1.35)}
          onRotate={(d) => setPhiTarget((p) => p + d)}
          onReset={() => {
            setPhiTarget(DEFAULT_PHI);
            setProjection("iso");
            canvas.current?.reset();
          }}
        />

        {/* Ghi chú mô phỏng: gọn, không chiếm chỗ bản đồ */}
        <p
          className="pointer-events-auto absolute bottom-3 left-1/2 z-10 hidden max-w-[40%] -translate-x-1/2 items-center gap-1 truncate rounded-full bg-white/80 px-2.5 py-1 text-[10px] font-medium text-slate-500 backdrop-blur md:inline-flex"
          title={campus.disclaimer}
        >
          <Info className="h-3 w-3 shrink-0" />
          <span className="truncate">Sơ đồ mô phỏng</span>
        </p>

        {toast && (
          <div
            className="pointer-events-none absolute left-1/2 top-16 z-30 max-w-[calc(100%-1.5rem)] -translate-x-1/2 rounded-full bg-slate-900/90 px-4 py-2 text-center text-xs font-medium text-white shadow-lg"
            role="status"
          >
            {toast}
          </div>
        )}
      </div>
    </div>
  );
}
