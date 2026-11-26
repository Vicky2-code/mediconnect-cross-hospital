import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowRight, Eye, EyeOff } from "lucide-react";

import { AuthLayout } from "../../components/AuthLayout";
import { Button, Field, Input, Notice, Select } from "../../components/ui";
import { toApiError } from "../../lib/api";
import { homeForRole, useAuth } from "../../lib/auth";

const baseSchema = z.object({
    first_name: z.string().min(1, "Enter your first name."),
    last_name: z.string().optional(),
    email: z.string().min(1, "Enter your email address.").email("Enter a valid email address."),
    phone: z.string().min(10, "Enter a phone number with at least 10 digits."),
    date_of_birth: z.string().optional(),
    gender: z.string().optional(),
    password: z
      .string()
      .min(10, "Use at least 10 characters.")
      .regex(/[A-Za-z]/, "Include at least one letter.")
      .regex(/[0-9]/, "Include at least one number."),
  confirm_password: z.string().min(1, "Confirm your password."),
});

const schema = baseSchema.refine((values) => values.password === values.confirm_password, {
  path: ["confirm_password"],
  message: "Passwords do not match.",
});

type FormValues = z.infer<typeof schema>;

export function RegisterPage() {
  const { register: createAccount } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      first_name: "",
      last_name: "",
      email: "",
      phone: "",
      date_of_birth: "",
      gender: "",
      password: "",
      confirm_password: "",
    },
  });

  const onSubmit = async (values: FormValues) => {
    setServerError(null);
    try {
      const user = await createAccount({
        first_name: values.first_name,
        last_name: values.last_name || "",
        email: values.email,
        phone: values.phone,
        password: values.password,
        confirm_password: values.confirm_password,
        date_of_birth: values.date_of_birth || undefined,
        gender: values.gender || undefined,
      });
      navigate(homeForRole(user.role), { replace: true });
    } catch (error) {
      const apiError = toApiError(error);
      setServerError(apiError.message);
      Object.entries(apiError.fields).forEach(([field, message]) => {
        if (field in baseSchema.shape) {
          setError(field as keyof FormValues, { message: Array.isArray(message) ? message[0] : String(message) });
        }
      });
    }
  };

  return (
    <AuthLayout
      eyebrow="Create account"
      title="Start your record."
      description="One identity across every MediConnect hospital in Tamil Nadu. Free for patients."
      footer={
        <p>
          Already registered?{" "}
          <Link to="/login" className="link-underline font-bold text-navy">
            Sign in
          </Link>
        </p>
      }
    >
      {serverError && (
        <div className="mb-5">
          <Notice tone="error" onDismiss={() => setServerError(null)}>
            {serverError}
          </Notice>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="First name" htmlFor="first_name" required error={errors.first_name?.message}>
            <Input id="first_name" autoComplete="given-name" error={!!errors.first_name} {...register("first_name")} />
          </Field>
          <Field label="Last name" htmlFor="last_name" error={errors.last_name?.message}>
            <Input id="last_name" autoComplete="family-name" {...register("last_name")} />
          </Field>
        </div>

        <Field label="Email address" htmlFor="email" required error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" error={!!errors.email} {...register("email")} />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Phone" htmlFor="phone" required error={errors.phone?.message}>
            <Input id="phone" type="tel" autoComplete="tel" placeholder="+91 98400 11223" error={!!errors.phone} {...register("phone")} />
          </Field>
          <Field label="Date of birth" htmlFor="date_of_birth" error={errors.date_of_birth?.message}>
            <Input id="date_of_birth" type="date" autoComplete="bday" {...register("date_of_birth")} />
          </Field>
        </div>

        <Field label="Gender" htmlFor="gender" hint="Optional. Used on clinical records where relevant.">
          <Select id="gender" {...register("gender")} defaultValue="">
            <option value="">Prefer not to say</option>
            <option value="female">Female</option>
            <option value="male">Male</option>
            <option value="non_binary">Non-binary</option>
            <option value="prefer_not_to_say">Prefer not to say</option>
          </Select>
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Password"
            htmlFor="password"
            required
            error={errors.password?.message}
            hint="At least 10 characters, with a letter and a number."
          >
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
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
          <Field label="Confirm password" htmlFor="confirm_password" required error={errors.confirm_password?.message}>
            <Input
              id="confirm_password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              error={!!errors.confirm_password}
              {...register("confirm_password")}
            />
          </Field>
        </div>

        <p className="border-t border-grey-line pt-4 text-[11px] leading-relaxed text-grey-light">
          By creating an account you agree to the{" "}
          <Link to="/privacy" className="text-blue hover:underline">
            privacy notice
          </Link>
          . Your record is created empty; hospitals add clinical entries only as part of your care.
        </p>

        <Button type="submit" full size="lg" loading={isSubmitting}>
          Create account <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </Button>
      </form>
    </AuthLayout>
  );
}
