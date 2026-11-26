import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { Pencil, Plus, Trash2 } from "lucide-react";

import { api, errorDetail, toApiError } from "../../lib/api";
import { useAdminDepartments, useAdminHospitals } from "../../lib/useWorkspace";
import type { Department } from "../../types/api";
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
  Textarea,
} from "../../components/ui";

const schema = z.object({
  hospital: z.string().min(1, "Choose a hospital."),
  name: z.string().min(2, "Enter a department name."),
  code: z.string().min(1, "Enter a short code."),
  description: z.string().optional(),
  floor: z.string().optional(),
  phone: z.string().optional(),
  is_active: z.boolean(),
});
type FormValues = z.infer<typeof schema>;

export function DepartmentsPage() {
  const queryClient = useQueryClient();
  const [hospital, setHospital] = useState("");
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [editing, setEditing] = useState<Department | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<Department | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const params: Record<string, string> = {};
  if (hospital) params.hospital = hospital;
  if (term) params.search = term;
  const departments = useAdminDepartments(params);
  const hospitals = useAdminHospitals();

  const remove = useMutation({
    mutationFn: async (id: string) => api.delete(`/admin/departments/${id}/`),
    onSuccess: () => { queryClient.invalidateQueries(); setDeleting(null); setNotice("Department removed."); },
    onError: (mutationError) => { setError(errorDetail(mutationError)); setDeleting(null); },
  });

  return (
    <>
      <PageHeader
        eyebrow="Network structure"
        title="Departments."
        description="Departments belong to a hospital and define where doctors and appointments are grouped."
        actions={<Button variant="primary" size="sm" onClick={() => { setError(null); setCreating(true); }}><Plus aria-hidden="true" className="h-3.5 w-3.5" /> Add department</Button>}
      />

      {notice && <div className="mb-5"><Notice tone="success" onDismiss={() => setNotice(null)}>{notice}</Notice></div>}
      {error && <div className="mb-5"><Notice tone="error" onDismiss={() => setError(null)}>{error}</Notice></div>}

      <form onSubmit={(event) => { event.preventDefault(); setTerm(search.trim()); }} className="flex flex-col gap-3 border-y border-grey-line py-5 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label className="label" htmlFor="department-search">Search</label>
          <Input id="department-search" placeholder="Department name or code" value={search} onChange={(event) => setSearch(event.target.value)} />
        </div>
        <div className="sm:w-64">
          <label className="label" htmlFor="department-hospital">Hospital</label>
          <Select id="department-hospital" value={hospital} onChange={(event) => setHospital(event.target.value)}>
            <option value="">All hospitals</option>
            {(hospitals.data?.results ?? []).map((item) => <option key={item.id} value={item.id}>{item.name} — {item.city}</option>)}
          </Select>
        </div>
        <Button type="submit" variant="secondary">Apply</Button>
      </form>

      <div className="mt-6">
        {departments.isLoading && <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20" />)}</div>}
        {departments.isError && <ErrorState message="Departments could not be loaded." onRetry={() => departments.refetch()} />}
        {departments.data?.results.length === 0 && (
          <EmptyState title="No departments found" description="Change the filters or add a department to a hospital." />
        )}
        {departments.data && departments.data.results.length > 0 && (
          <div className="table-wrap border border-grey-line bg-white">
            <table className="data-table">
              <thead><tr><th>Department</th><th>Hospital</th><th>Code</th><th>Floor</th><th>Phone</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {departments.data.results.map((department) => (
                  <tr key={department.id}>
                    <td>
                      <p className="font-semibold">{department.name}</p>
                      {department.description && <p className="text-[11px] text-grey-light">{department.description}</p>}
                    </td>
                    <td>{department.hospital_name}</td>
                    <td className="font-mono text-[11px]">{department.code}</td>
                    <td>{department.floor || "—"}</td>
                    <td>{department.phone || "—"}</td>
                    <td><StatusChip status={department.is_active ? "active" : "revoked"} label={department.is_active ? "Active" : "Inactive"} /></td>
                    <td>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="sm" onClick={() => { setError(null); setEditing(department); }} aria-label={`Edit ${department.name}`}>
                          <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setDeleting(department)} aria-label={`Delete ${department.name}`}>
                          <Trash2 aria-hidden="true" className="h-3.5 w-3.5 text-red" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <DepartmentDialog
        open={creating || !!editing}
        department={editing}
        onClose={() => { setCreating(false); setEditing(null); }}
        onSuccess={() => { setCreating(false); setEditing(null); setNotice("Department saved."); queryClient.invalidateQueries(); }}
        onError={setError}
      />

      <Dialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title="Delete this department?"
        description={deleting ? `${deleting.name} at ${deleting.hospital_name} will be removed.` : undefined}
        footer={<><Button variant="secondary" onClick={() => setDeleting(null)}>Keep department</Button><Button variant="danger" loading={remove.isPending} onClick={() => deleting && remove.mutate(deleting.id)}>Delete</Button></>}
      >
        <p className="text-[13px] leading-relaxed text-grey">Deletion may be blocked if staff or appointments are linked to this department.</p>
      </Dialog>
    </>
  );
}

function DepartmentDialog({ open, department, onClose, onSuccess, onError }: {
  open: boolean; department: Department | null; onClose: () => void; onSuccess: () => void; onError: (message: string) => void;
}) {
  const [serverError, setServerError] = useState<string | null>(null);
  const hospitals = useAdminHospitals();
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      hospital: "", name: "", code: "", description: "", floor: "", phone: "", is_active: true,
    },
  });

  const onSubmit = async (values: FormValues) => {
    setServerError(null);
    const payload = { ...values, is_active: !!values.is_active };
    try {
      if (department) await api.patch(`/admin/departments/${department.id}/`, payload);
      else await api.post("/admin/departments/", payload);
      reset(); onSuccess();
    } catch (error) {
      const apiError = toApiError(error);
      setServerError(apiError.message);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={department ? "Edit department" : "Add a department"}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="department-form" loading={isSubmitting}>Save department</Button></>}
    >
      {serverError && <div className="mb-4"><Notice tone="error">{serverError}</Notice></div>}
      <form id="department-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <Field label="Hospital" htmlFor="department-form-hospital" required error={errors.hospital?.message}>
          <Select
            id="department-form-hospital"
            defaultValue={department?.hospital ?? ""}
            disabled={!!department}
            error={!!errors.hospital}
            {...register("hospital")}
          >
            <option value="">Choose a hospital</option>
            {(hospitals.data?.results ?? []).map((hospital) => <option key={hospital.id} value={hospital.id}>{hospital.name} — {hospital.city}</option>)}
          </Select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" htmlFor="department-form-name" required error={errors.name?.message}>
            <Input id="department-form-name" defaultValue={department?.name ?? ""} error={!!errors.name} {...register("name")} />
          </Field>
          <Field label="Code" htmlFor="department-form-code" required error={errors.code?.message}>
            <Input id="department-form-code" defaultValue={department?.code ?? ""} error={!!errors.code} {...register("code")} />
          </Field>
          <Field label="Floor" htmlFor="department-form-floor"><Input id="department-form-floor" defaultValue={department?.floor ?? ""} {...register("floor")} /></Field>
          <Field label="Phone" htmlFor="department-form-phone"><Input id="department-form-phone" defaultValue={department?.phone ?? ""} {...register("phone")} /></Field>
        </div>
        <Field label="Description" htmlFor="department-form-description">
          <Textarea id="department-form-description" rows={3} defaultValue={department?.description ?? ""} {...register("description")} />
        </Field>
        <label className="flex items-center gap-2 text-[12px] font-semibold text-navy">
          <input type="checkbox" defaultChecked={department ? department.is_active : true} {...register("is_active")} className="h-4 w-4 accent-blue" />
          Department is active
        </label>
      </form>
    </Dialog>
  );
}
