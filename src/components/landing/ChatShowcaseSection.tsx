import { AiSphereIllustration } from "./AiSphereIllustration";
import { useLandingText } from "./useLandingText";

const captions = [
  "Phản hồi tự nhiên, chuẩn xác nhờ tích hợp các mô hình LLM thế hệ mới.",
  "Thấu hiểu ngữ cảnh linh hoạt, đóng vai trò như một trợ lý riêng 24/7.",
  "Giải đáp tức thì mọi thắc mắc học tập với tốc độ xử lý siêu tốc.",
];

export function ChatShowcaseSection() {
  const text = useLandingText();
  return (
    <div className="upd-chat-showcase">
      <p className="upd-chat-showcase__kicker">{text("01 — Trò Chuyện Thông Minh")}</p>
      <div className="upd-chat-showcase__stage">
        <div className="upd-chat-showcase__center">
          <AiSphereIllustration className="upd-chat-showcase__sphere" />
        </div>
        {captions.map((caption, index) => (
          <p key={text(caption)} className={`upd-chat-showcase__caption upd-chat-showcase__caption--${index + 1}`}>
            {text(caption)}
          </p>
        ))}
      </div>
      <ul className="upd-chat-showcase__captions">
        {captions.map((caption) => <li key={text(caption)}>{text(caption)}</li>)}
      </ul>
    </div>
  );
}
