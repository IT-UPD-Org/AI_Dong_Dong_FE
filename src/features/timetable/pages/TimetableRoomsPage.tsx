import { useEffect, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  Search,
  XCircle,
} from "lucide-react";
import { Link } from "react-router-dom";
import {
  getCampusDisplayName,
  getCampusShortName,
  resolveTimetableRoomMapTarget,
} from "../constants/campus";
import { ROOM_TYPE_META, SHIFT_META } from "../constants/timetable-status";
import { useTimetableOutlet } from "../components/layout/TimetableLayout";
import { TimetableListView } from "../components/schedule/TimetableListView";
import { TimetableWeekView } from "../components/schedule/TimetableWeekView";
import { ViewModeToggle } from "../components/schedule/ViewModeToggle";
import { EntryTypeBadge, RefreshingBadge } from "../components/shared/DataStatusBadge";
import { EmptyState } from "../components/shared/EmptyState";
import { EndpointUnavailable } from "../components/shared/EndpointUnavailable";
import { ErrorState } from "../components/shared/ErrorState";
import { LoadingState } from "../components/shared/LoadingState";
import { PermissionDenied } from "../components/shared/PermissionDenied";
import { useTimetableQuery } from "../hooks/useTimetableQuery";
import { useTimetableViewMode } from "../hooks/useTimetableViewMode";
import { TIMETABLE_API_ENDPOINTS } from "../services/timetableApi";
import { getTimetableApi } from "../services/timetableService";
import type { RoomType, TimeShift } from "../types/timetable.types";
import { formatDayOfWeek, formatViDate } from "../utils/timetable-format";

type RoomsTab = "schedule" | "availability";

const ROOM_TYPES: Array<{ value: "" | RoomType; label: string }> = [
  { value: "", label: "Tất cả loại phòng" },
  { value: "LECTURE_HALL", label: ROOM_TYPE_META.LECTURE_HALL.label },
  { value: "COMPUTER_LAB", label: ROOM_TYPE_META.COMPUTER_LAB.label },
  { value: "AUDITORIUM", label: ROOM_TYPE_META.AUDITORIUM.label },
  { value: "LAB", label: ROOM_TYPE_META.LAB.label },
];

