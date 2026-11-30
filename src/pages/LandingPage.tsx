import { useEffect } from "react";
import { BookOpen, FileText, Sparkles } from "lucide-react";
import { ProductDemoVideo } from "../components/landing/ProductDemoVideo";
import { HeroIntro } from "../components/landing/HeroIntro";
import { ChatShowcaseSection } from "../components/landing/ChatShowcaseSection";
import { KnowledgeRepositoryIllustration } from "../components/landing/KnowledgeRepositoryIllustration";
import { LandingFooter } from "../components/layout/LandingFooter";
import { useLandingText } from "../components/landing/useLandingText";
import "../components/landing/Landing.css";

const administrationFeatures = [
  { title: "Kho biểu mẫu", description: "Cung cấp đầy đủ các giấy tờ, đơn từ hành chính chuẩn form." },
  { title: "Tra cứu nhanh", description: "Tra cứu điểm thi, học phí, lịch trình lớp học và thông tin môn học." },
  { title: "Cẩm nang UPD", description: "Hướng dẫn quy trình xin cấp phép/xác nhận, sơ đồ di chuyển, vị trí phòng học/khoa/phòng ban và cập nhật lịch các sự kiện thường niên." },
];

export function LandingPage() {
  const text = useLandingText();
  useEffect(() => {
    if (window.location.hash) {
      const id = window.location.hash.slice(1);
      const el = document.getElementById(id);
      if (el) {
        const timeout = setTimeout(() => {
          el.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
        }, 150);
        return () => clearTimeout(timeout);
      }
    }
  }, []);

  return (
    <main className="upd-landing">
      <HeroIntro />
      <ProductDemoVideo />
      <section className="upd-features" aria-label={text("Khả năng của UPD AI")}>
        <p className="upd-landing-kicker">{text("UAI-01 · UPD AI sẽ làm được những gì")}</p>
        <div className="upd-features__list">
          <section id="ai-assistant" className="upd-feature" aria-labelledby="upd-assistant-title">
            <div className="upd-feature__heading">
              <Sparkles size={24} aria-hidden="true" />
              <h2 id="upd-assistant-title">{text("1. Trợ lý Trò chuyện & Tạo nội dung")}<span> (Generative AI)</span></h2>
            </div>
            <ChatShowcaseSection />
          </section>
          <section id="knowledge" className="upd-feature" aria-labelledby="upd-knowledge-title">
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
          <section id="administration" className="upd-feature" aria-labelledby="upd-administration-title">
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
      <LandingFooter />
    </main>
  );
}
