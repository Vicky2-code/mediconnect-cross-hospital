import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { Check, Download, Save, ShieldCheck } from "lucide-react";

import { api, downloadFile, toApiError } from "../../lib/api";
import { formatDate } from "../../lib/format";
import { useMyProfile } from "../../lib/usePatient";
import { Avatar, Button, ErrorState, Field, Input, Notice, PageHeader, Select, Skeleton, Textarea } from "../../components/ui";

const schema = z.object({
  phone: z.string().min(10, "Enter a phone number with at least 10 digits."),
  date_of_birth: z.string().optional(),
  gender: z.string().optional(),
  blood_group: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  pincode: z.string().optional(),
  emergency_contact_name: z.string().optional(),
  emergency_contact_phone: z.string().optional(),
  allergies: z.string().optional(),
  chronic_conditions: z.string().optional(),
  current_medications: z.string().optional(),
  height_cm: z.string().optional(),
  weight_kg: z.string().optional(),
  preferred_language: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

export function ProfilePage() {
  const profile = useMyProfile();
  const queryClient = useQueryClient();
  const [saved, setSaved] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      phone: "", date_of_birth: "", gender: "", blood_group: "", address: "", city: "", state: "",
      pincode: "", emergency_contact_name: "", emergency_contact_phone: "", allergies: "",
      chronic_conditions: "", current_medications: "", height_cm: "", weight_kg: "", preferred_language: "",
    },
  });

  useEffect(() => {
    if (!profile.data) return;
    const data = profile.data;
    reset({
      phone: data.phone ?? "",
      date_of_birth: data.date_of_birth ?? "",
      gender: data.gender ?? "",
      blood_group: data.blood_group ?? "",
      address: data.address ?? "",
      city: data.city ?? "",
      state: data.state ?? "",
      pincode: data.pincode ?? "",
      emergency_contact_name: data.emergency_contact_name ?? "",
      emergency_contact_phone: data.emergency_contact_phone ?? "",
      allergies: data.allergies ?? "",
      chronic_conditions: data.chronic_conditions ?? "",
      current_medications: data.current_medications ?? "",
      height_cm: data.height_cm ?? "",
      weight_kg: data.weight_kg ?? "",
      preferred_language: data.preferred_language ?? "",
    });
  }, [profile.data, reset]);

  const mutation = useMutation({
    mutationFn: async (values: FormValues) => {
      const payload = { ...values };
      Object.keys(payload).forEach((key) => {
        const field = key as keyof FormValues;
        if (payload[field] === "" && field !== "phone") delete payload[field];
      });
      return api.patch(`/patients/me/`, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["patient"] });
      setSaved(true);
    },
    onError: (error) => {
      const apiError = toApiError(error);
      setServerError(apiError.message);
      Object.entries(apiError.fields).forEach(([field, message]) => {
        if (field in schema.shape) setError(field as keyof FormValues, { message: String(message) });
      });
    },
  });

  const downloadQr = async () => {
    if (!profile.data) return;
    const response = await api.get<Blob>(`/patients/${profile.data.id}/qr/`, { responseType: "blob" });
    const href = URL.createObjectURL(response.data);
    const anchor = document.createElement("a");
    anchor.href = href;
    anchor.download = `${profile.data.unified_id}.png`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(href);
  };

  return (
    <>
      <PageHeader
        eyebrow="Account"
        title="Your profile."
        description="Contact details and the clinical context clinicians need when they open your record."
      />

      {profile.isError && <ErrorState message="Your profile could not be loaded." onRetry={() => profile.refetch()} />}
      {profile.isLoading && <Skeleton className="h-96 w-full" />}

      {profile.data && (
        <div className="grid gap-8 lg:grid-cols-[1fr_300px]">
          <div>
            {saved && (
              <div className="mb-5">
                <Notice tone="success" title="Saved" onDismiss={() => setSaved(false)}>
                  Your profile has been updated. Changes appear on your record immediately.
                </Notice>
              </div>
            )}
            {serverError && (
              <div className="mb-5">
                <Notice tone="error" onDismiss={() => setServerError(null)}>{serverError}</Notice>
              </div>
            )}

            <form onSubmit={handleSubmit((values) => mutation.mutate(values))} noValidate>
              <section className="border border-grey-line bg-white">
                <div className="flex items-center justify-between gap-3 border-b border-grey-line px-5 py-3.5">
                  <h2 className="text-[14px] font-bold text-navy">Identity & contact</h2>
                  <span className="font-mono text-[10px] text-blue">{profile.data.unified_id}</span>
                </div>
                <div className="grid gap-4 p-5 sm:grid-cols-2">
                  <Field label="Full name" htmlFor="profile-name" hint="Name on your clinical record. Contact the hospital to change it.">
                    <Input id="profile-name" value={profile.data.full_name} disabled />
                  </Field>
                  <Field label="Email" htmlFor="profile-email" hint="Used for sign in. Contact support to change it.">
                    <Input id="profile-email" value={profile.data.email} disabled />
                  </Field>
                  <Field label="Phone" htmlFor="profile-phone" required error={errors.phone?.message}>
                    <Input id="profile-phone" type="tel" error={!!errors.phone} {...register("phone")} />
                  </Field>
                  <Field label="Date of birth" htmlFor="profile-dob">
                    <Input id="profile-dob" type="date" {...register("date_of_birth")} />
                  </Field>
                  <Field label="Gender" htmlFor="profile-gender">
                    <Select id="profile-gender" {...register("gender")} defaultValue={profile.data.gender ?? ""}>
                      <option value="">Not recorded</option>
                      <option value="female">Female</option>
                      <option value="male">Male</option>
                      <option value="non_binary">Non-binary</option>
                      <option value="prefer_not_to_say">Prefer not to say</option>
                    </Select>
                  </Field>
                  <Field label="Blood group" htmlFor="profile-blood">
                    <Select id="profile-blood" {...register("blood_group")} defaultValue={profile.data.blood_group ?? ""}>
                      <option value="">Not recorded</option>
                      {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((group) => (
                        <option key={group} value={group}>{group}</option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Address" htmlFor="profile-address" className="sm:col-span-2">
                    <Input id="profile-address" {...register("address")} placeholder="Street and area" />
                  </Field>
                  <Field label="City" htmlFor="profile-city">
                    <Input id="profile-city" {...register("city")} />
                  </Field>
                  <Field label="State" htmlFor="profile-state">
                    <Input id="profile-state" {...register("state")} defaultValue="Tamil Nadu" />
                  </Field>
                  <Field label="Pincode" htmlFor="profile-pincode">
                    <Input id="profile-pincode" {...register("pincode")} />
                  </Field>
                  <Field label="Preferred language" htmlFor="profile-language">
                    <Select id="profile-language" {...register("preferred_language")} defaultValue={profile.data.preferred_language || "English"}>
                      {["English", "Tamil", "Telugu", "Hindi", "Malayalam", "Kannada"].map((language) => (
                        <option key={language} value={language}>{language}</option>
                      ))}
                    </Select>
                  </Field>
                </div>
              </section>

              <section className="mt-6 border border-grey-line bg-white">
                <div className="border-b border-grey-line px-5 py-3.5">
                  <h2 className="text-[14px] font-bold text-navy">Emergency contact</h2>
                </div>
                <div className="grid gap-4 p-5 sm:grid-cols-2">
                  <Field label="Contact name" htmlFor="profile-ec-name">
                    <Input id="profile-ec-name" {...register("emergency_contact_name")} />
                  </Field>
                  <Field label="Contact phone" htmlFor="profile-ec-phone">
                    <Input id="profile-ec-phone" type="tel" {...register("emergency_contact_phone")} />
                  </Field>
                </div>
              </section>

              <section className="mt-6 border border-grey-line bg-white">
                <div className="border-b border-grey-line px-5 py-3.5">
                  <h2 className="text-[14px] font-bold text-navy">Clinical context</h2>
                  <p className="mt-0.5 text-[11px] text-grey-light">Shown to clinicians with permission to open your record.</p>
                </div>
                <div className="grid gap-4 p-5 sm:grid-cols-2">
                  <Field label="Allergies" htmlFor="profile-allergies" className="sm:col-span-2" hint="Separate with commas.">
                    <Textarea id="profile-allergies" rows={2} {...register("allergies")} placeholder="e.g. Penicillin, peanuts" />
                  </Field>
                  <Field label="Chronic conditions" htmlFor="profile-conditions">
                    <Textarea id="profile-conditions" rows={2} {...register("chronic_conditions")} />
                  </Field>
                  <Field label="Current medications" htmlFor="profile-medications">
                    <Textarea id="profile-medications" rows={2} {...register("current_medications")} />
                  </Field>
                  <Field label="Height (cm)" htmlFor="profile-height">
                    <Input id="profile-height" type="number" step="0.1" {...register("height_cm")} />
                  </Field>
                  <Field label="Weight (kg)" htmlFor="profile-weight">
                    <Input id="profile-weight" type="number" step="0.1" {...register("weight_kg")} />
                  </Field>
                </div>
              </section>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <p className="text-[11px] text-grey-light">Record created {formatDate(profile.data.created_at)}</p>
                <Button type="submit" loading={isSubmitting} disabled={!isDirty && !saved}>
                  <Save aria-hidden="true" className="h-4 w-4" /> Save profile
                </Button>
              </div>
            </form>
          </div>

          <aside className="space-y-5">
            <section className="border border-grey-line bg-white p-5 text-center">
              <Avatar name={profile.data.full_name} src={profile.data.photo} size="xl" className="mx-auto" />
              <p className="mt-3 text-[15px] font-bold text-navy">{profile.data.full_name}</p>
              <p className="mt-0.5 font-mono text-[11px] text-blue">{profile.data.unified_id}</p>
              <p className="mt-1 text-[11px] text-grey-light">
                {profile.data.age ? `${profile.data.age} years` : "Age not recorded"} · {profile.data.gender_display}
              </p>
              {profile.data.qr_code ? (
                <div className="mx-auto mt-4 w-fit border border-grey-line bg-white p-2">
                  <img src={profile.data.qr_code} alt={`QR code for ${profile.data.unified_id}`} className="h-32 w-32" />
                </div>
              ) : (
                <div className="mx-auto mt-4 flex h-32 w-32 items-center justify-center border border-dashed border-grey-line text-[11px] text-grey-light">
                  QR pending
                </div>
              )}
              <Button variant="secondary" size="sm" full className="mt-4" onClick={downloadQr}>
                <Download aria-hidden="true" className="h-3.5 w-3.5" /> Download QR card
              </Button>
              <p className="mt-2 text-[10px] leading-relaxed text-grey-light">
                Show this card at a network hospital reception to identify your record.
              </p>
            </section>

            <section className="border border-grey-line bg-blue-tint p-4">
              <p className="inline-flex items-center gap-2 text-[12px] font-bold text-navy">
                <ShieldCheck aria-hidden="true" className="h-4 w-4 text-blue" /> Privacy
              </p>
              <p className="mt-1.5 text-[11px] leading-relaxed text-grey">
                Clinical context you enter here is not public. It is available only within the consent
                rules described in the privacy notice.
              </p>
            </section>

            <section className="border border-grey-line bg-white p-4">
              <p className="inline-flex items-center gap-2 text-[12px] font-bold text-navy">
                <Check aria-hidden="true" className="h-4 w-4 text-green" /> Verified identity
              </p>
              <p className="mt-1.5 text-[11px] leading-relaxed text-grey">
                Your account email was verified when it was created. Hospital staff verify photo ID at
                the first visit.
              </p>
            </section>
          </aside>
        </div>
      )}
    </>
  );
}
