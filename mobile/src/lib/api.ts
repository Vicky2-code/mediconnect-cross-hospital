import { create, type AxiosRequestConfig, type AxiosResponse, type InternalAxiosRequestConfig } from "axios";
import { Platform } from "react-native";

import { API_BASE_URL } from "./config";
import { ApiError, toApiError } from "./errors";
import * as storage from "./storage";
import type {
  ActiveConsentResponse,
  Analytics,
  Appointment,
  AppointmentListParams,
  AppointmentSummary,
  AuthResponse,
  AuditLog,
  AuditSummary,
  Consent,
  ConsentCreatePayload,
  Doctor,
  EmergencyAccessResult,
  Encounter,
  Hospital,
  LabReport,
  LabUploadPayload,
  NotificationItem,
  Paginated,
  PatientProfile,
  PatientProfileUpdate,
  PatientRecord,
  PatientSummary,
  QueueResponse,
  RefreshResponse,
  TimelineResponse,
  UnreadCount,
  User,
  Vaccination,
} from "@/types/api";

type RetryConfig = InternalAxiosRequestConfig & { _retry?: boolean };

const authHttp = create({ baseURL: API_BASE_URL, timeout: 20000 });

export const api = create({ baseURL: API_BASE_URL, timeout: 20000 });

let refreshInFlight: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    const refresh = await storage.getRefreshToken();
    if (!refresh) return null;
    try {
      const { data } = await authHttp.post<RefreshResponse>("/auth/refresh/", { refresh });
      await storage.saveTokens(data.access, data.refresh);
      return data.access;
    } catch {
      await storage.clearSession();
      storage.notifyUnauthorized();
      return null;
    }
  })().finally(() => {
    refreshInFlight = null;
  });

  return refreshInFlight;
}

api.interceptors.request.use(async (config) => {
  const token = await storage.getAccessToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    const axiosError = error as { response?: { status?: number }; config?: RetryConfig };
    const config = axiosError.config;
    if (axiosError.response?.status === 401 && config && !config._retry) {
      config._retry = true;
      const token = await refreshAccessToken();
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
        return api.request(config);
      }
    }
    throw toApiError(error);
  },
);

async function request<T>(config: AxiosRequestConfig): Promise<T> {
  const response = await api.request<T>(config);
  return response.data;
}

function unwrapError<T>(promise: Promise<AxiosResponse<T>>): Promise<T> {
  return promise.then((response) => response.data, (error) => Promise.reject(toApiError(error)));
}

function asArrayBuffer(data: unknown): ArrayBuffer {
  if (data instanceof ArrayBuffer) return data;
  if (ArrayBuffer.isView(data)) {
    return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
  }
  throw new ApiError(500, { detail: "The downloaded file could not be read." });
}

export async function login(email: string, password: string): Promise<AuthResponse> {
  const response = await unwrapError(authHttp.post<AuthResponse>("/auth/login/", { email, password }));
  await storage.saveSession(response);
  return response;
}

export async function getMe(): Promise<User> {
  return request<User>({ url: "/auth/me/", method: "GET" });
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  await request({ url: "/auth/password/change/", method: "POST", data: { current_password: currentPassword, new_password: newPassword } });
}

export async function logout(): Promise<void> {
  const refresh = await storage.getRefreshToken();
  try {
    if (refresh) await request({ url: "/auth/logout/", method: "POST", data: { refresh } });
  } catch {
    // Local sign-out must still complete if the server is unreachable.
  } finally {
    await storage.clearSession();
  }
}

export const patientsApi = {
  list(search?: string): Promise<Paginated<PatientSummary>> {
    return request({ url: "/patients/", method: "GET", params: search ? { search } : undefined });
  },
  me(): Promise<PatientProfile> {
    return request({ url: "/patients/me/", method: "GET" });
  },
  updateMe(payload: PatientProfileUpdate): Promise<PatientProfile> {
    return request({ url: "/patients/me/", method: "PATCH", data: payload });
  },
  get(id: string): Promise<PatientSummary> {
    return request({ url: `/patients/${id}/`, method: "GET" });
  },
  record(id: string): Promise<PatientRecord> {
    return request({ url: `/patients/${id}/record/`, method: "GET" });
  },
  timeline(id: string): Promise<TimelineResponse> {
    return request({ url: `/patients/${id}/timeline/`, method: "GET" });
  },
  qrPng(id: string): Promise<ArrayBuffer> {
    return api.get(`/patients/${id}/qr/`, { responseType: "arraybuffer" }).then((response) => asArrayBuffer(response.data), (error) => Promise.reject(toApiError(error)));
  },
  vaccinations(id: string): Promise<{ count: number; results: Vaccination[] }> {
    return request({ url: `/patients/${id}/vaccinations/`, method: "GET" });
  },
};

