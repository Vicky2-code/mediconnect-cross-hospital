import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ShieldCheck } from "lucide-react";

import { Logo } from "./Logo";

export function AuthLayout({
  eyebrow,
  title,
  description,
  children,
  footer,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[1.02fr_1fr]">
      <aside className="relative isolate hidden overflow-hidden bg-navy lg:flex lg:flex-col lg:justify-between lg:p-12">
        <img
          src="/images/hospital-corridor.jpg"
          alt=""
          className="absolute inset-0 h-full w-full object-cover opacity-35"
        />
        <div aria-hidden="true" className="absolute inset-0 bg-navy/70" />

        <div className="relative">
          <Logo inverse />
        </div>

        <div className="relative max-w-[30rem]">
          <p className="eyebrow flex items-center gap-2 text-white/85">
            <span className="h-1.5 w-1.5 rounded-full bg-[#7FD1A8]" />
            Consent-first by design
          </p>
          <p className="mt-6 text-[clamp(2.2rem,3.4vw,3.4rem)] font-extrabold leading-[1.02] tracking-[-0.05em] text-white">
            Your record,
            <br />
            <span className="text-white/85">in your hands.</span>
          </p>
          <p className="mt-6 max-w-[38ch] text-[14px] leading-relaxed text-white/90">
            Every consultation, prescription and lab report from across the network, kept in one
            timeline — and opened only with your consent.
          </p>

          <dl className="mt-10 grid grid-cols-3 gap-4 border-t border-white/20 pt-6">
            <div>
              <dt className="eyebrow text-white/85">Hospitals</dt>
              <dd className="mt-1.5 text-[22px] font-extrabold tracking-[-0.04em] text-white">3</dd>
            </div>
            <div>
              <dt className="eyebrow text-white/85">Audited</dt>
              <dd className="mt-1.5 text-[22px] font-extrabold tracking-[-0.04em] text-white">100%</dd>
            </div>
            <div>
              <dt className="eyebrow text-white/85">Emergency</dt>
              <dd className="mt-1.5 text-[22px] font-extrabold tracking-[-0.04em] text-white">24/7</dd>
            </div>
          </dl>
        </div>

        <p className="relative flex items-center gap-2 text-[11px] text-white/85">
          <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" />
          Designed with privacy-by-design principles. Access is always logged.
        </p>
      </aside>

      <main className="flex flex-col px-5 py-8 sm:px-10 lg:px-16 lg:py-12">
        <div className="flex items-center justify-between lg:hidden">
          <Logo small />
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.1em] text-grey hover:text-navy"
          >
            <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" /> Home
          </Link>
        </div>

        <div className="mx-auto flex w-full max-w-[460px] flex-1 flex-col justify-center py-10">
          <p className="eyebrow text-blue">{eyebrow}</p>
          <h1 className="mt-3 text-[clamp(1.9rem,3.4vw,2.6rem)] font-extrabold leading-[1.04] tracking-[-0.045em] text-navy">
            {title}
          </h1>
          <p className="mt-3 text-[14px] leading-relaxed text-grey">{description}</p>

          <div className="mt-8">{children}</div>

          {footer && <div className="mt-7 border-t border-grey-line pt-5 text-[13px] text-grey">{footer}</div>}
        </div>

        <div className="mx-auto flex w-full max-w-[460px] items-center justify-between gap-4 border-t border-grey-line pt-5 text-[11px] text-grey-light">
          <Link to="/privacy" className="hover:text-navy">
            Privacy notice
          </Link>
          <p>© 2026 MediConnect Health Network</p>
        </div>
      </main>
    </div>
  );
}
