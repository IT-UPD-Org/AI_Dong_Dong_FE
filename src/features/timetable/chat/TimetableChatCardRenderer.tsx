import { Component, type ErrorInfo, type ReactNode } from "react";
import type { TimetableEntry } from "../types/timetable.types";
import type { TimetableChatBlock } from "../types/timetable-chat.types";
import { parseTimetableChatBlock, useTimetableChat } from "./TimetableChatProvider";
import { TimetableChangeCard } from "./TimetableChangeCard";
import { TimetableDailyScheduleCard } from "./TimetableDailyScheduleCard";
import { TimetableExamCard } from "./TimetableExamCard";
import { TimetableLecturerCard } from "./TimetableLecturerCard";
import { TimetableRoomAvailabilityCard } from "./TimetableRoomAvailabilityCard";
import { TimetableSessionCard } from "./TimetableSessionCard";
import { TimetableWeeklyScheduleCard } from "./TimetableWeeklyScheduleCard";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/**
 * Local ErrorBoundary so an unexpected malformed payload can NEVER crash the Chat conversation.
 */
class TimetableCardErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Gracefully suppress malformed structured block render crashes in Chat UI.
  }

  render() {
    if (this.state.hasError) {
      return null;
    }
    return this.props.children;
  }
}

interface SingleCardProps {
  block: TimetableChatBlock;
  onSelectEntry?: (entry: TimetableEntry) => void;
}

function RenderParsedBlock({ block, onSelectEntry }: SingleCardProps) {
  switch (block.type) {
    case "timetable_daily":
      return (
        <TimetableDailyScheduleCard
          data={block.data}
          trust={block.trust}
          sources={block.sources}
          onSelectEntry={onSelectEntry}
        />
      );
    case "timetable_weekly":
      return (
        <TimetableWeeklyScheduleCard
          data={block.data}
          trust={block.trust}
          sources={block.sources}
          onSelectEntry={onSelectEntry}
        />
      );
    case "timetable_exam":
      return (
        <TimetableExamCard
          data={block.data}
          trust={block.trust}
          sources={block.sources}
          onSelectEntry={onSelectEntry}
        />
      );
    case "timetable_room_availability":
      return (
        <TimetableRoomAvailabilityCard
          data={block.data}
          trust={block.trust}
          sources={block.sources}
        />
      );
    case "timetable_changes":
      return (
        <TimetableChangeCard
          data={block.data}
          trust={block.trust}
          sources={block.sources}
        />
      );
    case "timetable_lecturer":
      return (
        <TimetableLecturerCard
          data={block.data}
          trust={block.trust}
          sources={block.sources}
          onSelectEntry={onSelectEntry}
        />
      );
    case "timetable_session":
      return (
        <TimetableSessionCard
          session={block.data.entry}
          showDate
          showLecturer={block.data.show_lecturer_details !== false}
          variant="standalone"
          trust={block.data.trust ?? block.trust}
          sources={block.sources}
          onSelectEntry={onSelectEntry}
        />
      );
  }
}

interface TimetableChatCardRendererProps {
  /** Raw `ui_block` object from SSE / API response (validated safely before rendering). */
  block: unknown;
  onSelectEntry?: (entry: TimetableEntry) => void;
}

/**
 * Validates and renders any structured `timetable_*` Chat UI block.
 * Gracefully returns `null` for malformed or unsupported blocks without crashing Chat.
 */
export function TimetableChatCardRenderer({
  block,
  onSelectEntry,
}: TimetableChatCardRendererProps) {
  const ctx = useTimetableChat();
  const parsed = parseTimetableChatBlock(block);
  if (!parsed) return null;

  return (
    <TimetableCardErrorBoundary>
      <RenderParsedBlock
        block={parsed}
        onSelectEntry={onSelectEntry ?? ctx.onSelectEntry}
      />
    </TimetableCardErrorBoundary>
  );
}
