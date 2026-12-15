import { Building2, Clock, DoorOpen, MapPin, Users } from "lucide-react";
import { getCampusShortName, resolveTimetableRoomMapTarget } from "../constants/campus";
import { ROOM_TYPE_META, SHIFT_META } from "../constants/timetable-status";
import type {
  ChatRoomAvailabilityItem,
  TimetableRoomAvailabilityBlockData,
  TimetableSourceRef,
  TimetableTrustMetadata,
} from "../types/timetable-chat.types";
import { formatOfficialTimeRange, formatViDate } from "../utils/timetable-format";
import { SafeChatLink } from "./SafeChatLink";
import { TimetableCardTrustFooter } from "./TimetableCardTrustFooter";

interface TimetableRoomAvailabilityCardProps {
  data: TimetableRoomAvailabilityBlockData;
  trust?: TimetableTrustMetadata | null;
  sources?: TimetableSourceRef[];
}

function normalizeAvailableSlots(room: ChatRoomAvailabilityItem): string[] {
  const labels: string[] = [];
  if (room.available_slots?.length) {
    for (const slot of room.available_slots) {
      if (typeof slot === "string") {
        if (slot.trim()) labels.push(slot.trim());
      } else {
        const shiftLabel = SHIFT_META[slot.shift]?.label;
        const time = formatOfficialTimeRange(slot.start_time, slot.end_time);
        labels.push(shiftLabel ? `${shiftLabel} (${time})` : time);
      }
    }
  } else if (room.free_slots?.length) {
    for (const slot of room.free_slots) {
      const shiftLabel = SHIFT_META[slot.shift]?.label;
      const time = formatOfficialTimeRange(slot.start_time, slot.end_time);
      labels.push(shiftLabel ? `${shiftLabel} (${time})` : time);
    }
  }
  return labels;
}

export function TimetableRoomAvailabilityCard({
  data,
  trust,
  sources,
}: TimetableRoomAvailabilityCardProps) {
  const resolvedTrust = data.trust ?? trust;
  const dateLabel = formatViDate(data.date);
  const availableCount = data.rooms.filter(
    (r) =>
      r.is_available ??
      r.is_available_for_query ??
      normalizeAvailableSlots(r).length > 0,
  ).length;

  return (
    <article
      data-testid="timetable-room-availability-card"
      className="my-2 overflow-hidden rounded-2xl border border-border bg-card shadow-xs"
    >
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-surface/65 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-text">
            <DoorOpen size={16} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-foreground leading-tight">
              Tình trạng phòng học · {dateLabel}
            </h3>
            {data.campus && (
              <p className="mt-0.5 text-xs text-muted-foreground">
                {getCampusShortName(data.campus)}
              </p>
            )}
          </div>
        </div>

        <span className="inline-flex items-center rounded-full border border-brand/25 bg-brand-soft/75 px-2.5 py-0.5 text-[11px] font-semibold text-brand-text">
          {availableCount}/{data.rooms.length} phòng trống
        </span>
      </header>

      {/* Rooms grid */}
      <div className="p-3.5">
        {data.rooms.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border bg-surface/40 px-3.5 py-4 text-center text-xs text-muted-foreground">
            Không tìm thấy phòng phù hợp trong ngày {dateLabel}.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {data.rooms.map((room, idx) => {
              const campus = room.campus ?? data.campus ?? null;
              const slots = normalizeAvailableSlots(room);
              const isAvailable =
                room.is_available ?? room.is_available_for_query ?? slots.length > 0;
              const roomTypeMeta = room.room_type ? ROOM_TYPE_META[room.room_type] : null;
              const mapTarget = resolveTimetableRoomMapTarget(
                campus,
                room.room_code,
                room.map_room_id,
              );

              return (
                <div
                  key={room.room_id ?? `${room.room_code}-${idx}`}
                  className="flex flex-col justify-between gap-2 rounded-xl border border-border/80 bg-surface/50 p-3 transition-colors hover:border-brand/35"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-sm font-semibold text-foreground">
                          {room.room_code}
                        </span>
                        {roomTypeMeta && (
                          <span className="rounded-md border border-border bg-card px-1.5 py-0.5 text-[10.5px] text-fg-secondary">
                            {roomTypeMeta.shortLabel}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-muted-foreground">
                        {campus && (
                          <span className="inline-flex items-center gap-1">
                            <Building2 size={11} aria-hidden="true" />
                            <span>{getCampusShortName(campus)}</span>
                          </span>
                        )}
                        {room.capacity != null && (
                          <span className="inline-flex items-center gap-1">
                            <Users size={11} aria-hidden="true" />
                            <span>{room.capacity} chỗ</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[10.5px] font-semibold ${
                        isAvailable
                          ? "border-emerald-300/80 bg-emerald-50 text-emerald-800 dark:border-emerald-800/80 dark:bg-emerald-950/40 dark:text-emerald-300"
                          : "border-border bg-muted text-muted-foreground"
                      }`}
                    >
                      {isAvailable ? "Còn trống" : "Đã kín"}
                    </span>
                  </div>

                  {/* Available time slots */}
                  {slots.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {slots.map((slot, slotIdx) => (
                        <span
                          key={`${room.room_code}-slot-${slotIdx}`}
                          className="inline-flex items-center gap-1 rounded-md border border-brand/20 bg-brand-soft/45 px-2 py-0.5 font-mono text-[10.5px] text-brand-text"
                        >
                          <Clock size={10} aria-hidden="true" />
                          <span>{slot}</span>
                        </span>
                      ))}
                    </div>
                  )}

                  {mapTarget.available && mapTarget.href && (
                    <div className="pt-0.5">
                      <SafeChatLink
                        to={mapTarget.href}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-text hover:underline"
                      >
                        <MapPin size={11} aria-hidden="true" />
                        <span>Xem vị trí trên bản đồ</span>
                      </SafeChatLink>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <TimetableCardTrustFooter
        trust={resolvedTrust}
        sources={sources}
        fallbackAcademicContext={`Ngày ${dateLabel}`}
      />
    </article>
  );
}
