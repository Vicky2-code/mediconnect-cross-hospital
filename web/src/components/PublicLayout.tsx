import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { ArrowUpRight, Menu, Phone, X } from "lucide-react";

import { useAuth } from "../lib/auth";
import { useHealth } from "../lib/useHealth";
import { Logo } from "./Logo";
import { cn } from "./ui";

const NAV = [
  { label: "The network", to: "/#network" },
  { label: "Find a doctor", to: "/doctors" },
  { label: "Book a visit", to: "/book" },
  { label: "Contact", to: "/contact" },
];

export function ServerBanner() {
  const health = useHealth();
  const down = health.isError || (health.data && health.data.status !== "ok");
  if (!down) return null;
  return (
    <div role="status" className="border-b border-amber/20 bg-[#FFF8E8] px-5 py-2.5 text-center text-[12px] text-amber">
      Server unreachable. Check that the API is running — information shown may be out of date.
    </div>
  );
}

export function PublicLayout() {
  const location = useLocation();
  const { user } = useAuth();
  const overlay = location.pathname === "/";
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 28);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname, location.hash]);

  const solid = !overlay || scrolled || menuOpen;

  return (
    <div className="min-h-screen bg-white">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[90] focus:rounded-[3px] focus:bg-navy focus:px-4 focus:py-2 focus:text-[12px] focus:font-bold focus:text-white"
      >
        Skip to content
      </a>

      <div className="bg-navy-deep text-white">
        <div className="wrap flex h-9 items-center justify-between gap-4 text-[10px] font-semibold tracking-[0.04em]">
          <p className="hidden sm:block text-white/90">Emergency care. Every day. Every hour.</p>
          <a href="tel:+914442851199" className="flex items-center gap-2 text-white/90 transition-colors hover:text-white">
            <Phone aria-hidden="true" className="h-3 w-3" />
            Emergency? Call +91 44 4285 1199
          </a>
        </div>
      </div>

      <header
        className={cn(
          "sticky top-0 z-50 border-b transition-colors duration-200",
          solid ? "border-grey-line bg-white" : "border-white/15 bg-transparent",
        )}
      >
        <div className="wrap flex h-[76px] items-center justify-between gap-6">
          <Logo inverse={!solid} />

          <nav aria-label="Primary" className="hidden items-center gap-7 lg:flex">
            {NAV.map((item) =>
              item.to.includes("#") ? (
                <a
                  key={item.to}
                  href={item.to}
                  className={cn(
                    "text-[12px] font-bold tracking-[0.01em] transition-colors duration-150",
                    solid ? "text-navy hover:text-blue" : "text-white/85 hover:text-white",
                  )}
                >
                  {item.label}
                </a>
              ) : (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    cn(
                      "text-[12px] font-bold tracking-[0.01em] transition-colors duration-150",
                      solid ? "text-navy hover:text-blue" : "text-white/85 hover:text-white",
                      isActive && (solid ? "text-blue" : "text-white"),
                    )
                  }
                >
                  {item.label}
                </NavLink>
              ),
            )}
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            {user ? (
              <Link
                to="/app"
                className={cn(
                  "inline-flex h-10 items-center gap-2 rounded-[3px] border px-4 text-[10px] font-bold uppercase tracking-[0.1em] transition-colors duration-150",
                  solid
                    ? "border-navy bg-navy text-white hover:bg-navy-deep"
                    : "border-white bg-white text-navy hover:bg-blue-pale",
                )}
              >
                Open workspace
                <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className={cn(
                    "text-[11px] font-bold uppercase tracking-[0.1em] transition-colors duration-150",
                    solid ? "text-navy hover:text-blue" : "text-white/85 hover:text-white",
                  )}
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className={cn(
                    "inline-flex h-10 items-center rounded-[3px] border px-4 text-[10px] font-bold uppercase tracking-[0.1em] transition-colors duration-150",
                    solid
                      ? "border-blue bg-blue text-white hover:bg-blue-dark"
                      : "border-white bg-white text-navy hover:bg-blue-pale",
                  )}
                >
                  Create account
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            className={cn(
              "inline-flex h-10 w-10 items-center justify-center rounded-[3px] border md:hidden",
              solid ? "border-grey-line text-navy" : "border-white/30 text-white",
            )}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X aria-hidden="true" className="h-5 w-5" /> : <Menu aria-hidden="true" className="h-5 w-5" />}
          </button>
        </div>

        {menuOpen && (
          <div id="mobile-nav" className="border-t border-grey-line bg-white md:hidden">
            <nav aria-label="Mobile" className="wrap flex flex-col py-3">
              {NAV.map((item) => (
                <Link key={item.to} to={item.to} className="border-b border-grey-line/60 py-3.5 text-[14px] font-bold text-navy">
                  {item.label}
                </Link>
              ))}
              <div className="flex gap-2 py-4">
                <Link to="/login" className="flex h-11 flex-1 items-center justify-center rounded-[3px] border border-grey-line text-[11px] font-bold uppercase tracking-[0.1em] text-navy">
                  Sign in
                </Link>
                <Link to="/register" className="flex h-11 flex-1 items-center justify-center rounded-[3px] bg-blue text-[11px] font-bold uppercase tracking-[0.1em] text-white">
                  Create account
                </Link>
              </div>
            </nav>
          </div>
        )}
      </header>

      <ServerBanner />

      <main id="main">
        <Outlet />
      </main>

      <footer className="overflow-hidden bg-navy text-white">
        <div className="wrap pt-16 lg:pt-20">
          <div className="grid gap-10 pb-14 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
            <div>
              <Logo inverse />
              <p className="mt-5 max-w-[34ch] text-[13px] leading-relaxed text-white/85">
                A consent-first patient record network connecting hospitals in Chennai, Madurai and Coimbatore.
              </p>
              <p className="mt-5 text-[12px] leading-relaxed text-white/85">
                Network office
                <br />
                18 Sardar Patel Road, Guindy
                <br />
                Chennai 600032, Tamil Nadu
              </p>
            </div>

            <FooterColumn
              title="The network"
              links={[
                { label: "Kaveri, Chennai", to: "/doctors?city=Chennai" },
                { label: "Vaigai, Madurai", to: "/doctors?city=Madurai" },
                { label: "Nilgiri, Coimbatore", to: "/doctors?city=Coimbatore" },
                { label: "All doctors", to: "/doctors" },
              ]}
            />
            <FooterColumn
              title="For patients"
              links={[
                { label: "Your records", to: "/app/records" },
                { label: "Consent settings", to: "/app/consents" },
                { label: "Appointments", to: "/app/appointments" },
                { label: "Access history", to: "/app/access-log" },
              ]}
            />
            <FooterColumn
              title="Contact"
              links={[
                { label: "+91 44 4285 1100", to: "tel:+914442851100" },
                { label: "care@mediconnect.in", to: "mailto:care@mediconnect.in" },
                { label: "Book a visit", to: "/book" },
                { label: "Privacy notice", to: "/privacy" },
              ]}
            />
          </div>

          <div className="flex flex-col gap-3 border-t border-white/15 py-5 text-[11px] text-white/85 sm:flex-row sm:items-center sm:justify-between">
            <p>© 2026 MediConnect Health Network. All rights reserved.</p>
            <p>Designed with privacy-by-design principles. Every record access is audited.</p>
          </div>
        </div>

        <div aria-hidden="true" className="select-none overflow-hidden">
          <p className="wrap -mb-[0.18em] whitespace-nowrap text-[clamp(3.6rem,15.2vw,15rem)] font-extrabold leading-[0.8] tracking-[-0.07em] text-white/[0.4]">
            MediConnect
          </p>
        </div>
      </footer>
    </div>
  );
}

function FooterColumn({ title, links }: { title: string; links: { label: string; to: string }[] }) {
  return (
    <div>
      <p className="eyebrow mb-4 text-white/85">{title}</p>
      <ul className="space-y-2.5">
        {links.map((link) => (
          <li key={link.label}>
            <Link to={link.to} className="text-[12px] text-white/90 transition-colors duration-150 hover:text-white">
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
