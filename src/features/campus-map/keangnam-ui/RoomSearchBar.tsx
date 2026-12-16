import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { CornerDownRight, Search, SearchX, X } from 'lucide-react';
import { getCategoryIcon } from './categoryIcons';
import type {
  QuickFilterOption,
  SearchResultGroup,
  SearchResultItem,
  SearchResultSubItem,
} from './types';

export interface RoomSearchBarProps {
  readonly query: string;
  readonly onQueryChange: (query: string) => void;
  readonly groups: readonly SearchResultGroup[];
  readonly onSelectItem: (item: SearchResultItem) => void;
  readonly onSelectSubItem?: (
    parent: SearchResultItem,
    subItem: SearchResultSubItem,
  ) => void;
  readonly quickFilters?: readonly QuickFilterOption[];
  readonly activeQuickFilterId?: string | null;
  readonly onSelectQuickFilter?: (filter: QuickFilterOption) => void;
  readonly placeholder?: string;
  readonly emptyStateHint?: string;
  readonly className?: string;
}

type FlatOption =
  | {
      readonly key: string;
      readonly domId: string;
      readonly type: 'item';
      readonly item: SearchResultItem;
    }
  | {
      readonly key: string;
      readonly domId: string;
      readonly type: 'sub-item';
      readonly parent: SearchResultItem;
      readonly subItem: SearchResultSubItem;
    };

