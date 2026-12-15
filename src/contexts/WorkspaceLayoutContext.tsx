import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { PreviewFile } from "../lib/filePreviewUtils";
import type { ChatTimetableContextData } from "../features/timetable/types/timetable-chat.types";

export const SIDEBAR_COLLAPSED_STORAGE_KEY = "app_sidebar_collapsed";
export const RIGHT_PANEL_PREF_STORAGE_KEY = "uai_chat_right_panel_open";

export type RightPanelType = "none" | "timetable" | "file-preview";

export interface WorkspaceLayoutContextValue {
  isLeftSidebarCollapsed: boolean;
  setLeftSidebarCollapsed: (collapsed: boolean) => void;
  toggleLeftSidebar: () => void;

  rightPanel: RightPanelType;
  setRightPanel: (panel: RightPanelType) => void;
  closeRightPanel: () => void;

  timetableContext: ChatTimetableContextData | null;
  setTimetableContext: (ctx: ChatTimetableContextData | null) => void;
  openTimetableContext: (ctx: ChatTimetableContextData) => void;

  previewFile: PreviewFile | null;
  isFilePreviewExpanded: boolean;
  setFilePreviewExpanded: (expanded: boolean) => void;
  openFilePreview: (file: PreviewFile) => void;
  closeFilePreview: () => void;

  isFullscreenChat: boolean;
  toggleFullscreenChat: () => void;
  resetWorkspaceLayout: () => void;
}

const WorkspaceLayoutContext = createContext<WorkspaceLayoutContextValue | null>(null);

function readSidebarCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function WorkspaceLayoutProvider({ children }: { children: ReactNode }) {
  const [isLeftSidebarCollapsed, setLeftCollapsedState] = useState<boolean>(readSidebarCollapsed);
  const [rightPanel, setRightPanelState] = useState<RightPanelType>("none");
  const [timetableContext, setTimetableContext] = useState<ChatTimetableContextData | null>(null);
  const [previewFile, setPreviewFile] = useState<PreviewFile | null>(null);
  const [isFilePreviewExpanded, setFilePreviewExpanded] = useState(false);

  const setLeftSidebarCollapsed = useCallback((next: boolean) => {
    setLeftCollapsedState(next);
    try {
      localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, next ? "1" : "0");
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleLeftSidebar = useCallback(() => {
    setLeftCollapsedState((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, next ? "1" : "0");
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const setRightPanel = useCallback((panel: RightPanelType) => {
    setRightPanelState(panel);
    if (panel !== "file-preview") {
      setFilePreviewExpanded(false);
    }
    try {
      localStorage.setItem(RIGHT_PANEL_PREF_STORAGE_KEY, panel === "timetable" ? "1" : "0");
    } catch {
      // ignore
    }
  }, []);

  const closeRightPanel = useCallback(() => {
    setRightPanelState("none");
    setPreviewFile(null);
    setFilePreviewExpanded(false);
    try {
      localStorage.setItem(RIGHT_PANEL_PREF_STORAGE_KEY, "0");
    } catch {
      // ignore
    }
  }, []);

  const openTimetableContext = useCallback((ctx: ChatTimetableContextData) => {
    setTimetableContext(ctx);
    setRightPanelState("timetable");
    setFilePreviewExpanded(false);
    try {
      localStorage.setItem(RIGHT_PANEL_PREF_STORAGE_KEY, "1");
    } catch {
      // ignore
    }
  }, []);

  const openFilePreview = useCallback((file: PreviewFile) => {
    setPreviewFile(file);
    setRightPanelState("file-preview");
  }, []);

  const closeFilePreview = useCallback(() => {
    setPreviewFile(null);
    setFilePreviewExpanded(false);
    setRightPanelState((prev) => (prev === "file-preview" ? "none" : prev));
  }, []);

  const isFullscreenChat = isLeftSidebarCollapsed && rightPanel === "none";

  const toggleFullscreenChat = useCallback(() => {
    if (isLeftSidebarCollapsed && rightPanel === "none") {
      setLeftSidebarCollapsed(false);
    } else {
      setLeftSidebarCollapsed(true);
      setRightPanelState("none");
      setFilePreviewExpanded(false);
    }
  }, [isLeftSidebarCollapsed, rightPanel, setLeftSidebarCollapsed]);

  const resetWorkspaceLayout = useCallback(() => {
    setLeftSidebarCollapsed(false);
    setRightPanelState("none");
    setPreviewFile(null);
    setFilePreviewExpanded(false);
    try {
      localStorage.setItem(RIGHT_PANEL_PREF_STORAGE_KEY, "0");
    } catch {
      // ignore
    }
  }, [setLeftSidebarCollapsed]);

  const value = useMemo<WorkspaceLayoutContextValue>(
    () => ({
      isLeftSidebarCollapsed,
      setLeftSidebarCollapsed,
      toggleLeftSidebar,
      rightPanel,
      setRightPanel,
      closeRightPanel,
      timetableContext,
      setTimetableContext,
      openTimetableContext,
      previewFile,
      isFilePreviewExpanded,
      setFilePreviewExpanded,
      openFilePreview,
      closeFilePreview,
      isFullscreenChat,
      toggleFullscreenChat,
      resetWorkspaceLayout,
    }),
    [
      isLeftSidebarCollapsed,
      setLeftSidebarCollapsed,
      toggleLeftSidebar,
      rightPanel,
      setRightPanel,
      closeRightPanel,
      timetableContext,
      openTimetableContext,
      previewFile,
      isFilePreviewExpanded,
      openFilePreview,
      closeFilePreview,
      isFullscreenChat,
      toggleFullscreenChat,
      resetWorkspaceLayout,
    ],
  );

  return (
    <WorkspaceLayoutContext.Provider value={value}>
      {children}
    </WorkspaceLayoutContext.Provider>
  );
}

/** Safe optional hook so components tested outside AppShell never throw. */
export function useOptionalWorkspaceLayout(): WorkspaceLayoutContextValue | null {
  return useContext(WorkspaceLayoutContext);
}
