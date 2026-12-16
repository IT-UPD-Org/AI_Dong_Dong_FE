import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown, Layers } from 'lucide-react';
import type { FloorOption } from './types';

export interface FloorSelectorProps {
  readonly floors: readonly FloorOption[];
  readonly activeFloorId: string;
  readonly onSelectFloor?: (floorId: string) => void;
  readonly className?: string;
}

export function FloorSelector({
  floors,
  activeFloorId,
  onSelectFloor,
  className = '',
}: FloorSelectorProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listboxId = useId();

  const activeFloor =
    floors.find((f) => f.id === activeFloorId) ?? floors[0] ?? null;
  const isInteractive = floors.length > 1 && Boolean(onSelectFloor);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  if (!activeFloor) return null;

  const content = (
    <div className="flex min-w-0 items-center gap-2">
      <span
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[var(--kgn-panel-subtle)] text-[var(--kgn-jade)]"
        aria-hidden="true"
      >
        <Layers className="h-3.5 w-3.5" strokeWidth={1.75} />
      </span>

      <div className="flex min-w-0 flex-col">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="kgn-tabular truncate text-xs font-semibold text-[var(--kgn-text)] sm:text-sm">
            {activeFloor.label}
          </span>
          <span className="hidden rounded-md border border-[var(--kgn-border)] bg-[var(--kgn-panel-subtle)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--kgn-text-secondary)] lg:inline-block">
            {activeFloor.buildingName}
          </span>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] text-[var(--kgn-muted)]">
          <span className="truncate lg:hidden">{activeFloor.buildingName}</span>
          {activeFloor.scopeIndicator && (
            <>
              <span aria-hidden="true" className="lg:hidden">
                ·
              </span>
              <span className="truncate">{activeFloor.scopeIndicator}</span>
            </>
          )}
        </div>
      </div>
    </div>
  );

  if (!isInteractive) {
    return (
      <div
        role="region"
        aria-label={`Tầng hiện tại: ${activeFloor.label}`}
        className={`kgn-surface-compact inline-flex min-h-11 max-w-full shrink-0 items-center rounded-xl px-3 py-1.5 md:min-h-10 ${className}`}
      >
        {content}
      </div>
    );
  }

  return (
    <div ref={containerRef} className={`relative shrink-0 ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={`Chọn tầng, hiện tại ${activeFloor.label}`}
        className="kgn-surface-compact kgn-transition-colors inline-flex min-h-11 max-w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-1.5 text-left hover:border-[var(--kgn-border-strong)] md:min-h-10"
      >
        {content}
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[var(--kgn-muted)] transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
          strokeWidth={1.75}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          id={listboxId}
          role="listbox"
          aria-label="Danh sách tầng"
          className="kgn-surface kgn-transition-panel absolute right-0 top-[calc(100%+0.375rem)] z-40 w-64 max-w-[calc(100vw-1.5rem)] rounded-xl p-1.5"
        >
          {floors.map((floor) => {
            const isSelected = floor.id === activeFloorId;
            const isDisabled = floor.available === false;

            return (
              <button
                key={floor.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                aria-disabled={isDisabled ? 'true' : undefined}
                onClick={() => {
                  if (isDisabled) return;
                  onSelectFloor?.(floor.id);
                  setOpen(false);
                  triggerRef.current?.focus();
                }}
                className={`kgn-transition-colors flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left ${
                  isDisabled
                    ? 'cursor-not-allowed opacity-60'
                    : isSelected
                      ? 'cursor-pointer bg-[var(--kgn-jade-soft)] text-[var(--kgn-jade-soft-text)]'
                      : 'cursor-pointer text-[var(--kgn-text)] hover:bg-[var(--kgn-panel-subtle)]'
                }`}
              >
                <span className="min-w-0 flex-1">
                  <span className="kgn-tabular block truncate text-sm font-medium">
                    {floor.label}
                  </span>
                  {floor.scopeIndicator && (
                    <span className="block truncate text-xs text-[var(--kgn-muted)]">
                      {floor.scopeIndicator}
                    </span>
                  )}
                </span>
                {isSelected && (
                  <Check
                    className="h-4 w-4 shrink-0 text-[var(--kgn-jade)]"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
