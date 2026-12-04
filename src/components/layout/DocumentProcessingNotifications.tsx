import { useEffect, useState } from "react";
import { applyDocumentUpdate, documentApi } from "../../api/document.api";
import type { Document, DocumentStatus } from "../../api/types";
import { FileText, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";

const STATUS_TEXT: Record<DocumentStatus, string> = {
  uploading: "Đang tải lên...",
  converting: "Đang chuyển đổi nội dung...",
  processing: "Đang lập chỉ mục...",
  ready: "Đã sẵn sàng",
  error: "Lỗi xử lý",
};

export function DocumentProcessingNotifications() {
  const [docs, setDocs] = useState<Document[]>([]);

  useEffect(() => {
    const timers = new Map<string, ReturnType<typeof setTimeout>>();

    const unsubscribe = documentApi.subscribe((update) => {
      setDocs((prev) => applyDocumentUpdate(prev, update));

      // Dismiss finished uploads after a short delay (resetting any prior timer for the same doc).
      const { doc } = update;
      const existing = timers.get(doc.document_id);
      if (existing) {
        clearTimeout(existing);
        timers.delete(doc.document_id);
      }
      if (doc.status === "ready" || doc.status === "error") {
        const timer = setTimeout(() => {
          setDocs((prev) => prev.filter((d) => d.document_id !== doc.document_id));
          timers.delete(doc.document_id);
        }, doc.status === "error" ? 6000 : 3000);
        timers.set(doc.document_id, timer);
      }
    });

    return () => {
      unsubscribe();
      timers.forEach(clearTimeout);
      timers.clear();
    };
  }, []);

  if (docs.length === 0) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-3 top-[calc(var(--shell-topbar-height)+0.75rem+env(safe-area-inset-top,0px))] z-[60] flex flex-col gap-2 md:inset-x-auto md:top-auto md:bottom-4 md:right-4 md:w-80"
    >
      {docs.map((doc) => (
        <div
          key={doc.document_id}
          className="pointer-events-auto flex w-full items-center gap-3 rounded-xl border border-border bg-elevated/95 p-3.5 sm:p-4 shadow-lg backdrop-blur-md text-foreground animate-in slide-in-from-top-2 md:slide-in-from-right-2 fade-in duration-300"
        >
          <div className="shrink-0">
            {doc.status === "ready" && (
              <CheckCircle2 className="text-emerald-600 dark:text-emerald-400" size={20} />
            )}
            {doc.status === "error" && (
              <AlertCircle className="text-red-600 dark:text-red-400" size={20} />
            )}
            {doc.status !== "ready" && doc.status !== "error" && (
              <Loader2
                className={`animate-spin ${
                  doc.status === "uploading"
                    ? "text-blue-600 dark:text-blue-400"
                    : "text-amber-600 dark:text-amber-400"
                }`}
                size={20}
              />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-foreground">
              <FileText size={14} className="shrink-0 text-muted-foreground" />
              <span className="truncate">{doc.title}</span>
            </p>
            <p
              className={`truncate text-xs ${
                doc.status === "error"
                  ? "text-red-600 dark:text-red-400"
                  : "text-muted-foreground"
              }`}
            >
              {doc.status === "error" && doc.error
                ? doc.error
                : STATUS_TEXT[doc.status]}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}
