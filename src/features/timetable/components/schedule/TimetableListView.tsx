import { ChevronRight, MapPin } from "lucide-react";
import { getCampusShortName } from "../../constants/campus";
import type { TimetableEntry } from "../../types/timetable.types";
import {
  formatClassCodesDisplay,
  formatDayOfWeek,
  formatLecturersSummary,
  formatOfficialTimeRange,
  formatPeriodRange,
  formatViDate,
} from "../../utils/timetable-format";
import { EntryTypeBadge, SessionCategoryBadge } from "../shared/DataStatusBadge";

interface TimetableListViewProps {
  entries: readonly TimetableEntry[];
  onSelectEntry?: (entry: TimetableEntry) => void;
  showLecturer?: boolean;
}

export function TimetableListView({
  entries,
  onSelectEntry,
  showLecturer = false,
}: TimetableListViewProps) {
  return (
    <div
      data-testid="timetable-list-view"
      className="overflow-hidden rounded-xl border border-border bg-card"
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[740px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-border bg-surface/65 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              <th className="px-3.5 py-2.5">Ngày / Thứ</th>
              <th className="px-3.5 py-2.5">Giờ & Tiết</th>
              <th className="px-3.5 py-2.5">Môn học</th>
              <th className="px-3.5 py-2.5">Lớp</th>
              <th className="px-3.5 py-2.5">Phòng / Cơ sở</th>
              {showLecturer && <th className="px-3.5 py-2.5">Giảng viên</th>}
              <th className="px-3.5 py-2.5">Phân loại</th>
              <th className="w-10 px-2 py-2.5" aria-label="Chi tiết" />
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle">
            {entries.map((entry) => {
              const periodText = formatPeriodRange(entry.start_period, entry.end_period);
              const timeText = formatOfficialTimeRange(entry.start_time, entry.end_time);
              return (
                <tr
                  key={entry.id}
                  onClick={() => onSelectEntry?.(entry)}
                  className="group transition-colors hover:bg-hover cursor-pointer"
                >
                  <td className="whitespace-nowrap px-3.5 py-3 align-top">
                    <p className="font-semibold text-foreground">
                      {formatDayOfWeek(entry.day_of_week)}
                    </p>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      {formatViDate(entry.date)}
                    </p>
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-3 align-top">
                    <p className="font-mono font-semibold text-foreground">{timeText}</p>
                    {periodText && (
                      <p className="font-mono text-[11px] text-muted-foreground">{periodText}</p>
                    )}
                  </td>
                  <td className="px-3.5 py-3 align-top">
                    <p className="font-semibold text-foreground group-hover:text-brand-text">
                      {entry.subject_name}
                    </p>
                    {entry.subject_code && (
                      <p className="font-mono text-[11px] text-muted-foreground">
                        {entry.subject_code}
                        {entry.department ? ` · ${entry.department}` : ""}
                      </p>
                    )}
                  </td>
                  <td className="px-3.5 py-3 align-top">
                    <div className="flex flex-wrap gap-1">
                      <span className="rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] font-medium text-foreground border border-border-subtle">
                        {formatClassCodesDisplay(entry)}
                      </span>
                      {entry.group && (
                        <span className="text-[11px] text-muted-foreground">{entry.group}</span>
                      )}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-3 align-top">
                    <span className="inline-flex items-center gap-1 font-mono font-semibold text-foreground">
                      <MapPin size={12} className="text-brand-text" aria-hidden="true" />
                      {entry.room}
                    </span>
                    <p className="text-[11px] text-muted-foreground">
                      {getCampusShortName(entry.campus)}
                    </p>
                  </td>
                  {showLecturer && (
                    <td className="px-3.5 py-3 align-top text-fg-secondary">
                      {formatLecturersSummary(entry)}
                    </td>
                  )}
                  <td className="whitespace-nowrap px-3.5 py-3 align-top">
                    <div className="flex flex-wrap items-center gap-1">
                      <EntryTypeBadge entryType={entry.entry_type} />
                      {entry.entry_type !== "EXAM" && (
                        <SessionCategoryBadge category={entry.session_category} />
                      )}
                    </div>
                  </td>
                  <td className="px-2 py-3 align-middle text-muted-foreground group-hover:text-brand-text">
                    <ChevronRight size={15} aria-hidden="true" />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
