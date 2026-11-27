import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Navigate, useLocation } from "react-router-dom";

import { api, clearSession, readSession, writeSession, SESSION_EVENT } from "./api";
import type { AuthResponse, Role, User } from "../types/api";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: Record<string, unknown>) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  setUser: (user: User) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const ROLE_HOME: Record<Role, string> = {
  patient: "/app/overview",
  doctor: "/app/doctor",
  nurse: "/app/nurse",
  hospital_admin: "/app/admin",
  super_admin: "/app/network",
};

export function homeForRole(role: Role): string {
  return ROLE_HOME[role] ?? "/app";
}

export function roleLabel(role: Role): string {
  switch (role) {
    case "patient":
      return "Patient";
    case "doctor":
      return "Doctor";
    case "nurse":
      return "Nurse";
    case "hospital_admin":
      return "Hospital administrator";
    case "super_admin":
      return "Network administrator";
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<User | null>(() => {
    const stored = readSession();
    return (stored?.user as User | undefined) ?? null;
  });
  const [loading, setLoading] = useState(true);

  const setUser = useCallback((next: User) => {
    setUserState(next);
    const session = readSession();
    if (session) writeSession({ ...session, user: next });
  }, []);

  useEffect(() => {
    let cancelled = false;
    const stored = readSession();
    if (!stored) {
      setLoading(false);
      return;
    }
    api
      .get<User>("/auth/me/")
      .then((response) => {
        if (cancelled) return;
        setUser(response.data);
      })
      .catch(() => {
        if (cancelled) return;
        clearSession();
        setUserState(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [setUser]);

  useEffect(() => {
    const sync = () => {
      const stored = readSession();
      setUserState((stored?.user as User | undefined) ?? null);
    };
    window.addEventListener(SESSION_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(SESSION_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const response = await api.post<AuthResponse>("/auth/login/", { email, password });
    writeSession({
      access: response.data.access,
      refresh: response.data.refresh,
      user: response.data.user,
    });
    setUserState(response.data.user);
    return response.data.user;
  }, []);

  const register = useCallback(async (payload: Record<string, unknown>) => {
    const response = await api.post<AuthResponse>("/auth/register/", payload);
    writeSession({
      access: response.data.access,
      refresh: response.data.refresh,
      user: response.data.user,
    });
    setUserState(response.data.user);
    return response.data.user;
  }, []);

  const logout = useCallback(async () => {
    const session = readSession();
    try {
      if (session?.refresh) {
        await api.post("/auth/logout/", { refresh: session.refresh });
      }
    } catch {
      /* the local session is cleared regardless */
    }
    clearSession();
    setUserState(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const response = await api.get<User>("/auth/me/");
    setUser(response.data);
  }, [setUser]);

  const value = useMemo(
    () => ({ user, loading, login, register, logout, refreshUser, setUser }),
    [user, loading, login, register, logout, refreshUser, setUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white">
        <div className="flex items-center gap-3 text-[13px] text-grey">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-blue/30 border-t-blue" />
          Loading your session…
        </div>
      </div>
    );
  }

  if (!user) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }

  return <>{children}</>;
}

export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (!roles.includes(user.role)) return <Navigate to={homeForRole(user.role)} replace />;
  return <>{children}</>;
}
