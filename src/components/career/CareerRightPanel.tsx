import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  UploadCloud,
  FileText,
  FileSpreadsheet,
  Image as ImageIcon,
  Trash2,
  Sparkles,
  ChevronRight,
  ChevronLeft,
  AlertCircle,
  Loader2,
  CheckCircle2,
  RefreshCw,
  FolderOpen,
  Search,
  X,
  ExternalLink,
  SlidersHorizontal,
  Lock,
  MessageSquare,
} from "lucide-react";
import { FACULTIES_DATA } from "../../data/careerUniverseData";
import type {
  AcademicProfile,
  CareerDomainAnalysis,
  CareerOccupationAnalysis,
  NodeStatus,
  SelectedCareerState,
} from "../../types/careerUniverse";
import { documentApi, STORAGE_QUOTA_BYTES } from "../../api/document.api";
import type { Document } from "../../api/types";
import { formatBytes, getFileExtension } from "../../lib/filePreviewUtils";
import { CareerCustomSelect } from "./CareerCustomSelect";
import { useLanguage } from "../../contexts/LanguageContext";

interface CareerRightPanelProps {
  isOpen: boolean;
  isDesktop?: boolean;
  onToggleOpen: () => void;
  onClose?: () => void;
  selectedState: SelectedCareerState;
  profile: AcademicProfile | null;
  profileStatus: NodeStatus;
  profileStageMessage?: string | null;
  profileErrorMessage?: string | null;
  knowledgeBlockedMessage?: string | null;
  domains: CareerDomainAnalysis[];
  occupations: Record<string, CareerOccupationAnalysis>;
  onSelectFaculty: (facultyId: string) => void;
  onSelectMajor: (majorId: string) => void;
  onSelectDomain: (domainId: string) => void;
  onSelectOccupation: (occupationId: string | null) => void;
  onSelectSpecialization: (specializationId: string | null) => void;
  onAnalyzeDocument: (documentId: string, documentName: string) => Promise<void>;
  onClearProfile: () => void;
}

const SUPPORTED_EXTENSIONS = ["pdf", "docx", "xlsx", "xls", "jpg", "jpeg", "png"];
const MAX_FILE_SIZE = STORAGE_QUOTA_BYTES; // 236 MB

function formatFileSize(bytes: number): string {
  return formatBytes(bytes) || "0 B";
}

function getFileIcon(filename: string, fileType?: Document["file_type"]) {
  if (fileType === "image") {
    return <ImageIcon className="size-5 text-blue-600 dark:text-blue-400" />;
  }
  const ext = getFileExtension(filename);
  if (ext === "xlsx" || ext === "xls" || ext === "csv") {
    return <FileSpreadsheet className="size-5 text-emerald-600 dark:text-emerald-400" />;
  }
  if (ext === "jpg" || ext === "jpeg" || ext === "png" || ext === "webp" || ext === "gif") {
    return <ImageIcon className="size-5 text-blue-600 dark:text-blue-400" />;
  }
  return <FileText className="size-5 text-brand-text" />;
}

function getFileExtensionBadge(filename: string): string {
  return getFileExtension(filename).toUpperCase().slice(0, 6);
}

