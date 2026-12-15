import type { QuickActionIntent } from "./timetableTypes";

export interface ResolvedChatIntentAction {
  /**
   * - `"submit"`: immediately sends a new user turn through the existing chat flow.
   * - `"prefill"`: populates the prompt composer so the user can review/edit before sending.
   * - `"noop"`: handled in-modal (e.g. disconnected Personal Grade feature).
   */
  mode: "submit" | "prefill" | "noop";
  prompt: string;
  /**
   * Preserved structured intent payload so when Backend chat API supports
   * structured intent fields later, only this adapter + submit call need wiring.
   */
  intent: QuickActionIntent;
}

/**
 * Dedicated adapter translating structured `QuickActionIntent` values into
 * inputs compatible with the current `ChatPage` conversation & streaming flow
 * without modifying `chat.api.ts`.
 */
export function resolveQuickActionIntent(
  intent: QuickActionIntent,
): ResolvedChatIntentAction {
  switch (intent.type) {
    case "TIMETABLE_QUERY": {
      const campusLabel = intent.campusName?.trim() || intent.campusId;
      const weekPart = intent.week ? ` tuần ${intent.week}` : "";
      switch (intent.subIntent) {
        case "CLASS_SCHEDULE":
          return {
            mode: "prefill",
            prompt: `Tra cứu lịch học${weekPart} tại ${campusLabel} cho lớp `,
            intent,
          };
        case "LECTURER_SCHEDULE":
          return {
            mode: "prefill",
            prompt: `Tra cứu lịch giảng dạy${weekPart} tại ${campusLabel} của giảng viên `,
            intent,
          };
        case "ROOM_AVAILABILITY":
          return {
            mode: "submit",
            prompt: `Kiểm tra danh sách phòng trống tại ${campusLabel} chiều thứ 5 (17/12/2026).`,
            intent,
          };
        case "EXAM_SCHEDULE":
          return {
            mode: "submit",
            prompt: `Lịch thi${weekPart} tại ${campusLabel} như thế nào?`,
            intent,
          };
        case "MAKEUP_CLASSES":
          return {
            mode: "submit",
            prompt: `Tra cứu các lịch học bù${weekPart} tại ${campusLabel}.`,
            intent,
          };
        case "WEEK_OVERVIEW":
        default:
          return {
            mode: "submit",
            prompt: `Tra cứu thời khóa biểu${weekPart} tại ${campusLabel}. Hãy cho biết lịch học mới nhất và hướng dẫn tôi lọc theo môn học hoặc lớp học phần.`,
            intent,
          };
      }
    }

    case "DAILY_SUGGESTION": {
      return {
        mode: "prefill",
        prompt: intent.prompt.trim(),
        intent,
      };
    }

    case "PERSONAL_GRADE_QUERY": {
      return {
        mode: "noop",
        prompt: "",
        intent,
      };
    }
  }
}
