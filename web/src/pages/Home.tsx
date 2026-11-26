import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  BedDouble,
  Building2,
  CalendarDays,
  Clock3,
  FileText,
  MapPin,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  Siren,
  Stethoscope,
  Users,
} from "lucide-react";

import { formatMoney } from "../lib/format";
import { usePublicDoctors, usePublicHospitals } from "../lib/useDirectory";
import type { Doctor } from "../types/api";
import { GuestBookingForm } from "../components/GuestBookingForm";
import { ErrorState, Input, LinkButton, Select, Skeleton, cn } from "../components/ui";

export function HomePage() {
  const hospitals = usePublicHospitals();
  const doctors = usePublicDoctors();

  const cities = useMemo(
    () => Array.from(new Set((hospitals.data?.results ?? []).map((hospital) => hospital.city))),
    [hospitals.data],
  );

  return (
    <>
      <section className="relative isolate overflow-hidden bg-navy text-white">
        <img
          src="/images/hospital-exterior.jpg"
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div aria-hidden="true" className="absolute inset-0 bg-navy/80" />
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-px bg-white/20" />

        <div className="wrap relative flex min-h-[82vh] flex-col justify-between pb-0 pt-16 sm:pt-20 lg:min-h-[86vh] lg:pt-24">
          <div className="max-w-[1080px]">
            <p className="eyebrow flex items-center gap-2 text-white/85">
              <span className="h-1.5 w-1.5 rounded-full bg-[#7FD1A8]" />
              Cross-hospital patient records — Tamil Nadu
            </p>
            <h1 className="display mt-6 text-[clamp(3.1rem,8.6vw,7.9rem)]">
              One record.
              <br />
              Every hospital.
            </h1>
            <p className="mt-7 max-w-[52ch] text-[16px] leading-[1.65] text-white/90 sm:text-[18px]">
              Your consultations, prescriptions and lab reports travel with you across the MediConnect
              network — with your consent, and a record of every person who looked.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <LinkButton to="/book" variant="white" size="lg">
                Book a visit <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </LinkButton>
              <LinkButton
                to="/doctors"
                size="lg"
                className="border-white/45 bg-transparent text-white hover:border-white hover:bg-white/10"
                variant="secondary"
              >
                Find a doctor
              </LinkButton>
            </div>
          </div>

          <div className="mt-16 grid grid-cols-2 gap-y-7 border-t border-white/20 py-8 sm:grid-cols-4 lg:mt-24">
            <HeroStat value={hospitals.data?.count ?? "—"} label="Hospitals" hint="Chennai · Madurai · Coimbatore" />
            <HeroStat value={doctors.data?.count ?? "—"} label="Specialists" hint="Across 15 departments" />
            <HeroStat value={cities.length || "—"} label="Cities" hint="One shared record" />
            <HeroStat value="24/7" label="Emergency" hint="Every network hospital" />
          </div>
        </div>
      </section>

      <section aria-label="Quick links" className="border-b border-grey-line bg-white">
        <div className="wrap grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
          <QuickLink
            to="/app/records"
            icon={<FileText aria-hidden="true" className="h-5 w-5" strokeWidth={1.5} />}
            title="Your records"
            copy="Consultations, medicines and labs in one timeline."
          />
          <QuickLink
            to="/app/consents"
            icon={<ShieldCheck aria-hidden="true" className="h-5 w-5" strokeWidth={1.5} />}
            title="Consent"
            copy="Decide who sees what, for how long."
          />
          <QuickLink
            to="/appointments"
            icon={<CalendarDays aria-hidden="true" className="h-5 w-5" strokeWidth={1.5} />}
            title="Appointments"
            copy="Book, reschedule or cancel in a few steps."
          />
          <QuickLink
            to="tel:+914442851199"
            icon={<Siren aria-hidden="true" className="h-5 w-5" strokeWidth={1.5} />}
            title="Emergency"
            copy="Call the network emergency line, any hour."
          />
        </div>
      </section>

      <section id="network" className="scroll-mt-24 bg-white py-20 lg:py-28">
        <div className="wrap">
          <div className="grid gap-8 lg:grid-cols-[1.35fr_1fr] lg:items-end">
            <div>
              <p className="eyebrow text-blue">01 / The network</p>
              <h2 className="h2 mt-4 max-w-[18ch]">Three hospitals. One shared record.</h2>
            </div>
            <div className="lg:pb-1">
              <p className="body max-w-[46ch]">
                Each hospital keeps its own clinical team and specialities. MediConnect links them so a
                consultation in Chennai is visible to your cardiologist in Madurai — when you allow it.
              </p>
              <Link to="/doctors" className="link-underline mt-4 inline-flex items-center gap-1.5 text-[12px] font-bold text-navy">
                Browse the directory <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <div className="mt-12 border-t border-grey-line">
            {hospitals.isLoading &&
              Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="grid gap-4 border-b border-grey-line py-7 sm:grid-cols-[110px_1fr_180px_44px] sm:items-center">
                  <Skeleton className="h-4 w-20" />
                  <div className="space-y-2">
                    <Skeleton className="h-5 w-2/3" />
                    <Skeleton className="h-3 w-full max-w-lg" />
                  </div>
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-10 w-10 rounded-full" />
                </div>
              ))}

            {hospitals.isError && (
              <div className="py-8">
                <ErrorState message="The hospital network could not be loaded." onRetry={() => hospitals.refetch()} />
              </div>
            )}

            {hospitals.data?.results.map((hospital) => (
              <Link
                key={hospital.id}
                to={`/doctors?city=${encodeURIComponent(hospital.city)}`}
                className="group grid gap-3 border-b border-grey-line py-7 transition-colors duration-150 hover:bg-blue-tint sm:grid-cols-[110px_1fr_180px_44px] sm:items-center sm:gap-6"
              >
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-grey-light">
                  {hospital.city}
                  <span className="mt-1 block font-semibold normal-case tracking-normal text-grey">Est. {hospital.established_year ?? "—"}</span>
                </p>
                <div>
                  <h3 className="text-[clamp(1.25rem,2.1vw,1.7rem)] font-bold tracking-[-0.03em] text-navy transition-colors group-hover:text-blue">
                    {hospital.name}
                  </h3>
                  <p className="mt-1.5 max-w-[64ch] text-[13px] leading-relaxed text-grey">{hospital.description}</p>
                </div>
                <div className="flex flex-wrap gap-x-5 gap-y-1 text-[11px] font-semibold text-grey">
                  <span className="inline-flex items-center gap-1.5">
                    <BedDouble aria-hidden="true" className="h-3.5 w-3.5 text-blue" /> {hospital.beds} beds
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Building2 aria-hidden="true" className="h-3.5 w-3.5 text-blue" /> {hospital.department_count ?? "—"} departments
                  </span>
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-full border border-grey-line text-navy transition-colors duration-150 group-hover:border-blue group-hover:bg-blue group-hover:text-white">
                  <ArrowRight aria-hidden="true" className="h-4 w-4" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-blue py-20 text-white lg:py-28">
        <div className="wrap grid gap-12 lg:grid-cols-[1fr_1.05fr] lg:items-center lg:gap-20">
          <div>
            <p className="eyebrow text-white/85">02 / One patient, one identity</p>
            <h2 className="h2 mt-4 max-w-[16ch] text-white">Your history follows you, not the building.</h2>
            <p className="mt-6 max-w-[50ch] text-[15px] leading-[1.7] text-white/90">
              A single MediConnect ID — printed on your card and carried in the app — links every visit.
              No repeating your medication list at a new reception desk. No lost paper prescriptions.
            </p>

            <div className="mt-10 grid grid-cols-1 gap-6 border-t border-white/20 pt-8 sm:grid-cols-3">
              <div>
                <p className="text-[26px] font-extrabold leading-none tracking-[-0.04em]">MC-XXXXXXXX</p>
                <p className="eyebrow mt-2 text-white/85">Unified patient ID</p>
              </div>
              <div>
                <p className="text-[26px] font-extrabold leading-none tracking-[-0.04em]">100%</p>
                <p className="eyebrow mt-2 text-white/85">Accesses audited</p>
              </div>
              <div>
                <p className="text-[26px] font-extrabold leading-none tracking-[-0.04em]">You</p>
                <p className="eyebrow mt-2 text-white/85">Hold the consent</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 grid-rows-2 gap-3">
            <img
              src="/images/hospital-corridor.jpg"
              alt="A hospital corridor at one of the network hospitals"
              className="col-span-2 h-[220px] w-full object-cover sm:h-[280px]"
              loading="lazy"
            />
            <img
              src="/images/stethoscope.jpg"
              alt="A stethoscope on a clinical desk"
              className="h-[150px] w-full object-cover sm:h-[190px]"
              loading="lazy"
            />
            <img
              src="/images/hospital-ward.jpg"
              alt="A prepared inpatient room"
              className="h-[150px] w-full object-cover sm:h-[190px]"
              loading="lazy"
            />
          </div>
        </div>
      </section>

      <section className="bg-blue-pale py-20 lg:py-28">
        <div className="wrap">
          <div className="grid gap-8 lg:grid-cols-[1.3fr_1fr] lg:items-end">
            <div>
              <p className="eyebrow text-blue">03 / Find a doctor</p>
              <h2 className="h2 mt-4 max-w-[16ch]">The right specialist, in the right city.</h2>
            </div>
            <p className="body max-w-[44ch] lg:pb-1">
              Every profile lists qualifications, languages and consultation fee. Request a visit without
              creating an account.
            </p>
          </div>

          <DoctorFinder doctors={doctors.data?.results ?? []} loading={doctors.isLoading} error={doctors.isError} onRetry={() => doctors.refetch()} />
        </div>
      </section>

      <section className="bg-white py-20 lg:py-28">
        <div className="wrap grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-20">
          <div>
            <p className="eyebrow text-blue">04 / Consent, explained</p>
            <h2 className="h2 mt-4 max-w-[12ch]">A little clarity about your data.</h2>
            <p className="body mt-5 max-w-[40ch]">
              Consent is not a checkbox buried in a form. It is a live setting you control, with an expiry
              date and a full history.
            </p>
            <LinkButton to="/register" variant="primary" className="mt-7">
              Create your record <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </LinkButton>
          </div>

          <div className="grid gap-x-10 sm:grid-cols-2">
            <Faq
              question="Who can see my record?"
              answer="Only you, and clinicians you have granted consent to. A doctor at your treating hospital can see records created there as part of your care."
            />
            <Faq
              question="What happens in an emergency?"
              answer="A clinician can use emergency break-glass access with a written reason. The access is flagged, time-stamped and shown in your access history."
            />
            <Faq
              question="Can I revoke access?"
              answer="Yes. Revoke a doctor or hospital at any time. The change applies immediately and is recorded in the audit trail."
            />
            <Faq
              question="How long does consent last?"
              answer="You choose an expiry date, up to 12 months. Consent expires automatically, and you can extend or end it sooner."
            />
            <Faq
              question="Is my data sold or shared?"
              answer="No. Records are shared only for your care, under the consent you grant. There is no advertising or data resale."
            />
            <Faq
              question="Can I download my records?"
              answer="Prescriptions download as PDF, and lab reports download in their original format. Your full timeline stays available in the app."
            />
          </div>
        </div>
      </section>

      <section className="border-y border-grey-line bg-white">
        <div className="wrap grid lg:grid-cols-2">
          <div className="relative min-h-[300px] lg:min-h-[520px]">
            <img
              src="/images/clinician-consult.jpg"
              alt="A clinician discussing a care plan with a patient"
              className="absolute inset-0 h-full w-full object-cover"
              loading="lazy"
            />
          </div>
          <div className="px-0 py-14 sm:px-10 lg:px-16 lg:py-20">
            <p className="eyebrow text-blue">05 / For clinicians</p>
            <h2 className="h2 mt-4 max-w-[14ch]">One patient story, without the phone calls.</h2>
            <p className="body mt-5 max-w-[46ch]">
              See the consultations, medicines and labs that came before — with the consent status and
              source hospital attached to every entry.
            </p>

            <div className="mt-9 divide-y divide-grey-line border-y border-grey-line">
              <ClinicianRole
                icon={<Stethoscope aria-hidden="true" className="h-4 w-4" />}
                title="Doctors"
                copy="Review cross-hospital history, record encounters and issue prescriptions."
              />
              <ClinicianRole
                icon={<Users aria-hidden="true" className="h-4 w-4" />}
                title="Nurses"
                copy="Check patients in, record vitals and add nursing notes. Diagnosis stays with the doctor."
              />
              <ClinicianRole
                icon={<Building2 aria-hidden="true" className="h-4 w-4" />}
                title="Hospital administrators"
                copy="Manage staff and departments, watch the queue and review your hospital's audit log."
              />
              <ClinicianRole
                icon={<ShieldCheck aria-hidden="true" className="h-4 w-4" />}
                title="Network administrators"
                copy="Onboard hospitals and review access across the network."
              />
            </div>

            <LinkButton to="/login" variant="navy" className="mt-8">
              Sign in to the workspace <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
            </LinkButton>
          </div>
        </div>
      </section>

      <BookingSection />
    </>
  );
}

function HeroStat({ value, label, hint }: { value: string | number; label: string; hint: string }) {
  return (
    <div className="px-0 sm:px-6 sm:first:pl-0">
      <p className="text-[clamp(2rem,3.4vw,2.75rem)] font-extrabold leading-none tracking-[-0.05em] text-white">{value}</p>
      <p className="eyebrow mt-2.5 text-white/85">{label}</p>
      <p className="mt-1 text-[11px] text-white/85">{hint}</p>
    </div>
  );
}

function QuickLink({ to, icon, title, copy }: { to: string; icon: React.ReactNode; title: string; copy: string }) {
  return (
    <Link
      to={to}
      className="group flex items-start gap-4 border-b border-grey-line py-5 transition-colors duration-150 hover:bg-blue-tint sm:border-b-0 sm:border-l sm:px-6 sm:first:border-l-0 sm:first:pl-0 lg:py-6"
    >
      <span className="mt-0.5 text-blue">{icon}</span>
      <span>
        <span className="flex items-center gap-1.5 text-[13px] font-bold text-navy group-hover:text-blue">
          {title}
          <ArrowUpRight aria-hidden="true" className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100" />
        </span>
        <span className="mt-1 block text-[12px] leading-snug text-grey">{copy}</span>
      </span>
    </Link>
  );
}

function DoctorFinder({
  doctors,
  loading,
  error,
  onRetry,
}: {
  doctors: Doctor[];
  loading: boolean;
  error: boolean;
  onRetry: () => void;
}) {
  const [search, setSearch] = useState("");
  const [city, setCity] = useState("");

  const cities = useMemo(() => Array.from(new Set(doctors.map((doctor) => doctor.hospital_city))), [doctors]);
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return doctors
      .filter((doctor) => (city ? doctor.hospital_city === city : true))
      .filter((doctor) =>
        term
          ? `${doctor.full_name} ${doctor.specialization} ${doctor.department_name} ${doctor.hospital_name}`
              .toLowerCase()
              .includes(term)
          : true,
      )
      .slice(0, 4);
  }, [doctors, search, city]);

  return (
    <div className="mt-10">
      <form
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={(event) => event.preventDefault()}
        role="search"
        aria-label="Search doctors"
      >
        <div className="relative flex-1">
          <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-grey-light" />
          <Input
            aria-label="Search by name or speciality"
            placeholder="Search by name or speciality"
            className="bg-white pl-10"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <Select aria-label="Filter by city" className="bg-white sm:w-48" value={city} onChange={(event) => setCity(event.target.value)}>
          <option value="">All cities</option>
          {cities.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </Select>
        <LinkButton to="/doctors" variant="navy" className="shrink-0">
          Full directory
        </LinkButton>
      </form>

      {loading && (
        <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index}>
              <Skeleton className="aspect-[4/5] w-full" />
              <Skeleton className="mt-4 h-4 w-3/4" />
              <Skeleton className="mt-2 h-3 w-1/2" />
            </div>
          ))}
        </div>
      )}

      {error && (
        <div className="mt-7">
          <ErrorState message="The doctor directory could not be loaded." onRetry={onRetry} />
        </div>
      )}

      {!loading && !error && (
        <>
          <div className="mt-7 grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
            {filtered.map((doctor) => (
              <Link key={doctor.id} to={`/doctors?doctor=${doctor.id}`} className="group block">
                <div className="relative aspect-[4/5] overflow-hidden bg-blue-tint">
                  {doctor.photo ? (
                    <img
                      src={doctor.photo}
                      alt={`Portrait of ${doctor.full_name}`}
                      className="h-full w-full object-cover transition-transform duration-200 ease-out group-hover:scale-[1.02]"
                      loading="lazy"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-blue">
                      <Stethoscope aria-hidden="true" className="h-10 w-10" />
                    </div>
                  )}
                  <span className="absolute left-0 top-0 bg-white px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-navy">
                    {doctor.hospital_city}
                  </span>
                </div>
                <h3 className="mt-4 text-[17px] font-bold tracking-[-0.02em] text-navy group-hover:text-blue">Dr {doctor.full_name}</h3>
                <p className="mt-1 text-[12px] leading-snug text-grey">{doctor.specialization}</p>
                <p className="mt-1 text-[11px] text-grey-light">{doctor.hospital_name}</p>
                <div className="mt-2 flex items-center justify-between border-t border-grey-line pt-2">
                  <span className="text-[11px] font-semibold text-navy">{formatMoney(doctor.consultation_fee)}</span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.08em] text-blue">
                    View profile <ArrowUpRight aria-hidden="true" className="h-3 w-3" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
          {filtered.length === 0 && (
            <p className="mt-8 border border-blue/15 bg-white px-5 py-6 text-[13px] text-grey">
              No doctors match that search. Try a speciality such as cardiology, or clear the city filter.
            </p>
          )}
        </>
      )}
    </div>
  );
}

