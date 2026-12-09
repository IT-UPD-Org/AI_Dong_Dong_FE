import {
  ArrowDownRight,
  ArrowUpRight,
  ExternalLink,
  Mail,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { contributors } from "../../mocks/data";
import "../landing/Landing.css";
import { useLandingText } from "../landing/useLandingText";

const scrollBehavior = (): ScrollBehavior =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";

interface FooterLink {
  label: string;
  href: string;
  isExternal?: boolean;
}

interface NavGroup {
  title: string;
  links: FooterLink[];
}

const navigation: NavGroup[] = [
  {
    title: "Khám phá",
    links: [
      { label: "Trợ lý AI", href: "#ai-assistant" },
      { label: "Kho tri thức số", href: "#knowledge" },
      { label: "Hỗ trợ hành chính", href: "#administration" },
      { label: "Định hướng phát triển", href: "/development" },
    ],
  },
  {
    title: "Dịch vụ & Cấp phép",
    links: [
      { label: "Cấp phép tài khoản", href: "/request" },
      { label: "Yêu cầu tăng dung lượng", href: "/request?type=storage_increase" },
      { label: "Tăng token", href: "/request?type=token_increase" },
      { label: "Đóng góp phát triển", href: "/donate" },
    ],
  },
  {
    title: "Nhà trường & Cộng đồng",
    links: [
      { label: "Đội ngũ phát triển", href: "/contributors" },
      {
        label: "Đại học Phương Đông",
        href: "https://phuongdong.edu.vn",
        isExternal: true,
      },
      {
        label: "Cổng tuyển sinh UPD",
        href: "https://tuyensinh.phuongdong.edu.vn",
        isExternal: true,
      },
    ],
  },
];

export function LandingFooter() {
  const text = useLandingText();
  const navigate = useNavigate();
  const location = useLocation();

  const handleScrollToTop = () => {
    window.scrollTo({ top: 0, behavior: scrollBehavior() });
  };

  const handleHashLink = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    e.preventDefault();
    const targetId = href.replace(/^#/, "");

    if (location.pathname === "/") {
      const el = document.getElementById(targetId);
      if (el) {
        el.scrollIntoView({ behavior: scrollBehavior() });
        window.history.pushState(null, "", href);
        return;
      }
    }
    navigate(`/${href}`);
  };

  return (
    <footer className="upd-landing-footer relative overflow-hidden border-t border-footer-border bg-footer text-footer-foreground">
      {/* Decorative background glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-32 -top-40 size-[420px] rounded-full bg-brand-bright/10 blur-[120px]"
      />

      <div className="relative mx-auto max-w-[1600px] px-4 sm:px-6 md:px-12">
        {/* Main Banner CTA */}
        <div className="border-b border-footer-border py-12 sm:py-16 md:py-24">
          <div className="grid gap-8 sm:gap-10 md:grid-cols-[1.4fr_0.6fr] md:items-end">
            <div className="min-w-0">
              <div className="mb-5 sm:mb-6 inline-flex max-w-full items-center gap-2 rounded-full border border-brand-bright/20 bg-brand-bright/5 px-3 py-1.5">
                <Sparkles size={13} className="shrink-0 text-footer-brand" />
                <span className="mono truncate text-[10px] uppercase tracking-[.14em] sm:tracking-[.16em] text-footer-brand">
                  University Artificial Intelligence
                </span>
              </div>

              <h2 className="upd-landing-footer__headline">
                {text("Tri thức kết nối.")}
                <br />
                <span className="text-footer-brand">{text("Tương lai rộng mở.")}</span>
              </h2>

              <p className="mt-5 sm:mt-6 max-w-xl text-sm leading-7 text-footer-muted md:text-base">
                {text("UAI (University Artificial Intelligence) — trợ lý trí tuệ nhân tạo đồng hành cùng cộng đồng Đại học Phương Đông trong học tập, nghiên cứu và công việc hằng ngày.")}
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap md:justify-end">
              <Link
                to="/request"
                className="inline-flex min-h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-brand px-6 py-3 text-sm font-semibold text-brand-foreground transition-all hover:bg-brand-hover hover:shadow-lg hover:shadow-brand/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-bright"
              >
                <ShieldCheck size={16} className="shrink-0" />
                <span>{text("Cấp phép tài khoản")}</span>
              </Link>
              <Link
                to="/contributors"
                className="group inline-flex min-h-11 w-full sm:w-auto items-center justify-center gap-3 rounded-full border border-footer-border px-6 py-3 text-sm font-medium text-footer-foreground transition-colors hover:border-footer-brand hover:text-footer-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-bright"
              >
                <span>{text("Đội ngũ phát triển")}</span>
                <ArrowUpRight
                  size={15}
                  className="shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                />
              </Link>
            </div>
          </div>
        </div>

        {/* Footer navigation */}
        <div className="grid grid-cols-1 gap-9 py-10 sm:grid-cols-2 sm:gap-10 sm:py-12 lg:grid-cols-[1.4fr_1fr_1fr_1fr] lg:gap-8">
          {/* Brand & info */}
          <div className="min-w-0">
            <Link
              to="/"
              className="inline-flex items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-bright"
            >
              <img src="/assets/brand/upd-mark-3d.png" alt="" width={44} height={44} className="size-11 shrink-0 object-contain" />

              <div className="min-w-0">
                <p className="upd-landing-footer__brand-name">
                  UAI
                </p>
                <p className="mono mt-0.5 text-[10px] uppercase tracking-[.15em] text-footer-muted">
                  University Artificial Intelligence
                </p>
              </div>
            </Link>

            <p className="mt-4 sm:mt-5 max-w-xs text-xs leading-6 text-footer-muted">
              {text("Một sản phẩm của CLB IT UPD — phục vụ hoạt động đào tạo và nghiên cứu tại Trường Đại học Phương Đông.")}
            </p>

            <p className="upd-landing-footer__university-label">{text("Một sản phẩm của")}</p>
            <a href="https://www.itupd.io.vn" target="_blank" rel="noreferrer noopener" className="upd-landing-footer__club">
              <img
                src="/assets/brand/clb-it-upd-logo.png"
                alt={text("Logo CLB IT UPD")}
                width={48}
                height={48}
                loading="lazy"
                className="size-12 shrink-0 rounded-xl object-cover"
              />
              <div className="min-w-0">
                <p className="upd-landing-footer__club-name">CLB IT UPD</p>
                <p className="text-[11px] leading-4 text-footer-muted">
                  {text("Trường Đại học Phương Đông")}
                </p>
              </div>
            </a>

            <div className="mt-5 sm:mt-6 flex flex-wrap gap-2 text-xs">
              <a
                href="mailto:contact@phuongdong.edu.vn"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-footer-border px-3.5 py-1.5 text-footer-muted transition-colors hover:border-footer-brand hover:text-footer-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-bright"
              >
                <Mail size={12} className="shrink-0" />
                <span>{text("Liên hệ quản trị")}</span>
              </a>
              <Link
                to="/donate"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-footer-border px-3.5 py-1.5 text-footer-muted transition-colors hover:border-footer-brand hover:text-footer-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-bright"
              >
                <span>{text("Ủng hộ dự án")}</span>
                <ArrowUpRight size={11} className="shrink-0" />
              </Link>
            </div>
          </div>

          {/* Links groups */}
          {navigation.map((group) => (
            <div key={group.title} className="min-w-0">
              <p className="mono mb-4 sm:mb-5 text-[10px] uppercase tracking-[.18em] text-footer-muted font-semibold">
                {text(group.title)}
              </p>

              <ul className="space-y-2.5 sm:space-y-3">
                {group.links.map((item) => {
                  const isExternal = item.isExternal;
                  const isHash = item.href.startsWith("#");

                  if (isExternal) {
                    return (
                      <li key={item.href}>
                        <a
                          href={item.href}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="inline-flex min-h-9 items-center gap-1.5 text-sm text-footer-muted transition-colors hover:text-footer-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-bright rounded"
                        >
                          <span>{text(item.label)}</span>
                          <ExternalLink size={12} className="shrink-0 opacity-70" />
                        </a>
                      </li>
                    );
                  }

                  if (isHash) {
                    return (
                      <li key={item.href}>
                        <a
                          href={`/${item.href}`}
                          onClick={(e) => handleHashLink(e, item.href)}
                          className="inline-flex min-h-9 items-center text-sm text-footer-muted transition-colors hover:text-footer-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-bright rounded"
                        >
                          {text(item.label)}
                        </a>
                      </li>
                    );
                  }

                  return (
                    <li key={item.href}>
                      <Link
                        to={item.href}
                        className="inline-flex min-h-9 items-center text-sm text-footer-muted transition-colors hover:text-footer-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-bright rounded"
                      >
                        {text(item.label)}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}

          {/* Contributors summary */}
          <div className="min-w-0">
            <p className="mono mb-4 sm:mb-5 text-[10px] uppercase tracking-[.18em] text-footer-muted font-semibold">
              {text("Cộng đồng")}
            </p>

            <div className="flex flex-wrap items-center gap-y-2">
              <div className="flex -space-x-2.5">
                {contributors.slice(0, 5).map((c) => (
                  <div
                    key={c.id}
                    title={c.name}
                    className="flex size-9 items-center justify-center rounded-full border-2 border-footer text-[10px] font-bold text-[#11130f]"
                    style={{ backgroundColor: c.color }}
                  >
                    {c.initials}
                  </div>
                ))}
              </div>

              <span className="ml-3 text-xs text-footer-muted">
                {contributors.length}+ {text("thành viên")}
              </span>
            </div>

            <Link
              to="/contributors"
              className="group mt-4 sm:mt-5 inline-flex min-h-10 items-center gap-2 text-sm text-footer-muted transition-colors hover:text-footer-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-bright rounded"
            >
              <span>{text("Gặp gỡ đội ngũ phát triển")}</span>
              <ArrowUpRight
                size={14}
                className="shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              />
            </Link>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="flex flex-col gap-3 border-t border-footer-border pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-xs text-footer-muted sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} UAI · CLB IT UPD</p>

          <div className="flex items-center gap-2">
            <span className="size-1.5 shrink-0 rounded-full bg-brand-bright" />
            <span>{text("Phát triển vì cộng đồng sinh viên & giảng viên UPD")}</span>
          </div>

          <button
            type="button"
            onClick={handleScrollToTop}
            className="inline-flex min-h-10 self-start sm:self-auto items-center gap-2 transition-colors hover:text-footer-brand cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-bright rounded text-footer-muted"
          >
            <span>{text("Về đầu trang")}</span>
            <ArrowDownRight size={14} className="shrink-0 rotate-[-135deg]" />
          </button>
        </div>
      </div>
    </footer>
  );
}
