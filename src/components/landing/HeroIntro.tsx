import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useLanguage } from "../../contexts/LanguageContext";
import { useLandingText } from "./useLandingText";

export function HeroIntro() {
  const { isAuthenticated } = useAuth();
  const { t } = useLanguage();
  const text = useLandingText();

  return (
    <section className="upd-hero" aria-labelledby="upd-hero-title">
      <div className="upd-hero__inner">
        <div className="upd-hero__stage">
          <h1 id="upd-hero-title" className="upd-hero__name">UAI</h1>
          <div className="upd-hero__figure">
            <picture>
              <source srcSet="/assets/mascot/dongdong-front.webp" type="image/webp" />
              <img
                className="upd-hero__mascot"
                src="/assets/mascot/dongdong-front.png"
                alt={text("Đông Đông, linh vật của Trường Đại học Phương Đông")}
                width={985}
                height={1400}
                fetchPriority="high"
              />
            </picture>
            <div className="upd-hero__podium" aria-hidden="true" />
          </div>
        </div>
        <div className="upd-hero__foot">
          <div>
            <p className="upd-hero__label">{text("Trợ lý AI của Trường Đại học Phương Đông")}</p>
            <p className="upd-hero__headline">
              {text("Đạt những thành tựu học tập với sự trợ giúp của trí tuệ nhân tạo.")}
            </p>
          </div>
          <div>
            <p className="upd-hero__description">
              {text("UAI (University Artificial Intelligence) là một nền tảng trí tuệ nhân tạo được thiết kế để hỗ trợ sinh viên và giảng viên trong việc tìm kiếm thông tin, giải đáp thắc mắc và nâng cao trải nghiệm học tập tại Đại học Phương Đông.")}
            </p>
            <div className="upd-hero__actions">
              <Link to={isAuthenticated ? "/chat" : "/login"} className="upd-landing-button upd-landing-button--primary">
                {isAuthenticated ? t("enterChat") : text("Thử Ngay")}
                <ArrowUpRight size={16} aria-hidden="true" />
              </Link>
              <Link to="/request" className="upd-landing-button upd-landing-button--outline">
                {t("approveAccount")}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
