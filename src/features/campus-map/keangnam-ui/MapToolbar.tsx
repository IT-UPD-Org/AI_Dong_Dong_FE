import { useId, useState } from 'react';
import {
  Box,
  Calendar,
  Layers,
  LocateFixed,
  Map as MapIcon,
  Maximize2,
  Minus,
  Navigation,
  Plus,
  RotateCcw,
  RotateCw,
} from 'lucide-react';
import type { EventOverlayMetadata, RendererMode } from './types';

export interface MapToolbarProps {
  readonly rendererMode: RendererMode;
  readonly onRendererModeChange: (mode: RendererMode) => void;
  readonly webglAvailable: boolean;
  readonly onZoomIn: () => void;
  readonly onZoomOut: () => void;
  readonly onFitFloor: () => void;
  readonly onResetCamera: () => void;
  readonly onOrbitLeft?: () => void;
  readonly onOrbitRight?: () => void;
  readonly eventOverlay?: EventOverlayMetadata | null;
  readonly eventOverlayActive: boolean;
  readonly onToggleEventOverlay?: () => void;
  readonly legendOpen: boolean;
  readonly onToggleLegend: () => void;
  readonly routePanelOpen?: boolean;
  readonly onToggleRoutePanel?: () => void;
  readonly hiddenOnMobile?: boolean;
  readonly className?: string;
}

const ICON_BTN_BASE =
  'kgn-transition-colors flex min-h-10 min-w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[var(--kgn-text-secondary)] hover:bg-[var(--kgn-panel-subtle)] hover:text-[var(--kgn-text)] sm:min-h-10 sm:min-w-10 md:min-h-9 md:min-w-9';