export function RoomSearchBar({
  query,
  onQueryChange,
  groups,
  onSelectItem,
  onSelectSubItem,
  quickFilters = [],
  activeQuickFilterId = null,
  onSelectQuickFilter,
  placeholder = 'Tìm mã phòng, hội trường, tiện ích...',
  emptyStateHint = 'Kiểm tra lại mã phòng (ví dụ: A05, E01, B12A, C08) hoặc chọn một tiện ích nhanh bên dưới.',
  className = '',
}: RoomSearchBarProps) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const lastCompositionEndAtRef = useRef<number | null>(null);

  const baseId = useId();
  const inputId = `${baseId}-search-input`;
  const listboxId = `${baseId}-search-listbox`;

  const nonEmptyGroups = useMemo(
    () => groups.filter((group) => group.items.length > 0),
    [groups],
  );

  const flatOptions = useMemo<FlatOption[]>(() => {
    const list: FlatOption[] = [];
    for (const group of nonEmptyGroups) {
      for (const item of group.items) {
        const itemKey = `${group.id}:${item.id}`;
        list.push({
          key: itemKey,
          domId: `${baseId}-opt-${list.length}`,
          type: 'item',
          item,
        });
        if (item.subItems && item.subItems.length > 0) {
          for (const subItem of item.subItems) {
            list.push({
              key: `${itemKey}:${subItem.id}`,
              domId: `${baseId}-opt-${list.length}`,
              type: 'sub-item',
              parent: item,
              subItem,
            });
          }
        }
      }
    }
    return list;
  }, [baseId, nonEmptyGroups]);

  const flatIndexByKey = useMemo(() => {
    const map = new Map<string, number>();
    flatOptions.forEach((opt, idx) => map.set(opt.key, idx));
    return map;
  }, [flatOptions]);

  const trimmedQuery = query.trim();
  const showDropdown = open && trimmedQuery.length > 0;
  const activeOption =
    showDropdown && flatOptions.length > 0
      ? flatOptions[Math.min(activeIndex, flatOptions.length - 1)]
      : undefined;

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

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
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [open]);

  // Global "/" shortcut to focus room search
  useEffect(() => {
    const handleGlobalKey = (event: KeyboardEvent) => {
      if (
        event.key === '/' &&
        document.activeElement !== inputRef.current &&
        !(
          document.activeElement instanceof HTMLInputElement ||
          document.activeElement instanceof HTMLTextAreaElement ||
          document.activeElement instanceof HTMLSelectElement
        )
      ) {
        event.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, []);

  const commitOption = (option: FlatOption | undefined) => {
    if (!option) return;
    if (option.type === 'item') {
      onSelectItem(option.item);
    } else if (onSelectSubItem) {
      onSelectSubItem(option.parent, option.subItem);
    } else {
      onSelectItem({
        ...option.parent,
        id: option.subItem.id,
        code: option.subItem.code,
        titleVi: option.subItem.label,
        kind: 'room',
        subItems: undefined,
      });
    }
    setOpen(false);
    inputRef.current?.blur();
  };

  const handleClear = () => {
    onQueryChange('');
    setActiveIndex(0);
    setOpen(false);
    inputRef.current?.focus();
  };

  const handleInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      if (!showDropdown || flatOptions.length === 0) return;
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % flatOptions.length);
      return;
    }

    if (event.key === 'ArrowUp') {
      if (!showDropdown || flatOptions.length === 0) return;
      event.preventDefault();
      setActiveIndex(
        (prev) => (prev - 1 + flatOptions.length) % flatOptions.length,
      );
      return;
    }

    if (event.key === 'Escape') {
      if (showDropdown) {
        event.preventDefault();
        setOpen(false);
      } else if (query.length > 0) {
        event.preventDefault();
        onQueryChange('');
      }
      return;
    }

    if (event.key === 'Enter') {
      // IME-safe Enter handling (prevents committing while composing Vietnamese/CJK text)
      if (event.nativeEvent.isComposing) return;
      const lastCompEnd = lastCompositionEndAtRef.current;
      if (
        lastCompEnd !== null &&
        Math.abs(event.timeStamp - lastCompEnd) < 50
      ) {
        return;
      }

      if (showDropdown && activeOption) {
        event.preventDefault();
        commitOption(activeOption);
      }
    }
  };

  const liveAnnouncement =
    trimmedQuery.length === 0
      ? ''
      : flatOptions.length === 0
        ? `Không tìm thấy kết quả cho ${trimmedQuery}`
        : `Tìm thấy ${flatOptions.length} kết quả cho ${trimmedQuery}`;

  return (
    <div ref={containerRef} className={`flex min-w-0 flex-col gap-2 ${className}`}>
      <div className="relative w-full min-w-0">
        <label htmlFor={inputId} className="kgn-sr-only">
          Tìm kiếm phòng và tiện ích
        </label>

        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--kgn-muted)]"
          strokeWidth={1.75}
          aria-hidden="true"
        />

        <input
          ref={inputRef}
          id={inputId}
          type="text"
          role="combobox"
          autoComplete="off"
          spellCheck={false}
          value={query}
          placeholder={placeholder}
          aria-expanded={showDropdown}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={activeOption?.domId}
          onCompositionEnd={(event) => {
            lastCompositionEndAtRef.current = event.timeStamp;
          }}
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            onQueryChange(event.target.value);
            setOpen(true);
          }}
          onKeyDown={handleInputKeyDown}
          className="kgn-surface-compact kgn-transition-colors h-11 w-full min-w-0 rounded-xl pl-10 pr-12 text-sm text-[var(--kgn-text)] placeholder:text-[var(--kgn-muted)] focus:border-[var(--kgn-jade)] md:h-10 md:pr-10"
        />

        {query.length > 0 ? (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Xóa tìm kiếm"
            className="kgn-transition-colors absolute right-0.5 top-1/2 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-[var(--kgn-muted)] hover:bg-[var(--kgn-panel-subtle)] hover:text-[var(--kgn-text)] md:right-1 md:h-8 md:w-8"
          >
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        ) : (
          <kbd
            aria-hidden="true"
            className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-[var(--kgn-border)] bg-[var(--kgn-panel-subtle)] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[var(--kgn-muted)] md:inline-block"
          >
            /
          </kbd>
        )}

        <div role="status" aria-live="polite" className="kgn-sr-only">
          {liveAnnouncement}
        </div>

        {showDropdown && (
          <div
            id={listboxId}
            role="listbox"
            aria-label="Kết quả tìm kiếm phòng"
            className="kgn-surface kgn-scroll-panel kgn-transition-panel absolute left-0 right-0 top-[calc(100%+0.375rem)] z-40 max-h-[min(24rem,56dvh)] overflow-y-auto rounded-xl p-1.5"
          >
            {flatOptions.length === 0 ? (
              <div
                data-testid="search-empty-state"
                className="flex flex-col items-center gap-2 px-4 py-6 text-center"
              >
                <span
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--kgn-panel-subtle)] text-[var(--kgn-muted)]"
                  aria-hidden="true"
                >
                  <SearchX className="h-5 w-5" strokeWidth={1.75} />
                </span>
                <p className="text-sm font-medium text-[var(--kgn-text)]">
                  Không tìm thấy kết quả cho &ldquo;{trimmedQuery}&rdquo;
                </p>
                <p className="max-w-xs text-xs leading-relaxed text-[var(--kgn-muted)]">
                  {emptyStateHint}
                </p>
                <button
                  type="button"
                  onClick={handleClear}
                  className="kgn-transition-colors mt-1 inline-flex min-h-10 cursor-pointer items-center rounded-lg border border-[var(--kgn-border)] bg-[var(--kgn-panel-subtle)] px-3 text-xs font-medium text-[var(--kgn-text)] hover:border-[var(--kgn-border-strong)]"
                >
                  Xóa từ khóa
                </button>
              </div>
            ) : (
              nonEmptyGroups.map((group) => {
                const groupLabelId = `${baseId}-group-${group.id}`;
                return (
                  <div
                    key={group.id}
                    role="group"
                    aria-labelledby={groupLabelId}
                    className="mb-1 last:mb-0"
                  >
                    <div
                      id={groupLabelId}
                      className="px-2.5 pb-1 pt-2 text-xs font-medium text-[var(--kgn-muted)]"
                    >
                      {group.label}
                    </div>

                    {group.items.map((item) => {
                      const itemKey = `${group.id}:${item.id}`;
                      const itemIdx = flatIndexByKey.get(itemKey) ?? -1;
                      const itemOption =
                        itemIdx >= 0 ? flatOptions[itemIdx] : undefined;
                      const isActive = itemIdx === activeIndex;
                      const Icon = getCategoryIcon(item.category);

                      return (
                        <div key={item.id} className="flex flex-col">
                          <div
                            id={itemOption?.domId}
                            role="option"
                            aria-selected={isActive}
                            onMouseEnter={() => {
                              if (itemIdx >= 0) setActiveIndex(itemIdx);
                            }}
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => commitOption(itemOption)}
                            className={`kgn-transition-colors flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 ${
                              isActive
                                ? 'bg-[var(--kgn-jade-soft)] text-[var(--kgn-jade-soft-text)]'
                                : 'text-[var(--kgn-text)] hover:bg-[var(--kgn-panel-subtle)]'
                            }`}
                          >
                            <span
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--kgn-border)] bg-[var(--kgn-panel)] text-[var(--kgn-muted)]"
                              aria-hidden="true"
                            >
                              <Icon className="h-4 w-4" strokeWidth={1.75} />
                            </span>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                {item.code && (
                                  <span className="kgn-tabular shrink-0 rounded border border-[var(--kgn-border)] bg-[var(--kgn-panel-subtle)] px-1.5 py-0.5 font-mono text-xs font-semibold text-[var(--kgn-text)]">
                                    {item.code}
                                  </span>
                                )}
                                <span className="truncate text-sm font-medium">
                                  {item.titleVi}
                                </span>
                              </div>
                              {(item.subtitle || item.titleEn) && (
                                <p className="truncate text-xs text-[var(--kgn-muted)]">
                                  {item.subtitle ?? item.titleEn}
                                </p>
                              )}
                            </div>

                            {item.zoneLabel && (
                              <span className="shrink-0 rounded-md bg-[var(--kgn-panel-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--kgn-muted)]">
                                {item.zoneLabel}
                              </span>
                            )}
                          </div>

                          {item.subItems && item.subItems.length > 0 && (
                            <div className="mb-1 ml-6 flex flex-col gap-0.5 border-l border-[var(--kgn-border)] pl-2.5">
                              {item.subItems.map((subItem) => {
                                const subKey = `${itemKey}:${subItem.id}`;
                                const subIdx = flatIndexByKey.get(subKey) ?? -1;
                                const subOption =
                                  subIdx >= 0 ? flatOptions[subIdx] : undefined;
                                const isSubActive = subIdx === activeIndex;

                                return (
                                  <div
                                    key={subItem.id}
                                    id={subOption?.domId}
                                    role="option"
                                    aria-selected={isSubActive}
                                    onMouseEnter={() => {
                                      if (subIdx >= 0) setActiveIndex(subIdx);
                                    }}
                                    onMouseDown={(event) =>
                                      event.preventDefault()
                                    }
                                    onClick={() => commitOption(subOption)}
                                    className={`kgn-transition-colors flex min-h-10 cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm ${
                                      isSubActive
                                        ? 'bg-[var(--kgn-jade-soft)] text-[var(--kgn-jade-soft-text)]'
                                        : 'text-[var(--kgn-text-secondary)] hover:bg-[var(--kgn-panel-subtle)]'
                                    }`}
                                  >
                                    <CornerDownRight
                                      className="h-3.5 w-3.5 shrink-0 text-[var(--kgn-muted)]"
                                      strokeWidth={1.75}
                                      aria-hidden="true"
                                    />
                                    <span className="kgn-tabular shrink-0 rounded border border-[var(--kgn-border)] bg-[var(--kgn-panel)] px-1.5 py-0.5 font-mono text-xs font-semibold text-[var(--kgn-text)]">
                                      {subItem.code}
                                    </span>
                                    <span className="truncate text-xs font-medium">
                                      {subItem.label}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {quickFilters.length > 0 && (
        <div
          role="group"
          aria-label="Lọc nhanh tiện ích"
          className="kgn-pill-scroll kgn-pill-fade flex max-w-full items-center gap-1.5 py-0.5 pr-4"
        >
          {quickFilters.map((filter) => {
            const Icon = getCategoryIcon(filter.category);
            const isActive = activeQuickFilterId === filter.id;

            return (
              <button
                key={filter.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => {
                  if (onSelectQuickFilter) {
                    onSelectQuickFilter(filter);
                  } else {
                    onQueryChange(filter.query);
                    setOpen(true);
                  }
                }}
                className={`kgn-transition-colors inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium sm:min-h-8 sm:py-1 ${
                  isActive
                    ? 'border-[var(--kgn-jade)] bg-[var(--kgn-jade-soft)] text-[var(--kgn-jade-soft-text)]'
                    : 'border-[var(--kgn-border)] bg-[var(--kgn-panel)] text-[var(--kgn-text-secondary)] hover:border-[var(--kgn-border-strong)] hover:text-[var(--kgn-text)]'
                }`}
              >
                <Icon
                  className="h-3.5 w-3.5 shrink-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>{filter.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
