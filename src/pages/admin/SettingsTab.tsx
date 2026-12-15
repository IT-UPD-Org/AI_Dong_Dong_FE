import { useCallback, useEffect, useState } from "react";
import { Loader2, Save } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

import {
  analyticsSettingsApi,
  type AnalyticsModelType,
  type TeacherAnalyticsSettings,
} from "../../api/analyticsSettings.api";
import { adminTabUrl, inputClass, primaryButtonClass, secondaryButtonClass } from "./shared";

const TIER_OPTIONS: { value: AnalyticsModelType; label: string }[] = [
  { value: "instant", label: "Instant (L1)" },
  { value: "standard", label: "Standard (L2)" },
  { value: "detailed", label: "Detailed (L3)" },
];

const FIELDS: { key: keyof TeacherAnalyticsSettings; label: string; hint: string }[] = [
  {
    key: "conversation_model_type",
    label: "Chế độ phân tích hội thoại",
    hint: "Mức model dùng khi phân tích các cuộc hội thoại của sinh viên.",
  },
  {
    key: "narrative_model_type",
    label: "Chế độ viết nhận xét tổng hợp",
    hint: "Mức model dùng khi viết phần nhận xét tổng hợp cho giảng viên.",
  },
];

/** Admin settings: pick the model tier teacher analytics uses for each mode. */
export function SettingsTab() {
  const [saved, setSaved] = useState<TeacherAnalyticsSettings | null>(null);
  const [draft, setDraft] = useState<TeacherAnalyticsSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [saveError, setSaveError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const res = await analyticsSettingsApi.get();
      setSaved(res);
      setDraft(res);
    } catch (err) {
      setLoadError((err as Error).message || "Không thể tải cài đặt.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const dirty =
    !!saved &&
    !!draft &&
    FIELDS.some(({ key }) => saved[key] !== draft[key]);
  const disabled = loading || saving;

  async function handleSave() {
    if (!draft) return;
    setSaving(true);
    setSaveError("");
    try {
      const res = await analyticsSettingsApi.update(draft);
      setSaved(res);
      setDraft(res);
      toast.success("Đã lưu cài đặt phân tích giảng viên.");
    } catch (err) {
      // Keep the draft so the admin does not lose their edits.
      const message = (err as Error).message || "Không thể lưu cài đặt.";
      setSaveError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <section>
        <h2 className="text-lg font-semibold text-foreground">Phân tích giảng viên</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Mỗi chế độ chọn một mức model riêng. Hệ thống dùng chung Models và Providers với người dùng và chỉ dùng
          đúng mức đã chọn, không tự chuyển sang mức khác. Nếu chưa có model nào ở mức đó, phân tích sẽ không chạy.
          Thay đổi áp dụng từ lần chạy phân tích tiếp theo.
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          Cần thêm model cho một mức?{" "}
          <Link to={adminTabUrl("models")} className="font-semibold text-brand-text hover:underline">
            Mở tab Models
          </Link>
        </p>
      </section>

      {loading && !draft ? (
        <div className="flex justify-center py-12">
          <Loader2 className="animate-spin text-brand-text" size={26} />
        </div>
      ) : loadError && !draft ? (
        <div className="space-y-3">
          <p
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/40 p-4 text-sm text-rose-700 dark:text-rose-300"
          >
            {loadError}
          </p>
          <button type="button" className={secondaryButtonClass} onClick={() => void load()}>
            Thử lại
          </button>
        </div>
      ) : (
        draft && (
          <form
            className="space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              void handleSave();
            }}
          >
            {FIELDS.map(({ key, label, hint }) => (
              <div key={key}>
                <label htmlFor={`analytics-${key}`} className="block text-sm font-medium text-foreground">
                  {label}
                </label>
                <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>
                <select
                  id={`analytics-${key}`}
                  value={draft[key]}
                  disabled={disabled}
                  onChange={(e) => setDraft({ ...draft, [key]: e.target.value as AnalyticsModelType })}
                  className={`${inputClass} mt-2 disabled:opacity-50`}
                >
                  {TIER_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            ))}

            {saveError && (
              <p
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/40 p-3 text-sm text-rose-700 dark:text-rose-300"
              >
                {saveError}
              </p>
            )}

            <button type="submit" className={primaryButtonClass} disabled={disabled || !dirty}>
              {saving ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
              Lưu cài đặt
            </button>
          </form>
        )
      )}
    </div>
  );
}
