import { useQuery } from "@tanstack/react-query";

import { api } from "./api";
import type {
  Analytics,
  Appointment,
  AppointmentSummary,
  AuditLog,
  AuditSummary,
  ContactMessage,
  Department,
  Encounter,
  EncounterListItem,
  Hospital,
  LabReport,
  Notification,
  Paginated,
  PatientRecord,
  PatientSummary,
  Prescription,
  QueueResponse,
  StaffMember,
  Vaccination,
  Vitals,
} from "../types/api";

function page<T>(path: string) {
  return api.get<Paginated<T>>(path).then((response) => response.data);
}

export function useAnalytics() {
  return useQuery({
    queryKey: ["workspace", "analytics"],
    queryFn: async () => (await api.get<Analytics>("/admin/analytics/")).data,
  });
}

export function useAppointmentSummary() {
  return useQuery({
    queryKey: ["workspace", "appointment-summary"],
    queryFn: async () => (await api.get<AppointmentSummary>("/appointments/summary/")).data,
    refetchInterval: 60_000,
  });
}

export function useQueue(date?: string, department?: string) {
  return useQuery({
    queryKey: ["workspace", "queue", date, department],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (date) params.set("date", date);
      if (department) params.set("department", department);
      const suffix = params.toString() ? `?${params}` : "";
      return (await api.get<QueueResponse>(`/appointments/queue/${suffix}`)).data;
    },
    refetchInterval: 60_000,
  });
}

export function useAppointments(params: Record<string, string> = {}) {
  const query = new URLSearchParams({ page_size: "100", ...params }).toString();
  return useQuery({
    queryKey: ["workspace", "appointments", query],
    queryFn: () => page<Appointment>(`/appointments/?${query}`),
  });
}

export function useGuestRequests(status?: string) {
  return useQuery({
    queryKey: ["workspace", "guest-requests", status],
    queryFn: () => page<Appointment>(`/appointments/guest-requests/${status ? `?status=${status}&` : "?"}page_size=100`),
  });
}

export function usePatientSearch(search: string) {
  return useQuery({
    queryKey: ["workspace", "patients", search],
    queryFn: () => page<PatientSummary>(`/patients/?search=${encodeURIComponent(search)}&page_size=100`),
    enabled: search.trim().length > 0,
  });
}

export function usePatientSummary(patientId: string | undefined) {
  return useQuery({
    queryKey: ["workspace", "patient-summary", patientId],
    queryFn: async () => (await api.get<PatientSummary>(`/patients/${patientId}/`)).data,
    enabled: !!patientId,
  });
}

export function usePatientRecord(patientId: string | undefined) {
  return useQuery({
    queryKey: ["workspace", "patient-record", patientId],
    queryFn: async () => (await api.get<PatientRecord>(`/patients/${patientId}/record/`)).data,
    enabled: !!patientId,
  });
}

export function usePatientTimeline(patientId: string | undefined) {
  return useQuery({
    queryKey: ["workspace", "patient-timeline", patientId],
    queryFn: async () =>
      (await api.get<{ patient_id: string; count: number; events: import("../types/api").TimelineEvent[] }>(`/patients/${patientId}/timeline/`)).data,
    enabled: !!patientId,
  });
}

export function useEncounters(params: Record<string, string> = {}) {
  const query = new URLSearchParams({ page_size: "100", ...params }).toString();
  return useQuery({
    queryKey: ["workspace", "encounters", query],
    queryFn: () => page<EncounterListItem>(`/encounters/?${query}`),
  });
}

export function useEncounter(id: string | undefined) {
  return useQuery({
    queryKey: ["workspace", "encounter", id],
    queryFn: async () => (await api.get<Encounter>(`/encounters/${id}/`)).data,
    enabled: !!id,
  });
}

export function useVitals(patientId: string | undefined) {
  return useQuery({
    queryKey: ["workspace", "vitals", patientId],
    queryFn: () => page<Vitals>(`/vitals/?patient=${patientId}&page_size=100`),
    enabled: !!patientId,
  });
}

export function usePrescriptions(patientId: string | undefined) {
  return useQuery({
    queryKey: ["workspace", "prescriptions", patientId],
    queryFn: () => page<Prescription>(`/prescriptions/?patient=${patientId}&page_size=100`),
    enabled: !!patientId,
  });
}

export function useLabReports(patientId: string | undefined) {
  return useQuery({
    queryKey: ["workspace", "lab-reports", patientId],
    queryFn: () => page<LabReport>(`/lab-reports/?patient=${patientId}&page_size=100`),
    enabled: !!patientId,
  });
}

export function useVaccinations(patientId: string | undefined) {
  return useQuery({
    queryKey: ["workspace", "vaccinations", patientId],
    queryFn: async () =>
      (await api.get<{ count: number; results: Vaccination[] }>(`/patients/${patientId}/vaccinations/`)).data,
    enabled: !!patientId,
  });
}

export function useStaff(params: Record<string, string> = {}) {
  const query = new URLSearchParams(params).toString();
  return useQuery({
    queryKey: ["workspace", "staff", query],
    queryFn: async () =>
      (await api.get<{ count: number; results: StaffMember[] }>(`/admin/staff/${query ? `?${query}` : ""}`)).data,
  });
}

export function useAdminDepartments(params: Record<string, string> = {}) {
  const query = new URLSearchParams({ page_size: "100", ...params }).toString();
  return useQuery({
    queryKey: ["workspace", "admin-departments", query],
    queryFn: () => page<Department>(`/admin/departments/?${query}`),
  });
}

export function useAdminHospitals(params: Record<string, string> = {}) {
  const query = new URLSearchParams({ page_size: "100", ...params }).toString();
  return useQuery({
    queryKey: ["workspace", "admin-hospitals", query],
    queryFn: () => page<Hospital>(`/admin/hospitals/?${query}`),
  });
}

export function useAuditLogs(params: Record<string, string> = {}) {
  const query = new URLSearchParams({ page_size: "100", ...params }).toString();
  return useQuery({
    queryKey: ["workspace", "audit", query],
    queryFn: () => page<AuditLog>(`/audit-logs/?${query}`),
  });
}

export function useAuditSummary() {
  return useQuery({
    queryKey: ["workspace", "audit-summary"],
    queryFn: async () => (await api.get<AuditSummary>("/audit-logs/summary/")).data,
  });
}

export function useMessages() {
  return useQuery({
    queryKey: ["workspace", "messages"],
    queryFn: () => page<ContactMessage>("/admin/messages/?page_size=100"),
  });
}

export function useNotificationsAdmin() {
  return useQuery({
    queryKey: ["notifications", "list"],
    queryFn: () => page<Notification>("/notifications/?page_size=100"),
  });
}
