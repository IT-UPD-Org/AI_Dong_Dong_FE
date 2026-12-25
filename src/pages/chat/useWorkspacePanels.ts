import { useCallback, useState } from "react";
import { type PreviewFile } from "../../lib/filePreviewUtils";
import { useOptionalWorkspaceLayout, type RightPanelType } from "../../contexts/WorkspaceLayoutContext";
import type { TimetableEntry } from "../../features/timetable/types/timetable.types";

/**
 * Right-hand workspace panels of the chat page: file preview and timetable context,
 * plus the selected timetable entry detail. Uses the shared workspace layout when
 * available and falls back to local state when the page is rendered standalone.
 */
export function useWorkspacePanels() {
  // Shared Three-Panel Workspace coordination (graceful local fallback when tested standalone)
  const workspaceLayout = useOptionalWorkspaceLayout();
  const [localRightPanel, setLocalRightPanel] = useState<RightPanelType>("none");
  const [localPreviewFile, setLocalPreviewFile] = useState<PreviewFile | null>(null);
  const [localPreviewExpanded, setLocalPreviewExpanded] = useState(false);
  const [selectedTimetableEntry, setSelectedTimetableEntry] =
    useState<TimetableEntry | null>(null);

  const rightPanel: RightPanelType = workspaceLayout
    ? workspaceLayout.rightPanel
    : localRightPanel;
  const previewFile: PreviewFile | null = workspaceLayout
    ? workspaceLayout.previewFile
    : localPreviewFile;
  const isPreviewExpanded = workspaceLayout
    ? workspaceLayout.isFilePreviewExpanded
    : localPreviewExpanded;

  const openFilePreview = useCallback(
    (file: PreviewFile) => {
      if (workspaceLayout) {
        workspaceLayout.openFilePreview(file);
      } else {
        setLocalPreviewFile(file);
        setLocalRightPanel("file-preview");
      }
    },
    [workspaceLayout],
  );

  const closeFilePreview = useCallback(() => {
    if (workspaceLayout) {
      workspaceLayout.closeFilePreview();
    } else {
      setLocalPreviewFile(null);
      setLocalPreviewExpanded(false);
      setLocalRightPanel((prev) => (prev === "file-preview" ? "none" : prev));
    }
  }, [workspaceLayout]);

  const toggleFilePreviewExpanded = useCallback(() => {
    if (workspaceLayout) {
      workspaceLayout.setFilePreviewExpanded(!workspaceLayout.isFilePreviewExpanded);
    } else {
      setLocalPreviewExpanded((v) => !v);
    }
  }, [workspaceLayout]);

  const closeTimetableContext = useCallback(() => {
    if (workspaceLayout) {
      workspaceLayout.setRightPanel("none");
    } else {
      setLocalRightPanel((prev) => (prev === "timetable" ? "none" : prev));
    }
  }, [workspaceLayout]);

  const handleToggleTimetablePanel = useCallback(() => {
    if (rightPanel === "timetable") {
      closeTimetableContext();
      return;
    }
    if (workspaceLayout) {
      workspaceLayout.setRightPanel("timetable");
    } else {
      setLocalRightPanel("timetable");
    }
  }, [rightPanel, closeTimetableContext, workspaceLayout]);

  const stableSelectTimetableEntry = useCallback((entry: TimetableEntry) => {
    setSelectedTimetableEntry(entry);
  }, []);

  return {
    workspaceLayout,
    rightPanel,
    previewFile,
    isPreviewExpanded,
    selectedTimetableEntry,
    setSelectedTimetableEntry,
    openFilePreview,
    closeFilePreview,
    toggleFilePreviewExpanded,
    closeTimetableContext,
    handleToggleTimetablePanel,
    stableSelectTimetableEntry,
  };
}
