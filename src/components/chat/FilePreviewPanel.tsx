import { useState, useEffect, useMemo, useRef } from "react";
import {
  X,
  Download,
  FileText,
  FileSpreadsheet,
  File as FileGeneric,
  Image as ImageIcon,
  FileCode2,
  Film,
  Maximize2,
  Minimize2,
  Search,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  Loader2,
  Copy,
  Check,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  PreviewFile,
  getFileCategory,
  resolvePreviewExtension,
  isImageExtension,
  isTextOrCodeExtension,
  isAudioExtension,
  isVideoExtension,
  formatBytes,
  downloadFileWithAuth,
  fetchFileForPreview,
  parseCsv,
  parseExcelWorkbook,
  parseDocxToHtml,
  SheetData,
} from "../../lib/filePreviewUtils";
import { safeHttpUrl } from "../../lib/safeUrl";
import { useCopyFeedback } from "../../lib/clipboard";
import { SafeMarkdown } from "./SafeMarkdown";
import { toast } from "sonner";
import { useLanguage } from "../../contexts/LanguageContext";

interface FilePreviewPanelProps {
  file: PreviewFile | null;
  onClose: () => void;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
}

export function FilePreviewPanel({
  file,
  onClose,
  isExpanded = false,
  onToggleExpand,
}: FilePreviewPanelProps) {
  const { lang } = useLanguage();
  const isEn = lang === "en";
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  // Resolved extension (updated after inspecting HTTP headers / magic bytes)
  const [resolvedExt, setResolvedExt] = useState<string>("");

  // PDF / Image / Audio / Video object URL or direct fallback URL
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imageZoomed, setImageZoomed] = useState(false);
  const [mediaUrl, setMediaUrl] = useState<{ kind: "audio" | "video"; src: string } | null>(null);

  // Markdown / Plain text / Code state
  const [markdownContent, setMarkdownContent] = useState<string | null>(null);
  const [textContent, setTextContent] = useState<string | null>(null);
  const { copied: copiedText, copy: copyText } = useCopyFeedback(
    isEn ? "Could not copy content" : "Không thể sao chép nội dung",
  );

  // CSV state
  const [csvData, setCsvData] = useState<{
    headers: string[];
    rows: string[][];
    totalRows: number;
    isTruncated: boolean;
  } | null>(null);

  // Excel state
  const [excelData, setExcelData] = useState<{
    sheetNames: string[];
    sheets: Record<string, SheetData>;
  } | null>(null);
  const [activeSheet, setActiveSheet] = useState<string>("");

  // Word state
  const [docxHtml, setDocxHtml] = useState<string | null>(null);

  // Table search & pagination state (for CSV & Excel)
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  const activeObjectUrlRef = useRef<string | null>(null);

  const revokeActiveObjectUrl = () => {
    if (activeObjectUrlRef.current) {
      URL.revokeObjectURL(activeObjectUrlRef.current);
      activeObjectUrlRef.current = null;
    }
  };

  // Clean up object URLs on unmount
  useEffect(() => {
    return () => {
      revokeActiveObjectUrl();
    };
  }, []);

  // Load content whenever file changes
  useEffect(() => {
    if (!file) return;

    revokeActiveObjectUrl();

    setPdfBlobUrl(null);
    setImageUrl(null);
    setImageZoomed(false);
    setMediaUrl(null);
    setMarkdownContent(null);
    setTextContent(null);
    setCsvData(null);
    setExcelData(null);
    setActiveSheet("");
    setDocxHtml(null);
    setError(null);
    setSearchTerm("");
    setPage(1);

    const initialExt = resolvePreviewExtension(file);
    setResolvedExt(initialExt);

    // Word .doc fallback (binary format)
    if (initialExt === "doc") {
      setLoading(false);
      return;
    }

    let isCancelled = false;
    setLoading(true);

    async function loadFileContent() {
      if (!file) return;
      try {
        const fetched = await fetchFileForPreview(file.url);
        if (isCancelled) return;

        // Prefer a known extension from file metadata/name/url, falling back to
        // Content-Disposition / Content-Type / magic bytes. If the detected type
        // from the server is concrete and initialExt was empty or mismatched, use detectedExt.
        const effectiveExt = initialExt || fetched.detectedExt;
        setResolvedExt(effectiveExt);

        if (effectiveExt === "doc") {
          return;
        }

        if (effectiveExt === "pdf") {
          const pdfBlob = new Blob([fetched.buffer], { type: "application/pdf" });
          const blobUrl = URL.createObjectURL(pdfBlob);
          activeObjectUrlRef.current = blobUrl;
          setPdfBlobUrl(blobUrl);
        } else if (effectiveExt === "csv" || effectiveExt === "tsv") {
          const text = new TextDecoder("utf-8").decode(fetched.buffer);
          const parsed = parseCsv(text);
          setCsvData(parsed);
        } else if (effectiveExt === "xlsx" || effectiveExt === "xls") {
          const parsed = await parseExcelWorkbook(fetched.buffer);
          if (isCancelled) return;
          setExcelData(parsed);
          if (parsed.sheetNames.length > 0) {
            setActiveSheet(parsed.sheetNames[0]);
          }
        } else if (effectiveExt === "docx") {
          const { html } = await parseDocxToHtml(fetched.buffer);
          if (isCancelled) return;
          setDocxHtml(html);
        } else if (isImageExtension(effectiveExt)) {
          const mime =
            fetched.contentType && fetched.contentType.startsWith("image/")
              ? fetched.contentType
              : effectiveExt === "svg"
                ? "image/svg+xml"
                : `image/${effectiveExt === "jpg" ? "jpeg" : effectiveExt}`;
          const imgBlob = new Blob([fetched.buffer], { type: mime });
          const blobUrl = URL.createObjectURL(imgBlob);
          activeObjectUrlRef.current = blobUrl;
          setImageUrl(blobUrl);
        } else if (effectiveExt === "md" || effectiveExt === "markdown") {
          const text = new TextDecoder("utf-8").decode(fetched.buffer);
          setMarkdownContent(text);
        } else if (isTextOrCodeExtension(effectiveExt) || fetched.contentType.startsWith("text/")) {
          let text = new TextDecoder("utf-8").decode(fetched.buffer);
          if (effectiveExt === "json") {
            try {
              text = JSON.stringify(JSON.parse(text), null, 2);
            } catch {
              // keep raw text if invalid JSON
            }
          }
          setTextContent(text);
        } else if (isAudioExtension(effectiveExt)) {
          const mime = fetched.contentType.startsWith("audio/") ? fetched.contentType : `audio/${effectiveExt}`;
          const blobUrl = URL.createObjectURL(new Blob([fetched.buffer], { type: mime }));
          activeObjectUrlRef.current = blobUrl;
          setMediaUrl({ kind: "audio", src: blobUrl });
        } else if (isVideoExtension(effectiveExt)) {
          const mime = fetched.contentType.startsWith("video/") ? fetched.contentType : `video/${effectiveExt}`;
          const blobUrl = URL.createObjectURL(new Blob([fetched.buffer], { type: mime }));
          activeObjectUrlRef.current = blobUrl;
          setMediaUrl({ kind: "video", src: blobUrl });
        } else {
          setError(
            isEn
              ? "Direct preview is not supported for this file format. You can download it instead."
              : "Định dạng file không hỗ trợ xem trước trực tiếp. Bạn có thể tải file về để xem.",
          );
        }
      } catch (err) {
        if (isCancelled) return;
        // Fallback for cross-origin external URLs blocked by CORS on fetch():
        // browsers can still render <img>, <audio>, <video>, and PDF <iframe> directly.
        const directUrl = safeHttpUrl(file.url);
        if (directUrl && initialExt === "pdf") {
          setPdfBlobUrl(directUrl);
          return;
        }
        if (directUrl && isImageExtension(initialExt)) {
          setImageUrl(directUrl);
          return;
        }
        if (directUrl && isAudioExtension(initialExt)) {
          setMediaUrl({ kind: "audio", src: directUrl });
          return;
        }
        if (directUrl && isVideoExtension(initialExt)) {
          setMediaUrl({ kind: "video", src: directUrl });
          return;
        }
        setError(
          (err as Error).message ||
            (isEn ? "Unable to load file content." : "Không thể tải nội dung file."),
        );
      } finally {
        if (!isCancelled) {
          setLoading(false);
        }
      }
    }

    loadFileContent();

    return () => {
      isCancelled = true;
    };
  }, [file, isEn]);

  const handleDownload = async () => {
    if (!file || downloading) return;
    try {
      setDownloading(true);
      await downloadFileWithAuth(file.url, file.name);
      toast.success(
        isEn ? `Started downloading ${file.name}` : `Đã bắt đầu tải xuống ${file.name}`,
      );
    } catch (err) {
      toast.error(
        isEn
          ? `Download failed: ${(err as Error).message}`
          : `Không thể tải xuống: ${(err as Error).message}`,
      );
    } finally {
      setDownloading(false);
    }
  };

  const ext = resolvedExt || (file ? resolvePreviewExtension(file) : "");
  const category = getFileCategory(ext);

  // Table data computation for CSV and Excel
  const currentTableData = useMemo(() => {
    if ((ext === "csv" || ext === "tsv") && csvData) {
      return {
        headers: csvData.headers,
        rows: csvData.rows,
        totalRows: csvData.totalRows,
        isTruncated: csvData.isTruncated,
      };
    }
    if ((ext === "xlsx" || ext === "xls") && excelData && activeSheet && excelData.sheets[activeSheet]) {
      const sheet = excelData.sheets[activeSheet];
      return {
        headers: sheet.headers,
        rows: sheet.rows,
        totalRows: sheet.totalRows,
        isTruncated: false,
      };
    }
    return null;
  }, [ext, csvData, excelData, activeSheet]);

  const filteredRows = useMemo(() => {
    if (!currentTableData) return [];
    if (!searchTerm.trim()) return currentTableData.rows;

    const query = searchTerm.toLowerCase();
    return currentTableData.rows.filter((row) =>
      row.some((cell) => cell !== null && cell !== undefined && String(cell).toLowerCase().includes(query)),
    );
  }, [currentTableData, searchTerm]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const paginatedRows = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredRows.slice(start, start + pageSize);
  }, [filteredRows, page, pageSize]);

  // Close on Escape key (helpful for mobile full-viewport overlay & desktop)
  useEffect(() => {
    if (!file) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [file, onClose]);

  if (!file) return null;

  return (
    <div className="flex h-full min-h-0 w-full min-w-0 flex-col bg-card">
      {/* Panel Toolbar */}
      <div className="flex min-h-14 shrink-0 items-center justify-between gap-2 border-b border-border bg-surface px-3 sm:px-4 pt-[env(safe-area-inset-top)]">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted">
            {category === "pdf" ? (
              <FileText size={16} className="text-red-600 dark:text-red-400" />
            ) : category === "word" ? (
              <FileText size={16} className="text-blue-600 dark:text-blue-400" />
            ) : category === "excel" || category === "csv" ? (
              <FileSpreadsheet size={16} className="text-emerald-600 dark:text-emerald-400" />
            ) : category === "image" ? (
              <ImageIcon size={16} className="text-purple-600 dark:text-purple-400" />
            ) : category === "code" ? (
              <FileCode2 size={16} className="text-fg-secondary" />
            ) : category === "media" ? (
              <Film size={16} className="text-amber-600 dark:text-amber-400" />
            ) : (
              <FileGeneric size={16} className="text-fg-secondary" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <h2 className="truncate text-xs sm:text-sm font-semibold text-foreground" title={file.name}>
              {file.name}
            </h2>
            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <span className="font-mono font-medium uppercase">{ext}</span>
              {file.size && file.size > 0 && (
                <>
                  <span>·</span>
                  <span>{formatBytes(file.size)}</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Toolbar action buttons */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleDownload}
            disabled={downloading}
            aria-label={isEn ? "Download file" : "Tải file xuống"}
            title={isEn ? "Download file" : "Tải file xuống"}
            className="flex min-h-[40px] min-w-[40px] sm:min-h-[34px] sm:min-w-0 items-center justify-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-fg-secondary hover:bg-hover hover:text-foreground cursor-pointer disabled:opacity-50"
          >
            {downloading ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
            <span className="hidden sm:inline">
              {downloading
                ? isEn ? "Downloading..." : "Đang tải..."
                : isEn ? "Download" : "Tải xuống"}
            </span>
          </button>

          {onToggleExpand && (
            <button
              type="button"
              onClick={onToggleExpand}
              aria-label={isExpanded ? (isEn ? "Collapse" : "Thu nhỏ xem trước") : (isEn ? "Expand" : "Phóng to xem trước")}
              title={isExpanded ? (isEn ? "Collapse" : "Thu nhỏ xem trước") : (isEn ? "Expand" : "Phóng to xem trước")}
              className="hidden lg:flex size-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-hover hover:text-foreground cursor-pointer"
            >
              {isExpanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? "Close preview" : "Đóng xem trước file"}
            title={isEn ? "Close preview" : "Đóng xem trước"}
            className="flex size-10 sm:size-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* Panel Body Content */}
      <div className="relative min-h-0 flex-1 overflow-auto bg-surface">
        {loading && (
          <div className="flex h-full flex-col items-center justify-center p-8 text-center">
            <Loader2 size={32} className="animate-spin text-brand-text mb-3" />
            <p className="text-sm font-medium text-fg-secondary">
              {isEn ? "Loading and processing document..." : "Đang tải và xử lý tài liệu..."}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {isEn ? "Please wait a moment" : "Vui lòng chờ trong giây lát"}
            </p>
          </div>
        )}

        {!loading && error && (
          <div className="flex h-full flex-col items-center justify-center p-8 text-center max-w-md mx-auto">
            <div className="rounded-full bg-red-500/10 p-3 text-red-700 dark:text-red-400 mb-3">
              <AlertCircle size={28} />
            </div>
            <h3 className="text-sm font-semibold text-foreground">
              {isEn ? "Cannot preview file" : "Không thể xem trước file"}
            </h3>
            <p className="mt-1.5 text-xs text-fg-secondary">{error}</p>
            <button
              type="button"
              onClick={handleDownload}
              className="mt-4 flex items-center gap-2 rounded-xl bg-brand px-4 py-2 text-xs font-semibold text-brand-foreground hover:bg-brand-hover cursor-pointer"
            >
              <Download size={14} />
              {isEn ? "Download file" : "Tải file về máy"}
            </button>
          </div>
        )}

        {/* Word .doc Legacy Notice */}
        {!loading && !error && ext === "doc" && (
          <div className="flex h-full flex-col items-center justify-center p-8 text-center max-w-md mx-auto">
            <div className="rounded-2xl bg-blue-500/10 p-4 text-blue-700 dark:text-blue-400 mb-3">
              <FileText size={36} />
            </div>
            <h3 className="text-base font-semibold text-foreground">
              {isEn ? "Legacy Word .doc format" : "Định dạng Word .doc cũ"}
            </h3>
            <p className="mt-2 text-xs sm:text-sm text-fg-secondary leading-relaxed">
              {isEn
                ? "This document uses the older binary Word (.doc) format. Direct preview in browser requires modern (.docx) files."
                : "Tài liệu này sử dụng định dạng nhị phân Word (.doc) đời cũ. Trình duyệt chỉ hỗ trợ xem trực tiếp các file Word hiện đại (.docx)."}
            </p>
            <button
              type="button"
              onClick={handleDownload}
              className="mt-5 flex items-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-brand-foreground hover:bg-brand-hover shadow-sm cursor-pointer"
            >
              <Download size={16} />
              {isEn ? "Download .doc file" : "Tải xuống file .doc"}
            </button>
          </div>
        )}

        {/* PDF Viewer */}
        {!loading && !error && ext === "pdf" && pdfBlobUrl && (
          <iframe
            src={pdfBlobUrl}
            title={file.name}
            className="h-full w-full border-0"
          />
        )}

        {/* Image Viewer */}
        {!loading && !error && imageUrl && (
          <div className="flex min-h-full flex-col items-center justify-center p-4 sm:p-6 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div className="mb-3 flex items-center gap-1.5 self-end">
              <button
                type="button"
                onClick={() => setImageZoomed((z) => !z)}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-medium text-fg-secondary hover:bg-hover hover:text-foreground cursor-pointer"
              >
                {imageZoomed ? <ZoomOut size={14} /> : <ZoomIn size={14} />}
                <span>{imageZoomed ? (isEn ? "Fit to screen" : "Thu vừa khung") : (isEn ? "Actual size" : "Kích thước thật")}</span>
              </button>
            </div>
            <img
              src={imageUrl}
              alt={file.name}
              onClick={() => setImageZoomed((z) => !z)}
              onError={() =>
                setError(
                  isEn
                    ? "Unable to render this image. You can download it instead."
                    : "Không thể hiển thị hình ảnh này. Bạn có thể tải file về để xem.",
                )
              }
              className={`rounded-xl border border-border bg-card shadow-xs transition-all cursor-zoom-in ${
                imageZoomed ? "max-w-none cursor-zoom-out" : "max-h-[calc(100vh-12rem)] max-w-full object-contain"
              }`}
            />
          </div>
        )}

        {/* Audio / Video Viewer */}
        {!loading && !error && mediaUrl && (
          <div className="flex h-full flex-col items-center justify-center p-4 sm:p-8">
            {mediaUrl.kind === "audio" ? (
              <audio controls src={mediaUrl.src} className="w-full max-w-md" />
            ) : (
              <video
                controls
                src={mediaUrl.src}
                className="max-h-[calc(100vh-10rem)] w-full max-w-4xl rounded-xl border border-border bg-black shadow-sm"
              />
            )}
          </div>
        )}

        {/* Markdown Viewer */}
        {!loading && !error && markdownContent !== null && (
          <div className="p-3 sm:p-6 lg:p-8 flex justify-center pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div className="w-full min-w-0 max-w-3xl overflow-x-auto rounded-xl border border-border bg-card p-4 sm:p-8 lg:p-10 shadow-xs">
              <SafeMarkdown content={markdownContent} />
            </div>
          </div>
        )}

        {/* Plain Text / Code / JSON Viewer */}
        {!loading && !error && textContent !== null && (
          <div className="p-3 sm:p-6 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div className="mx-auto w-full max-w-4xl overflow-hidden rounded-xl border border-border bg-card shadow-xs">
              <div className="flex items-center justify-between border-b border-border bg-muted/60 px-3.5 py-2 text-xs text-muted-foreground">
                <span className="font-mono uppercase">{ext || "text"}</span>
                <button
                  type="button"
                  onClick={() => void copyText(textContent)}
                  className="inline-flex min-h-[30px] items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1 text-xs font-medium text-fg-secondary hover:bg-hover hover:text-foreground cursor-pointer"
                >
                  {copiedText ? <Check size={13} className="text-brand-text" /> : <Copy size={13} />}
                  <span>{copiedText ? (isEn ? "Copied" : "Đã sao chép") : (isEn ? "Copy" : "Sao chép")}</span>
                </button>
              </div>
              <pre className="overflow-x-auto p-4 font-mono text-xs sm:text-[13px] leading-relaxed text-foreground whitespace-pre-wrap break-words">
                {textContent}
              </pre>
            </div>
          </div>
        )}

        {/* Word .docx Viewer */}
        {!loading && !error && ext === "docx" && docxHtml && (
          <div className="p-3 sm:p-6 lg:p-8 flex justify-center pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div className="w-full min-w-0 max-w-3xl overflow-x-auto rounded-xl border border-border bg-card p-4 sm:p-8 lg:p-10 shadow-xs">
              <div
                className="docx-content min-w-0 [overflow-wrap:anywhere] text-foreground text-[14.5px] leading-relaxed [&_h1]:text-xl sm:[&_h1]:text-2xl [&_h1]:font-bold [&_h1]:mt-6 [&_h1]:mb-3 [&_h2]:text-lg sm:[&_h2]:text-xl [&_h2]:font-semibold [&_h2]:mt-5 [&_h2]:mb-2 [&_h3]:text-base sm:[&_h3]:text-lg [&_h3]:font-semibold [&_h3]:mt-4 [&_h3]:mb-2 [&_p]:mb-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:mb-3 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:mb-3 [&_table]:w-full [&_table]:border-collapse [&_table]:my-4 [&_table]:border [&_table]:border-border [&_th]:border [&_th]:border-border [&_th]:bg-muted [&_th]:p-2 [&_td]:border [&_td]:border-border [&_td]:p-2"
                dangerouslySetInnerHTML={{ __html: docxHtml }}
              />
            </div>
          </div>
        )}

        {/* CSV & Excel Table Viewer */}
        {!loading && !error && currentTableData && (
          <div className="flex h-full min-h-0 flex-col">
            {/* Excel Sheet selector tabs */}
            {(ext === "xlsx" || ext === "xls") && excelData && excelData.sheetNames.length > 1 && (
              <div className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-border bg-card px-3 py-1.5">
                <span className="text-[11px] font-medium text-muted-foreground mr-1 shrink-0">
                  {isEn ? "Sheets:" : "Trang tính:"}
                </span>
                {excelData.sheetNames.map((sheetName) => (
                  <button
                    key={sheetName}
                    type="button"
                    onClick={() => {
                      setActiveSheet(sheetName);
                      setPage(1);
                    }}
                    className={`min-h-[34px] rounded-lg px-2.5 py-1 text-xs font-medium transition-colors shrink-0 cursor-pointer ${
                      activeSheet === sheetName
                        ? "bg-brand text-brand-foreground"
                        : "bg-muted text-fg-secondary hover:bg-hover"
                    }`}
                  >
                    {sheetName}
                  </button>
                ))}
              </div>
            )}

            {/* Table Search & Metrics Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card px-3 sm:px-4 py-2">
              <div className="relative min-w-0 w-full sm:min-w-[180px] sm:max-w-xs sm:flex-1">
                <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setPage(1);
                  }}
                  placeholder={isEn ? "Search in table..." : "Tìm kiếm trong bảng..."}
                  className="min-h-[36px] w-full rounded-lg border border-border bg-field py-1.5 pl-8 pr-3 text-xs text-foreground outline-none placeholder:text-muted-foreground focus:border-brand-bright focus:bg-field"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs text-muted-foreground">
                <span>
                  {isEn ? "Showing " : "Hiển thị "}
                  <strong className="text-foreground font-semibold">{filteredRows.length}</strong> /{" "}
                  {currentTableData.totalRows} {isEn ? "rows" : "dòng"}
                </span>
                {currentTableData.isTruncated && (
                  <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-300 border border-amber-500/20">
                    {isEn ? "Limited to 2,000 rows" : "Đã giới hạn 2,000 dòng"}
                  </span>
                )}
              </div>
            </div>

            {/* Table Body with horizontal & vertical scroll */}
            <div className="min-h-0 flex-1 overflow-auto bg-card [-webkit-overflow-scrolling:touch]">
              {filteredRows.length === 0 ? (
                <div className="flex h-40 flex-col items-center justify-center p-4 text-center text-xs text-muted-foreground">
                  <p>{isEn ? "No rows matching search query" : "Không tìm thấy dòng nào khớp với từ khóa tìm kiếm"}</p>
                </div>
              ) : (
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="sticky top-0 z-10 border-b border-border bg-muted font-semibold text-foreground shadow-2xs">
                    <tr>
                      <th className="w-10 px-3 py-2 text-center text-muted-foreground select-none border-r border-border-subtle">
                        #
                      </th>
                      {currentTableData.headers.map((header, idx) => (
                        <th
                          key={idx}
                          className="px-3.5 py-2 font-semibold select-none border-r border-border-subtle whitespace-nowrap"
                        >
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedRows.map((row, rowIdx) => {
                      const absoluteIdx = (page - 1) * pageSize + rowIdx + 1;
                      return (
                        <tr
                          key={rowIdx}
                          className="border-b border-border-subtle transition-colors hover:bg-hover"
                        >
                          <td className="w-10 px-3 py-1.5 text-center font-mono text-[11px] text-muted-foreground select-none border-r border-border-subtle bg-surface">
                            {absoluteIdx}
                          </td>
                          {currentTableData.headers.map((_, colIdx) => {
                            const val = row[colIdx];
                            return (
                              <td
                                key={colIdx}
                                className="px-3.5 py-1.5 text-foreground border-r border-border-subtle whitespace-nowrap max-w-xs truncate"
                                title={val !== null && val !== undefined ? String(val) : ""}
                              >
                                {val !== null && val !== undefined ? String(val) : ""}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            {/* Table Pagination Bar */}
            {totalPages > 1 && (
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-border bg-card px-3 sm:px-4 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="text-muted-foreground">{isEn ? "Per page:" : "Mỗi trang:"}</span>
                  <select
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value));
                      setPage(1);
                    }}
                    className="min-h-[34px] rounded border border-border bg-field px-1.5 py-1 text-xs text-foreground outline-none"
                  >
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground">
                    {isEn ? "Page" : "Trang"} {page} / {totalPages}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      aria-label={isEn ? "Previous page" : "Trang trước"}
                      className="flex size-9 sm:size-8 items-center justify-center rounded-lg text-fg-secondary hover:bg-hover disabled:opacity-30 cursor-pointer"
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <button
                      type="button"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      aria-label={isEn ? "Next page" : "Trang sau"}
                      className="flex size-9 sm:size-8 items-center justify-center rounded-lg text-fg-secondary hover:bg-hover disabled:opacity-30 cursor-pointer"
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
