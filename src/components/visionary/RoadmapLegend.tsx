import { memo } from "react";
import { useLanguage } from "../../contexts/LanguageContext";

interface RoadmapLegendProps {
  variant?: "default" | "futuristic";
  className?: string;
}

export const RoadmapLegend = memo(function RoadmapLegend({
  variant = "default",
  className = "",
}: RoadmapLegendProps) {
  const { language } = useLanguage();
  const isEn = language === "en";
  const isForcedDark = variant === "futuristic";

  return (
    <div
      role="list"
      aria-label={isEn ? "Roadmap feature status legend" : "Chú giải trạng thái tính năng"}
      className={`inline-flex flex-wrap items-center gap-3.5 text-[11px] font-medium ${
        isForcedDark ? "text-white/80" : "text-[#4E584F] dark:text-[#B5C3B8]"
      } ${className}`}
    >
      <span role="listitem" className="inline-flex items-center gap-1.5">
        <span
          aria-hidden="true"
          className="size-2 rounded-full bg-[#008F5A] shadow-[0_0_6px_rgba(0,143,90,0.45)] dark:bg-[#34D399] dark:shadow-[0_0_8px_rgba(52,211,153,0.55)]"
        />
        <span
          className={
            isForcedDark
              ? "text-[#a7f3d0]"
              : "font-semibold text-[#008F5A] dark:text-[#34D399]"
          }
        >
          {isEn ? "Completed" : "Đã hoàn thành"}
        </span>
      </span>
      <span role="listitem" className="inline-flex items-center gap-1.5">
        <span
          aria-hidden="true"
          className={`size-2 rounded-full border ${
            isForcedDark
              ? "border-white/35 bg-white/15"
              : "border-[#B9C4B4] bg-[#EEF3EA] dark:border-[#3A4A40] dark:bg-[#1C2620]"
          }`}
        />
        <span className={isForcedDark ? "text-white/60" : "text-[#737B73] dark:text-[#9CA89E]"}>
          {isEn ? "Planned" : "Đang hoạch định"}
        </span>
      </span>
    </div>
  );
});
