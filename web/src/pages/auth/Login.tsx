import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, EyeOff, LogIn } from "lucide-react";

import { AuthLayout } from "../../components/AuthLayout";
import { Button, Field, Input, Notice } from "../../components/ui";
import { toApiError } from "../../lib/api";
import { homeForRole, useAuth } from "../../lib/auth";

const schema = z.object({
  email: z.string().min(1, "Enter your email address.").email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});

type FormValues = z.infer<typeof schema>;

const DEMO_ACCOUNTS = [
  { role: "Patient", email: "ananya.raman@mediconnect.in", password: "Patient@12345" },
  { role: "Doctor", email: "meera.krishnan@mediconnect.in", password: "Demo@12345" },
  { role: "Nurse", email: "nurse.kaveri@mediconnect.in", password: "Demo@12345" },
  { role: "Hospital admin", email: "admin.chennai@mediconnect.in", password: "Admin@12345" },
  { role: "Network admin", email: "super@mediconnect.in", password: "Super@12345" },
];

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = async (values: FormValues) => {
    setServerError(null);
    try {
      const user = await login(values.email, values.password);
      const next = params.get("next");
      navigate(next && next.startsWith("/") ? next : homeForRole(user.role), { replace: true });
    } catch (error) {
      const apiError = toApiError(error);
      if (apiError.status === 429) {
        setServerError("Too many sign-in attempts. Wait a minute and try again.");
      } else if (apiError.status === 401) {
        setServerError("Email or password is incorrect.");
      } else {
        setServerError(apiError.message);
      }
      if (apiError.fields.email) setError("email", { message: apiError.fields.email });
      if (apiError.fields.password) setError("password", { message: apiError.fields.password });
    }
  };

  const fillDemo = (email: string, password: string) => {
    setValue("email", email);
    setValue("password", password);
    setServerError(null);
  };

  return (
    <AuthLayout
      eyebrow="Sign in"
      title="Welcome back."
      description="Access your records, clinic queue or hospital workspace."
      footer={
        <p>
          New to MediConnect?{" "}
          <Link to="/register" className="link-underline font-bold text-navy">
            Create a patient account
          </Link>
        </p>
      }
    >
      {params.get("expired") === "1" && (
        <div className="mb-5">
          <Notice tone="info" title="Your session expired">
            Sign in again to continue where you left off.
          </Notice>
        </div>
      )}

      {serverError && (
        <div className="mb-5">
          <Notice tone="error" onDismiss={() => setServerError(null)}>
            {serverError}
          </Notice>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        <Field label="Email address" htmlFor="email" required error={errors.email?.message}>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            error={!!errors.email}
            {...register("email")}
          />
        </Field>

        <Field label="Password" htmlFor="password" required error={errors.password?.message}>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Your password"
              className="pr-11"
              error={!!errors.password}
              {...register("password")}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute right-1 top-1 flex h-9 w-9 items-center justify-center rounded-[2px] text-grey hover:bg-blue-tint hover:text-navy"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff aria-hidden="true" className="h-4 w-4" /> : <Eye aria-hidden="true" className="h-4 w-4" />}
            </button>
          </div>
        </Field>

        <div className="flex items-center justify-between gap-4">
          <Link to="/forgot-password" className="text-[12px] font-semibold text-blue hover:underline">
            Forgot your password?
          </Link>
          <span className="text-[11px] text-grey-light">Sign-in attempts are rate limited.</span>
        </div>

        <Button type="submit" full size="lg" loading={isSubmitting}>
          <LogIn aria-hidden="true" className="h-4 w-4" />
          Sign in
        </Button>
      </form>

      <details className="mt-7 border border-grey-line">
        <summary className="cursor-pointer list-none px-4 py-3 text-[12px] font-bold text-navy marker:hidden">
          Demo accounts for reviewers
          <span className="ml-1 font-normal text-grey">— click to reveal</span>
        </summary>
        <div className="border-t border-grey-line">
          {DEMO_ACCOUNTS.map((account) => (
            <button
              key={account.role}
              type="button"
              onClick={() => fillDemo(account.email, account.password)}
              className="flex w-full items-center justify-between gap-3 border-b border-grey-line/60 px-4 py-2.5 text-left transition-colors last:border-b-0 hover:bg-blue-tint"
            >
              <span className="w-24 shrink-0 text-[10px] font-bold uppercase tracking-[0.08em] text-grey-light">
                {account.role}
              </span>
              <span className="min-w-0 flex-1 truncate text-[11px] text-navy">{account.email}</span>
              <span className="shrink-0 text-[10px] font-semibold text-blue">Use</span>
            </button>
          ))}
        </div>
      </details>
    </AuthLayout>
  );
}