export const appointmentsApi = {
  list(params?: AppointmentListParams): Promise<Paginated<Appointment>> {
    const query: Record<string, string> = {};
    if (params?.status) query.status = params.status;
    if (params?.hospital) query.hospital = params.hospital;
    if (params?.department) query.department = params.department;
    if (params?.doctor) query.doctor = params.doctor;
    if (params?.date) query.date = params.date;
    if (params?.upcoming) query.upcoming = "true";
    return request({ url: "/appointments/", method: "GET", params: query });
  },
  get(id: string): Promise<Appointment> {
    return request({ url: `/appointments/${id}/`, method: "GET" });
  },
  cancel(id: string, reason: string): Promise<Appointment> {
    return request({ url: `/appointments/${id}/cancel/`, method: "POST", data: { reason } });
  },
  reschedule(id: string, scheduledAt: string): Promise<Appointment> {
    return request({ url: `/appointments/${id}/reschedule/`, method: "POST", data: { scheduled_at: scheduledAt } });
  },
  queue(date?: string): Promise<QueueResponse> {
    return request({ url: "/appointments/queue/", method: "GET", params: date ? { date } : undefined });
  },
  summary(): Promise<AppointmentSummary> {
    return request({ url: "/appointments/summary/", method: "GET" });
  },
  checkIn(id: string): Promise<Appointment> {
    return request({ url: `/appointments/${id}/check-in/`, method: "POST" });
  },
  start(id: string): Promise<Appointment> {
    return request({ url: `/appointments/${id}/start/`, method: "POST" });
  },
  complete(id: string): Promise<Appointment> {
    return request({ url: `/appointments/${id}/complete/`, method: "POST" });
  },
  noShow(id: string): Promise<Appointment> {
    return request({ url: `/appointments/${id}/no-show/`, method: "POST" });
  },
};

export const consentsApi = {
  list(params?: { status?: string; scope?: string }): Promise<Paginated<Consent>> {
    return request({ url: "/consents/", method: "GET", params });
  },
  create(payload: ConsentCreatePayload): Promise<Consent> {
    return request({ url: "/consents/", method: "POST", data: payload });
  },
  revoke(id: string): Promise<Consent> {
    return request({ url: `/consents/${id}/revoke/`, method: "POST" });
  },
  active(patientId: string): Promise<ActiveConsentResponse> {
    return request({ url: "/consents/active/", method: "GET", params: { patient: patientId } });
  },
  emergencyAccess(patientId: string, reason: string): Promise<EmergencyAccessResult> {
    return request({ url: "/emergency-access/", method: "POST", data: { patient: patientId, reason } });
  },
};

export const clinicalApi = {
  encounters(params?: { patient?: string }): Promise<Paginated<Encounter>> {
    return request({ url: "/encounters/", method: "GET", params });
  },
  encounter(id: string): Promise<Encounter> {
    return request({ url: `/encounters/${id}/`, method: "GET" });
  },
  labReports(params?: { patient?: string; status?: string; test_type?: string }): Promise<Paginated<LabReport>> {
    return request({ url: "/lab-reports/", method: "GET", params });
  },
  labReport(id: string): Promise<LabReport> {
    return request({ url: `/lab-reports/${id}/`, method: "GET" });
  },
  downloadLabReport(id: string): Promise<ArrayBuffer> {
    return api.get(`/lab-reports/${id}/download/`, { responseType: "arraybuffer" }).then((response) => asArrayBuffer(response.data), (error) => Promise.reject(toApiError(error)));
  },
  async uploadLabReport(payload: LabUploadPayload): Promise<LabReport> {
    const form = new FormData();
    form.append("patient", payload.patient);
    form.append("title", payload.title);
    form.append("test_type", payload.test_type);
    form.append("report_date", payload.report_date);
    if (payload.notes?.trim()) form.append("notes", payload.notes.trim());
    if (payload.encounter) form.append("encounter", payload.encounter);

    if (payload.asset.blob) {
      form.append("file", payload.asset.blob, payload.asset.name);
    } else if (Platform.OS === "web") {
      const response = await fetch(payload.asset.uri);
      const blob = await response.blob();
      form.append("file", blob, payload.asset.name);
    } else {
      form.append("file", payload.asset as unknown as Blob, payload.asset.name);
    }
    return request({ url: "/lab-reports/", method: "POST", data: form });
  },
};

export const notificationsApi = {
  list(params?: { is_read?: boolean; type?: string }): Promise<Paginated<NotificationItem>> {
    return request({
      url: "/notifications/",
      method: "GET",
      params: {
        ...(params?.is_read === undefined ? {} : { is_read: String(params.is_read).toLowerCase() }),
        ...(params?.type ? { type: params.type } : {}),
      },
    });
  },
  markRead(id: string): Promise<NotificationItem> {
    return request({ url: `/notifications/${id}/read/`, method: "POST" });
  },
  markAllRead(): Promise<{ detail: string }> {
    return request({ url: "/notifications/read-all/", method: "POST" });
  },
  unreadCount(): Promise<UnreadCount> {
    return request({ url: "/notifications/unread-count/", method: "GET" });
  },
};

export const auditApi = {
  list(params?: { action?: string; is_emergency?: boolean; limit?: number }): Promise<Paginated<AuditLog>> {
    return request({
      url: "/audit-logs/",
      method: "GET",
      params: {
        ...(params?.action ? { action: params.action } : {}),
        ...(params?.is_emergency === undefined ? {} : { is_emergency: String(params.is_emergency).toLowerCase() }),
        ...(params?.limit ? { page_size: params.limit } : {}),
      },
    });
  },
  summary(): Promise<AuditSummary> {
    return request({ url: "/audit-logs/summary/", method: "GET" });
  },
};

export const directoriesApi = {
  hospitals(search?: string): Promise<Paginated<Hospital>> {
    return request({ url: "/hospitals/", method: "GET", params: search ? { search } : undefined });
  },
  doctors(search?: string): Promise<Paginated<Doctor>> {
    return request({ url: "/doctors/", method: "GET", params: search ? { search } : undefined });
  },
};

export const adminApi = {
  analytics(): Promise<Analytics> {
    return request({ url: "/admin/analytics/", method: "GET" });
  },
};

export async function downloadBinary(path: string): Promise<ArrayBuffer> {
  const normalized = path.startsWith("/api/v1/") ? path.slice("/api/v1".length) : path;
  return api.get(normalized, { responseType: "arraybuffer" }).then((response) => asArrayBuffer(response.data), (error) => Promise.reject(toApiError(error)));
}
