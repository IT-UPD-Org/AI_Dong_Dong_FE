import { Suspense, useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  ChevronDown,
  LogOut,
  Menu,
  MessageCircle,
  UserRound,
  X,
} from "lucide-react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useLanguage } from "../../contexts/LanguageContext";
import { ThemeToggle, LanguageToggle } from "../theme/ThemeToggle";
import { BrandLogo } from "../brand/BrandLogo";
import "../landing/Landing.css";
import { useLandingText } from "../landing/useLandingText";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";

export function PublicLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const { t } = useLanguage();
  const text = useLandingText();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const menuTriggerRef = useRef<HTMLButtonElement>(null);
  const accountName = user?.display_name || user?.email || "Tài khoản";
  const isChatRoute =
    location.pathname === "/chat" ||
    location.pathname.startsWith("/chat/") ||
    location.pathname.startsWith("/c/");

  // Close mobile menu when navigating to another page.
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  // Close mobile menu on Escape and return focus to trigger.
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setMobileMenuOpen(false);
        menuTriggerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileMenuOpen]);

  useEffect(() => {
    const closeOnDesktop = () => {
      if (window.innerWidth >= 1024) setMobileMenuOpen(false);
    };
    window.addEventListener("resize", closeOnDesktop);
    return () => window.removeEventListener("resize", closeOnDesktop);
  }, []);

  const handleLogout = async () => {
    setMobileMenuOpen(false);
    await logout();
    navigate("/login", { replace: true });
  };

  const navLinks = [
    { to: "/", label: t("home") },
    { to: "/development", label: t("navVisionary") },
    { to: "/map", label: t("navMap") },
    { to: "/donate", label: t("donate") },
  ];

  const handleNavClick = () => {
    setMobileMenuOpen(false);
  };

  return (
    <>
      <header
        className={`upd-public-header safe-top ${mobileMenuOpen ? "z-40" : "z-30"}`}
      >
        <div className="upd-public-header__row">
          <Link to="/" className="upd-public-header__brand" aria-label={text("UAI — Trang chủ")}>
            <BrandLogo className="upd-public-header__full-logo" />
            <img className="upd-public-header__mark" src="/assets/brand/upd-mark-3d.png" width={32} height={32} alt="" />
            <span className="upd-public-header__name">UAI</span>
          </Link>

          {/* Desktop Navigation */}
          <nav aria-label={text("Điều hướng chính")} className="upd-public-header__nav">
            {navLinks.map((link) => {
              const isActive =
                link.to === "/development"
                  ? location.pathname === "/development" || location.pathname === "/visionary"
                  : location.pathname === link.to;
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  onClick={handleNavClick}
                  aria-current={isActive ? "page" : undefined}
                  className={`whitespace-nowrap transition-colors hover:text-brand-text ${
                    isActive ? "font-semibold text-brand-text" : ""
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          {/* Action Button & Mobile Menu Toggle */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <span className="hidden sm:flex">
              <LanguageToggle placement="bottom" align="right" />
            </span>
            <ThemeToggle />
            {!isLoading && isAuthenticated && !isChatRoute && (
              <Link
                to="/chat"
                title={t("enterChat")}
                aria-label={t("enterChat")}
                className="flex size-9 sm:size-10 shrink-0 items-center justify-center rounded-lg text-fg-secondary transition-colors hover:bg-hover hover:text-foreground"
              >
                <MessageCircle size={18} />
              </Link>
            )}

            {!isLoading && isAuthenticated ? (
              <DropdownMenu>
                <DropdownMenuTrigger
                  aria-label={`Tài khoản ${accountName}`}
                  className="flex min-h-10 max-w-[10.5rem] sm:max-w-[16rem] items-center gap-1.5 sm:gap-2 rounded-full bg-brand py-1.5 pl-1.5 pr-2 min-[400px]:pr-2.5 sm:pr-4 text-xs sm:text-sm font-semibold text-brand-foreground outline-none transition-all hover:bg-brand-hover hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 data-popup-open:bg-brand-hover cursor-pointer"
                >
                  <span
                    aria-hidden="true"
                    className="flex size-6 sm:size-7 shrink-0 items-center justify-center rounded-full bg-brand-hover text-brand-foreground text-[11px] font-bold"
                  >
                    {accountName.charAt(0).toUpperCase()}
                  </span>
                  <span className="hidden min-[400px]:inline truncate">{accountName}</span>
                  <ChevronDown size={14} aria-hidden="true" className="shrink-0 opacity-80" />
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  sideOffset={8}
                  className="z-50 w-56 rounded-xl p-1.5"
                >
                  <div className="px-2 pb-2 pt-1.5">
                    <p className="truncate text-sm font-semibold text-foreground">{accountName}</p>
                    {user?.display_name && user.email && (
                      <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                    )}
                  </div>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem render={<Link to="/profile" />} className="gap-2.5 rounded-lg px-2 py-2 text-sm">
                    <UserRound size={15} />
                    {t("profile")}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={handleLogout}
                    className="gap-2.5 rounded-lg px-2 py-2 text-sm"
                  >
                    <LogOut size={15} />
                    {t("logout")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Link
                to="/login"
                className="flex min-h-10 shrink-0 items-center justify-center whitespace-nowrap rounded-full bg-brand px-3 py-2 sm:px-5 sm:py-2 text-xs sm:text-sm font-semibold text-brand-foreground shadow-sm transition-all hover:bg-foreground hover:text-background hover:shadow-md"
              >
                <span>{t("login")}</span>
                <ArrowUpRight className="ml-1 inline shrink-0" size={14} />
              </Link>
            )}

            {/* Mobile menu button (>= 44x44px touch target) */}
            <button
              ref={menuTriggerRef}
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? t("closeMenu") : t("openMenu")}
              aria-expanded={mobileMenuOpen}
              aria-controls="public-mobile-nav"
              className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-border text-fg-secondary transition-colors hover:bg-hover lg:hidden cursor-pointer"
            >
              {mobileMenuOpen ? <X size={19} /> : <Menu size={19} />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Dropdown */}
        {mobileMenuOpen && (
          <nav
            id="public-mobile-nav"
            aria-label={text("Điều hướng di động")}
            className="border-t border-border-subtle py-3 lg:hidden animate-in slide-in-from-top-2 duration-200 bg-surface/95 -mx-3 px-3 sm:-mx-6 sm:px-6 shadow-lg"
          >
            <div className="flex flex-col gap-1">
              {navLinks.map((link) => {
                const isActive =
                  link.to === "/development"
                    ? location.pathname === "/development" || location.pathname === "/visionary"
                    : location.pathname === link.to;
                return (
                  <Link
                    key={link.to}
                    to={link.to}
                    aria-current={isActive ? "page" : undefined}
                    onClick={handleNavClick}
                    className={`flex min-h-11 items-center rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                      isActive
                        ? "bg-brand-soft font-semibold text-brand-text"
                        : "text-fg-secondary hover:bg-hover hover:text-foreground"
                    }`}
                  >
                    {link.label}
                  </Link>
                );
              })}

              {/* Preferences row in mobile nav; LanguageToggle opens downward and right-aligned */}
              <div className="mt-1 flex items-center justify-between border-t border-border-subtle px-3 pt-2.5 sm:hidden">
                <span className="text-xs text-muted-foreground font-mono uppercase">
                  {t("preferences")}
                </span>
                <div className="flex items-center gap-1">
                  <LanguageToggle placement="bottom" align="right" />
                </div>
              </div>
            </div>
          </nav>
        )}
      </header>

      {/* Dimmed backdrop when public mobile menu is open */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-overlay/70 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      <Suspense fallback={null}>
        <Outlet />
      </Suspense>
    </>
  );
}
