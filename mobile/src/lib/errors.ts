import { AxiosError } from "axios";

interface ApiErrorBody {
  detail?: string;
  code?: string;
  fields?: Record<string, unknown>;
}

function firstMessage(value: unknown): string | null {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.length ? firstMessage(value[0]) : null;
  if (value && typeof value === "object") {
    for (const item of Object.values(value)) {
      const message = firstMessage(item);
      if (message) return message;
    }
  }
  return null;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields: Record<string, string>;

  constructor(status: number, body: ApiErrorBody = {}) {
    super(body.detail || (status === 0 ? "Cannot reach the server. Check your connection and API URL." : "The request could not be completed."));
    this.name = "ApiError";
    this.status = status;
    this.code = body.code || "error";

    const fields: Record<string, string> = {};
    Object.entries(body.fields ?? {}).forEach(([key, value]) => {
      const message = firstMessage(value);
      if (message) fields[key] = message;
    });
    this.fields = fields;
  }

  get fieldList(): string[] {
    return Object.entries(this.fields).map(([key, message]) => `${key.replace(/_/g, " ")}: ${message}`);
  }

  get displayMessage(): string {
    const [firstField] = this.fieldList;
    return firstField || this.message;
  }
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (error instanceof AxiosError) {
    const data = (error.response?.data ?? {}) as ApiErrorBody;
    return new ApiError(error.response?.status ?? 0, data);
  }
  if (error instanceof Error) return new ApiError(0, { detail: error.message });
  return new ApiError(0);
}
