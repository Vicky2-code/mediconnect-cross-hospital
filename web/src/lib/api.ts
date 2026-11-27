import axios, { AxiosError, AxiosRequestConfig, InternalAxiosRequestConfig } from "axios";

import type { ApiErrorShape } from "./errors";

const BASE_URL = import.meta.env.VITE_API_URL?.replace(/\/$/, "") || "http://localhost:8000/api/v1";
// LocalTunnel protects its host with a reminder page. Send its bypass header only
// for tunnel deployments so normal API hosts keep the default header set.
const TUNNEL_HEADERS: Record<string, string> = BASE_URL.includes(".loca.lt")
  ? { "bypass-tunnel-reminder": "true" }
  : {};

export const SESSION_KEY = "mediconnect.session";
export const SESSION_EVENT = "mediconnect:session";

export interface StoredSession {
  access: string;
  refresh: string;
  user: unknown;
}

export class ApiError extends Error {
  status: number;
  code: string;
  fields: Record<string, string>;

  constructor(status: number, body: Partial<ApiErrorShape>) {
    super(body.detail || "The request could not be completed.");
    this.name = "ApiError";
    this.status = status;
    this.code = body.code || "error";
    this.fields = body.fields || {};
  }
}

export function readSession(): StoredSession | null {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredSession;
    if (!parsed?.access || !parsed?.refresh) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeSession(session: StoredSession) {
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  window.dispatchEvent(new CustomEvent(SESSION_EVENT));
}

export function clearSession() {
  window.localStorage.removeItem(SESSION_KEY);
  window.dispatchEvent(new CustomEvent(SESSION_EVENT));
}

export const api = axios.create({
  baseURL: BASE_URL,
  timeout: 20000,
  headers: { Accept: "application/json", ...TUNNEL_HEADERS },
});

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const session = readSession();
  if (session?.access) {
    config.headers.Authorization = `Bearer ${session.access}`;
  }
  return config;
});

let refreshPromise: Promise<string> | null = null;

async function refreshAccessToken(): Promise<string> {
  const session = readSession();
  if (!session?.refresh) throw new Error("No refresh token");
  const response = await axios.post<{ access: string; refresh?: string }>(
    `${BASE_URL}/auth/refresh/`,
    { refresh: session.refresh },
    { timeout: 15000, headers: TUNNEL_HEADERS },
  );
  const next: StoredSession = {
    access: response.data.access,
    refresh: response.data.refresh || session.refresh,
    user: session.user,
  };
  writeSession(next);
  return next.access;
}

function isAuthEndpoint(url?: string) {
  if (!url) return false;
  return /\/auth\/(login|register|refresh|password\/reset)/.test(url);
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as (AxiosRequestConfig & { _retry?: boolean }) | undefined;
    if (
      error.response?.status === 401 &&
      original &&
      !original._retry &&
      !isAuthEndpoint(original.url) &&
      readSession()?.refresh
    ) {
      original._retry = true;
      try {
        refreshPromise = refreshPromise || refreshAccessToken();
        const token = await refreshPromise;
        refreshPromise = null;
        original.headers = { ...(original.headers || {}), Authorization: `Bearer ${token}` };
        return api(original);
      } catch {
        refreshPromise = null;
        clearSession();
        const next = encodeURIComponent(window.location.pathname + window.location.search);
        if (!window.location.pathname.startsWith("/login")) {
          window.location.assign(`/login?next=${next}&expired=1`);
        }
        return Promise.reject(error);
      }
    }
    return Promise.reject(error);
  },
);

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (axios.isAxiosError(error)) {
    const status = error.response?.status ?? 0;
    const body = (error.response?.data ?? {}) as Partial<ApiErrorShape>;
    if (status === 0) {
      return new ApiError(0, {
        detail: "Server unreachable. Check that the API is running and try again.",
        code: "network_error",
      });
    }
    return new ApiError(status, body);
  }
  return new ApiError(0, { detail: "Something went wrong. Try again.", code: "unknown_error" });
}

export function errorDetail(error: unknown): string {
  return toApiError(error).message;
}

export async function downloadFile(path: string, filename: string) {
  const session = readSession();
  const url = path.startsWith("http") ? path : `${BASE_URL}${path.replace(/^\/api\/v1/, "")}`;
  const response = await axios.get<Blob>(url, {
    responseType: "blob",
    headers: {
      ...TUNNEL_HEADERS,
      ...(session?.access ? { Authorization: `Bearer ${session.access}` } : {}),
    },
  });
  const href = window.URL.createObjectURL(response.data);
  const anchor = document.createElement("a");
  anchor.href = href;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.URL.revokeObjectURL(href);
}

export { BASE_URL };
