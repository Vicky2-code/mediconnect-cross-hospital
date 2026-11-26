import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  CalendarCheck,
  ClipboardList,
  Clock3,
  FileHeart,
  QrCode,
  Users,
} from "lucide-react";

import { useAuth } from "../../lib/auth";
import { formatDate, formatRelative, formatTime } from "../../lib/format";
import { useAppointmentSummary, useEncounters, useQueue } from "../../lib/useWorkspace";
import {
  Avatar,
  EmptyState,
  ErrorState,
  LinkButton,
  PageHeader,
  Skeleton,
  Stat,
  StatBand,
  StatusChip,
} from "../../components/ui";

export function DoctorToday() {
  const { user } = useAuth();
  const summary = useAppointmentSummary();
  const queue = useQueue();
  const encounters = useEncounters({ status: "open" });
  const [showAll, setShowAll] = useState(false);

  const next = (queue.data?.results ?? []).slice(0, showAll ? undefined : 5);

  return (
    <>
      <PageHeader
        eyebrow="Clinical workspace"
        title={user ? `Good day, Dr ${user.last_name || user.first_name}.` : "Clinical workspace."}
        description="Your schedule, waiting patients and open consultations for today."
        actions={
          <>
            <LinkButton to="/app/queue" variant="secondary" size="sm">
              <Clock3 aria-hidden="true" className="h-3.5 w-3.5" /> Open queue
            </LinkButton>
            <LinkButton to="/app/doctor/patients" variant="primary" size="sm">
              <Users aria-hidden="true" className="h-3.5 w-3.5" /> Find a patient
            </LinkButton>
          </>
        }
      />

      <section className="border-y border-grey-line py-6">
        {summary.isLoading ? (
          <div className="grid gap-4 sm:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-16" />)}
          </div>
        ) : summary.data ? (
          <StatBand>
            <div className="pr-4"><Stat value={summary.data.today_total} label="Today's visits" hint={formatDate(summary.data.date)} /></div>
            <div className="px-4"><Stat value={summary.data.checked_in} label="Checked in" /></div>
            <div className="px-4"><Stat value={summary.data.in_consultation} label="In consultation" /></div>
            <div className="pl-4"><Stat value={summary.data.completed} label="Completed" hint={`${summary.data.upcoming} upcoming`} /></div>
          </StatBand>
        ) : (
          <ErrorState message="Today's summary could not be loaded." onRetry={() => summary.refetch()} />
        )}
      </section>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1.55fr_1fr]">
        <section aria-labelledby="next-patients">
          <div className="flex items-end justify-between gap-4 border-b border-grey-line pb-3">
            <div>
              <p className="eyebrow text-blue">Consultation queue</p>
              <h2 id="next-patients" className="mt-1 text-[20px] font-extrabold tracking-[-0.03em] text-navy">
                Next patients
              </h2>
            </div>
            <Link to="/app/queue" className="shrink-0 text-[11px] font-bold uppercase tracking-[0.08em] text-blue hover:text-navy">
              Full queue <ArrowRight aria-hidden="true" className="inline h-3 w-3" />
            </Link>
          </div>

          <div className="mt-5">
            {queue.isLoading && (
              <div className="space-y-3">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div key={index} className="border border-grey-line px-5 py-4">
                    <Skeleton className="h-3 w-24" />
                    <Skeleton className="mt-2 h-5 w-2/3" />
                  </div>
                ))}
              </div>
            )}
            {queue.isError && <ErrorState message="The queue could not be loaded." onRetry={() => queue.refetch()} />}
            {queue.data && queue.data.results.length === 0 && (
              <EmptyState
                icon={<CalendarCheck aria-hidden="true" className="h-4 w-4" />}
                title="No patients waiting"
                description="Confirmed appointments for today will appear here. Patients are added to the queue when they check in at reception."
              />
            )}
            {queue.data && queue.data.results.length > 0 && (
              <ol className="divide-y divide-grey-line border border-grey-line bg-white">
                {next.map((appointment) => (
                  <li key={appointment.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="w-12 shrink-0 border border-grey-line bg-white px-1 py-1.5 text-center">
                        <p className="text-[9px] font-bold uppercase text-grey-light">{formatTime(appointment.scheduled_at).split(" ")[1]}</p>
                        <p className="text-[14px] font-extrabold leading-none text-navy">{formatTime(appointment.scheduled_at).split(" ")[0]}</p>
                      </div>
                      <div className="min-w-0">
                        <p className="flex items-center gap-2 text-[14px] font-bold text-navy">
                          <Avatar name={appointment.patient_name} size="sm" />
                          <span className="truncate">{appointment.patient_name}</span>
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-grey">
                          {appointment.patient_unified_id || "Guest request"} · {appointment.department_name || "Consultation"}
                          {appointment.token_number ? ` · Token ${appointment.token_number}` : ""}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusChip status={appointment.status} label={appointment.status_display} />
                      {appointment.patient && (
                        <Link
                          to={`/app/doctor/patients/${appointment.patient}`}
                          className="inline-flex h-9 items-center gap-1.5 border border-[#C9D6E3] px-3 text-[10px] font-bold uppercase tracking-[0.08em] text-navy hover:border-navy hover:bg-blue-tint"
                        >
                          Record <ArrowRight aria-hidden="true" className="h-3 w-3" />
                        </Link>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            )}
            {queue.data && queue.data.results.length > 5 && (
              <button
                type="button"
                onClick={() => setShowAll((value) => !value)}
                className="mt-4 text-[11px] font-bold uppercase tracking-[0.08em] text-blue hover:text-navy"
              >
                {showAll ? "Show fewer" : `Show all ${queue.data.results.length}`}
              </button>
            )}
          </div>
        </section>

        <aside className="space-y-7">
          <section aria-labelledby="open-encounters">
            <div className="border-b border-grey-line pb-3">
              <p className="eyebrow text-blue">In progress</p>
              <h2 id="open-encounters" className="mt-1 text-[20px] font-extrabold tracking-[-0.03em] text-navy">
                Open encounters
              </h2>
            </div>
            <div className="mt-4">
              {encounters.isLoading && (
                <div className="space-y-3">
                  {Array.from({ length: 3 }).map((_, index) => <Skeleton key={index} className="h-16 w-full" />)}
                </div>
              )}
              {encounters.isError && <ErrorState message="Open encounters could not be loaded." onRetry={() => encounters.refetch()} />}
              {encounters.data && encounters.data.results.length === 0 && (
                <EmptyState
                  icon={<ClipboardList aria-hidden="true" className="h-4 w-4" />}
                  title="No open encounters"
                  description="Start a consultation from the queue to create a clinical encounter for a patient."
                  tone="plain"
                />
              )}
              <ul className="divide-y divide-grey-line border-y border-grey-line">
                {(encounters.data?.results ?? []).map((encounter) => (
                  <li key={encounter.id} className="py-3.5">
                    <p className="text-[13px] font-bold text-navy">{encounter.patient_name}</p>
                    <p className="mt-0.5 line-clamp-1 text-[11px] text-grey">{encounter.chief_complaint || "Consultation"}</p>
                    <p className="mt-0.5 text-[10px] text-grey-light">
                      {formatRelative(encounter.started_at)} · {encounter.hospital_name}
                    </p>
                    <Link
                      to={`/app/doctor/patients/${encounter.patient}`}
                      className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.08em] text-blue hover:text-navy"
                    >
                      Open record <ArrowRight aria-hidden="true" className="h-3 w-3" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className="border border-grey-line bg-white p-5">
            <p className="inline-flex items-center gap-2 text-[13px] font-bold text-navy">
              <FileHeart aria-hidden="true" className="h-4 w-4 text-blue" /> Cross-hospital care
            </p>
            <p className="mt-2 text-[12px] leading-relaxed text-grey">
              A patient's history from other network hospitals appears only when they grant consent or
              when a care relationship exists here. Search by unified ID at reception.
            </p>
            <LinkButton to="/app/doctor/patients" variant="secondary" size="sm" className="mt-4">
              <QrCode aria-hidden="true" className="h-3.5 w-3.5" /> Look up a patient
            </LinkButton>
          </section>

          <section className="border-l-[3px] border-blue bg-blue-tint p-4">
            <p className="inline-flex items-center gap-2 text-[13px] font-bold text-navy">
              <Activity aria-hidden="true" className="h-4 w-4 text-blue" /> Need a second opinion?
            </p>
            <p className="mt-1.5 text-[12px] leading-relaxed text-grey">
              Record vitals and nursing notes during the visit. Diagnoses and prescriptions remain with
              the treating doctor.
            </p>
          </section>
        </aside>
      </div>
    </>
  );
}
