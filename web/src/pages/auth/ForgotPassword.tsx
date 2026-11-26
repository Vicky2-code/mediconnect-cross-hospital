import { useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Mail } from "lucide-react";

import { AuthLayout } from "../../components/AuthLayout";
import { Button, Field, Input, Notice } from "../../components/ui";
import { api, toApiError } from "../../lib/api";

const schema = z.object({
  email: z.string().min(1, "Enter your email address.").email("Enter a valid email address."),
});

type FormValues = z.infer<typeof schema>;

export function ForgotPasswordPage() {
  const [sent, setSent] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { email: "" } });

  const onSubmit = async (values: FormValues) => {
    setServerError(null);
    try {
      const response = await api.post<{ detail: string }>("/auth/password/reset/", values);
      setSent(response.data.detail);
    } catch (error) {
      setServerError(toApiError(error).message);
    }
  };

  return (
    <AuthLayout
      eyebrow="Password reset"
      title="Forgot your password?"
      description="Enter the email on your account and we will send a link to choose a new one."
      footer={
        <p>
          Remembered it?{" "}
          <Link to="/login" className="link-underline font-bold text-navy">
            Back to sign in
          </Link>
        </p>
      }
    >
      {sent ? (
        <div className="space-y-5">
          <Notice tone="success" title="Check your inbox">
            {sent}
          </Notice>
          <p className="text-[13px] leading-relaxed text-grey">
            The link is valid for 60 minutes. If the email does not arrive, check your spam folder or
            contact the patient relations desk at{" "}
            <a href="tel:+914442851100" className="text-blue hover:underline">
              +91 44 4285 1100
            </a>
            .
          </p>
        </div>
      ) : (
        <>
          {serverError && (
            <div className="mb-5">
              <Notice tone="error" onDismiss={() => setServerError(null)}>
                {serverError}
              </Notice>
            </div>
          )}
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
            <Field label="Email address" htmlFor="email" required error={errors.email?.message}>
              <Input id="email" type="email" autoComplete="email" error={!!errors.email} {...register("email")} />
            </Field>
            <Button type="submit" full size="lg" loading={isSubmitting}>
              <Mail aria-hidden="true" className="h-4 w-4" />
              Send reset link
            </Button>
          </form>
        </>
      )}
    </AuthLayout>
  );
}
