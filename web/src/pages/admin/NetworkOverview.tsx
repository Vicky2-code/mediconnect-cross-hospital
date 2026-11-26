import { Link } from "react-router-dom";
import { ArrowRight, Building2, Hospital, MapPin, Stethoscope } from "lucide-react";

import { useAdminHospitals, useAnalytics } from "../../lib/useWorkspace";
import {
  EmptyState,
  ErrorState,
  LinkButton,
  PageHeader,
  Skeleton,
  Stat,
  StatBand,
} from "../../components/ui";

export function NetworkOverview() {
  const analytics = useAnalytics();
  const hospitals = useAdminHospitals();

  return (
    <>
      <PageHeader
        eyebrow="Network"
        title="All hospitals, one view."
        description="Network-wide onboarding, capacity and activity across every participating hospital in Tamil Nadu."
        actions={
          <LinkButton to="/app/network/hospitals" variant="primary" size="sm">
            <Building2 aria-hidden="true" className="h-3.5 w-3.5" /> Manage hospitals
          </LinkButton>
        }
      />

      {analytics.isLoading && (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16" />)}</div>
          <Skeleton className="h-64" />
        </div>
      )}
      {analytics.isError && <ErrorState message="Network analytics could not be loaded." onRetry={() => analytics.refetch()} />}

      {analytics.data && (
        <>
          <section className="border-y border-grey-line py-6">
            <StatBand>
              <div className="pr-4"><Stat value={hospitals.data?.count ?? "—"} label="Hospitals" /></div>
              <div className="px-4"><Stat value={analytics.data.total_patients} label="Patients" /></div>
              <div className="px-4"><Stat value={analytics.data.doctors} label="Doctors" hint={`${analytics.data.nurses} nurses`} /></div>
              <div className="pl-4"><Stat value={analytics.data.appointments_today} label="Visits today" /></div>
            </StatBand>
          </section>

          <section className="mt-8" aria-labelledby="hospital-network">
            <div className="flex items-end justify-between gap-4 border-b border-grey-line pb-3">
              <div>
                <p className="eyebrow text-blue">Participating hospitals</p>
                <h2 id="hospital-network" className="mt-1 text-[20px] font-extrabold tracking-[-0.03em] text-navy">
                  Network directory
                </h2>
              </div>
              <Link to="/app/network/hospitals" className="shrink-0 text-[11px] font-bold uppercase tracking-[0.08em] text-blue hover:text-navy">
                Full list <ArrowRight aria-hidden="true" className="inline h-3 w-3" />
              </Link>
            </div>

            <div className="mt-5">
              {hospitals.isLoading && <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-20" />)}</div>}
              {hospitals.isError && <ErrorState message="Hospitals could not be loaded." onRetry={() => hospitals.refetch()} />}
              {hospitals.data?.results.length === 0 && (
                <EmptyState icon={<Hospital aria-hidden="true" className="h-4 w-4" />} title="No hospitals onboarded" description="Add the first hospital to begin building the network." />
              )}
              <ul className="divide-y divide-grey-line border border-grey-line bg-white">
                {(hospitals.data?.results ?? []).map((hospital) => (
                  <li key={hospital.id} className="grid gap-4 px-5 py-4 sm:grid-cols-[1fr_auto] sm:items-center">
                    <div className="flex items-start gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-blue/20 bg-blue-tint text-blue">
                        <Hospital aria-hidden="true" className="h-4 w-4" strokeWidth={1.7} />
                      </span>
                      <div>
                        <p className="text-[14px] font-bold text-navy">{hospital.name}</p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-grey">
                          <span className="inline-flex items-center gap-1"><MapPin aria-hidden="true" className="h-3 w-3 text-blue" /> {hospital.city}, {hospital.state}</span>
                          <span>{hospital.beds} beds</span>
                          <span>Est. {hospital.established_year || "—"}</span>
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] text-grey">
                        <Stethoscope aria-hidden="true" className="h-3.5 w-3.5 text-blue" /> {hospital.department_count ?? "—"} departments
                      </span>
                      <Link
                        to={`/doctors?city=${encodeURIComponent(hospital.city)}`}
                        className="inline-flex h-9 items-center gap-1.5 border border-[#C9D6E3] px-3 text-[10px] font-bold uppercase tracking-[0.08em] text-navy hover:border-navy hover:bg-blue-tint"
                      >
                        View doctors <ArrowRight aria-hidden="true" className="h-3 w-3" />
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </>
      )}
    </>
  );
}
