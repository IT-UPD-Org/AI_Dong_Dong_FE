import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Building2, CalendarDays, ChevronRight, Loader2, MapPin, RefreshCw } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getConfiguredTimetableCampuses } from "../../../config/timetableCampuses";
import { timetableApi, type ITimetableApi } from "../../../services/timetable/timetableApi";
import type { Campus, TimetableQuickSubIntent } from "../../../services/timetable/timetableTypes";

const NO_TIMETABLE_FOR_CAMPUS_MESSAGE =
  "Hiện tại UAI chưa có thông tin thời khóa biểu cho cơ sở này. Vui lòng thử lại sau khi dữ liệu được cập nhật.";

const QUICK_SUB_INTENTS: Array<{ id: TimetableQuickSubIntent; label: string }> = [
  { id: "WEEK_OVERVIEW", label: "Lịch tuần hiện tại" },
  { id: "CLASS_SCHEDULE", label: "Tra cứu lớp" },
  { id: "LECTURER_SCHEDULE", label: "Lịch giảng viên" },
  { id: "ROOM_AVAILABILITY", label: "Phòng trống" },
  { id: "EXAM_SCHEDULE", label: "Lịch thi" },
  { id: "MAKEUP_CLASSES", label: "Lịch học bù" },
];

interface CampusSelectorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectAvailableCampus: (
    campus: Campus,
    options?: { week?: number; subIntent?: TimetableQuickSubIntent },
  ) => void;
  api?: ITimetableApi;
  /** Optional override for configurable fallback campuses (useful for tests/custom config). */
  fallbackCampuses?: Campus[];
}

type LoadState = "idle" | "loading" | "ready" | "empty" | "error";

