import { useEffect, useState } from "react";
import { useLanguage } from "../../contexts/LanguageContext";

export function EmptyStatePrompt() {
  const { t } = useLanguage();
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <div className="flex justify-center px-2 pb-2">
      <div
        className={`rounded-full border border-border bg-elevated/90 px-4 py-1.5 text-xs sm:text-sm font-semibold text-foreground shadow-sm backdrop-blur-md transition-all duration-500 ease-out ${
          shown ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0"
        }`}
      >
        <span className="flex items-center gap-2">
          <span className="size-2 rounded-full bg-brand-bright animate-pulse" />
          {t("askAnythingTitle")}
        </span>
      </div>
    </div>
  );
}
