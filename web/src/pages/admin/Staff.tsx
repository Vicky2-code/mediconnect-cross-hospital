import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { Plus, UserRoundX } from "lucide-react";

import { api, errorDetail, toApiError } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { useAdminDepartments, useAdminHospitals, useStaff } from "../../lib/useWorkspace";
import {
  Avatar,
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
} from "../../components/ui";

const staffSchema = z.object({
  first_name: z.string().min(1, "Enter a first name."),
  last_name: z.string().min(1, "Enter a last name."),
  email: z.string().email("Enter a valid email address."),
  phone: z.string().min(10, "Enter a phone number with at least 10 digits."),
  role: z.enum(["doctor", "nurse", "hospital_admin"]),
  hospital: z.string().min(1, "Choose a hospital."),
  department: z.string().optional(),
  designation: z.string().min(2, "Enter a designation."),
  employee_id: z.string().optional(),
  license_number: z.string().optional(),
  qualifications: z.string().optional(),
  experience_years: z.string().optional(),
  consultation_fee: z.string().optional(),
  languages: z.string().optional(),
  bio: z.string().optional(),
  password: z.string().optional(),
});
type StaffValues = z.infer<typeof staffSchema>;

const ROLE_LABELS: Record<string, string> = {
  doctor: "Doctor",
  nurse: "Nurse",
  hospital_admin: "Hospital administrator",
  super_admin: "Network administrator",
};