function Faq({ question, answer }: { question: string; answer: string }) {
  return (
    <details className="group border-b border-grey-line py-5">
      <summary className="flex cursor-pointer list-none items-start justify-between gap-4 text-[14px] font-bold text-navy marker:hidden">
        {question}
        <Plus
          aria-hidden="true"
          className="mt-0.5 h-4 w-4 shrink-0 text-blue transition-transform duration-200 group-open:rotate-45"
        />
      </summary>
      <p className="mt-3 pr-6 text-[13px] leading-relaxed text-grey">{answer}</p>
    </details>
  );
}

function ClinicianRole({ icon, title, copy }: { icon: React.ReactNode; title: string; copy: string }) {
  return (
    <div className="flex items-start gap-4 py-4">
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-blue/20 text-blue">
        {icon}
      </span>
      <div>
        <p className="text-[13px] font-bold text-navy">{title}</p>
        <p className="mt-0.5 text-[12px] leading-relaxed text-grey">{copy}</p>
      </div>
    </div>
  );
}

function BookingSection() {
  return (
    <section id="book" className="scroll-mt-24 bg-blue py-20 text-white lg:py-24">
      <div className="wrap grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
        <div>
          <p className="eyebrow text-white/85">06 / Book a visit</p>
          <h2 className="h2 mt-4 max-w-[13ch] text-white">Start with a request. We will call to confirm.</h2>
          <p className="mt-5 max-w-[44ch] text-[15px] leading-[1.7] text-white/90">
            No account needed. Tell us which hospital and department you need, and the patient relations
            team will confirm your slot by phone.
          </p>

          <div className="mt-9 space-y-4 border-t border-white/20 pt-7">
            <a href="tel:+914442851100" className="flex items-center gap-3 text-[14px] font-semibold text-white hover:underline">
              <Phone aria-hidden="true" className="h-4 w-4 text-white/85" /> +91 44 4285 1100
            </a>
            <p className="flex items-start gap-3 text-[13px] text-white/85">
              <Clock3 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
              Outpatient desks open 8:00 am – 8:00 pm, Monday to Saturday. Emergency care is 24/7.
            </p>
            <p className="flex items-start gap-3 text-[13px] text-white/85">
              <MapPin aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
              Chennai · Madurai · Coimbatore
            </p>
            <p className="flex items-start gap-3 text-[13px] text-white/85">
              <ShieldCheck aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
              Requests are handled by the hospital directly. No medical details are needed here.
            </p>
          </div>
        </div>

        <div className="bg-white p-6 text-grey shadow-lift sm:p-8">
          <GuestBookingForm />
        </div>
      </div>
    </section>
  );
}