export function MapToolbar({
  rendererMode,
  onRendererModeChange,
  webglAvailable,
  onZoomIn,
  onZoomOut,
  onFitFloor,
  onResetCamera,
  onOrbitLeft,
  onOrbitRight,
  eventOverlay = null,
  eventOverlayActive,
  onToggleEventOverlay,
  legendOpen,
  onToggleLegend,
  routePanelOpen = false,
  onToggleRoutePanel,
  hiddenOnMobile = false,
  className = '',
}: MapToolbarProps) {
  const [showWebglHint, setShowWebglHint] = useState(false);
  const webglHintId = useId();
  const is25dActive = rendererMode === '2.5d' && webglAvailable;
  const is2dActive = !is25dActive;
  const webglFallbackText =
    'WebGL không khả dụng trên trình duyệt này — đang sử dụng chế độ 2D';

  const handleSelect25d = () => {
    if (!webglAvailable) {
      setShowWebglHint(true);
      return;
    }
    onRendererModeChange('2.5d');
  };

  return (
    <div
      data-hidden-mobile={hiddenOnMobile ? 'true' : 'false'}
      role="toolbar"
      aria-label="Điều khiển bản đồ"
      className={`${
        hiddenOnMobile ? 'hidden md:flex' : 'flex'
      } pointer-events-none relative max-w-full flex-row items-center justify-center gap-1.5 md:justify-end md:gap-2 ${className}`}
    >
      {!webglAvailable && (
        <span
          id={webglHintId}
          role="tooltip"
          className={`${
            showWebglHint ? 'block' : 'kgn-sr-only'
          } kgn-surface pointer-events-none absolute bottom-[calc(100%+0.5rem)] right-0 z-50 w-56 rounded-lg px-2.5 py-2 text-xs leading-snug text-[var(--kgn-text-secondary)]`}
        >
          {webglFallbackText}
        </span>
      )}

      <div className="kgn-pill-scroll pointer-events-auto flex max-w-full flex-row items-center gap-1.5 md:overflow-visible">
        {/* Secondary toggles: Event Overlay + Route + Legend */}
        <div className="kgn-surface flex shrink-0 flex-row items-center gap-0.5 rounded-xl p-1 md:gap-1">
          {eventOverlay && onToggleEventOverlay && (
            <button
              type="button"
              aria-pressed={eventOverlayActive}
              onClick={onToggleEventOverlay}
              aria-label={eventOverlay.label}
              title={eventOverlay.description ?? eventOverlay.label}
              className={`kgn-transition-colors inline-flex min-h-10 min-w-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-medium sm:min-w-10 md:min-h-9 md:min-w-0 md:px-2.5 ${
                eventOverlayActive
                  ? 'border border-[var(--kgn-event-badge-border)] bg-[var(--kgn-event-badge-bg)] text-[var(--kgn-event-badge-text)]'
                  : 'border border-transparent text-[var(--kgn-text-secondary)] hover:bg-[var(--kgn-panel-subtle)] hover:text-[var(--kgn-text)]'
              }`}
            >
              <Calendar
                className="h-4 w-4 shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span className="hidden whitespace-nowrap lg:inline">
                {eventOverlay.label}
              </span>
            </button>
          )}

          {onToggleRoutePanel && (
            <button
              type="button"
              aria-pressed={routePanelOpen}
              aria-expanded={routePanelOpen}
              onClick={onToggleRoutePanel}
              aria-label="Chỉ đường nội bộ"
              title="Chỉ đường nội bộ"
              className={`kgn-transition-colors inline-flex min-h-10 min-w-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-medium sm:min-w-10 md:min-h-9 md:min-w-0 md:px-2.5 ${
                routePanelOpen
                  ? 'bg-[var(--kgn-nav-soft)] text-[var(--kgn-nav-text)]'
                  : 'text-[var(--kgn-text-secondary)] hover:bg-[var(--kgn-panel-subtle)] hover:text-[var(--kgn-text)]'
              }`}
            >
              <Navigation
                className="h-4 w-4 shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span className="hidden whitespace-nowrap md:inline">
                Chỉ đường
              </span>
            </button>
          )}

          <button
            type="button"
            aria-pressed={legendOpen}
            aria-expanded={legendOpen}
            onClick={onToggleLegend}
            aria-label="Chú giải bản đồ"
            title="Chú giải bản đồ"
            className={`kgn-transition-colors inline-flex min-h-10 min-w-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-medium sm:min-w-10 md:min-h-9 md:min-w-0 md:px-2.5 ${
              legendOpen
                ? 'bg-[var(--kgn-jade-soft)] text-[var(--kgn-jade-soft-text)]'
                : 'text-[var(--kgn-text-secondary)] hover:bg-[var(--kgn-panel-subtle)] hover:text-[var(--kgn-text)]'
            }`}
          >
            <Layers
              className="h-4 w-4 shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span className="hidden whitespace-nowrap md:inline">Chú giải</span>
          </button>
        </div>

        {/* Primary viewport & camera controls */}
        <div className="kgn-surface flex shrink-0 flex-row items-center gap-0.5 rounded-xl p-1 md:gap-1">
          {/* 2D / 2.5D segmented switch */}
          <div
            role="group"
            aria-label="Chế độ hiển thị 2D hoặc 2.5D"
            className="relative flex shrink-0 flex-row items-center gap-0.5 rounded-lg bg-[var(--kgn-panel-subtle)] p-0.5"
          >
            <button
              type="button"
              aria-pressed={is2dActive}
              onClick={() => onRendererModeChange('2d')}
              className={`kgn-transition-colors inline-flex min-h-9 min-w-9 cursor-pointer items-center justify-center gap-1 rounded-md px-2 text-xs font-semibold md:min-h-8 md:min-w-0 md:px-2.5 ${
                is2dActive
                  ? 'bg-[var(--kgn-jade)] text-white'
                  : 'text-[var(--kgn-text-secondary)] hover:text-[var(--kgn-text)]'
              }`}
            >
              <MapIcon
                className="hidden h-3.5 w-3.5 shrink-0 md:block"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>2D</span>
            </button>

            <button
              type="button"
              aria-pressed={is25dActive}
              aria-disabled={!webglAvailable ? 'true' : undefined}
              aria-describedby={!webglAvailable ? webglHintId : undefined}
              title={!webglAvailable ? webglFallbackText : 'Chế độ phối cảnh 2.5D'}
              onMouseEnter={() => {
                if (!webglAvailable) setShowWebglHint(true);
              }}
              onMouseLeave={() => setShowWebglHint(false)}
              onFocus={() => {
                if (!webglAvailable) setShowWebglHint(true);
              }}
              onBlur={() => setShowWebglHint(false)}
              onClick={handleSelect25d}
              className={`kgn-transition-colors inline-flex min-h-9 min-w-9 items-center justify-center gap-1 rounded-md px-2 text-xs font-semibold md:min-h-8 md:min-w-0 md:px-2.5 ${
                !webglAvailable
                  ? 'cursor-not-allowed text-[var(--kgn-muted)] opacity-55'
                  : is25dActive
                    ? 'cursor-pointer bg-[var(--kgn-jade)] text-white'
                    : 'cursor-pointer text-[var(--kgn-text-secondary)] hover:text-[var(--kgn-text)]'
              }`}
            >
              <Box
                className="hidden h-3.5 w-3.5 shrink-0 md:block"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>2.5D</span>
            </button>
          </div>

          <span
            aria-hidden="true"
            className="mx-0.5 h-5 w-px shrink-0 bg-[var(--kgn-border)]"
          />

          {/* Zoom controls */}
          <button
            type="button"
            onClick={onZoomIn}
            aria-label="Phóng to"
            title="Phóng to"
            className={ICON_BTN_BASE}
          >
            <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onZoomOut}
            aria-label="Thu nhỏ"
            title="Thu nhỏ"
            className={ICON_BTN_BASE}
          >
            <Minus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onFitFloor}
            aria-label="Vừa khung tầng"
            title="Vừa khung tầng"
            className={ICON_BTN_BASE}
          >
            <Maximize2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onResetCamera}
            aria-label="Đặt lại góc nhìn"
            title="Đặt lại góc nhìn"
            className={ICON_BTN_BASE}
          >
            <LocateFixed
              className="h-4 w-4"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </button>

          {/* 2.5D Orbit controls — visible exclusively in 2.5D mode */}
          {is25dActive && (
            <>
              <span
                aria-hidden="true"
                className="mx-0.5 h-5 w-px shrink-0 bg-[var(--kgn-border)]"
              />
              <button
                type="button"
                onClick={onOrbitLeft}
                aria-label="Xoay góc nhìn sang trái"
                title="Xoay sang trái"
                className={ICON_BTN_BASE}
              >
                <RotateCcw
                  className="h-4 w-4"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </button>
              <button
                type="button"
                onClick={onOrbitRight}
                aria-label="Xoay góc nhìn sang phải"
                title="Xoay sang phải"
                className={ICON_BTN_BASE}
              >
                <RotateCw
                  className="h-4 w-4"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