export function CareerRightPanel({
  isOpen,
  isDesktop = true,
  onToggleOpen,
  onClose,
  selectedState,
  profile,
  profileStatus,
  profileStageMessage,
  profileErrorMessage,
  knowledgeBlockedMessage,
  domains,
  occupations,
  onSelectFaculty,
  onSelectMajor,
  onSelectDomain,
  onSelectOccupation,
  onSelectSpecialization,
  onAnalyzeDocument,
  onClearProfile,
}: CareerRightPanelProps) {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { language } = useLanguage();
  const isEn = language === "en";

  const handleCloseDrawer = useCallback(() => {
    if (onClose) onClose();
    else if (isOpen) onToggleOpen();
  }, [onClose, isOpen, onToggleOpen]);

  // Close mobile/tablet slide-over drawer with Escape key
  useEffect(() => {
    if (isDesktop || !isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleCloseDrawer();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isDesktop, isOpen, handleCloseDrawer]);

  const currentFacultyId = selectedState.facultyId ?? FACULTIES_DATA[0].id;
  const currentFaculty =
    FACULTIES_DATA.find((f) => f.id === currentFacultyId) || FACULTIES_DATA[0];
  const currentMajors = currentFaculty?.majors || [];
  const currentMajorId = selectedState.majorId ?? currentMajors[0]?.id ?? "";
  const currentMajor =
    currentMajors.find((m) => m.id === currentMajorId) || currentMajors[0];

  const handleFacultyChange = (newFacultyId: string) => {
    onSelectFaculty(newFacultyId);
    const faculty = FACULTIES_DATA.find((f) => f.id === newFacultyId);
    if (faculty?.majors[0]) {
      onSelectMajor(faculty.majors[0].id);
    }
  };

  // File Upload & Existing Document States
  const [fileTab, setFileTab] = useState<"upload" | "existing">("upload");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedExistingDoc, setSelectedExistingDoc] = useState<Document | null>(null);
  const [existingDocs, setExistingDocs] = useState<Document[]>([]);
  const [isLoadingDocs, setIsLoadingDocs] = useState(false);
  const [docsError, setDocsError] = useState<string | null>(null);
  const [hasLoadedDocs, setHasLoadedDocs] = useState(false);
  const [docSearchQuery, setDocSearchQuery] = useState("");
  const [fileError, setFileError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string>("");
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  const isBusy = isUploading || profileStatus === "loading";
  const isProfileReady = profileStatus === "completed" && Boolean(profile);

  const loadExistingDocs = useCallback(async () => {
    setIsLoadingDocs(true);
    setDocsError(null);
    try {
      const { items: docs } = await documentApi.listDocuments(1, 100);
      setExistingDocs(docs);
      setHasLoadedDocs(true);
    } catch (err: unknown) {
      setExistingDocs([]);
      setDocsError(
        err instanceof Error && err.message
          ? err.message
          : isEn
            ? "Failed to load documents."
            : "Không thể tải danh sách tài liệu.",
      );
    } finally {
      setIsLoadingDocs(false);
    }
  }, [isEn]);

  useEffect(() => {
    if (fileTab === "existing" && !hasLoadedDocs) {
      void loadExistingDocs();
    }
  }, [fileTab, hasLoadedDocs, loadExistingDocs]);

  const filteredExistingDocs = useMemo(() => {
    const q = docSearchQuery.trim().toLowerCase();
    if (!q) return existingDocs;
    return existingDocs.filter((doc) => {
      const title = (doc.title || "").toLowerCase();
      const filename = (doc.filename || "").toLowerCase();
      return title.includes(q) || filename.includes(q);
    });
  }, [existingDocs, docSearchQuery]);

  const validateAndSetFile = (file: File) => {
    setFileError(null);
    const ext = getFileExtension(file.name);
    if (!SUPPORTED_EXTENSIONS.includes(ext)) {
      setFileError(
        isEn
          ? `File format .${ext || "unknown"} is not supported. Please select PDF, DOCX, XLSX, XLS, JPG, or PNG.`
          : `Định dạng file .${ext || "không rõ"} không được hỗ trợ. Vui lòng chọn PDF, DOCX, XLSX, XLS, JPG hoặc PNG.`,
      );
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setFileError(
        isEn
          ? "File size exceeds the 236 MB limit."
          : "Kích thước file vượt quá giới hạn 236 MB.",
      );
      return;
    }
    setSelectedFile(file);
    setSelectedExistingDoc(null);
  };

  const handleSelectExistingDoc = (doc: Document) => {
    setSelectedExistingDoc(doc);
    setSelectedFile(null);
    setFileError(null);
    setUploadProgress("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const clearTranscriptSelection = () => {
    setSelectedExistingDoc(null);
    setSelectedFile(null);
    setFileError(null);
    setIsUploading(false);
    setUploadProgress("");
    if (fileInputRef.current) fileInputRef.current.value = "";
    onClearProfile();
  };

  const handleAnalyzeTranscript = async () => {
    if ((!selectedFile && !selectedExistingDoc) || isBusy) return;

    try {
      setFileError(null);
      let docId = selectedExistingDoc?.document_id ?? null;
      let docName = selectedExistingDoc?.filename || selectedFile?.name || "transcript";

      if (selectedFile) {
        setIsUploading(true);
        setUploadProgress(isEn ? "Uploading transcript..." : "Đang tải lên bảng điểm...");
        const uploadedDoc = await documentApi.uploadDocument(
          selectedFile,
          `Bảng điểm - ${selectedFile.name}`,
        );
        docId = uploadedDoc.document_id;
        docName = uploadedDoc.filename || selectedFile.name;
        setHasLoadedDocs(false);
      }

      if (!docId) return;
      setUploadProgress(
        isEn ? "Running AI transcript analysis..." : "AI đang phân tích bảng điểm...",
      );
      await onAnalyzeDocument(docId, docName);
    } catch (err: unknown) {
      setFileError(
        err instanceof Error && err.message
          ? err.message
          : isEn
            ? "Failed to upload transcript for analysis. Please try again."
            : "Không thể tải lên bảng điểm để phân tích. Vui lòng thử lại.",
      );
    } finally {
      setIsUploading(false);
      setUploadProgress("");
    }
  };

  const activeDomain = domains.find((d) => d.domain_id === selectedState.domainId) ?? null;
  const activeOccupation =
    selectedState.occupationId ? occupations[selectedState.occupationId] ?? null : null;

  const handleAskDongDongAI = () => {
    if (!profile) return;
    const majorLabel = profile.major?.name || currentMajor?.name || "";
    const facultyLabel = profile.faculty?.name || currentFaculty?.name || "";
    const domainLabel = activeDomain
      ? !isEn && activeDomain.vietnamese_name
        ? activeDomain.vietnamese_name
        : activeDomain.name
      : "";
    const occLabel = activeOccupation
      ? !isEn && activeOccupation.vietnamese_name
        ? activeOccupation.vietnamese_name
        : activeOccupation.name
      : "";

    const prompt = isEn
      ? `Based on my academic profile (${facultyLabel} - ${majorLabel}, ${profile.completion_percentage.toFixed(1)}% curriculum completed${domainLabel ? `, focusing on ${domainLabel}` : ""}${occLabel ? ` > ${occLabel}` : ""}), please advise me on concrete next steps, courses to prioritize, and projects to build.`
      : `Dựa trên hồ sơ học tập của tôi (${facultyLabel} - Ngành ${majorLabel}, hoàn thành ${profile.completion_percentage.toFixed(1)}% CTĐT${domainLabel ? `, định hướng ${domainLabel}` : ""}${occLabel ? ` > ${occLabel}` : ""}), hãy tư vấn lộ trình học tập cụ thể, các môn cần ưu tiên và dự án thực hành phù hợp.`;

    navigate("/chat", {
      state: {
        initialPrompt: prompt,
        initialAttachmentIds: profile.document_id ? [profile.document_id] : [],
        newChatKey: crypto.randomUUID(),
      },
    });
  };

  const panelBody = (
    <>
      {/* Panel Header */}
      <div className="flex shrink-0 items-center justify-between border-b border-border px-4 py-3 sm:py-3.5 bg-surface/50">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-extrabold text-sm text-foreground truncate">
            {isEn ? "AI Career Orientation" : "Định Hướng Nghề Nghiệp"}
          </span>
        </div>
        <button
          type="button"
          onClick={isDesktop ? onToggleOpen : handleCloseDrawer}
          aria-label={
            isDesktop
              ? isEn
                ? "Collapse panel"
                : "Thu gọn bảng điều khiển"
              : isEn
                ? "Close panel"
                : "Đóng bảng điều khiển"
          }
          className="flex min-h-11 min-w-11 lg:min-h-8 lg:min-w-8 lg:size-8 items-center justify-center rounded-xl lg:rounded-lg text-muted-foreground hover:bg-hover hover:text-foreground transition-colors cursor-pointer shrink-0"
        >
          {isDesktop ? <ChevronRight className="size-4" /> : <X className="size-4" />}
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-5 [scrollbar-width:thin]">
        {/* SECTION A: TRANSCRIPT UPLOAD / PICKER */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-foreground">
              {isEn ? "Academic Transcript" : "Bảng Điểm Học Tập"}
            </label>
            <span className="font-mono text-[10px] text-muted-foreground">
              {fileTab === "existing" && hasLoadedDocs
                ? isEn
                  ? `${existingDocs.length} docs`
                  : `${existingDocs.length} tài liệu`
                : isEn
                  ? "Max 236 MB"
                  : "Tối đa 236 MB"}
            </span>
          </div>

          <div
            role="tablist"
            aria-label={isEn ? "Transcript source" : "Nguồn bảng điểm"}
            className="grid grid-cols-2 gap-1 rounded-xl bg-muted/60 p-1 border border-border/60"
          >
            <button
              type="button"
              role="tab"
              aria-selected={fileTab === "upload"}
              disabled={isBusy}
              onClick={() => {
                setFileTab("upload");
                setFileError(null);
              }}
              className={`relative flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-all cursor-pointer disabled:opacity-50 ${
                fileTab === "upload"
                  ? "bg-background text-foreground shadow-xs border border-border/60"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <UploadCloud className="size-3.5 shrink-0" />
              <span className="truncate">{isEn ? "Upload new" : "Tải file mới"}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={fileTab === "existing"}
              disabled={isBusy}
              onClick={() => {
                setFileTab("existing");
                setFileError(null);
              }}
              className={`relative flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-all cursor-pointer disabled:opacity-50 ${
                fileTab === "existing"
                  ? "bg-background text-foreground shadow-xs border border-border/60"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <FolderOpen className="size-3.5 shrink-0" />
              <span className="truncate">{isEn ? "From Documents" : "Từ Tài liệu"}</span>
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx,.xlsx,.xls,.jpg,.jpeg,.png"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) validateAndSetFile(file);
            }}
            className="hidden"
          />

          {fileTab === "upload" ? (
            !selectedFile ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingOver(true);
                }}
                onDragLeave={() => setIsDraggingOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingOver(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) validateAndSetFile(file);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-4 text-center cursor-pointer transition-colors ${
                  isDraggingOver
                    ? "border-brand bg-brand-soft/50"
                    : "border-border hover:border-brand-bright hover:bg-hover/30"
                }`}
              >
                <div className="flex size-10 items-center justify-center rounded-full bg-brand-soft text-brand-text mb-2">
                  <UploadCloud className="size-5" />
                </div>
                <p className="text-xs font-semibold text-foreground">
                  {isEn ? "Upload your transcript" : "Upload bảng điểm của bạn"}
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  {isEn ? "Drag & drop or click to choose" : "Kéo thả hoặc nhấn để chọn file"}
                </p>
                <p className="mt-2 text-[9px] font-mono text-muted-foreground bg-muted px-2 py-0.5 rounded">
                  PDF, DOCX, XLSX, XLS, JPG, PNG – {isEn ? "Max 236 MB" : "Tối đa 236 MB"}
                </p>
              </div>
            ) : (
              <div className="rounded-xl border border-border bg-surface p-3 space-y-3">
                <div className="flex items-start gap-2.5">
                  <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-background border border-border">
                    {getFileIcon(selectedFile.name)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-foreground truncate" title={selectedFile.name}>
                      {selectedFile.name}
                    </p>
                    <p className="font-mono text-[10px] text-muted-foreground mt-0.5">
                      {formatFileSize(selectedFile.size)}
                    </p>
                    {(uploadProgress || profileStageMessage) && isBusy && (
                      <p className="text-[10px] text-brand-text font-medium truncate mt-0.5">
                        • {uploadProgress || profileStageMessage}
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isBusy}
                      className="flex items-center gap-1 text-[10px] text-brand-text hover:underline cursor-pointer disabled:opacity-50 mt-1"
                    >
                      <RefreshCw className="size-2.5" />
                      <span>{isEn ? "Choose another file" : "Chọn file khác"}</span>
                    </button>
                  </div>
                </div>

                {isBusy && (
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div className="h-full bg-brand-bright animate-pulse w-3/4" />
                  </div>
                )}

                <div className="flex items-center gap-2 pt-1 border-t border-border">
                  <button
                    type="button"
                    onClick={clearTranscriptSelection}
                    disabled={isBusy}
                    className="flex-1 flex items-center justify-center gap-1.5 rounded-lg border border-border bg-background py-1.5 text-xs font-medium text-destructive hover:bg-destructive/10 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <Trash2 className="size-3.5" />
                    <span>{isEn ? "Remove" : "Xóa"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleAnalyzeTranscript()}
                    disabled={isBusy}
                    className="flex-1 flex items-center justify-center gap-1.5 rounded-lg bg-brand py-1.5 text-xs font-medium text-brand-foreground hover:bg-brand-hover shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {isBusy ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="size-3.5" />
                    )}
                    <span>
                      {isBusy
                        ? isEn
                          ? "Analyzing..."
                          : "Đang phân tích..."
                        : isEn
                          ? "Analyze"
                          : "Phân tích"}
                    </span>
                  </button>
                </div>
              </div>
            )
          ) : selectedExistingDoc ? (
            <div className="rounded-xl border border-brand/40 bg-surface p-3 space-y-3">
              <div className="flex items-start gap-2.5">
                <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-background border border-border">
                  {getFileIcon(selectedExistingDoc.filename, selectedExistingDoc.file_type)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-foreground truncate">
                    {selectedExistingDoc.title || selectedExistingDoc.filename}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1">
                    <span className="font-mono text-[10px] text-muted-foreground">
                      {formatFileSize(selectedExistingDoc.size_bytes)}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="size-2.5" />
                      {isEn ? "From Documents" : "Từ Tài liệu"}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedExistingDoc(null)}
                    disabled={isBusy}
                    className="flex items-center gap-1 text-[10px] text-brand-text hover:underline cursor-pointer disabled:opacity-50 mt-1"
                  >
                    <RefreshCw className="size-2.5" />
                    <span>{isEn ? "Choose another document" : "Chọn tài liệu khác"}</span>
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1 border-t border-border">
                <button
                  type="button"
                  onClick={clearTranscriptSelection}
                  disabled={isBusy}
                  className="flex-1 flex items-center justify-center gap-1.5 rounded-lg border border-border bg-background py-1.5 text-xs font-medium text-destructive hover:bg-destructive/10 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <Trash2 className="size-3.5" />
                  <span>{isEn ? "Remove" : "Xóa"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleAnalyzeTranscript()}
                  disabled={isBusy}
                  className="flex-1 flex items-center justify-center gap-1.5 rounded-lg bg-brand py-1.5 text-xs font-medium text-brand-foreground hover:bg-brand-hover shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {isBusy ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="size-3.5" />
                  )}
                  <span>
                    {isBusy
                      ? isEn
                        ? "Analyzing..."
                        : "Đang phân tích..."
                      : isEn
                        ? "Analyze"
                        : "Phân tích"}
                  </span>
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-border bg-surface/60 p-2.5 space-y-2">
              <div className="flex items-center gap-1.5">
                <div className="relative flex-1 min-w-0">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
                  <input
                    type="text"
                    value={docSearchQuery}
                    onChange={(e) => setDocSearchQuery(e.target.value)}
                    placeholder={isEn ? "Search Documents..." : "Tìm trong Tài liệu..."}
                    aria-label={isEn ? "Search uploaded documents" : "Tìm kiếm tài liệu đã tải lên"}
                    className="w-full rounded-lg border border-input bg-background pl-8 pr-7 py-1.5 text-[11px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-brand"
                  />
                  {docSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setDocSearchQuery("")}
                      aria-label={isEn ? "Clear search" : "Xóa từ khóa tìm kiếm"}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      <X className="size-3" />
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => void loadExistingDocs()}
                  disabled={isLoadingDocs}
                  aria-label={isEn ? "Refresh document list" : "Làm mới danh sách tài liệu"}
                  className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-input bg-background text-muted-foreground hover:bg-hover hover:text-foreground transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className={`size-3.5 ${isLoadingDocs ? "animate-spin" : ""}`} />
                </button>
              </div>

              {isLoadingDocs && existingDocs.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-6 text-center gap-2">
                  <Loader2 className="size-5 animate-spin text-brand-text" />
                  <p className="text-[11px] text-muted-foreground">
                    {isEn ? "Loading your documents..." : "Đang tải danh sách Tài liệu..."}
                  </p>
                </div>
              ) : docsError ? (
                <div className="flex flex-col items-center justify-center py-4 px-2 text-center gap-2">
                  <AlertCircle className="size-5 text-destructive" />
                  <p className="text-[11px] text-destructive">{docsError}</p>
                  <button
                    type="button"
                    onClick={() => void loadExistingDocs()}
                    className="rounded-lg border border-border bg-background px-2.5 py-1 text-[11px] font-medium text-foreground hover:bg-hover cursor-pointer"
                  >
                    {isEn ? "Retry" : "Thử lại"}
                  </button>
                </div>
              ) : existingDocs.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-background/60 px-3 py-5 text-center">
                  <FolderOpen className="size-5 text-muted-foreground mb-1.5" />
                  <p className="text-xs font-semibold text-foreground">
                    {isEn ? "No uploaded documents" : "Chưa có tài liệu nào"}
                  </p>
                  <div className="mt-3 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setFileTab("upload")}
                      className="rounded-lg bg-brand px-2.5 py-1 text-[10px] font-semibold text-brand-foreground hover:bg-brand-hover cursor-pointer"
                    >
                      {isEn ? "Upload new" : "Tải file mới"}
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate("/documents")}
                      className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1 text-[10px] font-medium text-foreground hover:bg-hover cursor-pointer"
                    >
                      <span>{isEn ? "Open Documents" : "Mở Tài liệu"}</span>
                      <ExternalLink className="size-2.5" />
                    </button>
                  </div>
                </div>
              ) : filteredExistingDocs.length === 0 ? (
                <div className="py-5 text-center text-[11px] text-muted-foreground">
                  {isEn ? "No matching documents found." : "Không tìm thấy tài liệu phù hợp."}
                </div>
              ) : (
                <div className="max-h-48 overflow-y-auto space-y-1.5 pr-0.5 [scrollbar-width:thin]">
                  {filteredExistingDocs.map((doc) => {
                    const extBadge = getFileExtensionBadge(doc.filename);
                    return (
                      <button
                        key={doc.document_id}
                        type="button"
                        onClick={() => handleSelectExistingDoc(doc)}
                        className="group w-full flex items-center gap-2.5 rounded-lg border border-border bg-background p-2 text-left hover:border-brand-bright hover:bg-brand-soft/30 transition-colors cursor-pointer"
                      >
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-surface border border-border">
                          {getFileIcon(doc.filename, doc.file_type)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[11px] font-semibold text-foreground truncate group-hover:text-brand-text">
                            {doc.title || doc.filename}
                          </p>
                          <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-muted-foreground">
                            {extBadge && (
                              <span className="font-mono text-[9px] font-semibold uppercase bg-muted px-1 rounded">
                                {extBadge}
                              </span>
                            )}
                            <span className="font-mono shrink-0">
                              {formatFileSize(doc.size_bytes)}
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Knowledge Not Available Notice */}
          {knowledgeBlockedMessage && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-[11px] text-foreground leading-relaxed"
            >
              <Lock className="size-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
              <span>{knowledgeBlockedMessage}</span>
            </div>
          )}

          {/* File or Profile Error */}
          {(fileError || (profileStatus === "error" && profileErrorMessage)) && (
            <div
              role="alert"
              className="flex items-start gap-1.5 rounded-lg bg-destructive/10 p-2.5 text-[11px] text-destructive"
            >
              <AlertCircle className="size-3.5 shrink-0 mt-0.5" />
              <span className="flex-1">{fileError || profileErrorMessage}</span>
            </div>
          )}
        </div>

        <div className="h-px bg-border" />

        {/* SECTION B: FACULTY & MAJOR HINTS (ALL UPD FACULTIES/MAJORS EXPANDABLE) */}
        <div className="space-y-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="faculty-select" className="text-xs font-bold text-foreground">
                {isEn ? "Faculty" : "Khoa"}
              </label>
              <span className="text-[10px] text-muted-foreground">
                {isEn ? "Hint for AI" : "Gợi ý cho AI"}
              </span>
            </div>
            <CareerCustomSelect
              id="faculty-select"
              label={isEn ? "Faculty" : "Khoa"}
              value={currentFacultyId}
              placeholder={isEn ? "Select Faculty..." : "Chọn Khoa đào tạo..."}
              onChange={handleFacultyChange}
              options={FACULTIES_DATA.map((faculty) => ({
                value: faculty.id,
                label: faculty.name,
              }))}
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="major-select" className="text-xs font-bold text-foreground">
                {isEn ? "Major" : "Ngành"}
              </label>
            </div>
            <CareerCustomSelect
              id="major-select"
              label={isEn ? "Major" : "Ngành"}
              value={currentMajorId}
              placeholder={isEn ? "Select Major..." : "Chọn Ngành đào tạo..."}
              onChange={onSelectMajor}
              options={currentMajors.map((major) => ({
                value: major.id,
                label: major.name,
              }))}
            />
          </div>
        </div>

        <div className="h-px bg-border" />

        {/* SECTION C: PROGRESSIVE CAREER SELECTORS (LOCKED UNTIL VALID CTĐT PROFILE) */}
        <div className="space-y-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="domain-select" className="text-xs font-bold text-foreground">
                {isEn ? "Career Domain" : "Nhóm Nghề nghiệp"}
              </label>
              <span className="text-[10px] text-muted-foreground">
                {isEn ? "Level 2" : "Tầng 2"}
              </span>
            </div>
            <CareerCustomSelect
              id="domain-select"
              label={isEn ? "Career Domain" : "Nhóm Nghề nghiệp"}
              disabled={!isProfileReady || domains.length === 0}
              value={selectedState.domainId || ""}
              placeholder={
                isProfileReady
                  ? isEn
                    ? "Select a Career Domain..."
                    : "Chọn nhóm nghề nghiệp..."
                  : isEn
                    ? "Requires analyzed transcript"
                    : "Cần phân tích bảng điểm hợp lệ"
              }
              onChange={(domainId) => onSelectDomain(domainId)}
              options={domains.map((domain) => ({
                value: domain.domain_id,
                label:
                  !isEn && domain.vietnamese_name ? domain.vietnamese_name : domain.name,
              }))}
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="occupation-select" className="text-xs font-bold text-foreground">
                {isEn ? "Occupation" : "Nghề nghiệp cụ thể"}
              </label>
              <span className="text-[10px] text-muted-foreground">
                {isEn ? "Level 3" : "Tầng 3"}
              </span>
            </div>
            <CareerCustomSelect
              id="occupation-select"
              label={isEn ? "Occupation" : "Nghề nghiệp cụ thể"}
              disabled={
                !isProfileReady ||
                !activeDomain ||
                activeDomain.potential_occupations.length === 0
              }
              value={selectedState.occupationId || ""}
              placeholder={
                isEn ? "Select an Occupation..." : "Chọn nghề nghiệp cụ thể..."
              }
              onChange={(occId) => onSelectOccupation(occId || null)}
              options={(activeDomain?.potential_occupations || []).map((occ) => ({
                value: occ.occupation_id,
                label: !isEn && occ.vietnamese_name ? occ.vietnamese_name : occ.name,
              }))}
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="specialization-select" className="text-xs font-bold text-foreground">
                {isEn ? "Specialization" : "Chuyên môn sâu"}
              </label>
              <span className="text-[10px] text-muted-foreground">
                {isEn ? "Level 4" : "Tầng 4"}
              </span>
            </div>
            <CareerCustomSelect
              id="specialization-select"
              label={isEn ? "Specialization" : "Chuyên môn sâu"}
              disabled={
                !isProfileReady ||
                !activeOccupation ||
                activeOccupation.potential_specializations.length === 0
              }
              value={selectedState.specializationId || ""}
              placeholder={isEn ? "Select a Specialization..." : "Chọn chuyên môn sâu..."}
              onChange={(specId) => onSelectSpecialization(specId || null)}
              options={(activeOccupation?.potential_specializations || []).map((spec) => ({
                value: spec.specialization_id,
                label: !isEn && spec.vietnamese_name ? spec.vietnamese_name : spec.name,
              }))}
            />
          </div>
        </div>

        {/* Optional Handoff to Dong Dong AI Chat with Full Context */}
        {isProfileReady && (
          <button
            type="button"
            onClick={handleAskDongDongAI}
            className="w-full flex min-h-10 items-center justify-center gap-2 rounded-xl border border-brand/30 bg-brand-soft/60 px-3 py-2 text-xs font-semibold text-brand-text hover:bg-brand-soft transition-colors cursor-pointer"
          >
            <MessageSquare className="size-3.5 shrink-0" />
            <span>
              {isEn ? "Discuss this roadmap in Chat" : "Hỏi Đông Đông AI về lộ trình này"}
            </span>
          </button>
        )}
      </div>
    </>
  );

  if (!isDesktop) {
    return (
      <>
        {!isOpen && (
          <button
            type="button"
            data-testid="career-panel-toggle-btn"
            onClick={onToggleOpen}
            aria-label={isEn ? "Open career controls" : "Mở bảng điều khiển nghề nghiệp"}
            className="absolute top-3 right-3 sm:top-4 sm:right-4 z-10 flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-2xl border border-border bg-surface/95 px-2.5 sm:px-3.5 text-xs font-semibold text-foreground shadow-sm backdrop-blur-md hover:bg-hover transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="size-4 text-brand-text shrink-0" />
            <span className="hidden sm:inline">{isEn ? "Controls" : "Điều khiển"}</span>
          </button>
        )}

        {isOpen && (
          <>
            <div
              data-testid="career-panel-backdrop"
              onClick={handleCloseDrawer}
              aria-hidden="true"
              className="absolute inset-0 z-20 bg-black/45 backdrop-blur-[1px] transition-opacity"
            />
            <aside
              role="dialog"
              aria-modal="true"
              aria-label={isEn ? "AI Career Orientation" : "Định Hướng Nghề Nghiệp"}
              className="absolute inset-y-0 right-0 z-20 flex h-full w-[min(21rem,calc(100vw-2rem))] max-w-full flex-col border-l border-border bg-card shadow-2xl select-none"
            >
              {panelBody}
            </aside>
          </>
        )}
      </>
    );
  }

  return (
    <div className="relative flex h-full shrink-0 select-none">
      {!isOpen && (
        <button
          type="button"
          data-testid="career-panel-toggle-btn"
          onClick={onToggleOpen}
          aria-label={isEn ? "Open career controls" : "Mở bảng điều khiển nghề nghiệp"}
          className="absolute -left-10 top-4 z-10 flex size-9 items-center justify-center rounded-l-xl border-y border-l border-border bg-surface text-fg-secondary shadow-sm hover:bg-hover hover:text-foreground transition-all cursor-pointer"
        >
          <ChevronLeft className="size-4" />
        </button>
      )}
      <aside
        className={`h-full border-l border-border bg-card transition-all duration-300 ease-in-out flex flex-col ${
          isOpen ? "w-80 opacity-100" : "w-0 opacity-0 overflow-hidden border-none"
        }`}
      >
        {panelBody}
      </aside>
    </div>
  );
}
