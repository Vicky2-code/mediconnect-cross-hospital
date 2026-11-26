import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

import type { AuthResponse, User } from "@/types/api";

const ACCESS_KEY = "mediconnect.access";
const REFRESH_KEY = "mediconnect.refresh";
const USER_KEY = "mediconnect.user";
const BIOMETRIC_KEY = "mediconnect.biometric";

const memory = new Map<string, string>();
const useSecureStore = Platform.OS !== "web";

let unauthorizedHandler: (() => void) | null = null;

async function read(key: string): Promise<string | null> {
  if (!useSecureStore) return memory.get(key) ?? null;
  try {
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

async function write(key: string, value: string): Promise<void> {
  if (!useSecureStore) {
    memory.set(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function remove(key: string): Promise<void> {
  if (!useSecureStore) {
    memory.delete(key);
    return;
  }
  try {
    await SecureStore.deleteItemAsync(key);
  } catch {
    // A failed delete must not block the user from leaving the session.
  }
}

export async function saveTokens(access: string, refresh: string): Promise<void> {
  await Promise.all([write(ACCESS_KEY, access), write(REFRESH_KEY, refresh)]);
}

export async function getAccessToken(): Promise<string | null> {
  return read(ACCESS_KEY);
}

export async function getRefreshToken(): Promise<string | null> {
  return read(REFRESH_KEY);
}

export async function saveUser(user: User): Promise<void> {
  await write(USER_KEY, JSON.stringify(user));
}

export async function readUser(): Promise<User | null> {
  const raw = await read(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

export async function saveSession(session: AuthResponse): Promise<void> {
  await saveTokens(session.access, session.refresh);
  await saveUser(session.user);
}

export async function clearSession(): Promise<void> {
  await Promise.all([remove(ACCESS_KEY), remove(REFRESH_KEY), remove(USER_KEY)]);
}

export async function setBiometricEnabled(enabled: boolean): Promise<void> {
  if (enabled) await write(BIOMETRIC_KEY, "enabled");
  else await remove(BIOMETRIC_KEY);
}

export async function isBiometricEnabled(): Promise<boolean> {
  return (await read(BIOMETRIC_KEY)) === "enabled";
}

export function setUnauthorizedHandler(handler: () => void): void {
  unauthorizedHandler = handler;
}

export function notifyUnauthorized(): void {
  unauthorizedHandler?.();
}
