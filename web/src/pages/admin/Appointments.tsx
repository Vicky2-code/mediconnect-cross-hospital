import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { CalendarCheck, Check, Clock3, MapPin } from "lucide-react";

import { api, errorDetail } from "../../lib/api";
import { formatDateTime, formatTime } from "../../lib/format";
import { useAppointments, useGuestRequests } from "../../lib/useWorkspace";
import type { Appointment } from "../../types/api";
import {
  Button,
  Dialog,
  EmptyState,
  ErrorState,
  Input,
  Notice,
  PageHeader,
  Select,
  Skeleton,
  StatusChip,
  Tabs,
} from "../../components/ui";

const STATUSES = ["requested", "confirmed", "checked_in", "in_consultation", "completed", "cancelled", "no_show"];

export function AdminAppointments() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get("tab") === "guest" ? "guest" : "all";
  const [status, setStatus] = useState("");
  const [date, setDate] = useState("");
  const [selected, setSelected] = useState<Appointment | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const appointmentParams: Record<string, string> = {};
  if (status) appointmentParams.status = status;
  if (date) appointmentParams.date = date;
  const appointments = useAppointments(appointmentParams);
  const guests = useGuestRequests(status || undefined);

  const confirm = useMutation({
    mutationFn: async (appointment: Appointment) => api.post(`/appointments/${appointment.id}/confirm/`),
    onSuccess: (_, appointment) => {
      queryClient.invalidateQueries();
      setNotice(`${appointment.patient_name}'s request was confirmed.`);
    },
    onError: (mutationError) => setError(errorDetail(mutationError)),
  });

  const rows = tab === "guest" ? (guests.data?.results ?? []) : (appointments.data?.results ?? []);
  const loading = tab === "guest" ? guests.isLoading : appointments.isLoading;
  const failed = tab === "guest" ? guests.isError : appointments.isError;
  const retry = () => (tab === "guest" ? guests.refetch() : appointments.refetch());

  return (
    <>
      <PageHeader
        eyebrow="Scheduling"
        title="Appointments."
        description="Review confirmed visits and guest requests across your scope. Confirm requests after checking the available slot."
      />

      {notice && <div className="mb-5"><Notice tone="success" onDismiss={() => setNotice(null)}>{notice}</Notice></div>}
      {error && <div className="mb-5"><Notice tone="error" onDismiss={() => setError(null)}>{error}</Notice></div>}

      <Tabs
        label="Appointment views"
        value={tab}
        onChange={(value) => setSearchParams(value === "guest" ? { tab: "guest" } : {})}
        tabs={[
          { id: "all", label: "All appointments", count: appointments.data?.count },
          { id: "guest", label: "Guest requests", count: guests.data?.count },
        ]}
      />

      <form onSubmit={(event) => event.preventDefault()} className="flex flex-col gap-3 border-b border-grey-line py-5 sm:flex-row sm:items-end">
        <div className="sm:w-56">
          <label className="label" htmlFor="appointment-status">Status</label>
          <Select id="appointment-status" value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">All statuses</option>
            {STATUSES.map((item) => <option key={item} value={item}>{item.replace(/_/g, " ")}</option>)}
          </Select>
        </div>
        <div className="sm:w-56">
          <label className="label" htmlFor="appointment-date">Date</label>
          <Input id="appointment-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} disabled={tab === "guest"} />
        </div>
        <p className="text-[11px] text-grey-light sm:ml-auto">
          {tab === "guest" ? "Guest requests have no linked patient record until confirmed." : "Appointments are ordered by most recent slot."}
        </p>
      </form>

      <div className="mt-6">
        {loading && <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20" />)}</div>}
        {failed && <ErrorState message="Appointments could not be loaded." onRetry={retry} />}
        {!loading && !failed && rows.length === 0 && (
          <EmptyState
            icon={<CalendarCheck aria-hidden="true" className="h-4 w-4" />}
            title={tab === "guest" ? "No guest requests" : "No appointments match"}
            description={tab === "guest" ? "Requests submitted through the public booking form will appear here for confirmation." : "Change the filters to see more appointments."}
          />
        )}
        {rows.length > 0 && (
          <div className="table-wrap border border-grey-line bg-white">
            <table className="data-table">
              <thead><tr><th>When</th><th>Patient</th><th>Doctor</th><th>Hospital</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {rows.map((appointment) => (
                  <tr key={appointment.id}>
                    <td className="whitespace-nowrap">
                      <span className="font-semibold">{formatDateTime(appointment.scheduled_at)}</span>
                      <span className="block text-[11px] text-grey-light">{appointment.duration_minutes} min</span>
                    </td>
                    <td>
                      <span className="font-semibold">{appointment.patient_name}</span>
                      <span className="block text-[11px] text-grey-light">
                        {appointment.patient_unified_id || (appointment.is_guest ? "Guest request" : "—")}
                      </span>
                    </td>
                    <td>Dr {appointment.doctor_name}</td>
                    <td>{appointment.hospital_name}</td>
                    <td><StatusChip status={appointment.status} label={appointment.status_display} /></td>
                    <td>
                      <div className="flex flex-wrap gap-1">
                        <Button variant="ghost" size="sm" onClick={() => setSelected(appointment)}>Details</Button>
                        {appointment.status === "requested" && (
                          <Button variant="secondary" size="sm" loading={confirm.isPending} onClick={() => confirm.mutate(appointment)}>
                            <Check aria-hidden="true" className="h-3.5 w-3.5" /> Confirm
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Dialog
        open={!!selected}
        onClose={() => setSelected(null)}
        title="Appointment details"
        description={selected ? `${selected.status_display} · ${formatDateTime(selected.scheduled_at)}` : undefined}
        footer={<Button variant="secondary" onClick={() => setSelected(null)}>Close</Button>}
      >
        {selected && (
          <dl className="space-y-3 text-[13px]">
            {[
              ["Patient", selected.patient_name],
              ["Unified ID", selected.patient_unified_id || "—"],
              ["Phone", selected.patient_phone || "—"],
              ["Email", selected.guest_email || "—"],
              ["Doctor", `Dr ${selected.doctor_name}`],
              ["Department", selected.department_name || "—"],
              ["Hospital", selected.hospital_name],
              ["Token", selected.token_number || "Not assigned"],
              ["Reason", selected.reason || "—"],
              ["Notes", selected.notes || "—"],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 border-b border-grey-line/70 pb-2 last:border-0">
                <dt className="text-grey">{label}</dt>
                <dd className="max-w-[60%] text-right font-semibold text-navy">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {selected && (
          <p className="mt-4 flex items-center gap-2 text-[11px] text-grey-light">
            <MapPin aria-hidden="true" className="h-3.5 w-3.5" /> {selected.hospital_name}
            <Clock3 aria-hidden="true" className="ml-2 h-3.5 w-3.5" /> {formatTime(selected.scheduled_at)}
          </p>
        )}
      </Dialog>
    </>
  );
}
