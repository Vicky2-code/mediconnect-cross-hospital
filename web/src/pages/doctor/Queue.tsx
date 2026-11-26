import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CalendarDays,
  CircleCheck,
  Clock3,
  MapPin,
  Play,
  Stethoscope,
  UserRoundCheck,
  UserRoundX,
} from "lucide-react";

import { api, errorDetail } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { formatDate, formatTime, toLocalInput } from "../../lib/format";
import { usePublicDepartments } from "../../lib/useDirectory";
import { useQueue } from "../../lib/useWorkspace";
import type { Appointment } from "../../types/api";
import {
  Avatar,
  Button,
  Dialog,
  EmptyState,
  ErrorState,
  Input,
  Notice,
  PageHeader,
  Select,
  Skeleton,
  Stat,
  StatBand,
  StatusChip,
} from "../../components/ui";

type Action = { appointment: Appointment; kind: "check-in" | "start" | "complete" | "no-show" };

const ACTION_COPY: Record<Action["kind"], { title: string; question: string; confirm: string }> = {
  "check-in": {
    title: "Check in this patient?",
    question: "A token number will be assigned and the patient will move into the waiting list.",
    confirm: "Check in",
  },
  start: {
    title: "Start this consultation?",
    question: "The appointment will move to in consultation and the waiting time will be recorded.",
    confirm: "Start consultation",
  },
  complete: {
    title: "Mark this visit complete?",
    question: "Close the appointment. Record the clinical notes in the patient's encounter separately.",
    confirm: "Complete visit",
  },
  "no-show": {
    title: "Mark as no show?",
    question: "The slot will be released and the status will be recorded in the audit trail.",
    confirm: "Mark no show",
  },
};

