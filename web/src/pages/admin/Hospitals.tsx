import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { MapPin, Pencil, Plus, Trash2 } from "lucide-react";

import { api, errorDetail, toApiError } from "../../lib/api";
import { useAdminHospitals } from "../../lib/useWorkspace";
import type { Hospital } from "../../types/api";
import {
  Button,
  Dialog,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Notice,
  PageHeader,
  Skeleton,
  StatusChip,
  Textarea,
} from "../../components/ui";

const schema = z.object({
  name: z.string().min(2, "Enter a hospital name."),
  city: z.string().min(2, "Enter a city."),
  state: z.string().min(2, "Enter a state."),
  address: z.string().min(5, "Enter an address."),
  pincode: z.string().min(5, "Enter a pincode.").max(6),
  phone: z.string().min(10, "Enter a phone number."),
  emergency_phone: z.string().optional(),
  email: z.string().email("Enter a valid email address."),
  description: z.string().optional(),
  beds: z.string().min(1, "Enter the number of beds."),
  established_year: z.string().optional(),
  image: z.string().optional(),
  is_active: z.boolean(),
});
type FormValues = z.infer<typeof schema>;

export function HospitalsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [editing, setEditing] = useState<Hospital | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<Hospital | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const hospitals = useAdminHospitals(term ? { search: term } : {});
  const remove = useMutation({
    mutationFn: async (id: string) => api.delete(`/admin/hospitals/${id}/`),
    onSuccess: () => { queryClient.invalidateQueries(); setDeleting(null); setNotice("Hospital removed from the network."); },
    onError: (mutationError) => { setError(errorDetail(mutationError)); setDeleting(null); },
  });

  return (
    <>
      <PageHeader
        eyebrow="Network administration"
        title="Hospitals."
        description="Onboard and maintain network hospitals. Deactivation removes a hospital from public listings without deleting its clinical history."
        actions={<Button variant="primary" size="sm" onClick={() => { setError(null); setCreating(true); }}><Plus aria-hidden="true" className="h-3.5 w-3.5" /> Add hospital</Button>}
      />

      {notice && <div className="mb-5"><Notice tone="success" onDismiss={() => setNotice(null)}>{notice}</Notice></div>}
      {error && <div className="mb-5"><Notice tone="error" onDismiss={() => setError(null)}>{error}</Notice></div>}

      <form onSubmit={(event) => { event.preventDefault(); setTerm(search.trim()); }} className="flex flex-col gap-3 border-y border-grey-line py-5 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label className="label" htmlFor="hospital-search">Search</label>
          <Input id="hospital-search" placeholder="Hospital name or city" value={search} onChange={(event) => setSearch(event.target.value)} />
        </div>
        <Button type="submit" variant="secondary">Apply</Button>
      </form>

      <div className="mt-6">
        {hospitals.isLoading && <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24" />)}</div>}
        {hospitals.isError && <ErrorState message="Hospitals could not be loaded." onRetry={() => hospitals.refetch()} />}
        {hospitals.data?.results.length === 0 && (
          <EmptyState title="No hospitals found" description="Add a hospital to start building the network, or clear the search." />
        )}
        {hospitals.data && hospitals.data.results.length > 0 && (
          <div className="table-wrap border border-grey-line bg-white">
            <table className="data-table">
              <thead><tr><th>Hospital</th><th>Location</th><th>Beds</th><th>Contact</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {hospitals.data.results.map((hospital) => (
                  <tr key={hospital.id}>
                    <td>
                      <p className="font-semibold">{hospital.name}</p>
                      <p className="font-mono text-[10px] text-grey-light">/{hospital.slug}</p>
                    </td>
                    <td>
                      <span className="inline-flex items-center gap-1"><MapPin aria-hidden="true" className="h-3 w-3 text-blue" /> {hospital.city}</span>
                      <span className="block text-[11px] text-grey-light">{hospital.state} · {hospital.pincode}</span>
                    </td>
                    <td>{hospital.beds}</td>
                    <td>{hospital.phone}<span className="block text-[11px] text-grey-light">{hospital.email}</span></td>
                    <td><StatusChip status={hospital.is_active ? "active" : "revoked"} label={hospital.is_active ? "Active" : "Inactive"} /></td>
                    <td>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="sm" onClick={() => { setError(null); setEditing(hospital); }} aria-label={`Edit ${hospital.name}`}><Pencil aria-hidden="true" className="h-3.5 w-3.5" /></Button>
                        <Button variant="ghost" size="sm" onClick={() => setDeleting(hospital)} aria-label={`Delete ${hospital.name}`}><Trash2 aria-hidden="true" className="h-3.5 w-3.5 text-red" /></Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <HospitalDialog
        open={creating || !!editing}
        hospital={editing}
        onClose={() => { setCreating(false); setEditing(null); }}
        onSuccess={() => { setCreating(false); setEditing(null); setNotice("Hospital saved."); queryClient.invalidateQueries(); }}
        onError={setError}
      />

      <Dialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title="Delete this hospital?"
        description={deleting ? `${deleting.name} will be removed from the network directory.` : undefined}
        footer={<><Button variant="secondary" onClick={() => setDeleting(null)}>Keep hospital</Button><Button variant="danger" loading={remove.isPending} onClick={() => deleting && remove.mutate(deleting.id)}>Delete</Button></>}
      >
        <p className="text-[13px] leading-relaxed text-grey">Deletion may be blocked when staff, departments or clinical records are linked to this hospital. Deactivate instead if you only want to hide it from the directory.</p>
      </Dialog>
    </>
  );
}

function HospitalDialog({ open, hospital, onClose, onSuccess, onError }: {
  open: boolean; hospital: Hospital | null; onClose: () => void; onSuccess: () => void; onError: (message: string) => void;
}) {
  const [serverError, setServerError] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "", city: "", state: "Tamil Nadu", address: "", pincode: "", phone: "", emergency_phone: "",
      email: "", description: "", beds: "100", established_year: "", image: "", is_active: true,
    },
  });

  const onSubmit = async (values: FormValues) => {
    setServerError(null);
    const payload = {
      ...values,
      beds: Number(values.beds),
      established_year: values.established_year ? Number(values.established_year) : null,
      is_active: !!values.is_active,
    };
    try {
      if (hospital) await api.patch(`/admin/hospitals/${hospital.id}/`, payload);
      else await api.post("/admin/hospitals/", payload);
      onSuccess();
    } catch (error) {
      const apiError = toApiError(error);
      setServerError(apiError.message);
      Object.entries(apiError.fields).forEach(([field, message]) => {
        // Field errors are shown in the general notice for hospital forms.
        if (field === "name" || field === "email") setServerError((current) => `${current} (${field}: ${message})`);
      });
    }
  };

  return (
    <Dialog open={open} onClose={onClose} title={hospital ? "Edit hospital" : "Add a hospital"} width="lg" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="hospital-form" loading={isSubmitting}>Save hospital</Button></>}>
      {serverError && <div className="mb-4"><Notice tone="error">{serverError}</Notice></div>}
      <form id="hospital-form" onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4 sm:grid-cols-2">
        <Field label="Hospital name" htmlFor="hospital-name" required error={errors.name?.message} className="sm:col-span-2">
          <Input id="hospital-name" defaultValue={hospital?.name ?? ""} error={!!errors.name} {...register("name")} />
        </Field>
        <Field label="City" htmlFor="hospital-city" required error={errors.city?.message}><Input id="hospital-city" defaultValue={hospital?.city ?? ""} error={!!errors.city} {...register("city")} /></Field>
        <Field label="State" htmlFor="hospital-state" required error={errors.state?.message}><Input id="hospital-state" defaultValue={hospital?.state ?? "Tamil Nadu"} error={!!errors.state} {...register("state")} /></Field>
        <Field label="Address" htmlFor="hospital-address" required error={errors.address?.message} className="sm:col-span-2"><Input id="hospital-address" defaultValue={hospital?.address ?? ""} error={!!errors.address} {...register("address")} /></Field>
        <Field label="Pincode" htmlFor="hospital-pincode" required error={errors.pincode?.message}><Input id="hospital-pincode" defaultValue={hospital?.pincode ?? ""} error={!!errors.pincode} {...register("pincode")} /></Field>
        <Field label="Established year" htmlFor="hospital-year"><Input id="hospital-year" type="number" defaultValue={hospital?.established_year ?? ""} {...register("established_year")} /></Field>
        <Field label="Phone" htmlFor="hospital-phone" required error={errors.phone?.message}><Input id="hospital-phone" type="tel" defaultValue={hospital?.phone ?? ""} error={!!errors.phone} {...register("phone")} /></Field>
        <Field label="Emergency phone" htmlFor="hospital-emergency"><Input id="hospital-emergency" type="tel" defaultValue={hospital?.emergency_phone ?? ""} {...register("emergency_phone")} /></Field>
        <Field label="Email" htmlFor="hospital-email" required error={errors.email?.message}><Input id="hospital-email" type="email" defaultValue={hospital?.email ?? ""} error={!!errors.email} {...register("email")} /></Field>
        <Field label="Beds" htmlFor="hospital-beds" required error={errors.beds?.message}><Input id="hospital-beds" type="number" defaultValue={hospital?.beds ?? 100} error={!!errors.beds} {...register("beds")} /></Field>
        <Field label="Image URL" htmlFor="hospital-image" className="sm:col-span-2" hint="Optional path under /images/ or a full URL."><Input id="hospital-image" defaultValue={hospital?.image ?? ""} {...register("image")} /></Field>
        <Field label="Description" htmlFor="hospital-description" className="sm:col-span-2"><Textarea id="hospital-description" rows={3} defaultValue={hospital?.description ?? ""} {...register("description")} /></Field>
        <label className="flex items-center gap-2 text-[12px] font-semibold text-navy sm:col-span-2">
          <input type="checkbox" defaultChecked={hospital ? hospital.is_active : true} {...register("is_active")} className="h-4 w-4 accent-blue" />
          Hospital is active
        </label>
      </form>
    </Dialog>
  );
}
