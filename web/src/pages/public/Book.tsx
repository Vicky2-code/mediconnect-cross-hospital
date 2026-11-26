import { useSearchParams } from "react-router-dom";
import { Building2, Clock3, MapPin, Phone, Siren } from "lucide-react";

import { GuestBookingForm } from "../../components/GuestBookingForm";
import { Skeleton } from "../../components/ui";
import { usePublicHospitals } from "../../lib/useDirectory";

export function BookPage() {
  const [params] = useSearchParams();
  const hospitals = usePublicHospitals();
  const hospitalParam = params.get("hospital") ?? "";
  const doctorParam = params.get("doctor") ?? "";

  return (
    <>
      <section className="bg-navy py-14 text-white lg:py-20">
        <div className="wrap">
          <p className="eyebrow text-white/85">Appointments</p>
          <h1 className="display mt-4 max-w-[20ch] text-[clamp(2.4rem,5.4vw,4.4rem)]">
            Book a visit.
            <br />
            <span className="text-white/85">We will call to confirm.</span>
          </h1>
          <p className="mt-5 max-w-[56ch] text-[15px] leading-relaxed text-white/90">
            Choose a hospital, a department and a preferred time. The patient relations team confirms
            every request by phone before the slot is held.
          </p>
        </div>
      </section>

      <section className="bg-white py-12 lg:py-16">
        <div className="wrap grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
          <div>
            <p className="eyebrow text-blue">The network</p>
            <h2 className="h3 mt-3">Three hospitals, one request form.</h2>
            <p className="mt-3 text-[13px] leading-relaxed text-grey">
              Each hospital runs its own outpatient desks. If you are unsure where to go, call the
              network line and we will route you.
            </p>

            <div className="mt-7 divide-y divide-grey-line border-y border-grey-line">
              {hospitals.isLoading &&
                Array.from({ length: 3 }).map((_, index) => (
                  <div key={index} className="space-y-2 py-5">
                    <Skeleton className="h-4 w-2/3" />
                    <Skeleton className="h-3 w-1/2" />
                    <Skeleton className="h-3 w-3/4" />
                  </div>
                ))}

              {hospitals.data?.results.map((hospital) => (
                <div key={hospital.id} className="py-5">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-[15px] font-bold tracking-[-0.02em] text-navy">{hospital.name}</p>
                      <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-grey-light">
                        {hospital.city} · {hospital.beds} beds
                      </p>
                    </div>
                    <Building2 aria-hidden="true" className="mt-1 h-4 w-4 shrink-0 text-blue" />
                  </div>
                  <p className="mt-2 flex items-start gap-1.5 text-[12px] leading-relaxed text-grey">
                    <MapPin aria-hidden="true" className="mt-0.5 h-3 w-3 shrink-0" />
                    {hospital.address}, {hospital.city} {hospital.pincode}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
                    <a href={`tel:${hospital.phone}`} className="inline-flex items-center gap-1.5 font-semibold text-navy hover:text-blue">
                      <Phone aria-hidden="true" className="h-3 w-3 text-blue" /> {hospital.phone}
                    </a>
                    <a href={`tel:${hospital.emergency_phone}`} className="inline-flex items-center gap-1.5 font-semibold text-red hover:underline">
                      <Siren aria-hidden="true" className="h-3 w-3" /> Emergency {hospital.emergency_phone}
                    </a>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 space-y-2.5 text-[12px] leading-relaxed text-grey">
              <p className="flex items-start gap-2">
                <Clock3 aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue" />
                Outpatient desks: 8:00 am – 8:00 pm, Monday to Saturday. Emergency care is 24/7.
              </p>
              <p>
                Already a patient?{" "}
                <a href="/login" className="font-semibold text-blue hover:underline">
                  Sign in
                </a>{" "}
                to book instantly with your MediConnect ID and see your history.
              </p>
            </div>
          </div>

          <div className="border border-grey-line bg-white p-6 sm:p-8">
            <GuestBookingForm defaultHospitalId={hospitalParam} defaultDoctorId={doctorParam} />
          </div>
        </div>
      </section>
    </>
  );
}
