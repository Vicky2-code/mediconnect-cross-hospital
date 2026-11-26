import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2 } from "lucide-react";

import { api, toApiError } from "../lib/api";
import { formatDateTime, nextClinicSlot } from "../lib/format";
import { usePublicDepartments, usePublicDoctors, usePublicHospitals } from "../lib/useDirectory";
import type { GuestRequestResult } from "../types/api";
import { Button, Field, Input, Notice, Select, Textarea } from "./ui";

const schema = z.object({
  hospital: z.string().min(1, "Choose a hospital."),
  department: z.string().optional(),
  doctor: z.string().optional(),
  scheduled_at: z.string().min(1, "Choose a date and time."),
  name: z.string().min(2, "Enter your full name."),
  phone: z.string().min(10, "Enter a phone number we can reach you on."),
  email: z.string().email("Enter a valid email address.").or(z.literal("")).optional(),
  reason: z.string().max(500, "Keep this under 500 characters.").optional(),
});

type GuestForm = z.infer<typeof schema>;

export function GuestBookingForm({
  defaultHospitalId = "",
  defaultDoctorId = "",
  showHeading = true,
}: {
  defaultHospitalId?: string;
  defaultDoctorId?: string;
  showHeading?: boolean;
}) {
  const hospitals = usePublicHospitals();
  const departments = usePublicDepartments();
  const doctors = usePublicDoctors();
  const [result, setResult] = useState<GuestRequestResult | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<GuestForm>({
    resolver: zodResolver(schema),
    defaultValues: {
      hospital: defaultHospitalId,
      department: "",
      doctor: defaultDoctorId,
      scheduled_at: nextClinicSlot(2, 10, 0),
      name: "",
      phone: "",
      email: "",
      reason: "",
    },
  });

  const selectedHospital = watch("hospital");
  const hospitalDepartments = (departments.data?.results ?? []).filter(
    (department) => department.hospital === selectedHospital,
  );
  const hospitalDoctors = (doctors.data?.results ?? []).filter(
    (doctor) => doctor.hospital_id === selectedHospital,
  );

  const onSubmit = async (values: GuestForm) => {
    setServerError(null);
    try {
      const response = await api.post<GuestRequestResult>("/appointments/guest/", {
        hospital: values.hospital,
        department: values.department || null,
        doctor: values.doctor || null,
        scheduled_at: new Date(values.scheduled_at).toISOString(),
        name: values.name,
        phone: values.phone,
        email: values.email || "",
        reason: values.reason || "",
      });
      setResult(response.data);
      reset({ ...values, name: "", phone: "", email: "", reason: "" });
    } catch (error) {
      const apiError = toApiError(error);
      setServerError(apiError.message);
      Object.entries(apiError.fields).forEach(([field, message]) => {
        if (field in schema.shape) {
          setError(field as keyof GuestForm, {
            message: Array.isArray(message) ? String(message[0]) : String(message),
          });
        }
      });
    }
  };

  if (result) {
    return (
      <div className="py-4">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-green/10 text-green">
          <CheckCircle2 aria-hidden="true" className="h-6 w-6" />
        </span>
        <h3 className="mt-5 text-[24px] font-extrabold tracking-[-0.03em] text-navy">Request received</h3>
        <p className="mt-2 text-[14px] leading-relaxed text-grey">{result.detail}</p>
        <dl className="mt-6 space-y-3 border-y border-grey-line py-4 text-[13px]">
          <div className="flex justify-between gap-4">
            <dt className="text-grey">Requested for</dt>
            <dd className="text-right font-semibold text-navy">{formatDateTime(result.scheduled_at)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-grey">Reference</dt>
            <dd className="font-mono text-[11px] text-navy">{result.request_id.slice(0, 8).toUpperCase()}</dd>
          </div>
        </dl>
        <p className="mt-4 text-[12px] leading-relaxed text-grey-light">
          The patient relations desk will call the number you gave to confirm the slot. This is not a
          confirmed booking yet.
        </p>
        <Button variant="secondary" className="mt-6" onClick={() => setResult(null)}>
          Request another visit
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      {showHeading && (
        <>
          <h3 className="text-[19px] font-extrabold tracking-[-0.03em] text-navy">Request an appointment</h3>
          <p className="mt-1 text-[12px] text-grey">Fields marked * are required.</p>
        </>
      )}

      {serverError && (
        <div className="mt-4">
          <Notice tone="error" onDismiss={() => setServerError(null)}>
            {serverError}
          </Notice>
        </div>
      )}

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <Field
          label="Hospital"
          htmlFor="guest-hospital"
          required
          error={errors.hospital?.message}
          className="sm:col-span-2"
        >
          <Select id="guest-hospital" {...register("hospital")} error={!!errors.hospital} defaultValue={defaultHospitalId}>
            <option value="">Choose a hospital</option>
            {hospitals.data?.results.map((hospital) => (
              <option key={hospital.id} value={hospital.id}>
                {hospital.name} — {hospital.city}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Department" htmlFor="guest-department" error={errors.department?.message}>
          <Select id="guest-department" {...register("department")} disabled={!selectedHospital} defaultValue="">
            <option value="">Any department</option>
            {hospitalDepartments.map((department) => (
              <option key={department.id} value={department.id}>
                {department.name}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Doctor" htmlFor="guest-doctor" error={errors.doctor?.message}>
          <Select id="guest-doctor" {...register("doctor")} disabled={!selectedHospital} defaultValue={defaultDoctorId}>
            <option value="">First available</option>
            {hospitalDoctors.map((doctor) => (
              <option key={doctor.id} value={doctor.id}>
                Dr {doctor.full_name} — {doctor.department_name}
              </option>
            ))}
          </Select>
        </Field>

        <Field
          label="Preferred date and time"
          htmlFor="guest-when"
          required
          error={errors.scheduled_at?.message}
          className="sm:col-span-2"
        >
          <Input id="guest-when" type="datetime-local" {...register("scheduled_at")} error={!!errors.scheduled_at} />
        </Field>

        <Field label="Full name" htmlFor="guest-name" required error={errors.name?.message}>
          <Input
            id="guest-name"
            autoComplete="name"
            {...register("name")}
            error={!!errors.name}
            placeholder="e.g. S. Muthukumar"
          />
        </Field>

        <Field label="Phone" htmlFor="guest-phone" required error={errors.phone?.message}>
          <Input
            id="guest-phone"
            type="tel"
            autoComplete="tel"
            {...register("phone")}
            error={!!errors.phone}
            placeholder="+91 98400 11223"
          />
        </Field>

        <Field
          label="Email"
          htmlFor="guest-email"
          error={errors.email?.message}
          hint="Optional — for a written confirmation."
          className="sm:col-span-2"
        >
          <Input
            id="guest-email"
            type="email"
            autoComplete="email"
            {...register("email")}
            error={!!errors.email}
            placeholder="you@example.com"
          />
        </Field>

        <Field label="Reason for visit" htmlFor="guest-reason" error={errors.reason?.message} className="sm:col-span-2">
          <Textarea
            id="guest-reason"
            rows={3}
            {...register("reason")}
            error={!!errors.reason}
            placeholder="Briefly describe the concern"
          />
        </Field>
      </div>

      <Button type="submit" full size="lg" className="mt-5" loading={isSubmitting}>
        Send request
      </Button>
      <p className="mt-3 text-[11px] leading-relaxed text-grey-light">
        This is a request, not a confirmed booking. Please call the emergency line for urgent care.
      </p>
    </form>
  );
}
