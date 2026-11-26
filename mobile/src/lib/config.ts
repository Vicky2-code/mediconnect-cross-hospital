const configuredUrl = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";

export const API_BASE_URL = configuredUrl.replace(/\/+$/, "");
