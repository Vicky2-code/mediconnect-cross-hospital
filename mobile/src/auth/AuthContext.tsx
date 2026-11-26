import * as LocalAuthentication from "expo-local-authentication";
import { Platform } from "react-native";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { getMe, login, logout } from "@/lib/api";
import { toApiError } from "@/lib/errors";
import * as storage from "@/lib/storage";
import type { Role, User } from "@/types/api";

type AuthStatus = "loading" | "authenticated" | "guest";

interface AuthContextValue {
  status: AuthStatus;
  user: User | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshMe: () => Promise<void>;
  unlockWithBiometrics: () => Promise<boolean>;
  biometricAvailable: boolean;
  biometricEnabled: boolean;
  setBiometricPreference: (enabled: boolean) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function checkBiometricSupport(): Promise<boolean> {
  if (Platform.OS === "web") return false;
  try {
    const [hardware, enrolled] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
    ]);
    return hardware && enrolled;
  } catch {
    return false;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<User | null>(null);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [biometricEnabled, setBiometricEnabled] = useState(false);

  const bootstrap = useCallback(async () => {
    const cached = await storage.readUser();
    try {
      const me = await getMe();
      await storage.saveUser(me);
      setUser(me);
      setStatus("authenticated");
    } catch (error) {
      const apiError = toApiError(error);
      if (apiError.status === 0 && cached) {
        setUser(cached);
        setStatus("authenticated");
        return;
      }
      await storage.clearSession();
      setUser(null);
      setStatus("guest");
    }
  }, []);

  useEffect(() => {
    // Defer side effects out of the effect body so session restoration cannot
    // trigger cascading synchronous renders during mount.
    queueMicrotask(() => {
      void bootstrap();
      void checkBiometricSupport().then(setBiometricAvailable);
      void storage.isBiometricEnabled().then(setBiometricEnabled);
      storage.setUnauthorizedHandler(() => {
        setUser(null);
        setStatus("guest");
      });
    });
  }, [bootstrap]);

  const signIn = useCallback(async (email: string, password: string) => {
    const session = await login(email.trim(), password);
    setUser(session.user);
    setStatus("authenticated");
  }, []);

  const signOut = useCallback(async () => {
    await logout();
    setUser(null);
    setStatus("guest");
  }, []);

  const refreshMe = useCallback(async () => {
    const me = await getMe();
    await storage.saveUser(me);
    setUser(me);
  }, []);

  const unlockWithBiometrics = useCallback(async () => {
    if (!(await storage.isBiometricEnabled())) return false;
    if (Platform.OS === "web") return false;
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: "Unlock your MediConnect session",
        fallbackLabel: "Use password",
        cancelLabel: "Cancel",
        disableDeviceFallback: false,
      });
      if (!result.success) return false;
      await bootstrap();
      return true;
    } catch {
      return false;
    }
  }, [bootstrap]);

  const setBiometricPreference = useCallback(
    async (enabled: boolean) => {
      if (enabled && !(await checkBiometricSupport())) {
        setBiometricAvailable(false);
        throw new Error("This device does not have an enrolled fingerprint or face unlock method.");
      }
      await storage.setBiometricEnabled(enabled);
      setBiometricEnabled(enabled);
    },
    [],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      signIn,
      signOut,
      refreshMe,
      unlockWithBiometrics,
      biometricAvailable,
      biometricEnabled,
      setBiometricPreference,
    }),
    [status, user, signIn, signOut, refreshMe, unlockWithBiometrics, biometricAvailable, biometricEnabled, setBiometricPreference],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider.");
  return context;
}

export function hasRole(user: User | null, roles: Role[]): boolean {
  return Boolean(user && roles.includes(user.role));
}

export function isPatient(user: User | null): boolean {
  return hasRole(user, ["patient"]);
}

export function isStaff(user: User | null): boolean {
  return hasRole(user, ["doctor", "nurse", "hospital_admin", "super_admin"]);
}

export function isClinicalStaff(user: User | null): boolean {
  return hasRole(user, ["doctor", "nurse"]);
}

export function isDoctor(user: User | null): boolean {
  return hasRole(user, ["doctor"]);
}

export function isAdmin(user: User | null): boolean {
  return hasRole(user, ["hospital_admin", "super_admin"]);
}
