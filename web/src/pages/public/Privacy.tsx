import { Link } from "react-router-dom";
import { ArrowRight, LockKeyhole, ShieldCheck } from "lucide-react";

const SECTIONS = [
  {
    id: "scope",
    title: "What this notice covers",
    body: [
      "MediConnect is a cross-hospital patient record network operated for the hospitals listed in the public directory. This notice explains what information the network holds, how consent works, and what you can ask us to do with your record.",
      "It applies to the web and mobile applications, and to clinical staff using the hospital workspace. It does not replace the privacy notices of individual hospitals for their own billing, insurance or statutory reporting.",
    ],
  },
  {
    id: "data",
    title: "Information in your record",
    body: [
      "Identity and contact details you provide when registering, including your name, phone number, email address and date of birth.",
      "Clinical entries created by hospitals as part of your care: consultations, diagnoses, prescriptions, vital signs, laboratory reports and vaccination records. Each entry carries the hospital and clinician that created it.",
      "Consent records, appointment history, and an audit trail of record access. The audit trail records who viewed your record, when, from which hospital, and under what authority.",
    ],
  },
  {
    id: "consent",
    title: "Consent is the default gate",
    body: [
      "A clinician outside your treating hospital can see your cross-hospital history only when you grant consent. You choose the scope, the recipient and an expiry date of up to twelve months. Consent can be revoked at any time, and the change applies immediately.",
      "Doctors at the hospital where an entry was created can see that entry as part of your care. Nurses can record vitals, check patients in and add nursing notes, but cannot create or edit diagnoses.",
    ],
  },
  {
    id: "emergency",
    title: "Emergency access",
    body: [
      "In a clinical emergency, a doctor may use break-glass access when waiting for consent would risk your safety. The doctor must record a written reason of at least fifteen characters, and the access expires automatically after twelve hours.",
      "Every emergency access is flagged in the audit trail and shown in your access history, with the reason and the clinician's name. It is not silent, and it is not permanent.",
    ],
  },
  {
    id: "audit",
    title: "Access is recorded",
    body: [
      "Every view of a patient record, timeline, prescription or laboratory report is written to an append-only audit log. Denied attempts are recorded too. Patients can review the access history for their own record from the workspace.",
      "Hospital administrators see the audit log for their own hospital. Network administrators see access across the network for governance and incident review.",
    ],
  },
  {
    id: "retention",
    title: "Retention and deletion",
    body: [
      "Clinical records are retained for the period required by the hospitals' medical records policies and applicable Indian law. Because clinical records may be needed for continuing care, they are not deleted on request while a retention obligation applies.",
      "Account and contact details that are not part of a clinical record can be corrected or removed on request. Consent can be revoked at any time without deleting the underlying clinical history.",
    ],
  },
  {
    id: "rights",
    title: "Your choices",
    body: [
      "You can view your full record and cross-hospital timeline, download prescriptions as PDF, download laboratory reports in their original format, correct your contact details, grant or revoke consent, and review who accessed your record.",
      "To make a request that is not available in the workspace, contact the patient relations desk. We will verify your identity before acting, and respond within one working day for initial acknowledgement.",
    ],
  },
  {
    id: "security",
    title: "How the service is protected",
    body: [
      "Passwords are stored as salted hashes. Sessions use short-lived access tokens with rotation and revocation. Role-based permissions are enforced on the server, not only in the interface. File uploads are validated by type and size, and production traffic is served over HTTPS with secure headers.",
      "MediConnect is designed with privacy-by-design principles: data minimisation, purpose limitation, consent as a precondition for cross-hospital access, and auditability by default. We do not sell patient data or use it for advertising.",
    ],
  },
];

export function PrivacyPage() {
  return (
    <>
      <section className="border-b border-grey-line bg-white py-14 lg:py-20">
        <div className="wrap grid gap-8 lg:grid-cols-[1.3fr_1fr] lg:items-end">
          <div>
            <p className="eyebrow text-blue">Privacy notice</p>
            <h1 className="display mt-4 max-w-[20ch] text-[clamp(2.4rem,5.2vw,4.2rem)] text-navy">
              Your data, on your terms.
            </h1>
            <p className="mt-5 max-w-[58ch] text-[15px] leading-relaxed text-grey">
              A plain-language summary of what MediConnect holds, how consent gates access, and what is
              recorded when someone opens your record.
            </p>
          </div>
          <div className="flex items-start gap-3 border-l-2 border-blue bg-blue-tint px-5 py-4">
            <ShieldCheck aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-blue" />
            <p className="text-[12px] leading-relaxed text-grey">
              <span className="block font-bold text-navy">Privacy by design, not by promise.</span>
              Consent is enforced by the API, and every access is written to an audit trail.
            </p>
          </div>
        </div>
      </section>

      <section className="bg-white py-12 lg:py-16">
        <div className="wrap grid gap-12 lg:grid-cols-[240px_1fr] lg:gap-16">
          <nav aria-label="On this page" className="lg:sticky lg:top-24 lg:self-start">
            <p className="eyebrow mb-4 text-grey-light">On this page</p>
            <ol className="space-y-2 border-l border-grey-line">
              {SECTIONS.map((section, index) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className="-ml-px flex gap-2 border-l border-transparent py-1 pl-4 text-[12px] text-grey transition-colors hover:border-blue hover:text-navy"
                  >
                    <span className="font-mono text-[10px] text-grey-light">{String(index + 1).padStart(2, "0")}</span>
                    {section.title}
                  </a>
                </li>
              ))}
            </ol>
            <div className="mt-7 border border-grey-line p-4">
              <LockKeyhole aria-hidden="true" className="h-4 w-4 text-blue" />
              <p className="mt-2 text-[12px] font-bold text-navy">Need something specific?</p>
              <p className="mt-1 text-[11px] leading-relaxed text-grey">
                The patient relations desk can help with access and correction requests.
              </p>
              <Link to="/contact" className="mt-3 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.08em] text-blue hover:text-navy">
                Contact us <ArrowRight aria-hidden="true" className="h-3 w-3" />
              </Link>
            </div>
          </nav>

          <div className="max-w-[72ch]">
            {SECTIONS.map((section, index) => (
              <section key={section.id} id={section.id} className="scroll-mt-28 border-b border-grey-line py-8 first:pt-0 last:border-b-0">
                <p className="eyebrow text-blue">{String(index + 1).padStart(2, "0")}</p>
                <h2 className="mt-2 text-[clamp(1.35rem,2.2vw,1.8rem)] font-extrabold tracking-[-0.03em] text-navy">
                  {section.title}
                </h2>
                <div className="mt-4 space-y-3">
                  {section.body.map((paragraph) => (
                    <p key={paragraph.slice(0, 40)} className="text-[14px] leading-[1.75] text-grey">
                      {paragraph}
                    </p>
                  ))}
                </div>
              </section>
            ))}

            <div className="mt-8 border-t border-grey-line pt-6">
              <p className="text-[12px] leading-relaxed text-grey-light">
                This notice describes how the MediConnect network handles patient information. It is not a
                claim of certification under any national health-data standard. Hospitals remain responsible
                for their own statutory record-keeping obligations.
              </p>
              <p className="mt-3 text-[12px] text-grey-light">Last updated 12 November 2026.</p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
