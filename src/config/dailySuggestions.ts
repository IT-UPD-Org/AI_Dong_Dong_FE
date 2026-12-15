export interface DailySuggestionItem {
  id: string;
  /** Short scenario copy shown directly on the "Gợi ý hôm nay" card. */
  description: string;
  /** Ready-to-use prompt inserted into the chat composer when clicked. */
  prompt: string;
}

/**
 * Curated daily learning & university support scenarios for UAI.
 * Deterministic selection picks one item per local calendar day.
 */
export const DAILY_SUGGESTIONS: readonly DailySuggestionItem[] = [
  {
    id: "semester-courses",
    description: "Bạn muốn tìm hiểu các môn học trong học kỳ này?",
    prompt: "Hãy giúp tôi tìm hiểu danh sách môn học, đề cương và các lưu ý quan trọng trong học kỳ này.",
  },
  {
    id: "academic-office-form",
    description: "Bạn cần hỗ trợ viết đơn gửi Phòng Đào tạo?",
    prompt: "Hãy hướng dẫn tôi cách trình bày và soạn mẫu đơn chuẩn gửi Phòng Đào tạo.",
  },
  {
    id: "transcript-analysis",
    description: "Bạn muốn phân tích bảng điểm của mình?",
    prompt: "Hãy hướng dẫn tôi cách đọc bảng điểm, tính điểm tích lũy GPA và lập kế hoạch cải thiện kết quả học tập.",
  },
  {
    id: "coding-assignment",
    description: "Bạn đang cần hỗ trợ một bài tập lập trình?",
    prompt: "Tôi đang cần hỗ trợ phân tích đề bài và gỡ lỗi cho một bài tập lập trình. Hãy hướng dẫn từng bước giúp tôi.",
  },
  {
    id: "course-textbook",
    description: "Bạn muốn tìm giáo trình cho môn học?",
    prompt: "Hãy giúp tôi tìm giáo trình, tài liệu tham khảo và đề cương phù hợp cho môn học tôi đang theo học.",
  },
  {
    id: "exam-study-plan",
    description: "Bạn cần lên kế hoạch ôn thi?",
    prompt: "Hãy giúp tôi xây dựng lịch ôn thi hiệu quả theo từng ngày và phương pháp hệ thống kiến thức trước kỳ thi.",
  },
  {
    id: "internship-prep",
    description: "Bạn đang chuẩn bị hồ sơ thực tập hoặc kiến tập?",
    prompt: "Hãy hướng dẫn tôi các mốc thời gian, thủ tục và hồ sơ cần chuẩn bị cho đợt thực tập / kiến tập của nhà trường.",
  },
  {
    id: "scientific-research",
    description: "Bạn muốn tìm ý tưởng cho đề tài nghiên cứu khoa học?",
    prompt: "Hãy gợi ý quy trình chọn đề tài, đặt câu hỏi nghiên cứu và cấu trúc đề cương nghiên cứu khoa học sinh viên.",
  },
];

/**
 * Formats a Date into local YYYY-MM-DD so daily rotation follows the user's
 * local calendar day cleanly without UTC drift.
 */
export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Deterministic string hash (FNV-1a 32-bit) for stable daily suggestion selection.
 */
function hashDateKey(dateKey: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < dateKey.length; i += 1) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Returns the exact same suggestion across all renders/routes during a calendar day,
 * and rotates automatically on the next calendar day.
 */
export function getDailySuggestion(
  date: Date = new Date(),
  suggestions: readonly DailySuggestionItem[] = DAILY_SUGGESTIONS,
): DailySuggestionItem {
  if (suggestions.length === 0) {
    return {
      id: "fallback",
      description: "Khám phá các chủ đề học tập và thủ tục sinh viên cùng UAI.",
      prompt: "Hãy gợi ý cho tôi những việc bạn có thể hỗ trợ trong học tập tại trường.",
    };
  }
  const dateKey = getLocalDateKey(date);
  const index = hashDateKey(dateKey) % suggestions.length;
  return suggestions[index];
}
