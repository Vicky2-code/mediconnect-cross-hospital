import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Activity, ArrowRight, ClipboardList, Clock3, UserRoundCheck } from "lucide-react";

import { api, errorDetail } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { formatTime, toLocalInput } from "../../lib/format";
import { useAppointmentSummary, useQueue } from "../../lib/useWorkspace";
import type { Appointment } from "../../types/api";
import {
  Avatar,
  Button,
  EmptyState,
  ErrorState,
  Input,
  Notice,
  PageHeader,
  Skeleton,
  Stat,
  StatBand,
  StatusChip,
} from "../../components/ui";

export function NurseToday() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [date, setDate] = useState(() => toLocalInput(new Date()).slice(0, 10));
  const [error, setError] = useState<string | null>(null);
  const [checkedIn, setCheckedIn] = useState<string | null>(null);
  const summary = useAppointmentSummary();
  const queue = useQueue(date);

  const checkIn = useMutation({
    mutationFn: async (appointment: Appointment) => api.post(`/appointments/${appointment.id}/check-in/`),
    onSuccess: (_, appointment) => {
      setCheckedIn(appointment.patient_name);
      queryClient.invalidateQueries();
    },
    onError: (mutationError) => setError(errorDetail(mutationError)),
  });

  return (
    <>
      <PageHeader
        eyebrow="Nursing station"
        title={user ? `Good day, ${user.first_name}.` : "Nursing station."}
        description="Receive patients, record vitals and add nursing notes. Clinical diagnoses remain with the treating doctor."
        actions={
          <Link to="/app/doctor/patients" className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-blue hover:text-navy">
            Find a patient <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
          </Link>
        }
      />

      {error && <div className="mb-5"><Notice tone="error" onDismiss={() => setError(null)}>{error}</Notice></div>}
      {checkedIn && <div className="mb-5"><Notice tone="success" onDismiss={() => setCheckedIn(null)}>{checkedIn} has been checked in and assigned a token.</Notice></div>}

      <section className="border-y border-grey-line py-6">
        {summary.isLoading ? (
          <div className="grid gap-4 sm:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16" />)}</div>
        ) : summary.data ? (
          <StatBand>
            <div className="pr-4"><Stat value={summary.data.today_total} label="Today's visits" /></div>
            <div className="px-4"><Stat value={summary.data.checked_in} label="Checked in" /></div>
            <div className="px-4"><Stat value={summary.data.in_consultation} label="In consultation" /></div>
            <div className="pl-4"><Stat value={summary.data.completed} label="Completed" /></div>
          </StatBand>
        ) : (
          <ErrorState message="Today's summary could not be loaded." onRetry={() => summary.refetch()} />
        )}
      </section>

      <div className="mt-6 flex items-center gap-4">
        <label className="label mb-0" htmlFor="nurse-date">Schedule for</label>
        <Input id="nurse-date" type="date" className="w-48" value={date} onChange={(event) => setDate(event.target.value)} />
      </div>

      <section className="mt-6" aria-labelledby="nurse-queue">
        <div className="border-b border-grey-line pb-3">
          <p className="eyebrow text-blue">Reception</p>
          <h2 id="nurse-queue" className="mt-1 text-[20px] font-extrabold tracking-[-0.03em] text-navy">
            Patients to receive
          </h2>
        </div>

        <div className="mt-5">
          {queue.isLoading && (
            <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20" />)}</div>
          )}
          {queue.isError && <ErrorState message="The queue could not be loaded." onRetry={() => queue.refetch()} />}
          {queue.data?.results.length === 0 && (
            <EmptyState
              icon={<Clock3 aria-hidden="true" className="h-4 w-4" />}
              title="No patients to receive"
              description="Confirmed appointments for the selected date will appear here. Check in patients as they arrive at reception."
            />
          )}
          <ul className="divide-y divide-grey-line border border-grey-line bg-white">
            {(queue.data?.results ?? []).map((appointment) => (
              <li key={appointment.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar name={appointment.patient_name} size="md" />
                  <div className="min-w-0">
                    <p className="text-[14px] font-bold text-navy">{appointment.patient_name}</p>
                    <p className="mt-0.5 text-[11px] text-grey">
                      {appointment.patient_unified_id || "Guest request"} · {formatTime(appointment.scheduled_at)} · Dr {" "}
                      {appointment.doctor_name}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusChip status={appointment.status} label={appointment.status_display} />
                  {appointment.status === "confirmed" && (
                    <Button variant="primary" size="sm" loading={checkIn.isPending} onClick={() => checkIn.mutate(appointment)}>
                      <UserRoundCheck aria-hidden="true" className="h-3.5 w-3.5" /> Check in
                    </Button>
                  )}
                  {appointment.patient && (
                    <Link
                      to={`/app/doctor/patients/${appointment.patient}`}
                      className="inline-flex h-9 items-center gap-1.5 border border-[#C9D6E3] px-3 text-[10px] font-bold uppercase tracking-[0.08em] text-navy hover:border-navy hover:bg-blue-tint"
                    >
                      Vitals & notes <ArrowRight aria-hidden="true" className="h-3 w-3" />
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mt-8 grid gap-5 sm:grid-cols-2">
        <div className="border border-grey-line bg-white p-5">
          <p className="inline-flex items-center gap-2 text-[13px] font-bold text-navy">
            <Activity aria-hidden="true" className="h-4 w-4 text-blue" /> Vitals first
          </p>
          <p className="mt-2 text-[12px] leading-relaxed text-grey">
            Open a patient's record to record temperature, pulse, blood pressure and oxygen saturation before
            the doctor's consultation. Measurements attach to the encounter.
          </p>
        </div>
        <div className="border border-grey-line bg-white p-5">
          <p className="inline-flex items-center gap-2 text-[13px] font-bold text-navy">
            <ClipboardList aria-hidden="true" className="h-4 w-4 text-blue" /> Scope of care
          </p>
          <p className="mt-2 text-[12px] leading-relaxed text-grey">
            Nurses can add nursing notes and vitals for patients at their hospital. Diagnosis, prescriptions
            and encounter closure are restricted to doctors.
          </p>
        </div>
      </section>
    </>
  );
}
