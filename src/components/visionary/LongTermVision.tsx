import {
  ArrowDownUp,
  Building2,
  Cpu,
  Database,
  GraduationCap,
  Microscope,
  ShieldCheck,
  Users,
} from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";
import {
  ECOSYSTEM_ACTORS,
  ECOSYSTEM_SERVICES,
  pickText,
} from "../../data/visionaryData";

const ACTOR_ICONS = [GraduationCap, Users, Microscope, Building2];
const SERVICE_ICONS = [Database, Cpu, ShieldCheck];

export function LongTermVision() {
  const { language } = useLanguage();

  return (
    <section
      aria-labelledby="long-term-vision-title"
      className="rounded-2xl border border-border bg-card p-6 sm:p-8 lg:p-10"
    >
      <div className="mx-auto max-w-4xl text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-text">
          {language === "en"
            ? "04 · The Long-Term Vision"
            : "04 · Tầm nhìn dài hạn"}
        </p>
        <h2
          id="long-term-vision-title"
          className="mt-2 font-display text-3xl font-normal leading-tight text-foreground sm:text-4xl lg:text-[42px]"
        >
          ONE UNIVERSITY. ONE INTELLIGENT AI ECOSYSTEM.
        </h2>
        <p className="mx-auto mt-3 max-w-2xl text-sm leading-7 text-fg-secondary sm:text-[15px]">
          {language === "en"
            ? "UAI aims to become an intelligent layer connecting university knowledge, academic activities, administrative workflows and digital services through a coordinated AI ecosystem."
            : "UAI hướng tới trở thành lớp trí tuệ trung tâm kết nối tri thức đại học, hoạt động học thuật, quy trình hành chính và các dịch vụ số thông qua một hệ sinh thái AI được điều phối chặt chẽ."}
        </p>
      </div>

      {/* Architectural Ecosystem Layer Diagram */}
      <div className="mx-auto mt-8 max-w-5xl space-y-4">
        {/* Tier 1: University Community */}
        <div>
          <p className="mb-2.5 text-center text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            {language === "en"
              ? "University Community"
              : "Cộng đồng Đại học Phương Đông"}
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {ECOSYSTEM_ACTORS.map((actor, index) => {
              const Icon = ACTOR_ICONS[index] ?? Users;
              return (
                <div
                  key={actor.id}
                  className="rounded-xl border border-border bg-background/80 p-4"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-text">
                      <Icon size={16} aria-hidden="true" />
                    </div>
                    <h3 className="text-sm font-semibold text-foreground">
                      {pickText(actor.label, language)}
                    </h3>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                    {pickText(actor.role, language)}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Connector */}
        <div
          aria-hidden="true"
          className="flex items-center justify-center py-0.5 text-brand-text"
        >
          <ArrowDownUp size={16} />
        </div>

        {/* Tier 2: UAI Intelligence Layer */}
        <div className="rounded-2xl border border-footer-border bg-footer px-6 py-5 text-center text-footer-foreground">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-footer-brand">
            UAI INTELLIGENCE LAYER
          </p>
          <p className="mt-1 font-display text-xl font-normal sm:text-2xl">
            {language === "en"
              ? "Intelligence · Governed Knowledge · Workflows · Supervised Agents"
              : "Trí tuệ tạo sinh · Tri thức chuẩn hóa · Quy trình · Tác tử có giám sát"}
          </p>
          <p className="mt-1.5 text-xs text-footer-muted">
            {language === "en"
              ? "Permission-aware orchestration with human-in-the-loop approval and audit trails"
              : "Điều phối theo phân quyền, có phê duyệt của con người và nhật ký kiểm toán minh bạch"}
          </p>
        </div>

        {/* Connector */}
        <div
          aria-hidden="true"
          className="flex items-center justify-center py-0.5 text-brand-text"
        >
          <ArrowDownUp size={16} />
        </div>

        {/* Tier 3: Digital University Services */}
        <div>
          <p className="mb-2.5 text-center text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            {language === "en"
              ? "Digital University Services (Strategic Future Integrations)"
              : "Dịch vụ số Đại học (Định hướng tích hợp tương lai)"}
          </p>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {ECOSYSTEM_SERVICES.map((service, index) => {
              const Icon = SERVICE_ICONS[index] ?? Database;
              return (
                <div
                  key={service.id}
                  className="rounded-xl border border-dashed border-border bg-surface/40 p-4"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-fg-secondary">
                      <Icon size={16} aria-hidden="true" />
                    </div>
                    <h3 className="text-sm font-semibold text-foreground">
                      {pickText(service.label, language)}
                    </h3>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                    {pickText(service.role, language)}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Explicit Transparency Disclaimer */}
      <p className="mx-auto mt-6 max-w-3xl border-t border-border-subtle pt-4 text-center text-xs leading-relaxed text-muted-foreground">
        {language === "en"
          ? "Note: The ecosystem architecture above outlines UAI's long-term strategic vision. Cross-system integrations and multi-agent orchestration are future milestones and are not currently active."
          : "Lưu ý: Kiến trúc hệ sinh thái trên thể hiện tầm nhìn chiến lược dài hạn của UAI. Các tích hợp liên hệ thống và điều phối đa tác tử thuộc lộ trình tương lai, chưa được triển khai ở thời điểm hiện tại."}
      </p>
    </section>
  );
}
