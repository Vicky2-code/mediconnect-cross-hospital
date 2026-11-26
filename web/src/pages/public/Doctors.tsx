import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  Building2,
  CalendarPlus,
  Languages,
  MapPin,
  Phone,
  Search,
  SlidersHorizontal,
  Stethoscope,
  X,
} from "lucide-react";

import { usePublicDoctors, usePublicHospitals } from "../../lib/useDirectory";
import { formatMoney } from "../../lib/format";
import type { Doctor } from "../../types/api";
import {
  Button,
  Dialog,
  EmptyState,
  ErrorState,
  Input,
  LinkButton,
  Select,
  Skeleton,
  cn,
} from "../../components/ui";

export function DoctorsPage() {
  const doctors = usePublicDoctors();
  const hospitals = usePublicHospitals();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("");
  const [selected, setSelected] = useState<Doctor | null>(null);

  const city = params.get("city") ?? "";
  const doctorParam = params.get("doctor");

  const cities = useMemo(
    () => Array.from(new Set((hospitals.data?.results ?? []).map((hospital) => hospital.city))).sort(),
    [hospitals.data],
  );

  const departments = useMemo(
    () => Array.from(new Set((doctors.data?.results ?? []).map((doctor) => doctor.department_name))).sort(),
    [doctors.data],
  );

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (doctors.data?.results ?? []).filter((doctor) => {
      if (city && doctor.hospital_city !== city) return false;
      if (department && doctor.department_name !== department) return false;
      if (!term) return true;
      return `${doctor.full_name} ${doctor.specialization} ${doctor.department_name} ${doctor.hospital_name}`
        .toLowerCase()
        .includes(term);
    });
  }, [doctors.data, search, city, department]);

  const openDoctor = doctorParam ? (doctors.data?.results ?? []).find((doctor) => doctor.id === doctorParam) : null;
  const activeDoctor = selected ?? openDoctor ?? null;

  const setCity = (value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set("city", value);
    else next.delete("city");
    next.delete("doctor");
    setParams(next, { replace: true });
  };

  const closeDoctor = () => {
    setSelected(null);
    if (params.has("doctor")) {
      const next = new URLSearchParams(params);
      next.delete("doctor");
      setParams(next, { replace: true });
    }
  };

  const activeFilters = [city, department, search].filter(Boolean).length;

  return (
    <>
      <section className="border-b border-grey-line bg-blue-tint">
        <div className="wrap py-14 lg:py-20">
          <div className="grid gap-8 lg:grid-cols-[1.3fr_1fr] lg:items-end">
            <div>
              <p className="eyebrow text-blue">The directory</p>
              <h1 className="display mt-4 max-w-[16ch] text-[clamp(2.6rem,6vw,4.8rem)] text-navy">
                Find your specialist.
              </h1>
              <p className="mt-5 max-w-[54ch] text-[15px] leading-relaxed text-grey">
                Every doctor below practises at a MediConnect network hospital in Tamil Nadu. Request a
                visit directly — no account needed.
              </p>
            </div>
            <div className="grid grid-cols-3 gap-4 border-t border-blue/20 pt-5 lg:border-t-0 lg:border-l lg:pl-8 lg:pt-0">
              <div>
                <p className="text-[26px] font-extrabold leading-none tracking-[-0.05em] text-navy">
                  {doctors.data?.count ?? "—"}
                </p>
                <p className="eyebrow mt-2 text-grey-light">Doctors</p>
              </div>
              <div>
                <p className="text-[26px] font-extrabold leading-none tracking-[-0.05em] text-navy">
                  {departments.length || "—"}
                </p>
                <p className="eyebrow mt-2 text-grey-light">Specialities</p>
              </div>
              <div>
                <p className="text-[26px] font-extrabold leading-none tracking-[-0.05em] text-navy">
                  {cities.length || "—"}
                </p>
                <p className="eyebrow mt-2 text-grey-light">Cities</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-white py-8 lg:py-10">
        <div className="wrap">
          <div className="flex flex-col gap-3 border-b border-grey-line pb-7 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-grey-light" />
              <Input
                aria-label="Search doctors by name, speciality or hospital"
                placeholder="Search by name, speciality or hospital"
                className="pl-10"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3 lg:flex">
              <Select
                aria-label="Filter by city"
                value={city}
                onChange={(event) => setCity(event.target.value)}
                className="lg:w-44"
              >
                <option value="">All cities</option>
                {cities.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </Select>
              <Select
                aria-label="Filter by department"
                value={department}
                onChange={(event) => setDepartment(event.target.value)}
                className="lg:w-56"
              >
                <option value="">All departments</option>
                {departments.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 py-4">
            <p className="text-[12px] text-grey">
              <span className="font-bold text-navy">{filtered.length}</span>{" "}
              {filtered.length === 1 ? "doctor" : "doctors"}
              {city ? ` in ${city}` : " across the network"}
            </p>
            {activeFilters > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setDepartment("");
                  setCity("");
                }}
                className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-blue hover:text-navy"
              >
                <X aria-hidden="true" className="h-3 w-3" /> Clear {activeFilters} filter{activeFilters === 1 ? "" : "s"}
              </button>
            )}
            {activeFilters === 0 && (
              <p className="inline-flex items-center gap-1.5 text-[11px] text-grey-light">
                <SlidersHorizontal aria-hidden="true" className="h-3 w-3" /> Filter by city or department
              </p>
            )}
          </div>

          {doctors.isLoading && (
            <div className="mt-2 grid gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, index) => (
                <div key={index}>
                  <Skeleton className="aspect-[4/5] w-full" />
                  <Skeleton className="mt-4 h-4 w-3/4" />
                  <Skeleton className="mt-2 h-3 w-1/2" />
                  <Skeleton className="mt-3 h-3 w-2/3" />
                </div>
              ))}
            </div>
          )}

          {doctors.isError && (
            <div className="mt-2">
              <ErrorState message="The doctor directory could not be loaded." onRetry={() => doctors.refetch()} />
            </div>
          )}

          {!doctors.isLoading && !doctors.isError && filtered.length === 0 && (
            <div className="mt-2">
              <EmptyState
                icon={<Search aria-hidden="true" className="h-4 w-4" />}
                title="No doctors match those filters"
                description="Try a broader speciality, another city, or clear the search. All 12 network doctors are listed when filters are empty."
                action={
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setSearch("");
                      setDepartment("");
                      setCity("");
                    }}
                  >
                    Clear filters
                  </Button>
                }
              />
            </div>
          )}

          {!doctors.isLoading && filtered.length > 0 && (
            <div className="mt-2 grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((doctor) => (
                <article key={doctor.id} className="group">
                  <button
                    type="button"
                    onClick={() => setSelected(doctor)}
                    className="block w-full text-left"
                    aria-label={`View profile for Dr ${doctor.full_name}`}
                  >
                    <div className="relative aspect-[4/5] overflow-hidden bg-blue-tint">
                      {doctor.photo ? (
                        <img
                          src={doctor.photo}
                          alt={`Portrait of Dr ${doctor.full_name}`}
                          className="h-full w-full object-cover transition-transform duration-200 ease-out group-hover:scale-[1.015]"
                          loading="lazy"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-blue/40">
                          <Stethoscope aria-hidden="true" className="h-12 w-12" />
                        </div>
                      )}
                      <span className="absolute left-0 top-0 bg-white px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-navy">
                        {doctor.hospital_city}
                      </span>
                      {doctor.is_available && (
                        <span className="absolute bottom-0 right-0 flex items-center gap-1.5 bg-white px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.08em] text-green">
                          <span className="h-1.5 w-1.5 rounded-full bg-green" /> Accepting
                        </span>
                      )}
                    </div>
                    <div className="mt-4 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="text-[18px] font-bold tracking-[-0.025em] text-navy group-hover:text-blue">
                          Dr {doctor.full_name}
                        </h2>
                        <p className="mt-0.5 text-[12px] font-semibold text-grey">{doctor.specialization}</p>
                      </div>
                      <span className="mt-1 shrink-0 text-[11px] font-bold text-navy">{doctor.experience_years} yrs</span>
                    </div>
                    <p className="mt-2 flex items-center gap-1.5 text-[11px] text-grey-light">
                      <Building2 aria-hidden="true" className="h-3 w-3" /> {doctor.hospital_name}
                    </p>
                  </button>
                  <div className="mt-3 flex items-center justify-between gap-3 border-t border-grey-line pt-3">
                    <span className="text-[11px] font-semibold text-navy">
                      {formatMoney(doctor.consultation_fee)}
                      <span className="ml-1 font-normal text-grey-light">consultation</span>
                    </span>
                    <Link
                      to={`/book?hospital=${doctor.hospital_id}&doctor=${doctor.id}`}
                      className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.08em] text-blue hover:text-navy"
                    >
                      Request <ArrowRight aria-hidden="true" className="h-3 w-3" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="border-t border-grey-line bg-blue-tint">
        <div className="wrap flex flex-col items-start justify-between gap-5 py-9 sm:flex-row sm:items-center">
          <div>
            <p className="text-[15px] font-bold text-navy">Not sure which speciality you need?</p>
            <p className="mt-1 text-[13px] text-grey">
              The patient relations desk can guide you to the right department.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <a href="tel:+914442851100" className="inline-flex h-11 items-center gap-2 rounded-[3px] border border-[#C9D6E3] bg-white px-4 text-[10px] font-bold uppercase tracking-[0.08em] text-navy hover:border-navy">
              <Phone aria-hidden="true" className="h-3.5 w-3.5" /> +91 44 4285 1100
            </a>
            <LinkButton to="/book" variant="primary">
              <CalendarPlus aria-hidden="true" className="h-4 w-4" /> Book a visit
            </LinkButton>
          </div>
        </div>
      </section>

      <Dialog
        open={!!activeDoctor}
        onClose={closeDoctor}
        title={activeDoctor ? `Dr ${activeDoctor.full_name}` : "Doctor"}
        description={activeDoctor ? `${activeDoctor.specialization} · ${activeDoctor.hospital_name}` : undefined}
        width="lg"
        footer={
          activeDoctor ? (
            <>
              <Button variant="secondary" onClick={closeDoctor}>
                Close
              </Button>
              <LinkButton
                to={`/book?hospital=${activeDoctor.hospital_id}&doctor=${activeDoctor.id}`}
                variant="primary"
                onClick={closeDoctor}
              >
                <CalendarPlus aria-hidden="true" className="h-4 w-4" /> Request appointment
              </LinkButton>
            </>
          ) : undefined
        }
      >
        {activeDoctor && (
          <div className="grid gap-6 sm:grid-cols-[180px_1fr]">
            <div className="aspect-[4/5] overflow-hidden bg-blue-tint">
              {activeDoctor.photo ? (
                <img src={activeDoctor.photo} alt="" className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full items-center justify-center text-blue/40">
                  <Stethoscope aria-hidden="true" className="h-10 w-10" />
                </div>
              )}
            </div>
            <div>
              <p className="text-[13px] leading-relaxed text-grey">
                {activeDoctor.bio || "Profile details are being completed by the hospital."}
              </p>

              <dl className="mt-5 divide-y divide-grey-line border-y border-grey-line text-[12px]">
                <Row label="Department" value={activeDoctor.department_name} />
                <Row label="Qualifications" value={activeDoctor.qualifications || "—"} />
                <Row label="Experience" value={`${activeDoctor.experience_years} years`} />
                <Row
                  label="Languages"
                  value={
                    <span className="inline-flex items-center gap-1.5">
                      <Languages aria-hidden="true" className="h-3 w-3 text-blue" />
                      {activeDoctor.languages || "—"}
                    </span>
                  }
                />
                <Row label="Consultation" value={formatMoney(activeDoctor.consultation_fee)} />
                <Row
                  label="Hospital"
                  value={
                    <span className="inline-flex items-start gap-1.5">
                      <MapPin aria-hidden="true" className="mt-0.5 h-3 w-3 shrink-0 text-blue" />
                      {activeDoctor.hospital_name}, {activeDoctor.hospital_city}
                    </span>
                  }
                />
              </dl>

              <p className="mt-4 text-[11px] leading-relaxed text-grey-light">
                Appointment requests are confirmed by the hospital's patient relations team. Bring a
                photo ID and your MediConnect ID if you have one.
              </p>
            </div>
          </div>
        )}
      </Dialog>
    </>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[110px_1fr] gap-3 py-2.5">
      <dt className="text-[10px] font-bold uppercase tracking-[0.08em] text-grey-light">{label}</dt>
      <dd className={cn("text-navy", typeof value === "string" && "font-semibold")}>{value}</dd>
    </div>
  );
}
