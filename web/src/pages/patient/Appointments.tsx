import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import {
  CalendarClock,
  CalendarDays,
  CalendarPlus,
  CircleSlash,
  Clock3,
  MapPin,
  RotateCcw,
} from "lucide-react";

import { api, errorDetail, toApiError } from "../../lib/api";
import { formatDateTime, nextClinicSlot, toLocalInput } from "../../lib/format";
import { useMyAppointments } from "../../lib/usePatient";
import { usePublicDoctors } from "../../lib/useDirectory";
import type { Appointment } from "../../types/api";
import {
  Button,
  Dialog,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Notice,
  PageHeader,
  Select,
  Skeleton,
  StatusChip,
  Tabs,
  Textarea,
  cn,
} from "../../components/ui";

const bookSchema = z.object({
  doctor: z.string().min(1, "Choose a doctor."),
  scheduled_at: z.string().min(1, "Choose a date and time."),
  reason: z.string().max(300, "Keep this under 300 characters.").optional(),
});
type BookValues = z.infer<typeof bookSchema>;

const rescheduleSchema = z.object({
  scheduled_at: z.string().min(1, "Choose a new date and time."),
});
type RescheduleValues = z.infer<typeof rescheduleSchema>;

const cancelSchema = z.object({
  reason: z.string().min(3, "Give a short reason."),
});
type CancelValues = z.infer<typeof cancelSchema>;

type Filter = "upcoming" | "past" | "all" | "cancelled";

type MutationLike<TVariables> = {
  isPending: boolean;
  mutate: (
    variables: TVariables,
    options?: {
      onError?: (error: unknown) => void;
      onSuccess?: () => void;
    },
  ) => void;
};