export function QueuePage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [date, setDate] = useState(() => toLocalInput(new Date()).slice(0, 10));
  const [department, setDepartment] = useState("");
  const [action, setAction] = useState<Action | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const departments = usePublicDepartments();
  const queue = useQueue(date, department);

  const mutation = useMutation({
    mutationFn: async ({ appointment, kind }: Action) =>
      api.post(`/appointments/${appointment.id}/${kind}/`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workspace", "queue"] });
      queryClient.invalidateQueries({ queryKey: ["workspace", "appointment-summary"] });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      setAction(null);
    },
    onError: (error) => {
      setActionError(errorDetail(error));
      setAction(null);
    },
  });

  const canManage = !!user && user.role !== "patient";

  return (
    <>
      <PageHeader
        eyebrow="Clinic"
        title={user?.role === "doctor" ? "Your consultation queue." : "Today's queue."}
        description="Check patients in, call the next consultation and keep the waiting list moving."
        actions={
          user?.role === "doctor" ? (
            <Link to="/app/doctor" className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-blue hover:text-navy">
              My overview <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
            </Link>
          ) : undefined
        }
      />

      <div className="flex flex-col gap-4 border-y border-grey-line py-5 sm:flex-row sm:items-end">
        <div className="sm:w-56">
          <label className="label" htmlFor="queue-date">Date</label>
          <Input id="queue-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
        </div>
        <div className="sm:w-72">
          <label className="label" htmlFor="queue-department">Department</label>
          <Select id="queue-department" value={department} onChange={(event) => setDepartment(event.target.value)}>
            <option value="">All departments</option>
            {departments.data?.results.map((item) => (
              <option key={item.id} value={item.id}>{item.name} — {item.hospital_name}</option>
            ))}
          </Select>
        </div>
        <p className="text-[12px] text-grey-light sm:ml-auto">
          {queue.data ? `${formatDate(queue.data.date)} · ${queue.data.count} appointments` : "Loading schedule…"}
        </p>
      </div>

      {actionError && (
        <div className="mt-5">
          <Notice tone="error" onDismiss={() => setActionError(null)}>{actionError}</Notice>
        </div>
      )}

      {queue.data && (
        <section className="mt-6 border-y border-grey-line py-6">
          <StatBand>
            <div className="pr-4"><Stat value={queue.data.count} label="Scheduled" /></div>
            <div className="px-4"><Stat value={queue.data.checked_in} label="Checked in" /></div>
            <div className="px-4"><Stat value={queue.data.in_consultation} label="In consultation" /></div>
            <div className="pl-4"><Stat value={queue.data.count - queue.data.checked_in - queue.data.in_consultation} label="Awaiting" /></div>
          </StatBand>
        </section>
      )}

      <div className="mt-6">
        {queue.isLoading && (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="border border-grey-line bg-white px-5 py-4">
                <Skeleton className="h-3 w-28" />
                <Skeleton className="mt-2 h-5 w-1/2" />
              </div>
            ))}
          </div>
        )}
        {queue.isError && (
          <ErrorState
            title="Queue unavailable"
            message="The appointment service could not load this queue. Check the API connection and try again."
            onRetry={() => queue.refetch()}
          />
        )}
        {queue.data && queue.data.results.length === 0 && (
          <EmptyState
            icon={<CalendarDays aria-hidden="true" className="h-4 w-4" />}
            title="No appointments in this queue"
            description="There are no confirmed appointments for the selected date and department. Change the filters or book a visit."
          />
        )}

        {queue.data && queue.data.results.length > 0 && (
          <ol className="divide-y divide-grey-line border border-grey-line bg-white">
            {queue.data.results.map((appointment, index) => (
              <li key={appointment.id} className="grid gap-4 px-5 py-4 sm:grid-cols-[52px_1fr_auto] sm:items-center">
                <div className="flex items-center gap-3 sm:block">
                  <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-grey-light">#{index + 1}</p>
                  <p className="text-[13px] font-bold text-navy sm:mt-1">{formatTime(appointment.scheduled_at)}</p>
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusChip status={appointment.status} label={appointment.status_display} />
                    {appointment.token_number && (
                      <span className="font-mono text-[11px] font-bold text-blue">Token {appointment.token_number}</span>
                    )}
                    {appointment.wait_minutes != null && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-grey-light">
                        <Clock3 aria-hidden="true" className="h-3 w-3" /> {appointment.wait_minutes} min waiting
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 flex items-center gap-2 text-[15px] font-bold tracking-[-0.02em] text-navy">
                    <Avatar name={appointment.patient_name} size="sm" />
                    {appointment.patient_name}
                    {appointment.patient_unified_id && (
                      <span className="font-mono text-[10px] font-normal text-blue">{appointment.patient_unified_id}</span>
                    )}
                  </p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-grey">
                    <span className="inline-flex items-center gap-1.5"><Stethoscope aria-hidden="true" className="h-3 w-3 text-blue" /> Dr {appointment.doctor_name}</span>
                    <span className="inline-flex items-center gap-1.5"><MapPin aria-hidden="true" className="h-3 w-3 text-blue" /> {appointment.hospital_name}</span>
                    {appointment.department_name && <span>{appointment.department_name}</span>}
                  </p>
                  {appointment.reason && <p className="mt-1.5 text-[12px] italic text-grey-light">“{appointment.reason}”</p>}
                </div>

                <div className="flex flex-wrap gap-2">
                  {canManage && appointment.status === "confirmed" && (
                    <Button variant="secondary" size="sm" onClick={() => setAction({ appointment, kind: "check-in" })}>
                      <UserRoundCheck aria-hidden="true" className="h-3.5 w-3.5" /> Check in
                    </Button>
                  )}
                  {canManage && appointment.status === "checked_in" && (
                    <Button variant="primary" size="sm" onClick={() => setAction({ appointment, kind: "start" })}>
                      <Play aria-hidden="true" className="h-3.5 w-3.5" /> Start
                    </Button>
                  )}
                  {canManage && appointment.status === "in_consultation" && (
                    <Button variant="navy" size="sm" onClick={() => setAction({ appointment, kind: "complete" })}>
                      <CircleCheck aria-hidden="true" className="h-3.5 w-3.5" /> Complete
                    </Button>
                  )}
                  {canManage && ["confirmed", "checked_in"].includes(appointment.status) && (
                    <Button variant="ghost" size="sm" onClick={() => setAction({ appointment, kind: "no-show" })}>
                      <UserRoundX aria-hidden="true" className="h-3.5 w-3.5" /> No show
                    </Button>
                  )}
                  {appointment.patient && (
                    <Link
                      to={`/app/doctor/patients/${appointment.patient}`}
                      className="inline-flex h-9 items-center gap-1.5 border border-transparent px-3 text-[10px] font-bold uppercase tracking-[0.08em] text-blue hover:bg-blue-tint"
                    >
                      Record <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>

      <Dialog
        open={!!action}
        onClose={() => setAction(null)}
        title={action ? ACTION_COPY[action.kind].title : ""}
        description={action ? ACTION_COPY[action.kind].question : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={() => setAction(null)}>Go back</Button>
            <Button
              loading={mutation.isPending}
              onClick={() => action && mutation.mutate(action)}
            >
              {action ? ACTION_COPY[action.kind].confirm : "Confirm"}
            </Button>
          </>
        }
      >
        {action && (
          <p className="text-[13px] leading-relaxed text-grey">
            {action.appointment.patient_name} · {formatTime(action.appointment.scheduled_at)} · Dr {" "}
            {action.appointment.doctor_name}
          </p>
        )}
      </Dialog>
    </>
  );
}
