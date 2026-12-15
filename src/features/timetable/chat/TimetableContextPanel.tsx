import { useEffect } from "react";
import { BookOpen, Building2, CalendarDays, MapPin, X } from "lucide-react";
import { getCampusShortName, resolveTimetableRoomMapTarget } from "../constants/campus";
import { ROOM_TYPE_META } from "../constants/timetable-status";
import type { TimetableEntry } from "../types/timetable.types";
import type { ChatTimetableContextData } from "../types/timetable-chat.types";
import { formatViDate } from "../utils/timetable-format";
import { SafeChatLink } from "./SafeChatLink";

interface TimetableContextPanelProps {
  context: ChatTimetableContextData | null;
  onClose: () => void;
  onSelectEntry?: (entry: TimetableEntry) => void;
}

/**
 * Minimalist Chat Context Panel (Task C).
 * Fixed header + independent vertically scrollable content displaying ONLY Subjects and Rooms
 * extracted from the active conversation (plus optional date/week context).
 */
export function TimetableContextPanel({
  context,
  onClose,
  onSelectEntry,
}: TimetableContextPanelProps) {
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const subjects = context?.subjects ?? [];
  const rooms = context?.rooms ?? [];
  const hasContent = subjects.length > 0 || rooms.length > 0;

  const contextMetaLabel = [
    context?.week != null ? `Tuần ${context.week}` : null,
    context?.date ? formatViDate(context.date) : null,
  ]
    .filter(Boolean)
    .join(" · ") || context?.academic_context || null;

  return (
    <aside
      data-testid="timetable-context-panel"
      aria-label="Ngữ cảnh hội thoại"
      className="flex h-full min-h-0 w-full flex-col bg-card text-foreground"
    >
      {/* Fixed Header */}
      <header className="flex h-13 shrink-0 items-center justify-between gap-2 border-b border-border bg-surface/80 px-4 pt-[env(safe-area-inset-top)]">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            CONTEXT
          </p>
          {contextMetaLabel && (
            <p className="mt-0.5 truncate text-xs font-medium text-foreground">
              {contextMetaLabel}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng bảng ngữ cảnh"
          title="Đóng bảng ngữ cảnh"
          className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-hover hover:text-foreground cursor-pointer"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </header>

      {/* Independent Vertically Scrollable Content */}
      <div
        data-testid="timetable-context-scroll-area"
        className="min-h-0 flex-1 overflow-y-auto px-4 py-4"
      >
        {!hasContent ? (
          <div
            data-testid="timetable-context-empty"
            className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface/40 px-4 py-10 text-center"
          >
            <span className="mb-2.5 flex size-9 items-center justify-center rounded-xl bg-muted text-muted-foreground">
              <CalendarDays size={17} aria-hidden="true" />
            </span>
            <p className="text-xs font-semibold text-foreground">Chưa có ngữ cảnh lịch học</p>
            <p className="mt-1 max-w-[220px] text-[11.5px] leading-relaxed text-muted-foreground">
              Hỏi Đông Đông về lịch học, phòng trống hoặc lịch thi để xem nhanh môn học và phòng học tại đây.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {/* MÔN HỌC */}
            {subjects.length > 0 && (
              <section aria-label="Môn học" className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                    <BookOpen size={12} className="text-brand-text" aria-hidden="true" />
                    <span>MÔN HỌC</span>
                  </h3>
                  <span className="text-[11px] text-muted-foreground">{subjects.length}</span>
                </div>

                <div className="space-y-2">
                  {subjects.map((subject) => {
                    const clickable = Boolean(subject.entry && onSelectEntry);
                    const inner = (
                      <>
                        <p className="text-[13px] font-medium leading-snug text-foreground line-clamp-2">
                          {subject.subject_name}
                        </p>
                        <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                          <span className="font-mono text-fg-secondary">{subject.time_range}</span>
                          {subject.room && (
                            <span className="font-mono text-[10.5px] text-brand-text">
                              {subject.room}
                            </span>
                          )}
                        </div>
                      </>
                    );

                    if (clickable && subject.entry) {
                      return (
                        <button
                          key={subject.id}
                          type="button"
                          onClick={() => onSelectEntry?.(subject.entry!)}
                          className="w-full rounded-xl border border-border bg-surface/55 px-3 py-2.5 text-left transition-colors hover:border-brand/40 hover:bg-hover/65 cursor-pointer"
                        >
                          {inner}
                        </button>
                      );
                    }

                    return (
                      <div
                        key={subject.id}
                        className="rounded-xl border border-border bg-surface/55 px-3 py-2.5 transition-colors hover:border-border/90"
                      >
                        {inner}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* PHÒNG HỌC */}
            {rooms.length > 0 && (
              <section aria-label="Phòng học" className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                    <Building2 size={12} className="text-brand-text" aria-hidden="true" />
                    <span>PHÒNG HỌC</span>
                  </h3>
                  <span className="text-[11px] text-muted-foreground">{rooms.length}</span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {rooms.map((room) => {
                    const typeLabel = room.room_type
                      ? ROOM_TYPE_META[room.room_type]?.shortLabel
                      : room.campus
                        ? getCampusShortName(room.campus)
                        : "Phòng học";
                    const mapTarget = resolveTimetableRoomMapTarget(
                      room.campus,
                      room.room_code,
                      room.map_room_id,
                    );

                    const cardContent = (
                      <>
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-mono text-[13px] font-semibold text-foreground truncate">
                            {room.room_code}
                          </span>
                          {mapTarget.available && (
                            <MapPin
                              size={12}
                              className="shrink-0 text-brand-text"
                              aria-hidden="true"
                            />
                          )}
                        </div>
                        <p className="mt-1 truncate text-[11px] text-muted-foreground">
                          {typeLabel}
                        </p>
                      </>
                    );

                    if (mapTarget.available && mapTarget.href) {
                      return (
                        <SafeChatLink
                          key={room.room_code}
                          to={mapTarget.href}
                          title={`Xem phòng ${room.room_code} trên bản đồ`}
                          className="flex flex-col justify-between rounded-xl border border-border bg-surface/55 p-3 transition-colors hover:border-brand/45 hover:bg-brand-soft/30"
                        >
                          {cardContent}
                        </SafeChatLink>
                      );
                    }

                    return (
                      <div
                        key={room.room_code}
                        className="flex flex-col justify-between rounded-xl border border-border bg-surface/55 p-3"
                      >
                        {cardContent}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
