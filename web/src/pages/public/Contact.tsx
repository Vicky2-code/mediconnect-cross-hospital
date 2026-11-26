import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Clock3, Mail, MapPin, MessageSquare, Phone, Send, Siren } from "lucide-react";

import { api, toApiError } from "../../lib/api";
import { usePublicHospitals } from "../../lib/useDirectory";
import { Button, Field, Input, Notice, Select, Textarea } from "../../components/ui";

const schema = z.object({
  name: z.string().min(2, "Enter your full name."),
  email: z.string().min(1, "Enter your email address.").email("Enter a valid email address."),
  phone: z.string().min(10, "Enter a phone number we can reach you on."),
  subject: z.string().min(3, "Add a short subject."),
  hospital: z.string().optional(),
  message: z.string().min(10, "Tell us a little more — at least 10 characters."),
});

type FormValues = z.infer<typeof schema>;

export function ContactPage() {
  const hospitals = usePublicHospitals();
  const [sent, setSent] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", email: "", phone: "", subject: "", hospital: "", message: "" },
  });

  const onSubmit = async (values: FormValues) => {
    setServerError(null);
    try {
      const response = await api.post<{ detail: string }>("/contact/", {
        ...values,
        hospital: values.hospital || null,
      });
      setSent(response.data.detail);
      reset();
    } catch (error) {
      const apiError = toApiError(error);
      setServerError(apiError.message);
      Object.entries(apiError.fields).forEach(([field, message]) => {
        if (field in schema.shape) {
          setError(field as keyof FormValues, {
            message: Array.isArray(message) ? String(message[0]) : String(message),
          });
        }
      });
    }
  };

  return (
    <>
      <section className="bg-blue-tint py-14 lg:py-20">
        <div className="wrap grid gap-8 lg:grid-cols-[1.2fr_1fr] lg:items-end">
          <div>
            <p className="eyebrow text-blue">Contact</p>
            <h1 className="display mt-4 max-w-[18ch] text-[clamp(2.4rem,5.4vw,4.4rem)] text-navy">
              Talk to a person.
            </h1>
            <p className="mt-5 max-w-[54ch] text-[15px] leading-relaxed text-grey">
              Questions about a visit, a record, or consent? The patient relations team answers within
              one working day. For anything urgent, call the emergency line.
            </p>
          </div>
          <a
            href="tel:+914442851199"
            className="flex items-start gap-4 border-l-2 border-red bg-white px-5 py-4 transition-colors hover:bg-red/5"
          >
            <Siren aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-red" />
            <span>
              <span className="eyebrow block text-red">Emergency, any hour</span>
              <span className="mt-1 block text-[20px] font-extrabold tracking-[-0.03em] text-navy">
                +91 44 4285 1199
              </span>
              <span className="mt-0.5 block text-[11px] text-grey">Network emergency coordination desk</span>
            </span>
          </a>
        </div>
      </section>

      <section className="bg-white py-12 lg:py-16">
        <div className="wrap grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <div>
            <h2 className="h3">Network office</h2>
            <div className="mt-6 space-y-5 border-t border-grey-line pt-6 text-[13px]">
              <p className="flex items-start gap-3">
                <MapPin aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-blue" />
                <span>
                  18 Sardar Patel Road, Guindy
                  <br />
                  Chennai 600032, Tamil Nadu
                </span>
              </p>
              <p className="flex items-start gap-3">
                <Phone aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-blue" />
                <a href="tel:+914442851100" className="font-semibold text-navy hover:text-blue">
                  +91 44 4285 1100
                </a>
              </p>
              <p className="flex items-start gap-3">
                <Mail aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-blue" />
                <a href="mailto:care@mediconnect.in" className="font-semibold text-navy hover:text-blue">
                  care@mediconnect.in
                </a>
              </p>
              <p className="flex items-start gap-3">
                <Clock3 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-blue" />
                <span>
                  Monday to Saturday, 8:00 am – 8:00 pm
                  <br />
                  <span className="text-grey-light">Emergency care is 24/7 at every hospital.</span>
                </span>
              </p>
            </div>

            <div className="mt-8 border border-grey-line bg-blue-tint p-5">
              <p className="flex items-center gap-2 text-[12px] font-bold text-navy">
                <MessageSquare aria-hidden="true" className="h-4 w-4 text-blue" /> Data or consent request?
              </p>
              <p className="mt-2 text-[12px] leading-relaxed text-grey">
                Signed-in patients can review and revoke consent, and see every access, from the
                workspace. You do not need to email us for that.
              </p>
            </div>
          </div>

          <div className="border border-grey-line p-6 sm:p-8">
            {sent ? (
              <div className="py-8">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-green/10 text-green">
                  <Send aria-hidden="true" className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-[22px] font-extrabold tracking-[-0.03em] text-navy">Message sent</h3>
                <p className="mt-2 text-[13px] leading-relaxed text-grey">{sent}</p>
                <Button variant="secondary" className="mt-6" onClick={() => setSent(null)}>
                  Send another message
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} noValidate>
                <h2 className="text-[19px] font-extrabold tracking-[-0.03em] text-navy">Send a message</h2>
                <p className="mt-1 text-[12px] text-grey">
                  Do not include clinical details or reports here — use the patient portal for records.
                </p>

                {serverError && (
                  <div className="mt-4">
                    <Notice tone="error" onDismiss={() => setServerError(null)}>
                      {serverError}
                    </Notice>
                  </div>
                )}

                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <Field label="Full name" htmlFor="contact-name" required error={errors.name?.message}>
                    <Input id="contact-name" autoComplete="name" error={!!errors.name} {...register("name")} />
                  </Field>
                  <Field label="Phone" htmlFor="contact-phone" required error={errors.phone?.message}>
                    <Input id="contact-phone" type="tel" autoComplete="tel" error={!!errors.phone} {...register("phone")} />
                  </Field>
                  <Field label="Email" htmlFor="contact-email" required error={errors.email?.message}>
                    <Input id="contact-email" type="email" autoComplete="email" error={!!errors.email} {...register("email")} />
                  </Field>
                  <Field label="Hospital" htmlFor="contact-hospital" error={errors.hospital?.message}>
                    <Select id="contact-hospital" defaultValue="" {...register("hospital")}>
                      <option value="">Not hospital-specific</option>
                      {hospitals.data?.results.map((hospital) => (
                        <option key={hospital.id} value={hospital.id}>
                          {hospital.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Subject" htmlFor="contact-subject" required error={errors.subject?.message} className="sm:col-span-2">
                    <Input id="contact-subject" error={!!errors.subject} {...register("subject")} placeholder="e.g. Question about an appointment" />
                  </Field>
                  <Field label="Message" htmlFor="contact-message" required error={errors.message?.message} className="sm:col-span-2">
                    <Textarea id="contact-message" rows={5} error={!!errors.message} {...register("message")} />
                  </Field>
                </div>

                <Button type="submit" full size="lg" className="mt-5" loading={isSubmitting}>
                  <Send aria-hidden="true" className="h-4 w-4" /> Send message
                </Button>
                <p className="mt-3 text-[11px] leading-relaxed text-grey-light">
                  We use your contact details only to answer this enquiry. See the{" "}
                  <a href="/privacy" className="text-blue hover:underline">
                    privacy notice
                  </a>
                  .
                </p>
              </form>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
