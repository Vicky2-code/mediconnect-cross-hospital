import { Link } from "react-router-dom";
import { ArrowLeft, FileQuestion } from "lucide-react";

import { LinkButton } from "../components/ui";

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <div className="wrap flex h-20 items-center border-b border-grey-line">
        <Link to="/" className="inline-flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.1em] text-grey hover:text-navy">
          <ArrowLeft aria-hidden="true" className="h-4 w-4" /> MediConnect
        </Link>
      </div>
      <main className="wrap flex flex-1 items-center py-16">
        <div className="max-w-[52ch]">
          <span className="flex h-12 w-12 items-center justify-center rounded-full border border-blue/20 text-blue">
            <FileQuestion aria-hidden="true" className="h-5 w-5" />
          </span>
          <p className="eyebrow mt-6 text-blue">404</p>
          <h1 className="mt-3 text-[clamp(2rem,4.4vw,3.4rem)] font-extrabold leading-[1.04] tracking-[-0.045em] text-navy">
            That page is not in the record.
          </h1>
          <p className="mt-4 text-[14px] leading-relaxed text-grey">
            The link may be old, or the page may have moved. Return to the network home, or sign in to your
            workspace to continue.
          </p>
          <div className="mt-7 flex flex-wrap gap-2.5">
            <LinkButton to="/" variant="primary">
              <ArrowLeft aria-hidden="true" className="h-4 w-4" /> Back to home
            </LinkButton>
            <LinkButton to="/login" variant="secondary">
              Sign in
            </LinkButton>
          </div>
        </div>
      </main>
    </div>
  );
}
