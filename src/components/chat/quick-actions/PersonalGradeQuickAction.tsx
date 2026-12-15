import { useState } from "react";
import { GraduationCap } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function PersonalGradeQuickAction() {
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setModalOpen(true)}
        className="group relative flex min-h-[120px] w-full flex-col justify-between rounded-2xl border border-border bg-card p-4 text-left shadow-2xs transition-all duration-150 hover:border-brand/40 hover:bg-hover/30 hover:shadow-sm cursor-pointer focus-visible:outline-2 focus-visible:outline-brand"
      >
        <div className="flex w-full items-start justify-between gap-2">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-text transition-colors group-hover:bg-brand group-hover:text-brand-foreground">
            <GraduationCap size={18} aria-hidden="true" />
          </span>

          <span className="inline-flex shrink-0 items-center rounded-full border border-border bg-surface px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
            Chưa kết nối
          </span>
        </div>

        <div className="mt-3 min-w-0">
          <p className="text-sm font-semibold text-foreground leading-snug">
            Kiểm tra điểm cá nhân
          </p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground line-clamp-2">
            Tra cứu kết quả học tập và theo dõi tiến độ học tập.
          </p>
        </div>
      </button>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-md border border-border bg-card text-foreground p-5">
          <DialogHeader>
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-text">
                <GraduationCap size={18} />
              </span>
              <DialogTitle className="text-base font-semibold text-foreground">
                Tính năng đang được phát triển
              </DialogTitle>
            </div>
            <DialogDescription className="pt-2 text-sm leading-relaxed text-fg-secondary">
              UAI chưa được kết nối với hệ thống dữ liệu điểm cá nhân. Tính năng này sẽ khả dụng khi Nhà trường hoàn thiện tích hợp.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="mt-2 border-border bg-surface/50">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="inline-flex min-h-9 items-center justify-center rounded-lg bg-brand px-4 py-1.5 text-xs font-semibold text-brand-foreground hover:bg-brand-hover cursor-pointer"
            >
              Đã hiểu
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
