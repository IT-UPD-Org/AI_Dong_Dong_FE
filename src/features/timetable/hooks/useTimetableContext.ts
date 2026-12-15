import { useCallback } from "react";
import { useOptionalWorkspaceLayout } from "../../../contexts/WorkspaceLayoutContext";
import type { ChatTimetableContextData } from "../types/timetable-chat.types";

/**
 * Coordinates the minimalist Chat Context Panel state with WorkspaceLayoutContext.
 */
export function useTimetableContext() {
  const workspace = useOptionalWorkspaceLayout();

  const openContextPayload = useCallback(
    (payload: ChatTimetableContextData) => {
      workspace?.openTimetableContext(payload);
    },
    [workspace],
  );

  return {
    timetableContext: workspace?.timetableContext ?? null,
    isOpen: workspace?.rightPanel === "timetable",
    openContextPayload,
    closeContext: () => workspace?.closeRightPanel(),
  };
}
