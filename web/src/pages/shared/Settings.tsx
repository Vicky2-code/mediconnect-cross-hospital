import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useNavigate } from "react-router-dom";
import { z } from "zod";
import { KeyRound, LogOut, ShieldCheck, UserRound } from "lucide-react";

import { api, toApiError } from "../../lib/api";
import { homeForRole, roleLabel, useAuth } from "../../lib/auth";
import { formatDateTime } from "../../lib/format";
import { AuthLayout } from "../../components/AuthLayout";
import { Button, Field, Input, Notice } from "../../components/ui";

const schema = z
  .object({
    current_password: z.string().min(1, "Enter your current password."),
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

export function SettingsPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [saved, setSaved] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { current_password: "", new_password: "", confirm_password: "" },
  });

  const onSubmit = async (values: FormValues) => {
    setSaved(false);
    setServerError(null);
    try {
      await api.post("/auth/password/change/", {
        current_password: values.current_password,
        new_password: values.new_password,
      });
      reset();
      setSaved(true);
    } catch (error) {
      const apiError = toApiError(error);
      setServerError(apiError.message);
      if (apiError.fields.current_password) {
        setError("current_password", { message: String(apiError.fields.current_password) });
      }
      if (apiError.fields.new_password) {
        setError("new_password", { message: String(apiError.fields.new_password) });
      }
    }
  };

  const signOut = async () => {
    setSigningOut(true);
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <AuthLayout
      eyebrow="Account"
      title="Settings."
      description="Manage your password and review the account details used across the network."
      footer={
        user ? (
          <p>
            Signed in as <strong className="font-bold text-navy">{user.email}</strong> · {roleLabel(user.role)}
          </p>
        ) : undefined
      }
    >
      <div className="space-y-8">
        {saved && (
          <Notice tone="success" title="Password updated" onDismiss={() => setSaved(false)}>
            Your password has been changed. Other active sessions may need to sign in again.
          </Notice>
        )}
        {serverError && (
          <Notice tone="error" onDismiss={() => setServerError(null)}>{serverError}</Notice>
        )}

        <section className="border border-grey-line bg-white">
          <div className="flex items-center gap-2 border-b border-grey-line px-5 py-3.5">
            <UserRound aria-hidden="true" className="h-4 w-4 text-blue" />
            <h2 className="text-[14px] font-bold text-navy">Account details</h2>
          </div>
          {user ? (
            <dl className="grid gap-x-6 gap-y-4 p-5 sm:grid-cols-2">
              <div>
                <dt className="eyebrow text-grey-light">Name</dt>
                <dd className="mt-1 text-[13px] font-semibold text-navy">{user.full_name}</dd>
              </div>
              <div>
                <dt className="eyebrow text-grey-light">Role</dt>
                <dd className="mt-1 text-[13px] font-semibold text-navy">{roleLabel(user.role)}</dd>
              </div>
              <div>
                <dt className="eyebrow text-grey-light">Email</dt>
                <dd className="mt-1 truncate text-[13px] font-semibold text-navy">{user.email}</dd>
              </div>
              <div>
                <dt className="eyebrow text-grey-light">Hospital</dt>
                <dd className="mt-1 text-[13px] font-semibold text-navy">{user.hospital_name || "Network-wide"}</dd>
              </div>
              <div>
                <dt className="eyebrow text-grey-light">Phone</dt>
                <dd className="mt-1 text-[13px] font-semibold text-navy">{user.phone || "—"}</dd>
              </div>
              <div>
                <dt className="eyebrow text-grey-light">Last sign in</dt>
                <dd className="mt-1 text-[13px] font-semibold text-navy">{formatDateTime(user.last_login)}</dd>
              </div>
            </dl>
          ) : (
            <p className="p-5 text-[13px] text-grey">Your account details could not be loaded.</p>
          )}
          <div className="border-t border-grey-line px-5 py-3.5">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate(user?.role === "patient" ? "/app/profile" : homeForRole(user!.role))}
            >
              {user?.role === "patient" ? "Edit patient profile" : "Back to workspace"}
            </Button>
          </div>
        </section>

        <section className="border border-grey-line bg-white">
          <div className="flex items-center gap-2 border-b border-grey-line px-5 py-3.5">
            <KeyRound aria-hidden="true" className="h-4 w-4 text-blue" />
            <h2 className="text-[14px] font-bold text-navy">Change password</h2>
          </div>
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4 p-5">
            <Field
              label="Current password"
              htmlFor="current-password"
              required
              error={errors.current_password?.message}
            >
              <Input
                id="current-password"
                type="password"
                autoComplete="current-password"
                error={!!errors.current_password}
                {...register("current_password")}
              />
            </Field>
            <Field
              label="New password"
              htmlFor="new-password"
              required
              error={errors.new_password?.message}
              hint="At least 10 characters, with letters and numbers."
            >
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                error={!!errors.new_password}
                {...register("new_password")}
              />
            </Field>
            <Field
              label="Confirm new password"
              htmlFor="confirm-password"
              required
              error={errors.confirm_password?.message}
            >
              <Input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                error={!!errors.confirm_password}
                {...register("confirm_password")}
              />
            </Field>
            <Button type="submit" loading={isSubmitting}>Update password</Button>
          </form>
        </section>

        <section className="border border-grey-line bg-blue-tint p-5">
          <p className="inline-flex items-center gap-2 text-[13px] font-bold text-navy">
            <ShieldCheck aria-hidden="true" className="h-4 w-4 text-blue" /> Privacy by design
          </p>
          <p className="mt-2 text-[12px] leading-relaxed text-grey">
            Access to records is scoped by treating-hospital relationships and time-limited consent.
            Password changes and record views are recorded in the audit trail. This system is designed
            with privacy-by-design principles and is not a certification under any national health-data
            standard.
          </p>
        </section>

        <section className="flex flex-wrap items-center justify-between gap-3 border-t border-grey-line pt-5">
          <div>
            <p className="text-[13px] font-bold text-navy">End this session</p>
            <p className="mt-0.5 text-[12px] text-grey">You will need your password to sign in again.</p>
          </div>
          <Button variant="secondary" loading={signingOut} onClick={signOut}>
            <LogOut aria-hidden="true" className="h-4 w-4" /> Sign out
          </Button>
        </section>
      </div>
    </AuthLayout>
  );
}