export function PatientAppointments() {
  const appointments = useMyAppointments();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<Filter>("upcoming");
  const [booking, setBooking] = useState(false);
  const [rescheduling, setRescheduling] = useState<Appointment | null>(null);
  const [cancelling, setCancelling] = useState<Appointment | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const rows = appointments.data?.results ?? [];
  const now = Date.now();

  const filtered = useMemo(() => {
    switch (filter) {
      case "upcoming":
        return rows.filter(
          (row) =>
            ["requested", "confirmed", "checked_in", "in_consultation"].includes(row.status) &&
            new Date(row.scheduled_at).getTime() >= now - 3600_000,
        );
      case "past":
        return rows.filter(
          (row) =>
            ["completed", "no_show"].includes(row.status) ||
            new Date(row.scheduled_at).getTime() < now - 3600_000,
        );
      case "cancelled":
        return rows.filter((row) => row.status === "cancelled");
      default:
        return rows;
    }
  }, [rows, filter, now]);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["appointments"] });
    queryClient.invalidateQueries({ queryKey: ["patient", "record"] });
    queryClient.invalidateQueries({ queryKey: ["notifications"] });
  };

  const cancelMutation = useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) =>
      api.post(`/appointments/${id}/cancel/`, { reason }),
    onSuccess: () => {
      invalidate();
      setCancelling(null);
    },
  });

  const rescheduleMutation = useMutation({
    mutationFn: async ({ id, scheduled_at }: { id: string; scheduled_at: string }) =>
      api.post(`/appointments/${id}/reschedule/`, { scheduled_at: new Date(scheduled_at).toISOString() }),
    onSuccess: () => {
      invalidate();
      setRescheduling(null);
    },
  });

  const upcomingCount = rows.filter(
    (row) =>
      ["requested", "confirmed", "checked_in", "in_consultation"].includes(row.status) &&
      new Date(row.scheduled_at).getTime() >= now - 3600_000,
  ).length;

  return (
    <>
      <PageHeader
        eyebrow="Appointments"
        title="Your visits."
        description="Book with any network doctor, reschedule a confirmed slot, or cancel when plans change."
        actions={
          <Button variant="primary" size="sm" onClick={() => { setActionError(null); setBooking(true); }}>
            <CalendarPlus aria-hidden="true" className="h-3.5 w-3.5" /> New appointment
          </Button>
        }
      />

      {actionError && (
        <div className="mb-5">
          <Notice tone="error" onDismiss={() => setActionError(null)}>
            {actionError}
          </Notice>
        </div>
      )}

      <Tabs
        label="Appointment filters"
        value={filter}
        onChange={(value) => setFilter(value as Filter)}
        tabs={[
          { id: "upcoming", label: "Upcoming", count: upcomingCount },
          { id: "past", label: "Past" },
          { id: "cancelled", label: "Cancelled" },
          { id: "all", label: "All" },
        ]}
      />

      <div className="mt-6">
        {appointments.isLoading && (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="border border-grey-line p-5">
                <Skeleton className="h-3 w-32" />
                <Skeleton className="mt-2 h-5 w-2/3" />
                <Skeleton className="mt-2 h-3 w-1/2" />
              </div>
            ))}
          </div>
        )}
        {appointments.isError && (
          <ErrorState message="Your appointments could not be loaded." onRetry={() => appointments.refetch()} />
        )}
        {!appointments.isLoading && !appointments.isError && filtered.length === 0 && (
          <EmptyState
            icon={<CalendarDays aria-hidden="true" className="h-4 w-4" />}
            title={filter === "upcoming" ? "No upcoming visits" : `No ${filter} appointments`}
            description={
              filter === "upcoming"
                ? "Book a consultation with a doctor at any network hospital. Your unified ID links the visit to your record."
                : "Try another filter to see more of your appointment history."
            }
            action={
              filter === "upcoming" ? (
                <Button variant="secondary" size="sm" onClick={() => setBooking(true)}>
                  Book a visit
                </Button>
              ) : undefined
            }
          />
        )}

        {filtered.map((appointment) => (
          <article
            key={appointment.id}
            className={cn(
              "border border-grey-line bg-white",
              new Date(appointment.scheduled_at).getTime() < now && "bg-grey-paper/40",
            )}
          >
            <div className="grid gap-4 px-5 py-4 sm:grid-cols-[92px_1fr_auto] sm:items-start">
              <div className="flex items-center gap-3 sm:block">
                <div className="border border-grey-line bg-white px-3 py-2 text-center">
                  <p className="text-[9px] font-bold uppercase tracking-[0.1em] text-grey-light">
                    {new Intl.DateTimeFormat("en-IN", { month: "short" }).format(new Date(appointment.scheduled_at))}
                  </p>
                  <p className="text-[22px] font-extrabold leading-none tracking-[-0.04em] text-navy">
                    {new Date(appointment.scheduled_at).getDate()}
                  </p>
                </div>
                <p className="text-[11px] text-grey sm:mt-1.5 sm:block">
                  {new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true }).format(
                    new Date(appointment.scheduled_at),
                  )}
                </p>
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusChip status={appointment.status} label={appointment.status_display} />
                  {appointment.token_number && (
                    <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-blue">
                      Token {appointment.token_number}
                    </span>
                  )}
                  {appointment.is_guest && (
                    <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-grey-light">Guest request</span>
                  )}
                </div>
                <h2 className="mt-2 text-[16px] font-bold tracking-[-0.02em] text-navy">
                  Dr {appointment.doctor_name}
                  <span className="ml-2 text-[12px] font-normal text-grey">
                    {appointment.department_name || "Consultation"}
                  </span>
                </h2>
                <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-grey">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin aria-hidden="true" className="h-3 w-3 text-blue" /> {appointment.hospital_name}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock3 aria-hidden="true" className="h-3 w-3 text-blue" /> {appointment.duration_minutes} minutes
                  </span>
                </p>
                {appointment.reason && (
                  <p className="mt-2 max-w-[70ch] text-[12px] leading-relaxed text-grey">{appointment.reason}</p>
                )}
                {appointment.status === "cancelled" && appointment.cancellation_reason && (
                  <p className="mt-2 text-[11px] text-red">Cancelled: {appointment.cancellation_reason}</p>
                )}
              </div>

              <div className="flex flex-wrap gap-2 sm:flex-col">
                {["requested", "confirmed"].includes(appointment.status) && (
                  <Button variant="secondary" size="sm" onClick={() => setRescheduling(appointment)}>
                    <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" /> Reschedule
                  </Button>
                )}
                {["requested", "confirmed", "checked_in"].includes(appointment.status) && (
                  <Button variant="ghost" size="sm" onClick={() => setCancelling(appointment)}>
                    <CircleSlash aria-hidden="true" className="h-3.5 w-3.5" /> Cancel
                  </Button>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>

      <BookDialog
        open={booking}
        onClose={() => setBooking(false)}
        onSuccess={() => invalidate()}
      />

      <RescheduleDialog
        appointment={rescheduling}
        onClose={() => setRescheduling(null)}
        onError={setActionError}
        mutation={rescheduleMutation}
      />

      <CancelDialog
        appointment={cancelling}
        onClose={() => setCancelling(null)}
        onError={setActionError}
        mutation={cancelMutation}
      />
    </>
  );
}

function BookDialog({
  open,
  onClose,
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const doctors = usePublicDoctors();
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<BookValues>({
    resolver: zodResolver(bookSchema),
    defaultValues: { doctor: "", scheduled_at: nextClinicSlot(1, 10, 0), reason: "" },
  });
  const [localError, setLocalError] = useState<string | null>(null);

  const onSubmit = async (values: BookValues) => {
    setLocalError(null);
    try {
      await api.post("/appointments/", {
        doctor: values.doctor,
        scheduled_at: new Date(values.scheduled_at).toISOString(),
        reason: values.reason || "",
      });
      reset();
      onSuccess();
      onClose();
    } catch (error) {
      const apiError = toApiError(error);
      setLocalError(apiError.message);
      Object.entries(apiError.fields).forEach(([field, message]) => {
        if (field in bookSchema.shape) {
          setError(field as keyof BookValues, { message: String(message) });
        }
      });
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Book an appointment"
      description="Choose a doctor and a time. The slot is confirmed immediately unless another patient has it."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="book-appointment" loading={isSubmitting}>Confirm booking</Button>
        </>
      }
    >
      {localError && <div className="mb-4"><Notice tone="error">{localError}</Notice></div>}
      <form id="book-appointment" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <Field label="Doctor" htmlFor="book-doctor" required error={errors.doctor?.message}>
          <Select id="book-doctor" error={!!errors.doctor} {...register("doctor")} defaultValue="">
            <option value="">Choose a doctor</option>
            {doctors.data?.results.map((doctor) => (
              <option key={doctor.id} value={doctor.id}>
                Dr {doctor.full_name} — {doctor.specialization}, {doctor.hospital_city}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          label="Date and time"
          htmlFor="book-when"
          required
          error={errors.scheduled_at?.message}
          hint="Appointments are held in 20-minute slots."
        >
          <Input id="book-when" type="datetime-local" error={!!errors.scheduled_at} {...register("scheduled_at")} />
        </Field>
        <Field label="Reason for visit" htmlFor="book-reason" error={errors.reason?.message}>
          <Textarea id="book-reason" rows={3} {...register("reason")} placeholder="Briefly describe the concern" />
        </Field>
      </form>
      <p className="mt-4 text-[11px] leading-relaxed text-grey-light">
        Double bookings are rejected by the server. If the slot is taken, choose another time.
      </p>
    </Dialog>
  );
}

function RescheduleDialog({
  appointment,
  onClose,
  onError,
  mutation,
}: {
  appointment: Appointment | null;
  onClose: () => void;
  onError: (message: string) => void;
  mutation: MutationLike<{ id: string; scheduled_at: string }>;
}) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<RescheduleValues>({
    resolver: zodResolver(rescheduleSchema),
    defaultValues: { scheduled_at: nextClinicSlot(2, 10, 0) },
  });

  const onSubmit = (values: RescheduleValues) => {
    if (!appointment) return;
    mutation.mutate(
      { id: appointment.id, scheduled_at: values.scheduled_at },
      {
        onError: (error) => {
          onError(errorDetail(error));
          onClose();
        },
        onSuccess: () => reset(),
      },
    );
  };

  return (
    <Dialog
      open={!!appointment}
      onClose={onClose}
      title="Reschedule appointment"
      description={appointment ? `Dr ${appointment.doctor_name} · ${appointment.hospital_name}` : undefined}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Keep current time</Button>
          <Button type="submit" form="reschedule-appointment" loading={mutation.isPending}>Save new time</Button>
        </>
      }
    >
      <form id="reschedule-appointment" onSubmit={handleSubmit(onSubmit)} noValidate>
        <Field
          label="New date and time"
          htmlFor="reschedule-when"
          required
          error={errors.scheduled_at?.message}
          hint={appointment ? `Current: ${formatDateTime(appointment.scheduled_at)}` : undefined}
        >
          <Input id="reschedule-when" type="datetime-local" error={!!errors.scheduled_at} {...register("scheduled_at")} />
        </Field>
      </form>
    </Dialog>
  );
}

function CancelDialog({
  appointment,
  onClose,
  onError,
  mutation,
}: {
  appointment: Appointment | null;
  onClose: () => void;
  onError: (message: string) => void;
  mutation: MutationLike<{ id: string; reason: string }>;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CancelValues>({
    resolver: zodResolver(cancelSchema),
    defaultValues: { reason: "" },
  });

  const onSubmit = (values: CancelValues) => {
    if (!appointment) return;
    mutation.mutate(
      { id: appointment.id, reason: values.reason },
      {
        onError: (error) => {
          onError(errorDetail(error));
          onClose();
        },
      },
    );
  };

  return (
    <Dialog
      open={!!appointment}
      onClose={onClose}
      title="Cancel this appointment?"
      description={appointment ? `${formatDateTime(appointment.scheduled_at)} with Dr ${appointment.doctor_name}` : undefined}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Keep appointment</Button>
          <Button variant="danger" type="submit" form="cancel-appointment" loading={mutation.isPending}>
            Cancel appointment
          </Button>
        </>
      }
    >
      <form id="cancel-appointment" onSubmit={handleSubmit(onSubmit)} noValidate>
        <Field label="Reason" htmlFor="cancel-reason" required error={errors.reason?.message} hint="The care team sees this reason.">
          <Input id="cancel-reason" error={!!errors.reason} {...register("reason")} placeholder="e.g. Plans changed" />
        </Field>
      </form>
      <p className="mt-4 flex items-center gap-1.5 text-[11px] text-grey-light">
        <CalendarClock aria-hidden="true" className="h-3.5 w-3.5" /> Cancelling frees the slot for another patient.
      </p>
    </Dialog>
  );
}
