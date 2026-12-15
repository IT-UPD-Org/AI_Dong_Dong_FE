import { useEffect, useId, useRef, useState } from 'react';
import { Building2, Check, ChevronDown } from 'lucide-react';
import type { CampusOption } from './types';

export interface CampusSelectorProps {
  readonly campuses: readonly CampusOption[];
  readonly activeCampusId: string;
  readonly onSelectCampus: (campusId: string) => void;
  readonly className?: string;
}

export function CampusSelector({
  campuses,
  activeCampusId,
  onSelectCampus,
  className = '',
}: CampusSelectorProps) {
  const [open, setOpen] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState<number>(() => {
    const idx = campuses.findIndex((c) => c.id === activeCampusId);
    return idx >= 0 ? idx : 0;
  });

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const listboxId = useId();

  const activeCampus =
    campuses.find((c) => c.id === activeCampusId) ?? campuses[0] ?? null;

  useEffect(() => {
    const idx = campuses.findIndex((c) => c.id === activeCampusId);
    if (idx >= 0) setFocusedIndex(idx);
  }, [activeCampusId, campuses]);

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

  useEffect(() => {
    if (!open) return;
    optionRefs.current[focusedIndex]?.focus();
  }, [open, focusedIndex]);

  const handleOptionSelect = (campus: CampusOption) => {
    if (campus.status === 'coming-soon') return;
    onSelectCampus(campus.id);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleListKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (campuses.length === 0) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setFocusedIndex((prev) => (prev + 1) % campuses.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setFocusedIndex((prev) => (prev - 1 + campuses.length) % campuses.length);
    } else if (event.key === 'Home') {
      event.preventDefault();
      setFocusedIndex(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      setFocusedIndex(campuses.length - 1);
    }
  };

  if (!activeCampus) return null;

  return (
    <div ref={containerRef} className={`relative shrink-0 ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={`Chọn cơ sở, hiện tại ${activeCampus.name}`}
        className="kgn-surface-compact kgn-transition-colors inline-flex min-h-11 min-w-11 max-w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium text-[var(--kgn-text)] hover:border-[var(--kgn-border-strong)] md:min-h-10"
      >
        <span
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[var(--kgn-jade-soft)] text-[var(--kgn-jade-soft-text)]"
          aria-hidden="true"
        >
          <Building2 className="h-3.5 w-3.5" strokeWidth={1.75} />
        </span>
        <span className="min-w-0 truncate">
          <span className="sm:hidden">{activeCampus.shortName}</span>
          <span className="hidden sm:inline">{activeCampus.name}</span>
        </span>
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
          aria-label="Danh sách cơ sở"
          onKeyDown={handleListKeyDown}
          className="kgn-surface kgn-transition-panel absolute left-0 top-[calc(100%+0.375rem)] z-40 w-[min(20rem,calc(100vw-1.5rem))] rounded-xl p-1.5"
        >
          {campuses.map((campus, index) => {
            const isSelected = campus.id === activeCampusId;
            const isComingSoon = campus.status === 'coming-soon';

            return (
              <button
                key={campus.id}
                ref={(el) => {
                  optionRefs.current[index] = el;
                }}
                type="button"
                role="option"
                aria-selected={isSelected}
                aria-disabled={isComingSoon ? 'true' : undefined}
                onClick={() => handleOptionSelect(campus)}
                className={`kgn-transition-colors flex min-h-11 w-full items-start justify-between gap-3 rounded-lg px-3 py-2 text-left ${
                  isComingSoon
                    ? 'cursor-not-allowed opacity-70'
                    : isSelected
                      ? 'cursor-pointer bg-[var(--kgn-jade-soft)] text-[var(--kgn-jade-soft-text)]'
                      : 'cursor-pointer text-[var(--kgn-text)] hover:bg-[var(--kgn-panel-subtle)]'
                }`}
              >
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-sm font-medium">
                    {campus.name}
                  </span>
                  {campus.address && (
                    <span className="line-clamp-1 text-xs text-[var(--kgn-muted)]">
                      {campus.address}
                    </span>
                  )}
                </span>

                <span className="flex shrink-0 items-center self-center">
                  {isComingSoon ? (
                    <span className="rounded-md border border-[var(--kgn-border)] bg-[var(--kgn-panel-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--kgn-muted)]">
                      {campus.badgeText ?? 'Sắp ra mắt'}
                    </span>
                  ) : isSelected ? (
                    <Check
                      className="h-4 w-4 text-[var(--kgn-jade)]"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  ) : null}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
