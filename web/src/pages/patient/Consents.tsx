import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { CalendarClock, CheckCircle2, Info, Plus, ShieldCheck, UserRound, Building2 } from "lucide-react";

import { api, errorDetail, toApiError } from "../../lib/api";
import { formatDateTime, toLocalInput } from "../../lib/format";
import { useMyConsents } from "../../lib/usePatient";
import { usePublicDoctors, usePublicHospitals } from "../../lib/useDirectory";
import type { Consent } from "../../types/api";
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
} from "../../components/ui";

const baseSchema = z.object({
    target_type: z.enum(["doctor", "hospital"]),
    doctor: z.string().optional(),
    hospital: z.string().optional(),
    scope: z.enum(["full_record", "encounters", "prescriptions", "lab_reports", "appointments"]),
    expires_at: z.string().min(1, "Choose an expiry date and time."),
  reason: z.string().max(500, "Keep this under 500 characters.").optional(),
});

const schema = baseSchema.refine(
  (values) => (values.target_type === "doctor" ? !!values.doctor : !!values.hospital),
  {
    path: ["target_type"],
    message: "Choose who should receive access.",
  },
);

type FormValues = z.infer<typeof schema>;

const SCOPES = [
  { value: "full_record", label: "Full record — consultations, prescriptions, labs" },
  { value: "encounters", label: "Consultations only" },
  { value: "prescriptions", label: "Prescriptions only" },
  { value: "lab_reports", label: "Lab reports only" },
  { value: "appointments", label: "Appointments only" },
];

function defaultExpiry() {
  const date = new Date();
  date.setDate(date.getDate() + 30);
  date.setHours(18, 0, 0, 0);
  return toLocalInput(date);
}

