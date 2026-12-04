import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { searchRooms } from '../maps/search';
import { ROOM_TYPE_META } from '../data';

interface SearchBoxProps {
  onPick: (roomId: string) => void;
}

/** Ô tìm phòng: gõ mã (A103, X01, 601) hoặc tên / đơn vị. Enter chọn kết quả đầu. */
export function SearchBox({ onPick }: SearchBoxProps) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const blurTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const results = useMemo(() => searchRooms(query), [query]);

  useEffect(() => setActiveIndex(0), [query]);

  useEffect(() => {
    return () => {
      if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement !== inputRef.current &&
        !(document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement)
      ) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const selectResult = (index: number) => {
    const hit = results[index];
    if (!hit) return;
    onPick(hit.ref.room.room_id);
    setQuery(hit.ref.room.code ?? hit.ref.room.name);
    setOpen(false);
    inputRef.current?.blur();
  };

  return (
    <div
      className="relative w-full md:w-80 lg:w-96"
      role="combobox"
      aria-expanded={open && query.length > 0}
      aria-haspopup="listbox"
    >
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input
        ref={inputRef}
        value={query}
        placeholder="Tìm phòng: A103, X01, thư viện…"
        aria-label="Tìm phòng"
        className="map-float h-10 w-full rounded-full pl-10 pr-9 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#04714a] focus:ring-2 focus:ring-[#04714a]/20"
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => {
          if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
          blurTimerRef.current = setTimeout(() => setOpen(false), 140);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActiveIndex((idx) => Math.min(idx + 1, results.length - 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActiveIndex((idx) => Math.max(idx - 1, 0));
          } else if (e.key === 'Enter') {
            selectResult(activeIndex);
          } else if (e.key === 'Escape') {
            setOpen(false);
            inputRef.current?.blur();
          }
        }}
      />
      {query && (
        <button
          type="button"
          className="absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          aria-label="Xoá tìm kiếm"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setQuery('')}
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
      {open && query.trim().length > 0 && (
        <ul
          className="absolute left-0 right-0 top-12 z-30 max-h-[50dvh] overflow-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl md:max-h-80"
          role="listbox"
        >
          {results.length === 0 && (
            <li className="px-3 py-2.5 text-sm text-slate-500">Không tìm thấy phòng “{query}”.</li>
          )}
          {results.map((hit, i) => (
            <li
              key={hit.ref.room.room_id}
              role="option"
              aria-selected={i === activeIndex}
              className={`flex min-h-11 sm:min-h-0 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors ${
                i === activeIndex ? 'bg-[#e8f7ef] text-[#013422]' : 'hover:bg-slate-50'
              }`}
              onMouseEnter={() => setActiveIndex(i)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => selectResult(i)}
            >
              <span
                className="h-3 w-3 shrink-0 rounded-sm border border-black/10"
                style={{ background: ROOM_TYPE_META[hit.ref.room.room_type].color }}
              />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-semibold text-slate-900">
                  {hit.ref.room.code ?? hit.ref.room.name}
                </span>
                {hit.ref.room.code && (
                  <span className="truncate text-xs text-slate-500">{hit.ref.room.name}</span>
                )}
              </span>
              <span className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                {hit.ref.building.name} · {hit.ref.floor.name}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

