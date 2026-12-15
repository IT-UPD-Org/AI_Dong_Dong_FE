import { useEffect, useRef, useState } from "react";
import {
  FileText,
  FileSpreadsheet,
  File as FileGeneric,
  Image as ImageIcon,
  FileCode2,
  Film,
  Eye,
  Download,
  Loader2,
  Check,
  type LucideIcon,
} from "lucide-react";
import {
  type FileCategory,
  type PreviewFile,
  getFileCategory,
  resolvePreviewExtension,
  formatBytes,
  downloadFileWithAuth,
} from "../../lib/filePreviewUtils";
import { toast } from "sonner";
import { useLanguage } from "../../contexts/LanguageContext";

interface CategoryStyle {
  badgeBg: string;
  iconBg: string;
  border: string;
  iconClass: string;
  Icon: LucideIcon;
}

const CATEGORY_STYLES: Record<FileCategory, CategoryStyle> = {
  pdf: {
    badgeBg: "bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20",
    iconBg: "bg-red-500/10 text-red-600 dark:text-red-400",
    border: "hover:border-red-500/40",
    iconClass: "text-red-600 dark:text-red-400",
    Icon: FileText,
  },
  word: {
    badgeBg: "bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/20",
    iconBg: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
    border: "hover:border-blue-500/40",
    iconClass: "text-blue-600 dark:text-blue-400",
    Icon: FileText,
  },
  excel: {
    badgeBg: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20",
    iconBg: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    border: "hover:border-emerald-500/40",
    iconClass: "text-emerald-600 dark:text-emerald-400",
    Icon: FileSpreadsheet,
  },
  csv: {
    badgeBg: "bg-teal-500/10 text-teal-700 dark:text-teal-400 border-teal-500/20",
    iconBg: "bg-teal-500/10 text-teal-600 dark:text-teal-400",
    border: "hover:border-teal-500/40",
    iconClass: "text-teal-600 dark:text-teal-400",
    Icon: FileSpreadsheet,
  },
  image: {
    badgeBg: "bg-purple-500/10 text-purple-700 dark:text-purple-400 border-purple-500/20",
    iconBg: "bg-purple-500/10 text-purple-600 dark:text-purple-400",
    border: "hover:border-purple-500/40",
    iconClass: "text-purple-600 dark:text-purple-400",
    Icon: ImageIcon,
  },
  archive: {
    badgeBg: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20",
    iconBg: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
    border: "hover:border-amber-300",
    iconClass: "text-amber-600 dark:text-amber-400",
    Icon: FileGeneric,
  },
  code: {
    badgeBg: "bg-muted text-foreground border-border",
    iconBg: "bg-muted text-foreground",
    border: "hover:border-border",
    iconClass: "text-foreground",
    Icon: FileCode2,
  },
  media: {
    badgeBg: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20",
    iconBg: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
    border: "hover:border-amber-500/40",
    iconClass: "text-amber-600 dark:text-amber-400",
    Icon: Film,
  },
  other: {
    badgeBg: "bg-muted text-muted-foreground border-border",
    iconBg: "bg-muted text-muted-foreground",
    border: "hover:border-border",
    iconClass: "text-muted-foreground",
    Icon: FileGeneric,
  },
};

interface FileCardProps {
  file: PreviewFile;
  onPreview?: (file: PreviewFile) => void;
  onDownload?: (file: PreviewFile) => void;
  className?: string;
}

