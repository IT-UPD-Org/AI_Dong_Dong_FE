import { useEffect, useRef, useState } from "react";
import { useLandingText } from "./useLandingText";

export function ProductDemoVideo() {
  const text = useLandingText();
  const sectionRef = useRef<HTMLElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    if (!("IntersectionObserver" in window)) {
      setIsVisible(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setIsVisible(true);
        observer.disconnect();
      }
    }, { threshold: 0.25 });
    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isVisible || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setTimeout(() => {
      videoRef.current?.play().catch(() => {});
    }, 1400);
    return () => window.clearTimeout(timer);
  }, [isVisible]);

  return (
    <section id="demo" ref={sectionRef} className={`upd-demo${isVisible ? " upd-demo--visible" : ""}`} aria-labelledby="upd-demo-title">
      <div className="upd-demo__inner">
        <div className="upd-demo__heading">
          <p className="upd-landing-kicker">Experience UAI-01</p>
          <h2 id="upd-demo-title">{text("Khám phá UAI")}</h2>
          <p className="upd-demo__description">
            {text("Trải nghiệm cách trí tuệ nhân tạo hỗ trợ học tập, tra cứu thông tin và khai thác kho tri thức số.")}
          </p>
        </div>
        <div className="upd-demo__video">
          <video ref={videoRef} muted loop playsInline preload={isVisible ? "metadata" : "none"} controls disablePictureInPicture aria-label={text("Video giới thiệu UAI")}>
            <source src="/assets/video/present_video.mp4" type="video/mp4" />
          </video>
        </div>
        <p className="upd-demo__caption">UAI-01 · University Artificial Intelligence</p>
      </div>
    </section>
  );
}