export function TimetableRoomsPage() {
  const { permissions, filters, setFilters, openEntryDetail } = useTimetableOutlet();
  const { viewMode, setViewMode } = useTimetableViewMode("list");

  const todayIso = new Date().toISOString().slice(0, 10);
  const [activeTab, setActiveTab] = useState<RoomsTab>("schedule");
  const [roomSearch, setRoomSearch] = useState(filters.room ?? "");
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [availDate, setAvailDate] = useState(filters.date ?? todayIso);
  const [availShift, setAvailShift] = useState<"" | TimeShift>("");

  const roomsKey = JSON.stringify({
    q: roomSearch.trim(),
    campus: filters.campus,
    room_type: filters.room_type,
    week: filters.week,
  });

  const roomsQuery = useTimetableQuery(
    `rooms:${roomsKey}`,
    (signal) =>
      getTimetableApi().getRooms(
        {
          q: roomSearch.trim() || undefined,
          campus: filters.campus,
          room_type: filters.room_type,
          week: filters.week,
        },
        { signal },
      ),
    permissions.can_view_rooms && activeTab === "schedule",
  );

  const rooms = roomsQuery.data?.items ?? [];

  useEffect(() => {
    if (rooms.length === 0) {
      setSelectedRoomId(null);
      return;
    }
    if (!selectedRoomId || !rooms.some((r) => r.room_id === selectedRoomId)) {
      setSelectedRoomId(rooms[0].room_id);
    }
  }, [rooms, selectedRoomId]);

  const roomDetailQuery = useTimetableQuery(
    `room-detail:${selectedRoomId ?? ""}:${filters.week ?? ""}`,
    (signal) =>
      getTimetableApi().getRoomTimetable(
        selectedRoomId!,
        { week: filters.week },
        { signal },
      ),
    permissions.can_view_rooms && activeTab === "schedule" && Boolean(selectedRoomId),
  );

  const availCampus = filters.campus ?? "HUNGKY";
  const availabilityQuery = useTimetableQuery(
    `room-avail:${availCampus}:${availDate}:${availShift}:${filters.room_type ?? ""}:${roomSearch.trim()}`,
    (signal) =>
      getTimetableApi().getRoomAvailability(
        {
          campus: availCampus,
          date: availDate,
          room: roomSearch.trim() || undefined,
          room_type: filters.room_type,
          shift: availShift || undefined,
        },
        { signal },
      ),
    permissions.can_view_rooms && activeTab === "availability",
  );

  if (!permissions.can_view_rooms || roomsQuery.isPermissionDenied || availabilityQuery.isPermissionDenied) {
    return (
      <PermissionDenied description="Tài khoản hiện tại không có quyền tra cứu phòng học và phòng trống." />
    );
  }

  const activeRoom = roomDetailQuery.data?.room;
  const activeRoomMap = activeRoom
    ? resolveTimetableRoomMapTarget(activeRoom.campus, activeRoom.room_code, activeRoom.map_room_id)
    : null;

  return (
    <div className="space-y-4">
      {/* Sub-tabs + Shared Room Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3.5">
        <div role="tablist" aria-label="Chế độ tra cứu phòng" className="inline-flex rounded-lg border border-border bg-surface p-0.5">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "schedule"}
            onClick={() => setActiveTab("schedule")}
            className={`min-h-8 rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
              activeTab === "schedule"
                ? "bg-card font-semibold text-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Lịch sử dụng phòng
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "availability"}
            onClick={() => setActiveTab("availability")}
            className={`min-h-8 rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
              activeTab === "availability"
                ? "bg-card font-semibold text-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Kiểm tra phòng trống
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-48">
            <Search
              size={14}
              aria-hidden="true"
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <input
              type="text"
              value={roomSearch}
              onChange={(e) => setRoomSearch(e.target.value)}
              placeholder="Tìm mã phòng (A301, B205)..."
              aria-label="Tìm mã phòng"
              className="min-h-9 w-full rounded-lg border border-border bg-field py-1.5 pl-8 pr-3 font-mono text-xs text-foreground outline-none placeholder:font-sans placeholder:text-muted-foreground focus:border-brand"
            />
          </div>

          <select
            aria-label="Lọc loại phòng"
            value={filters.room_type ?? ""}
            onChange={(e) =>
              setFilters({ room_type: (e.target.value || undefined) as RoomType | undefined })
            }
            className="min-h-9 rounded-lg border border-border bg-field px-2.5 py-1.5 text-xs text-foreground outline-none focus:border-brand cursor-pointer"
          >
            {ROOM_TYPES.map((rt) => (
              <option key={rt.label} value={rt.value}>
                {rt.label}
              </option>
            ))}
          </select>

          {activeTab === "availability" && (
            <>
              <input
                type="date"
                aria-label="Ngày kiểm tra phòng trống"
                value={availDate}
                onChange={(e) => setAvailDate(e.target.value)}
                className="min-h-9 rounded-lg border border-border bg-field px-2.5 py-1.5 text-xs text-foreground outline-none focus:border-brand"
              />
              <select
                aria-label="Ca kiểm tra phòng trống"
                value={availShift}
                onChange={(e) => setAvailShift(e.target.value as "" | TimeShift)}
                className="min-h-9 rounded-lg border border-border bg-field px-2.5 py-1.5 text-xs text-foreground outline-none focus:border-brand cursor-pointer"
              >
                <option value="">Tất cả các ca</option>
                <option value="MORNING">{SHIFT_META.MORNING.label}</option>
                <option value="AFTERNOON">{SHIFT_META.AFTERNOON.label}</option>
                <option value="EVENING">{SHIFT_META.EVENING.label}</option>
              </select>
            </>
          )}
        </div>
      </div>

      {/* TAB 1: Room Weekly Schedule */}
      {activeTab === "schedule" && (
        <>
          {roomsQuery.isLoading ? (
            <LoadingState variant="cards" />
          ) : roomsQuery.isUnavailable ? (
            <EndpointUnavailable
              endpoint={TIMETABLE_API_ENDPOINTS.rooms}
              onRetry={roomsQuery.refetch}
            />
          ) : roomsQuery.error ? (
            <ErrorState message={roomsQuery.error} onRetry={roomsQuery.refetch} />
          ) : rooms.length === 0 ? (
            <EmptyState
              title="Không tìm thấy phòng học phù hợp"
              description="Thử xóa bộ lọc loại phòng hoặc chọn cơ sở khác."
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="space-y-2 lg:col-span-4">
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-semibold text-foreground">
                    Danh mục phòng ({rooms.length})
                  </span>
                  <RefreshingBadge visible={roomsQuery.isRefreshing} />
                </div>

                <div className="flex flex-col gap-2 max-h-[600px] overflow-y-auto pr-0.5">
                  {rooms.map((room) => {
                    const selected = room.room_id === selectedRoomId;
                    return (
                      <button
                        key={room.room_id}
                        type="button"
                        onClick={() => setSelectedRoomId(room.room_id)}
                        className={`flex w-full flex-col gap-1 rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                          selected
                            ? "border-brand bg-brand-soft/40 shadow-2xs"
                            : "border-border bg-card hover:border-brand/40 hover:bg-hover/40"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-sm font-bold text-foreground">
                            {room.room_code}
                          </span>
                          <span className="rounded bg-surface px-1.5 py-0.5 text-[10px] font-medium text-fg-secondary border border-border-subtle">
                            {ROOM_TYPE_META[room.room_type]?.shortLabel ?? room.room_type}
                          </span>
                        </div>
                        <p className="text-[11px] text-muted-foreground">
                          {getCampusShortName(room.campus)}
                          {room.building ? ` · Tòa ${room.building}` : ""}
                          {room.floor ? ` · Tầng ${room.floor}` : ""}
                          {room.capacity ? ` · ${room.capacity} chỗ` : ""}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-4 lg:col-span-8">
                {activeRoom && (
                  <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Building2 size={16} className="text-brand-text" aria-hidden="true" />
                        <h2 className="font-mono text-base font-bold text-foreground">
                          Phòng {activeRoom.room_code}
                        </h2>
                        <span className="rounded-md border border-border bg-surface px-2 py-0.5 text-[11px] font-medium text-fg-secondary">
                          {ROOM_TYPE_META[activeRoom.room_type]?.label ?? activeRoom.room_type}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {getCampusDisplayName(activeRoom.campus)}
                        {activeRoom.capacity ? ` · Sức chứa ${activeRoom.capacity} chỗ` : ""}
                      </p>
                      {activeRoomMap && !activeRoomMap.available && (
                        <p className="text-[11px] text-muted-foreground italic">
                          {activeRoomMap.reason}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {activeRoomMap?.available && activeRoomMap.href && (
                        <Link
                          to={activeRoomMap.href}
                          className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-brand/35 bg-brand-soft/60 px-3 py-1.5 text-xs font-semibold text-brand-text hover:bg-brand hover:text-brand-foreground"
                        >
                          <MapPin size={13} aria-hidden="true" />
                          <span>Xem trên bản đồ</span>
                          <ExternalLink size={12} aria-hidden="true" />
                        </Link>
                      )}
                      <ViewModeToggle value={viewMode} onChange={setViewMode} />
                    </div>
                  </section>
                )}

                {roomDetailQuery.isLoading ? (
                  <LoadingState variant={viewMode === "week" ? "grid" : "list"} />
                ) : roomDetailQuery.error ? (
                  <ErrorState message={roomDetailQuery.error} onRetry={roomDetailQuery.refetch} />
                ) : (roomDetailQuery.data?.entries.length ?? 0) === 0 ? (
                  <EmptyState
                    title="Phòng hiện không có lịch sử dụng trong tuần này"
                    description="Bao gồm cả lịch học và lịch thi đã được đối chiếu từ hệ thống."
                  />
                ) : viewMode === "week" ? (
                  <TimetableWeekView
                    entries={roomDetailQuery.data?.entries ?? []}
                    onSelectEntry={openEntryDetail}
                  />
                ) : (
                  <TimetableListView
                    entries={roomDetailQuery.data?.entries ?? []}
                    onSelectEntry={openEntryDetail}
                  />
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* TAB 2: Room Availability (Backend-calculated including CLASS + EXAM) */}
      {activeTab === "availability" && (
        <section className="space-y-3">
          {availabilityQuery.isLoading ? (
            <LoadingState variant="cards" />
          ) : availabilityQuery.isUnavailable ? (
            <EndpointUnavailable
              endpoint={TIMETABLE_API_ENDPOINTS.roomAvailability}
              onRetry={availabilityQuery.refetch}
            />
          ) : availabilityQuery.error ? (
            <ErrorState message={availabilityQuery.error} onRetry={availabilityQuery.refetch} />
          ) : !availabilityQuery.data || availabilityQuery.data.rooms.length === 0 ? (
            <EmptyState
              title="Không có phòng khớp tiêu chí tra cứu"
              description="Thử chọn cơ sở khác hoặc mở rộng bộ lọc loại phòng."
            />
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                <p>
                  Kết quả phòng trống tại{" "}
                  <strong className="text-foreground">
                    {getCampusDisplayName(availabilityQuery.data.campus)}
                  </strong>{" "}
                  vào{" "}
                  <strong className="text-foreground">
                    {formatDayOfWeek(availabilityQuery.data.day_of_week)},{" "}
                    {formatViDate(availabilityQuery.data.date)}
                  </strong>{" "}
                  (đã đối chiếu cả lịch học & lịch thi).
                </p>
                <RefreshingBadge visible={availabilityQuery.isRefreshing} />
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {availabilityQuery.data.rooms.map((item) => {
                  const mapRes = resolveTimetableRoomMapTarget(
                    item.campus,
                    item.room_code,
                    item.map_room_id,
                  );
                  return (
                    <article
                      key={item.room_id}
                      className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-sm font-bold text-foreground">
                              {item.room_code}
                            </span>
                            <span className="rounded bg-surface px-1.5 py-0.5 text-[10px] font-medium text-fg-secondary border border-border-subtle">
                              {ROOM_TYPE_META[item.room_type]?.shortLabel ?? item.room_type}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {getCampusShortName(item.campus)}
                            {item.building ? ` · Tòa ${item.building}` : ""}
                          </p>
                        </div>

                        {item.is_available_for_query ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-brand/30 bg-brand-soft px-2.5 py-0.5 text-[11px] font-semibold text-brand-text">
                            <CheckCircle2 size={12} aria-hidden="true" />
                            <span>Còn khung trống</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-rose-300/70 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300">
                            <XCircle size={12} aria-hidden="true" />
                            <span>Đã kín lịch</span>
                          </span>
                        )}
                      </div>

                      {/* Free Slots */}
                      <div className="space-y-1.5">
                        <p className="text-[11px] font-semibold text-foreground">
                          Khung giờ trống:
                        </p>
                        {item.free_slots.length === 0 ? (
                          <p className="text-[11px] text-muted-foreground">
                            Không còn khung giờ trống theo điều kiện lọc.
                          </p>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {item.free_slots.map((slot, idx) => (
                              <span
                                key={idx}
                                className="inline-flex items-center gap-1 rounded-md border border-brand/25 bg-brand-soft/50 px-2 py-1 font-mono text-[11px] font-medium text-brand-text"
                              >
                                <Clock size={11} aria-hidden="true" />
                                <span>
                                  {SHIFT_META[slot.shift].label}: {slot.start_time}–{slot.end_time}
                                </span>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Occupied Slots (CLASS vs EXAM clearly marked) */}
                      {item.occupied_slots.length > 0 && (
                        <div className="space-y-1.5 border-t border-border-subtle pt-2.5">
                          <p className="text-[11px] font-semibold text-muted-foreground">
                            Đang sử dụng ({item.occupied_slots.length}):
                          </p>
                          <div className="space-y-1">
                            {item.occupied_slots.map((occ) => (
                              <div
                                key={occ.entry_id}
                                className="flex flex-wrap items-center justify-between gap-1.5 rounded-lg bg-surface/65 px-2.5 py-1.5 text-[11px]"
                              >
                                <div className="flex min-w-0 items-center gap-1.5">
                                  <EntryTypeBadge entryType={occ.entry_type} />
                                  <span className="truncate font-medium text-foreground">
                                    {occ.subject_name}
                                  </span>
                                  <span className="font-mono text-[10px] text-muted-foreground">
                                    ({occ.raw_class_code})
                                  </span>
                                </div>
                                <span className="font-mono text-[11px] font-semibold text-fg-secondary">
                                  {occ.start_time}–{occ.end_time}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Map Action */}
                      <div className="flex items-center justify-between border-t border-border-subtle pt-2.5 text-[11px]">
                        {mapRes.available && mapRes.href ? (
                          <Link
                            to={mapRes.href}
                            className="inline-flex items-center gap-1 font-semibold text-brand-text hover:underline"
                          >
                            <MapPin size={12} aria-hidden="true" />
                            <span>Định vị phòng trên bản đồ</span>
                            <ExternalLink size={11} aria-hidden="true" />
                          </Link>
                        ) : (
                          <span className="text-muted-foreground">{mapRes.reason}</span>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
}