export function StaffPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [role, setRole] = useState("");
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [creating, setCreating] = useState(false);
  const [deactivating, setDeactivating] = useState<{ id: string; name: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const params: Record<string, string> = {};
  if (role) params.role = role;
  if (term) params.search = term;
  const staff = useStaff(params);

  const deactivate = useMutation({
    mutationFn: async (id: string) => api.post(`/admin/staff/${id}/deactivate/`),
    onSuccess: () => { queryClient.invalidateQueries(); setDeactivating(null); setNotice("Staff account deactivated."); },
    onError: (mutationError) => { setError(errorDetail(mutationError)); setDeactivating(null); },
  });

  return (
    <>
      <PageHeader
        eyebrow="People"
        title="Staff directory."
        description="Onboard doctors, nurses and hospital administrators. Accounts are scoped to their hospital and role."
        actions={
          <Button variant="primary" size="sm" onClick={() => { setError(null); setCreating(true); }}>
            <Plus aria-hidden="true" className="h-3.5 w-3.5" /> Add staff member
          </Button>
        }
      />

      {notice && <div className="mb-5"><Notice tone="success" onDismiss={() => setNotice(null)}>{notice}</Notice></div>}
      {error && <div className="mb-5"><Notice tone="error" onDismiss={() => setError(null)}>{error}</Notice></div>}

      <form
        onSubmit={(event) => { event.preventDefault(); setTerm(search.trim()); }}
        className="flex flex-col gap-3 border-y border-grey-line py-5 sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <label className="label" htmlFor="staff-search">Search</label>
          <Input id="staff-search" placeholder="Name, email or designation" value={search} onChange={(event) => setSearch(event.target.value)} />
        </div>
        <div className="sm:w-56">
          <label className="label" htmlFor="staff-role">Role</label>
          <Select id="staff-role" value={role} onChange={(event) => setRole(event.target.value)}>
            <option value="">All roles</option>
            <option value="doctor">Doctor</option>
            <option value="nurse">Nurse</option>
            <option value="hospital_admin">Hospital administrator</option>
          </Select>
        </div>
        <Button type="submit" variant="secondary">Apply</Button>
      </form>

      <div className="mt-6">
        {staff.isLoading && (
          <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20" />)}</div>
        )}
        {staff.isError && <ErrorState message="Staff records could not be loaded." onRetry={() => staff.refetch()} />}
        {staff.data?.results.length === 0 && (
          <EmptyState
            title="No staff match"
            description="Clear the filters to see everyone at your hospital, or add a new staff member."
          />
        )}
        {staff.data && staff.data.results.length > 0 && (
          <>
            <p className="mb-3 text-[12px] text-grey-light">{staff.data.count} staff member{staff.data.count === 1 ? "" : "s"}</p>
            <div className="table-wrap border border-grey-line bg-white">
              <table className="data-table">
                <thead><tr><th>Name</th><th>Role</th><th>Department</th><th>Employee ID</th><th>Experience</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
                <tbody>
                  {staff.data.results.map((member) => (
                    <tr key={member.id}>
                      <td>
                        <div className="flex items-center gap-2.5">
                          <Avatar name={member.full_name} src={member.photo} size="sm" />
                          <div>
                            <p className="font-semibold">{member.full_name}</p>
                            <p className="text-[11px] text-grey-light">{member.email}</p>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="font-semibold">{ROLE_LABELS[member.role] ?? member.role}</span>
                        <span className="block text-[11px] text-grey-light">{member.designation}</span>
                      </td>
                      <td>{member.department_name || "—"}</td>
                      <td className="font-mono text-[11px]">{member.employee_id || "—"}</td>
                      <td>{member.experience_years} yrs</td>
                      <td><StatusChip status={member.is_active ? "active" : "revoked"} label={member.is_active ? "Active" : "Inactive"} /></td>
                      <td>
                        {member.is_active && member.user_id !== user?.id ? (
                          <Button variant="ghost" size="sm" onClick={() => setDeactivating({ id: member.id, name: member.full_name })}>
                            <UserRoundX aria-hidden="true" className="h-3.5 w-3.5" /> Deactivate
                          </Button>
                        ) : (
                          <span className="text-[11px] text-grey-light">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      <CreateStaffDialog
        open={creating}
        onClose={() => setCreating(false)}
        onSuccess={() => { setCreating(false); setNotice("Staff member created. Share their credentials securely."); queryClient.invalidateQueries(); }}
        onError={setError}
      />

      <Dialog
        open={!!deactivating}
        onClose={() => setDeactivating(null)}
        title="Deactivate this account?"
        description={deactivating ? `${deactivating.name} will no longer be able to sign in. Their clinical records remain intact.` : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeactivating(null)}>Keep active</Button>
            <Button variant="danger" loading={deactivate.isPending} onClick={() => deactivating && deactivate.mutate(deactivating.id)}>Deactivate</Button>
          </>
        }
      >
        <p className="text-[13px] leading-relaxed text-grey">The change is recorded in the audit trail. You can create a replacement account later if needed.</p>
      </Dialog>
    </>
  );
}

function CreateStaffDialog({ open, onClose, onSuccess, onError }: {
  open: boolean; onClose: () => void; onSuccess: () => void; onError: (message: string) => void;
}) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [created, setCreated] = useState<string | null>(null);
  const hospitals = useAdminHospitals();
  const { register, handleSubmit, reset, watch, setError, formState: { errors, isSubmitting } } = useForm<StaffValues>({
    resolver: zodResolver(staffSchema),
    defaultValues: {
      first_name: "", last_name: "", email: "", phone: "", role: "doctor", hospital: "", department: "",
      designation: "", employee_id: "", license_number: "", qualifications: "", experience_years: "",
      consultation_fee: "", languages: "", bio: "", password: "",
    },
  });
  const role = watch("role");
  const hospital = watch("hospital");
  const departments = useAdminDepartments(hospital ? { hospital } : {});

  const onSubmit = async (values: StaffValues) => {
    setServerError(null); setCreated(null);
    const payload: Record<string, unknown> = { ...values };
    Object.keys(payload).forEach((key) => {
      const field = key as keyof StaffValues;
      if (payload[field] === "") delete payload[field];
    });
    if (role === "doctor" && payload.consultation_fee) payload.consultation_fee = Number(payload.consultation_fee);
    if (payload.experience_years) payload.experience_years = Number(payload.experience_years);
    try {
      const response = await api.post<{ user_id: string; detail: string }>("/admin/staff/", payload);
      setCreated(`Account created for ${values.first_name} ${values.last_name}. Temporary or supplied password: ${values.password || "MediConnect@2026"}. User ID: ${response.data.user_id}`);
      reset();
      onSuccess();
    } catch (error) {
      const apiError = toApiError(error);
      setServerError(apiError.message);
      Object.entries(apiError.fields).forEach(([field, message]) => {
        if (field in staffSchema.shape) setError(field as keyof StaffValues, { message: String(message) });
      });
    }
  };

  return (
    <Dialog open={open} onClose={onClose} title="Add a staff member" description="Create a role-scoped account at a network hospital." width="lg" footer={<><Button variant="secondary" onClick={onClose}>Close</Button><Button type="submit" form="staff-form" loading={isSubmitting}>Create account</Button></>}>
      {serverError && <div className="mb-4"><Notice tone="error">{serverError}</Notice></div>}
      {created && <div className="mb-4"><Notice tone="success">{created}</Notice></div>}
      <form id="staff-form" onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4 sm:grid-cols-2">
        <Field label="First name" htmlFor="staff-first" required error={errors.first_name?.message}><Input id="staff-first" {...register("first_name")} error={!!errors.first_name} /></Field>
        <Field label="Last name" htmlFor="staff-last" required error={errors.last_name?.message}><Input id="staff-last" {...register("last_name")} error={!!errors.last_name} /></Field>
        <Field label="Email" htmlFor="staff-email" required error={errors.email?.message}><Input id="staff-email" type="email" {...register("email")} error={!!errors.email} /></Field>
        <Field label="Phone" htmlFor="staff-phone" required error={errors.phone?.message}><Input id="staff-phone" type="tel" {...register("phone")} error={!!errors.phone} /></Field>
        <Field label="Role" htmlFor="staff-new-role" required>
          <Select id="staff-new-role" {...register("role")}>
            <option value="doctor">Doctor</option>
            <option value="nurse">Nurse</option>
            <option value="hospital_admin">Hospital administrator</option>
          </Select>
        </Field>
        <Field label="Designation" htmlFor="staff-designation" required error={errors.designation?.message} hint="e.g. Cardiologist, Staff nurse">
          <Input id="staff-designation" {...register("designation")} error={!!errors.designation} />
        </Field>
        <Field label="Hospital" htmlFor="staff-new-hospital" required error={errors.hospital?.message}>
          <Select id="staff-new-hospital" {...register("hospital")} error={!!errors.hospital} defaultValue="">
            <option value="">Choose a hospital</option>
            {(hospitals.data?.results ?? []).map((hospitalRow) => <option key={hospitalRow.id} value={hospitalRow.id}>{hospitalRow.name} — {hospitalRow.city}</option>)}
          </Select>
        </Field>
        <Field label="Department" htmlFor="staff-new-department">
          <Select id="staff-new-department" {...register("department")} defaultValue="">
            <option value="">No department</option>
            {(departments.data?.results ?? []).map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}
          </Select>
        </Field>
        <Field label="Employee ID" htmlFor="staff-employee"><Input id="staff-employee" {...register("employee_id")} /></Field>
        <Field label="License number" htmlFor="staff-license"><Input id="staff-license" {...register("license_number")} /></Field>
        <Field label="Experience (years)" htmlFor="staff-experience"><Input id="staff-experience" type="number" {...register("experience_years")} /></Field>
        <Field label="Consultation fee (₹)" htmlFor="staff-fee"><Input id="staff-fee" type="number" {...register("consultation_fee")} disabled={role !== "doctor"} /></Field>
        <Field label="Languages" htmlFor="staff-languages" hint="Comma-separated"><Input id="staff-languages" {...register("languages")} /></Field>
        <Field label="Temporary password" htmlFor="staff-password" hint="Leave blank for the default. Share securely."><Input id="staff-password" type="text" {...register("password")} /></Field>
        <Field label="Qualifications" htmlFor="staff-qualifications" className="sm:col-span-2"><Input id="staff-qualifications" {...register("qualifications")} /></Field>
        <Field label="Bio" htmlFor="staff-bio" className="sm:col-span-2"><Input id="staff-bio" {...register("bio")} /></Field>
      </form>
    </Dialog>
  );
}