export function ConsentsPage() {
  const consents = useMyConsents();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState("active");
  const [granting, setGranting] = useState(false);
  const [revoking, setRevoking] = useState<Consent | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const rows = consents.data?.results ?? [];
  const active = rows.filter((row) => row.status === "active");
  const history = rows.filter((row) => row.status !== "active");

  const revokeMutation = useMutation({
    mutationFn: async (id: string) => api.post(`/consents/${id}/revoke/`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["consents"] });
      setRevoking(null);
    },
    onError: (error) => {
      setActionError(errorDetail(error));
      setRevoking(null);
    },
  });

  const soonest = active
    .map((row) => new Date(row.expires_at).getTime())
    .sort((a, b) => a - b)[0];

  return (
    <>
      <PageHeader
        eyebrow="Consent"
        title="You decide who sees what."
        description="Grant scoped, time-limited access to doctors or hospitals outside your treating hospital. Every change is recorded."
        actions={
          <Button variant="primary" size="sm" onClick={() => { setActionError(null); setGranting(true); }}>
            <Plus aria-hidden="true" className="h-3.5 w-3.5" /> Grant access
          </Button>
        }
      />

      <div className="grid gap-4 border-y border-grey-line py-5 sm:grid-cols-3">
        <div>
          <p className="text-[28px] font-extrabold leading-none tracking-[-0.05em] text-navy">{active.length}</p>
          <p className="eyebrow mt-2 text-grey-light">Active grants</p>
        </div>
        <div>
          <p className="text-[28px] font-extrabold leading-none tracking-[-0.05em] text-navy">
            {soonest ? formatDateTime(new Date(soonest).toISOString()) : "—"}
          </p>
          <p className="eyebrow mt-2 text-grey-light">Next expiry</p>
        </div>
        <div>
          <p className="text-[28px] font-extrabold leading-none tracking-[-0.05em] text-navy">
            {rows.filter((row) => row.is_emergency).length}
          </p>
          <p className="eyebrow mt-2 text-grey-light">Emergency accesses</p>
        </div>
      </div>

      {actionError && (
        <div className="mt-5">
          <Notice tone="error" onDismiss={() => setActionError(null)}>{actionError}</Notice>
        </div>
      )}

      <div className="mt-6 flex items-start gap-3 border-l-[3px] border-blue bg-blue-tint px-4 py-3.5">
        <Info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-blue" />
        <p className="text-[12px] leading-relaxed text-grey">
          Doctors at a hospital where a record was created can see that record as part of your care.
          Consent is for <strong className="font-bold text-navy">cross-hospital</strong> access. It expires
          automatically, and revoking it blocks further views immediately.
        </p>
      </div>

      <div className="mt-7">
        <Tabs
          label="Consent status"
          value={tab}
          onChange={setTab}
          tabs={[
            { id: "active", label: "Active", count: active.length },
            { id: "history", label: "History", count: history.length },
          ]}
        />
      </div>

      <div className="mt-6">
        {consents.isLoading && (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <Skeleton key={index} className="h-24 w-full" />
            ))}
          </div>
        )}
        {consents.isError && <ErrorState message="Your consent records could not be loaded." onRetry={() => consents.refetch()} />}
        {!consents.isLoading && !consents.isError && (tab === "active" ? active : history).length === 0 && (
          <EmptyState
            icon={<ShieldCheck aria-hidden="true" className="h-4 w-4" />}
            title={tab === "active" ? "No active consent" : "No previous grants"}
            description={
              tab === "active"
                ? "Outside clinicians cannot see your cross-hospital history until you grant access. You can choose the scope and expiry."
                : "Grants you revoke or that expire will be listed here."
            }
            action={tab === "active" ? <Button variant="secondary" size="sm" onClick={() => setGranting(true)}>Grant access</Button> : undefined}
          />
        )}

        {(tab === "active" ? active : history).map((consent) => (
          <article key={consent.id} className="mb-3 border border-grey-line bg-white px-5 py-4">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-blue/20 text-blue">
                  {consent.target_type === "doctor" ? (
                    <UserRound aria-hidden="true" className="h-4 w-4" />
                  ) : (
                    <Building2 aria-hidden="true" className="h-4 w-4" />
                  )}
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[15px] font-bold text-navy">{consent.target_name}</h2>
                    <StatusChip status={consent.status} />
                    {consent.is_emergency && (
                      <span className="rounded-[2px] border border-red/25 bg-red/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.08em] text-red">
                        Emergency
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[12px] text-grey">
                    {consent.scope_display} · granted {formatDateTime(consent.created_at)}
                    {consent.granted_by_name ? ` by ${consent.granted_by_name}` : ""}
                  </p>
                  {consent.reason && <p className="mt-1 text-[11px] italic text-grey-light">“{consent.reason}”</p>}
                </div>
              </div>
              <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-navy">
                  <CalendarClock aria-hidden="true" className="h-3.5 w-3.5 text-blue" />
                  {consent.status === "active" ? "Expires" : "Ended"} {formatDateTime(consent.expires_at)}
                </p>
                {consent.status === "active" && (
                  <Button variant="ghost" size="sm" onClick={() => setRevoking(consent)}>
                    Revoke access
                  </Button>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>

      <GrantDialog open={granting} onClose={() => setGranting(false)} />

      <Dialog
        open={!!revoking}
        onClose={() => setRevoking(null)}
        title="Revoke this access?"
        description={revoking ? `${revoking.target_name} will lose access to ${revoking.scope_display.toLowerCase()} immediately.` : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRevoking(null)}>Keep access</Button>
            <Button
              variant="danger"
              loading={revokeMutation.isPending}
              onClick={() => revoking && revokeMutation.mutate(revoking.id)}
            >
              Revoke now
            </Button>
          </>
        }
      >
        <p className="text-[13px] leading-relaxed text-grey">
          The revocation is written to your access log and the clinician is notified. Previously viewed
          information stays in the audit trail, but further views are blocked.
        </p>
      </Dialog>
    </>
  );
}

function GrantDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const doctors = usePublicDoctors();
  const hospitals = usePublicHospitals();
  const queryClient = useQueryClient();
  const [localError, setLocalError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      target_type: "doctor",
      doctor: "",
      hospital: "",
      scope: "full_record",
      expires_at: defaultExpiry(),
      reason: "",
    },
  });

  const targetType = watch("target_type");

  const onSubmit = async (values: FormValues) => {
    setLocalError(null);
    try {
      await api.post("/consents/", {
        target_type: values.target_type,
        doctor: values.target_type === "doctor" ? values.doctor : null,
        hospital: values.target_type === "hospital" ? values.hospital : null,
        scope: values.scope,
        expires_at: new Date(values.expires_at).toISOString(),
        reason: values.reason || "",
      });
      queryClient.invalidateQueries({ queryKey: ["consents"] });
      reset();
      onClose();
    } catch (error) {
      const apiError = toApiError(error);
      setLocalError(apiError.message);
      Object.entries(apiError.fields).forEach(([field, message]) => {
        if (field in baseSchema.shape) {
          setError(field as keyof FormValues, { message: String(message) });
        }
      });
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Grant record access"
      description="Choose a recipient, a scope and an expiry. You can revoke at any time."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="grant-consent" loading={isSubmitting}>Grant access</Button>
        </>
      }
    >
      {localError && <div className="mb-4"><Notice tone="error">{localError}</Notice></div>}
      <form id="grant-consent" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <Field label="Who should receive access?" htmlFor="target-type" required error={errors.target_type?.message}>
          <Select id="target-type" {...register("target_type")} defaultValue="doctor">
            <option value="doctor">A doctor</option>
            <option value="hospital">A hospital</option>
          </Select>
        </Field>

        {targetType === "doctor" ? (
          <Field label="Doctor" htmlFor="grant-doctor" required error={errors.doctor?.message}>
            <Select id="grant-doctor" {...register("doctor")} error={!!errors.doctor} defaultValue="">
              <option value="">Choose a doctor</option>
              {doctors.data?.results.map((doctor) => (
                <option key={doctor.id} value={doctor.id}>
                  Dr {doctor.full_name} — {doctor.specialization}, {doctor.hospital_name}
                </option>
              ))}
            </Select>
          </Field>
        ) : (
          <Field label="Hospital" htmlFor="grant-hospital" required error={errors.hospital?.message}>
            <Select id="grant-hospital" {...register("hospital")} error={!!errors.hospital} defaultValue="">
              <option value="">Choose a hospital</option>
              {hospitals.data?.results.map((hospital) => (
                <option key={hospital.id} value={hospital.id}>
                  {hospital.name} — {hospital.city}
                </option>
              ))}
            </Select>
          </Field>
        )}

        <Field label="What can they see?" htmlFor="grant-scope" required error={errors.scope?.message}>
          <Select id="grant-scope" {...register("scope")} defaultValue="full_record">
            {SCOPES.map((scope) => (
              <option key={scope.value} value={scope.value}>{scope.label}</option>
            ))}
          </Select>
        </Field>

        <Field
          label="Expires at"
          htmlFor="grant-expires"
          required
          error={errors.expires_at?.message}
          hint="Up to 12 months from today. Consent expires automatically."
        >
          <Input id="grant-expires" type="datetime-local" error={!!errors.expires_at} {...register("expires_at")} />
        </Field>

        <Field label="Reason" htmlFor="grant-reason" error={errors.reason?.message} hint="Optional — shown in your access log.">
          <Textarea id="grant-reason" rows={2} {...register("reason")} placeholder="e.g. Second opinion at Vaigai Hospital" />
        </Field>
      </form>

      <div className="mt-4 flex items-start gap-2 border-t border-grey-line pt-3 text-[11px] leading-relaxed text-grey-light">
        <CheckCircle2 aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-green" />
        The grant and its expiry are recorded in your audit trail. The recipient is notified.
      </div>
    </Dialog>
  );
}
