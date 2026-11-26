import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { KeyRound } from "lucide-react";

import { AuthLayout } from "../../components/AuthLayout";
import { Button, Field, Input, Notice } from "../../components/ui";
import { api, toApiError } from "../../lib/api";

const schema = z
  .object({
    new_password: z
      .string()
      .min(10, "Use at least 10 characters.")
      .regex(/[A-Za-z]/, "Include at least one letter.")
      .regex(/[0-9]/, "Include at least one number."),
    confirm_password: z.string().min(1, "Confirm your new password."),
  })
  .refine((values) => values.new_password === values.confirm_password, {
    path: ["confirm_password"],
    message: "Passwords do not match.",
  });

type FormValues = z.infer<typeof schema>;

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const uid = params.get("uid") ?? "";
  const token = params.get("token") ?? "";

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { new_password: "", confirm_password: "" },
  });

  const onSubmit = async (values: FormValues) => {
    setServerError(null);
    try {
      await api.post("/auth/password/reset/confirm/", {
        uid,
        token,
        new_password: values.new_password,
      });
      navigate("/login?reset=1", { replace: true });
    } catch (error) {
      setServerError(toApiError(error).message);
    }
  };

  const invalidLink = !uid || !token;

  return (
    <AuthLayout
      eyebrow="Password reset"
      title="Choose a new password."
      description="Use at least 10 characters, including a letter and a number."
      footer={
        <p>
          <Link to="/login" className="link-underline font-bold text-navy">
            Back to sign in
          </Link>
        </p>
      }
    >
      {invalidLink ? (
        <Notice tone="error" title="This link is incomplete">
          Open the reset link from your email again, or{" "}
          <Link to="/forgot-password" className="font-bold underline">
            request a new one
          </Link>
          .
        </Notice>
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
            <Field label="New password" htmlFor="new_password" required error={errors.new_password?.message}>
              <Input
                id="new_password"
                type="password"
                autoComplete="new-password"
                error={!!errors.new_password}
                {...register("new_password")}
              />
            </Field>
            <Field label="Confirm new password" htmlFor="confirm_password" required error={errors.confirm_password?.message}>
              <Input
                id="confirm_password"
                type="password"
                autoComplete="new-password"
                error={!!errors.confirm_password}
                {...register("confirm_password")}
              />
            </Field>
            <Button type="submit" full size="lg" loading={isSubmitting}>
              <KeyRound aria-hidden="true" className="h-4 w-4" />
              Save new password
            </Button>
          </form>
        </>
      )}
    </AuthLayout>
  );
}
