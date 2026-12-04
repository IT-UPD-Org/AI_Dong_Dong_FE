import { useEffect, useRef, useState } from 'react';
import {
  Box,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Layers,
  LocateFixed,
  Map as MapIcon,
  Minus,
  Palette,
  Plus,
  RotateCcw,
  RotateCw,
} from 'lucide-react';
import type { Building, RoomType } from '../types/campus';
import type { ProjectionMode } from '../maps/projection';
import { ROOM_TYPE_META } from '../data';
import type { FloorMode } from './BuildingScene';

interface FloorBarProps {
  building: Building;
  mode: FloorMode;
  activeLevel: number;
  onLevel: (level: number) => void;
  onWhole: () => void;
  onToggleExplode: () => void;
}

/**
 * Thanh chọn tầng dạng "thang máy" tối giản.
 * Mobile: một viên thuốc gọn, bấm để mở. Desktop: cột số tầng hẹp bên trái.
 */
export function FloorBar({ building, mode, activeLevel, onLevel, onWhole, onToggleExplode }: FloorBarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const floors = [...building.floors].sort((a, b) => b.level - a.level);
  const currentFloor = building.floors.find((f) => f.level === activeLevel);

  const mobileSummary =
    mode === 'whole'
      ? `${building.name} · Toàn tòa`
      : mode === 'exploded'
        ? `${building.name} · ${currentFloor?.name ?? `T${activeLevel}`} (Tách)`
        : `${building.name} · ${currentFloor?.name ?? `Tầng ${activeLevel}`}`;

  useEffect(() => {
    setMobileOpen(false);
  }, [building.building_id]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    const onPointerDown = (e: PointerEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) setMobileOpen(false);
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [mobileOpen]);

  const modeBtn = (active: boolean) =>
    `flex min-h-9 items-center justify-center gap-1.5 rounded-xl px-2 text-[11px] font-semibold transition cursor-pointer md:min-h-0 md:flex-col md:gap-0.5 md:py-1.5 md:text-[10px] ${
      active ? 'bg-[#e8f7ef] text-[#04714a]' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <nav
      ref={navRef}
      className="absolute left-2 top-14 z-20 flex flex-col items-start md:left-3 md:top-16"
      aria-label="Chọn tầng"
    >
      {/* Mobile (< md): viên thuốc 1 dòng, bấm để mở */}
      <button
        type="button"
        onClick={() => setMobileOpen((v) => !v)}
        aria-expanded={mobileOpen}
        aria-controls="floorbar-panel"
        aria-label={mobileOpen ? 'Thu gọn chọn tầng' : 'Mở chọn tầng'}
        className="map-float inline-flex h-9 max-w-[calc(100vw-5.5rem)] items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-slate-800 transition md:hidden cursor-pointer"
      >
        <Layers className="h-3.5 w-3.5 shrink-0 text-[#04714a]" />
        <span className="truncate">{mobileSummary}</span>
        {mobileOpen ? (
          <ChevronUp className="h-3.5 w-3.5 shrink-0 text-slate-500" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-500" />
        )}
      </button>

      <div
        id="floorbar-panel"
        data-mobile-open={mobileOpen ? 'true' : 'false'}
        className={`${
          mobileOpen ? 'mt-1.5 flex w-60 max-w-[calc(100vw-4.5rem)]' : 'hidden'
        } map-float flex-col gap-2 rounded-2xl p-2 md:mt-0 md:flex md:w-[4.25rem] md:gap-1.5 md:p-1.5`}
      >
        <span className="hidden truncate text-center text-[10px] font-bold uppercase tracking-wider text-slate-500 md:block">
          {building.name}
        </span>

        <div className="grid grid-cols-3 gap-1.5 md:flex md:flex-col md:gap-1">
          {floors.map((f) => {
            const active = mode !== 'whole' && f.level === activeLevel;
            return (
              <button
                key={f.floor_id}
                type="button"
                aria-label={f.name}
                aria-pressed={active}
                title={f.plan_status === 'no_data' ? `${f.name}: chưa có dữ liệu mặt bằng khối chính` : f.name}
                onClick={() => {
                  onLevel(f.level);
                  setMobileOpen(false);
                }}
                className={`relative flex min-h-9 items-center justify-center rounded-xl text-xs font-semibold transition cursor-pointer md:h-9 md:min-h-0 md:text-sm ${
                  active
                    ? 'bg-[#04714a] text-white shadow-sm'
                    : 'bg-slate-100/80 text-slate-700 hover:bg-[#e8f7ef] hover:text-[#04714a] md:bg-transparent'
                }`}
              >
                <span className="md:hidden">{f.name}</span>
                <span className="hidden md:inline">{f.level}</span>
                {f.plan_status === 'no_data' && (
                  <span
                    className={`absolute right-1 top-1 h-1.5 w-1.5 rounded-full ${active ? 'bg-amber-300' : 'bg-amber-500'}`}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-1.5 border-t border-slate-200/80 pt-2 md:grid-cols-1 md:gap-1 md:pt-1.5">
          <button
            type="button"
            className={modeBtn(mode === 'exploded')}
            aria-pressed={mode === 'exploded'}
            aria-label="Tách tầng"
            title="Tách các tầng ra để nhìn thẳng đường đi"
            onClick={() => {
              onToggleExplode();
              setMobileOpen(false);
            }}
          >
            <Layers className="h-3.5 w-3.5 shrink-0" />
            <span>Tách tầng</span>
          </button>
          <button
            type="button"
            className={modeBtn(mode === 'whole')}
            aria-pressed={mode === 'whole'}
            aria-label="Toàn bộ tòa nhà"
            title="Xem khối toàn bộ tòa nhà"
            onClick={() => {
              onWhole();
              setMobileOpen(false);
            }}
          >
            <Box className="h-3.5 w-3.5 shrink-0" />
            <span>Toàn tòa</span>
          </button>
        </div>
      </div>
    </nav>
  );
}

interface ViewControlsProps {
  projection: ProjectionMode;
  phi: number;
  hiddenOnMobile?: boolean;
  /** Chỉ truyền ở màn tổng mặt bằng để hiện nút ảnh tham chiếu. */
  showReference?: boolean;
  onToggleReference?: () => void;
  onToggleProjection: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onRotate: (deg: number) => void;
  onReset: () => void;
}

const CONTROL_BTN_CLASS =
  'flex size-9 items-center justify-center rounded-xl text-slate-700 transition hover:bg-slate-100 hover:text-slate-900 cursor-pointer md:size-8';
const CONTROL_SEP_CLASS = 'h-px w-5 bg-slate-200 md:h-5 md:w-px';

const CAMPUS_LEGEND_ITEMS = [
  { label: 'Tòa A', swatchClass: 'border-[#b84632] bg-[#f3c6bc]' },
  { label: 'Tòa B', swatchClass: 'border-[#4c74a3] bg-[#c5daf2]' },
  { label: 'Tòa D (đang hoàn thiện)', swatchClass: 'border-dashed border-amber-600 bg-amber-200/80' },
  { label: 'Nhà để xe', swatchClass: 'border-[#365ca3] bg-[#6e96de]' },
] as const;

/** Cụm điều khiển góc nhìn tối giản (dọc trên mobile, ngang ở góc dưới phải trên desktop). */
export function ViewControls({
  projection,
  phi,
  hiddenOnMobile = false,
  showReference,
  onToggleReference,
  onToggleProjection,
  onZoomIn,
  onZoomOut,
  onRotate,
  onReset,
}: ViewControlsProps) {
  return (
    <div
      data-hidden-mobile={hiddenOnMobile ? 'true' : 'false'}
      className={`${
        hiddenOnMobile ? 'hidden md:flex' : 'flex'
      } map-float absolute right-2 top-14 z-10 flex-col items-center gap-0.5 rounded-2xl p-1 md:bottom-3 md:right-3 md:top-auto md:flex-row md:gap-1`}
      role="toolbar"
      aria-label="Điều khiển góc nhìn"
    >
      <button
        type="button"
        onClick={onToggleProjection}
        className={`flex h-9 min-w-9 items-center justify-center gap-1 rounded-xl px-1.5 text-[10px] font-bold transition md:h-8 md:min-w-0 md:px-2.5 md:text-xs cursor-pointer ${
          projection === 'top' ? 'bg-[#04714a] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200/70'
        }`}
        title="Đổi chế độ 2.5D / 2D phẳng"
      >
        {projection === 'top' ? <MapIcon className="hidden h-3.5 w-3.5 shrink-0 md:block" /> : <Box className="hidden h-3.5 w-3.5 shrink-0 md:block" />}
        <span>{projection === 'top' ? '2D' : '2.5D'}</span>
      </button>

      <span className={CONTROL_SEP_CLASS} />

      <button type="button" className={CONTROL_BTN_CLASS} onClick={onZoomIn} aria-label="Phóng to" title="Phóng to">
        <Plus className="h-4 w-4" />
      </button>
      <button type="button" className={CONTROL_BTN_CLASS} onClick={onZoomOut} aria-label="Thu nhỏ" title="Thu nhỏ">
        <Minus className="h-4 w-4" />
      </button>

      <span className={CONTROL_SEP_CLASS} />

      <button type="button" className={CONTROL_BTN_CLASS} onClick={() => onRotate(-45)} aria-label="Xoay trái 45°" title="Xoay trái 45°">
        <RotateCcw className="h-4 w-4" />
      </button>
      <button type="button" className={CONTROL_BTN_CLASS} onClick={() => onRotate(45)} aria-label="Xoay phải 45°" title="Xoay phải 45°">
        <RotateCw className="h-4 w-4" />
      </button>
      <button
        type="button"
        className={CONTROL_BTN_CLASS}
        onClick={onReset}
        aria-label="Đặt lại góc nhìn"
        title={`Đặt lại góc nhìn và mức zoom (hướng hiện tại: ${Math.round(phi)}°)`}
      >
        <LocateFixed className="h-4 w-4" />
      </button>

      {showReference !== undefined && onToggleReference && (
        <>
          <span className={`${CONTROL_SEP_CLASS} hidden md:block`} />
          <button
            type="button"
            className={`${CONTROL_BTN_CLASS} hidden md:flex ${showReference ? 'bg-[#e8f7ef] text-[#04714a]' : ''}`}
            aria-pressed={showReference}
            aria-label="Ảnh tham chiếu Tòa A"
            title="Phủ ảnh footprint tham chiếu của Tòa A lên mặt đất"
            onClick={onToggleReference}
          >
            {showReference ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </>
      )}
    </div>
  );
}

/** Nút chú giải gọn (mặc định thu lại để bản đồ thoáng). */
function LegendShell({ label, children }: { label: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div
      className="map-float absolute bottom-3 left-3 z-10 hidden max-w-[min(32rem,calc(100%-24rem))] flex-col gap-2 rounded-2xl px-3 py-2 md:flex"
      aria-label={label}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
      >
        <Palette className="h-3.5 w-3.5 text-[#04714a]" />
        <span>Chú giải</span>
        {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
      </button>
      {open && children}
    </div>
  );
}

/** Chú giải tổng mặt bằng khuôn viên (khớp bảng chú giải sơ đồ 2D / 2.5D). */
export function CampusLegend() {
  return (
    <LegendShell label="Chú giải tổng mặt bằng">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-700">
        {CAMPUS_LEGEND_ITEMS.map((item) => (
          <span key={item.label} className="inline-flex items-center gap-1.5 font-medium">
            <i className={`h-3 w-4 rounded-[3px] border ${item.swatchClass}`} />
            {item.label}
          </span>
        ))}
      </div>
    </LegendShell>
  );
}

export function Legend({ types }: { types: RoomType[] }) {
  if (!types.length) return null;
  return (
    <LegendShell label="Chú giải loại phòng">
      <div className="flex flex-wrap gap-x-3 gap-y-1.5">
        {types.map((t) => (
          <span key={t} className="inline-flex items-center gap-1.5 text-xs text-slate-700">
            <i className="h-2.5 w-2.5 rounded-[3px] border border-black/10" style={{ background: ROOM_TYPE_META[t].color }} />
            {ROOM_TYPE_META[t].label}
          </span>
        ))}
      </div>
    </LegendShell>
  );
}