export function CampusSelectorDialog({
  open,
  onOpenChange,
  onSelectAvailableCampus,
  api = timetableApi,
  fallbackCampuses,
}: CampusSelectorDialogProps) {
  const [loadState, setLoadState] = useState<LoadState>("idle");
  const [campuses, setCampuses] = useState<Campus[]>([]);
  const [usingLocalConfig, setUsingLocalConfig] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [checkingCampusId, setCheckingCampusId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ campusName: string; message: string } | null>(null);
  const [selectedSubIntent, setSelectedSubIntent] =
    useState<TimetableQuickSubIntent>("WEEK_OVERVIEW");

  const loadCampuses = useCallback(
    async (signal?: AbortSignal) => {
      setLoadState("loading");
      setLoadError("");
      setNotice(null);

      try {
        const result = await api.getCampuses({ signal });
        if (signal?.aborted) return;

        if (result.status === "ready") {
          setCampuses(result.data);
          setUsingLocalConfig(false);
          setLoadState(result.data.length > 0 ? "ready" : "empty");
          return;
        }

        if (result.status === "not_configured" || result.status === "unavailable") {
          const configured = fallbackCampuses ?? getConfiguredTimetableCampuses();
          setCampuses(configured);
          setUsingLocalConfig(true);
          setLoadState(configured.length > 0 ? "ready" : "empty");
          return;
        }

        setCampuses([]);
        setUsingLocalConfig(false);
        setLoadState("empty");
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setLoadError(
          err instanceof Error
            ? err.message
            : "Không thể tải danh sách cơ sở học tập. Vui lòng thử lại.",
        );
        setLoadState("error");
      }
    },
    [api, fallbackCampuses],
  );

  useEffect(() => {
    if (!open) {
      setNotice(null);
      setCheckingCampusId(null);
      return;
    }

    const controller = new AbortController();
    void loadCampuses(controller.signal);
    return () => controller.abort();
  }, [open, loadCampuses]);

  async function handleChooseCampus(campus: Campus) {
    if (checkingCampusId) return;
    setNotice(null);
    setCheckingCampusId(campus.id);

    try {
      const result = await api.checkCampusTimetable(campus.id);
      if (result.status === "ready" && result.data.available) {
        onOpenChange(false);
        onSelectAvailableCampus(campus, {
          week: result.data.latestWeek ?? campus.latestWeek,
          subIntent: selectedSubIntent,
        });
        return;
      }

      const message =
        result.status === "ready" && result.data.message
          ? result.data.message
          : NO_TIMETABLE_FOR_CAMPUS_MESSAGE;
      setNotice({ campusName: campus.name, message });
    } catch {
      setNotice({
        campusName: campus.name,
        message: "Không thể kiểm tra dữ liệu thời khóa biểu lúc này. Vui lòng thử lại.",
      });
    } finally {
      setCheckingCampusId(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md border border-border bg-card text-foreground p-5">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-text">
              <CalendarDays size={18} />
            </span>
            <div className="min-w-0">
              <DialogTitle className="text-base font-semibold text-foreground">
                Chọn cơ sở học tập
              </DialogTitle>
              <DialogDescription className="mt-0.5 text-xs text-muted-foreground">
                Chọn cơ sở để tra cứu thời khóa biểu, giảng đường và tiết học tương ứng.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="mt-1 space-y-2.5">
          {/* Quick Timetable Sub-Intent Pills */}
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Loại tra cứu thời khóa biểu">
            {QUICK_SUB_INTENTS.map((item) => {
              const active = selectedSubIntent === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedSubIntent(item.id)}
                  aria-pressed={active}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                    active
                      ? "border-brand bg-brand-soft text-brand-text font-semibold"
                      : "border-border bg-surface/60 text-fg-secondary hover:bg-hover hover:text-foreground"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {loadState === "loading" && (
            <div role="status" aria-label="Đang tải danh sách cơ sở học tập..." className="space-y-2">
              {[0, 1].map((idx) => (
                <div
                  key={idx}
                  className="h-16 w-full rounded-xl border border-border bg-muted/40 animate-pulse motion-reduce:animate-none"
                />
              ))}
            </div>
          )}

          {loadState === "error" && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50/80 dark:border-rose-900/60 dark:bg-rose-950/30 p-3.5 text-xs text-rose-700 dark:text-rose-300"
            >
              <div className="flex items-start gap-2">
                <AlertCircle size={16} className="mt-0.5 shrink-0" />
                <div className="min-w-0 flex-1 space-y-2">
                  <p>{loadError}</p>
                  <button
                    type="button"
                    onClick={() => void loadCampuses()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 dark:border-rose-800 bg-card px-2.5 py-1 text-xs font-medium text-foreground hover:bg-hover cursor-pointer"
                  >
                    <RefreshCw size={12} />
                    Thử lại
                  </button>
                </div>
              </div>
            </div>
          )}

          {loadState === "empty" && (
            <div className="rounded-xl border border-dashed border-border bg-surface/60 px-4 py-6 text-center">
              <Building2 size={20} className="mx-auto mb-2 text-muted-foreground" />
              <p className="text-sm font-medium text-foreground">
                Chưa có danh sách cơ sở học tập
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Danh sách cơ sở sẽ hiển thị sau khi được cấu hình hoặc đồng bộ từ hệ thống nhà trường.
              </p>
            </div>
          )}

          {loadState === "ready" && (
            <div className="space-y-2">
              {campuses.map((campus) => {
                const isChecking = checkingCampusId === campus.id;
                return (
                  <button
                    key={campus.id}
                    type="button"
                    disabled={checkingCampusId !== null}
                    onClick={() => void handleChooseCampus(campus)}
                    className="group flex w-full items-center justify-between gap-3 rounded-xl border border-border bg-surface/50 px-3.5 py-3 text-left transition-colors hover:border-brand/45 hover:bg-brand-soft/30 disabled:opacity-60 cursor-pointer focus-visible:outline-2 focus-visible:outline-brand"
                  >
                    <div className="flex min-w-0 items-start gap-2.5">
                      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-brand-text">
                        <MapPin size={15} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">
                          {campus.name}
                        </p>
                        {campus.address && (
                          <p className="mt-0.5 text-xs text-muted-foreground line-clamp-1">
                            {campus.address}
                          </p>
                        )}
                      </div>
                    </div>
                    <span className="shrink-0 text-muted-foreground group-hover:text-brand-text">
                      {isChecking ? (
                        <Loader2 size={16} className="animate-spin text-brand-text" />
                      ) : (
                        <ChevronRight size={16} />
                      )}
                    </span>
                  </button>
                );
              })}

              {usingLocalConfig && (
                <p className="px-1 pt-0.5 text-[11px] text-muted-foreground">
                  Danh sách cơ sở đang đọc từ cấu hình ứng dụng và sẽ tự đồng bộ khi Backend thời khóa biểu được kết nối.
                </p>
              )}
            </div>
          )}

          {notice && (
            <div
              role="status"
              className="rounded-xl border border-amber-200 bg-amber-50/80 dark:border-amber-900/60 dark:bg-amber-950/30 p-3.5 text-xs text-amber-900 dark:text-amber-200"
            >
              <p className="font-medium text-foreground">{notice.campusName}</p>
              <p className="mt-1 leading-relaxed">{notice.message}</p>
            </div>
          )}
        </div>

        <DialogFooter className="mt-2 border-border bg-surface/50">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="inline-flex min-h-9 items-center justify-center rounded-lg border border-border bg-card px-4 py-1.5 text-xs font-medium text-foreground hover:bg-hover cursor-pointer"
          >
            Đóng
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
