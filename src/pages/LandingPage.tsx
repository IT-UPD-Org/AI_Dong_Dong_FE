import { useEffect } from "react";
import { ArrowUpRight, BookOpen, Compass, FileText, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { ProductDemoVideo } from "../components/landing/ProductDemoVideo";
import { HeroIntro } from "../components/landing/HeroIntro";
import { ChatShowcaseSection } from "../components/landing/ChatShowcaseSection";
import { KnowledgeRepositoryIllustration } from "../components/landing/KnowledgeRepositoryIllustration";
import { LandingFooter } from "../components/layout/LandingFooter";
import { useLandingText } from "../components/landing/useLandingText";
import { runOneTimeLandingInit } from "../lib/appInit";
import "../components/landing/Landing.css";

const administrationFeatures = [
  { title: "Kho biểu mẫu", description: "Cung cấp đầy đủ các giấy tờ, đơn từ hành chính chuẩn form." },
  { title: "Tra cứu nhanh", description: "Tra cứu điểm thi, học phí, lịch trình lớp học và thông tin môn học." },
  { title: "Cẩm nang UPD", description: "Hướng dẫn quy trình xin cấp phép/xác nhận, sơ đồ di chuyển, vị trí phòng học/khoa/phòng ban và cập nhật lịch các sự kiện thường niên." },
];

export function LandingPage() {
  const text = useLandingText();

  // Perform idempotent one-time Landing Page initialization (sessionStorage guarded, zero repeat reload).
  useEffect(() => {
    runOneTimeLandingInit();
  }, []);

  // Smooth hash scrolling without page reload.
  useEffect(() => {
    if (window.location.hash) {
      const id = window.location.hash.slice(1);
      const el = document.getElementById(id);
      if (el) {
        const frame = window.requestAnimationFrame(() => {
          el.scrollIntoView({
            behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
              ? "auto"
              : "smooth",
          });
        });
        return () => window.cancelAnimationFrame(frame);
      }
    }
  }, []);

  return (
    <main className="upd-landing">
      <HeroIntro />
      <ProductDemoVideo />
      <section className="upd-features" aria-label={text("Khả năng của UAI")}>
        <p className="upd-landing-kicker">{text("UAI-01 · UAI sẽ làm được những gì")}</p>
        <div className="upd-features__list">
          <section id="ai-assistant" className="upd-feature upd-below-fold" aria-labelledby="upd-assistant-title">
            <div className="upd-feature__heading">
              <Sparkles size={24} aria-hidden="true" />
              <h2 id="upd-assistant-title">{text("1. Trợ lý Trò chuyện & Tạo nội dung")}<span> (Generative AI)</span></h2>
            </div>
            <ChatShowcaseSection />
          </section>
          <section id="knowledge" className="upd-feature upd-below-fold" aria-labelledby="upd-knowledge-title">
            <div className="upd-feature__heading upd-feature__heading--close">
              <BookOpen size={24} aria-hidden="true" />
              <h2 id="upd-knowledge-title">{text("2. Kho Tri Thức Số")}</h2>
            </div>
            <p className="upd-landing-kicker">Digital Knowledge Repository</p>
            <div className="upd-knowledge__illustration">
              <KnowledgeRepositoryIllustration className="h-auto w-full" />
            </div>
            <p className="upd-knowledge__description">
              {text("Kết nối trực tiếp với hệ thống thư viện và giáo trình của nhà trường. Trích xuất chính xác tài liệu, bài giảng và link sách tham khảo chuẩn xác. Gợi ý lộ trình đọc và tự học phù hợp theo từng môn chuyên ngành.")}
            </p>
          </section>
          <section id="administration" className="upd-feature upd-below-fold" aria-labelledby="upd-administration-title">
            <div className="upd-feature__heading">
              <FileText size={24} aria-hidden="true" />
              <h2 id="upd-administration-title">{text("3. Tra cứu & Hỗ trợ Hành chính Nội bộ")}</h2>
            </div>
            <div className="upd-administration__cards">
              {administrationFeatures.map((feature, index) => (
                <article className="upd-administration__card" key={feature.title}>
                  <span className="upd-administration__number">0{index + 1}</span>
                  <h3>{text(feature.title)}</h3>
                  <p>{text(feature.description)}</p>
                </article>
              ))}
            </div>
          </section>
        </div>
      </section>

      {/* Focused CTA entry pointing to the independent /development page */}
      <section
        id="development-cta"
        aria-labelledby="upd-dev-cta-title"
        className="border-t border-border bg-surface/50 px-6 py-14 sm:px-12 sm:py-16"
      >
        <div className="mx-auto flex max-w-[1280px] flex-col items-start justify-between gap-6 rounded-2xl border border-border bg-card p-7 shadow-xs sm:p-10 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-brand/30 bg-brand-soft px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-text">
              <Compass size={12} aria-hidden="true" />
              UAI · {text("Định hướng phát triển")}
            </span>
            <h2
              id="upd-dev-cta-title"
              className="font-display text-3xl font-normal leading-tight text-foreground sm:text-4xl"
            >
              {text("Lộ trình từ Generative AI đến hệ sinh thái đa tác tử thông minh cho Đại học Phương Đông.")}
            </h2>
            <p className="text-sm leading-7 text-fg-secondary">
              {text("Xem chi tiết kiến trúc hệ thống, mô hình 3D tương tác, lộ trình V1.0 → V3.0 và bảng tiến hóa trực tiếp của UAI.")}
            </p>
          </div>

          <Link
            to="/development"
            className="group inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-brand px-6 py-3 text-sm font-semibold text-brand-foreground shadow-sm transition-all hover:bg-brand-hover"
          >
            <span>{text("Khám phá định hướng phát triển UAI")}</span>
            <ArrowUpRight
              size={16}
              aria-hidden="true"
              className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
            />
          </Link>
        </div>
      </section>

      <LandingFooter />
    </main>
  );
}