export function FileCard({
  file,
  onPreview,
  onDownload,
  className = "",
}: FileCardProps) {
  const { language } = useLanguage();
  const isEn = language === "en";
  const [downloading, setDownloading] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(false);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    };
  }, []);

  const ext = resolvePreviewExtension(file);
  const scheme = CATEGORY_STYLES[getFileCategory(ext)] ?? CATEGORY_STYLES.other;
  const Icon = scheme.Icon;
  const sizeString = formatBytes(file.size);

  const handleDownload = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (downloading) return;

    if (onDownload) {
      onDownload(file);
      return;
    }

    try {
      setDownloading(true);
      await downloadFileWithAuth(file.url, file.name);
      setDownloadSuccess(true);
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
      resetTimerRef.current = setTimeout(() => setDownloadSuccess(false), 2000);
      toast.success(isEn ? `Started downloading ${file.name}` : `Đã bắt đầu tải xuống ${file.name}`);
    } catch (err) {
      toast.error(isEn ? `Failed to download: ${(err as Error).message}` : `Không thể tải xuống: ${(err as Error).message}`);
    } finally {
      setDownloading(false);
    }
  };

  const handlePreview = (e: React.MouseEvent) => {
    e.stopPropagation();
    onPreview?.(file);
  };

  return (
    <span
      onClick={handlePreview}
      className={`group/card relative my-2 flex w-full max-w-full min-w-0 cursor-pointer items-center justify-between gap-2 sm:gap-3 rounded-xl border border-border bg-card p-2.5 sm:p-3 text-foreground shadow-xs transition-all hover:bg-hover hover:shadow-sm ${scheme.border} ${className}`}
    >
      <span className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
        <span
          className={`flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-lg transition-transform group-hover/card:scale-105 ${scheme.iconBg}`}
        >
          <Icon size={20} className={scheme.iconClass} />
        </span>

        <span className="min-w-0 flex-1 block overflow-hidden">
          <span className="flex min-w-0 items-center gap-2">
            <span
              className="block min-w-0 truncate text-xs sm:text-sm font-semibold text-foreground group-hover/card:text-brand-text"
              title={file.name}
            >
              {file.name}
            </span>
          </span>

          <span className="mt-0.5 flex flex-wrap items-center gap-1.5 sm:gap-2 text-[11px] text-muted-foreground">
            <span
              className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider border ${scheme.badgeBg}`}
            >
              {(ext || "FILE").toUpperCase()}
            </span>
            {sizeString && (
              <>
                <span>·</span>
                <span>{sizeString}</span>
              </>
            )}
          </span>
        </span>
      </span>

      <span className="flex shrink-0 items-center gap-1 sm:gap-1.5">
        {onPreview && (
          <button
            type="button"
            onClick={handlePreview}
            title={isEn ? "Preview document" : "Xem ngay tài liệu"}
            aria-label={isEn ? `Preview ${file.name}` : `Xem ngay ${file.name}`}
            className="flex min-h-[40px] min-w-[40px] sm:min-h-[34px] sm:min-w-0 items-center justify-center gap-1 rounded-lg bg-brand-soft px-2.5 py-1.5 text-xs font-semibold text-brand-text transition-all hover:opacity-90 active:scale-95 cursor-pointer"
          >
            <Eye size={14} />
            <span className="hidden sm:inline">{isEn ? "Preview" : "Xem ngay"}</span>
          </button>
        )}

        <button
          type="button"
          onClick={handleDownload}
          disabled={downloading}
          title={downloadSuccess ? (isEn ? "Downloaded" : "Đã tải xong") : (isEn ? "Download document" : "Tải xuống tài liệu")}
          aria-label={isEn ? `Download ${file.name}` : `Tải xuống ${file.name}`}
          className={`flex min-h-[40px] min-w-[40px] sm:min-h-[34px] sm:min-w-0 items-center justify-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium transition-all hover:bg-hover active:scale-95 cursor-pointer disabled:opacity-50 ${
            downloadSuccess
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
              : "text-fg-secondary"
          }`}
        >
          {downloading ? (
            <Loader2 size={14} className="animate-spin text-muted-foreground" />
          ) : downloadSuccess ? (
            <Check size={14} className="text-brand-bright" />
          ) : (
            <Download size={14} />
          )}
          <span className="hidden sm:inline">
            {downloading
              ? isEn ? "Downloading..." : "Đang tải..."
              : downloadSuccess
              ? isEn ? "Done" : "Đã tải"
              : isEn ? "Download" : "Tải xuống"}
          </span>
        </button>
      </span>
    </span>
  );
}
