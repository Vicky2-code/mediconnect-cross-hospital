import { useQuery } from "@tanstack/react-query";

import { api } from "./api";
import type {
  Appointment,
  AuditLog,
  AuditSummary,
  Consent,
  Notification,
  Paginated,
  PatientProfile,
  PatientRecord,
  TimelineResponse,
} from "../types/api";

export function useMyProfile() {
  return useQuery({
    queryKey: ["patient", "me"],
    queryFn: async () => (await api.get<PatientProfile>("/patients/me/")).data,
  });
}

export function useMyRecord() {
  const profile = useMyProfile();
  const record = useQuery({
    queryKey: ["patient", "record", profile.data?.id],
    queryFn: async () => (await api.get<PatientRecord>(`/patients/${profile.data!.id}/record/`)).data,
    enabled: !!profile.data?.id,
  });
  return { profile, record };
}

export function useMyTimeline() {
  const profile = useMyProfile();
  return useQuery({
    queryKey: ["patient", "timeline", profile.data?.id],
    queryFn: async () => (await api.get<TimelineResponse>(`/patients/${profile.data!.id}/timeline/`)).data,
    enabled: !!profile.data?.id,
  });
}

export function useMyAppointments() {
  return useQuery({
    queryKey: ["appointments", "mine"],
    queryFn: async () => (await api.get<Paginated<Appointment>>("/appointments/?page_size=100")).data,
  });
}

export function useMyConsents() {
  return useQuery({
    queryKey: ["consents", "mine"],
    queryFn: async () => (await api.get<Paginated<Consent>>("/consents/?page_size=100")).data,
  });
}

export function useMyAudit() {
  return useQuery({
    queryKey: ["audit", "mine"],
    queryFn: async () => (await api.get<Paginated<AuditLog>>("/audit-logs/?page_size=100")).data,
  });
}

export function useMyAuditSummary() {
  return useQuery({
    queryKey: ["audit", "summary"],
    queryFn: async () => (await api.get<AuditSummary>("/audit-logs/summary/")).data,
  });
}

export function useNotifications() {
  return useQuery({
    queryKey: ["notifications", "list"],
    queryFn: async () => (await api.get<Paginated<Notification>>("/notifications/?page_size=100")).data,
  });
}
