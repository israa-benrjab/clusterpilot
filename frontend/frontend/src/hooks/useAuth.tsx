import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { login as apiLogin, logout as apiLogout, refreshSession } from "@/api/auth";
import {
  registerAuthFailureHandler,
  setAccessToken,
} from "@/api/client";
import type { Role, User } from "@/api/types";
import { isProtectedNamespace } from "@/utils/k8s";

const ROLE_RANK: Record<Role, number> = {
  viewer: 0,
  developer: 1,
  operator: 2,
  admin: 3,
};

const NAMESPACE_STORAGE_KEY = "cp_selected_namespace";

interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isAdmin: boolean;
  hasAllNamespaces: boolean;
  selectedNamespace: string;
  setSelectedNamespace: (ns: string) => void;
  login: (username: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  hasMinRole: (role: Role) => boolean;
  canWrite: (namespace?: string | null) => boolean;
  canDelete: (namespace?: string | null) => boolean;
  canUndo: boolean;
  isNamespaceAllowed: (namespace: string) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function normalizeNamespaces(user: Partial<User> | null | undefined): string[] {
  if (!user || !Array.isArray(user.namespaces)) return [];
  return user.namespaces.filter((ns): ns is string => typeof ns === "string");
}

function normalizeUser(raw: User | null | undefined): User | null {
  if (!raw || typeof raw !== "object" || typeof raw.username !== "string") {
    return null;
  }
  return {
    id: raw.id,
    username: raw.username,
    role: raw.role ?? "viewer",
    namespaces: normalizeNamespaces(raw),
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedNamespace, setSelectedNamespaceState] = useState<string>(() => {
    try {
      return localStorage.getItem(NAMESPACE_STORAGE_KEY) || "demo";
    } catch {
      return "demo";
    }
  });

  const setSelectedNamespace = useCallback((ns: string) => {
    setSelectedNamespaceState(ns);
    try {
      localStorage.setItem(NAMESPACE_STORAGE_KEY, ns);
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    registerAuthFailureHandler(() => {
      setUser(null);
    });
    return () => registerAuthFailureHandler(null);
  }, []);

  // Bootstrap session on mount using refresh cookie
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await refreshSession();
        if (!active) return;
        const normalized = normalizeUser(res?.user);
        if (!normalized) {
          setAccessToken(null);
          setUser(null);
          return;
        }
        setUser(normalized);
        const allowed = normalized.namespaces;
        if (!allowed.includes("*") && allowed.length > 0) {
          setSelectedNamespaceState((prev) =>
            allowed.includes(prev) ? prev : allowed[0],
          );
        }
      } catch {
        if (!active) return;
        setAccessToken(null);
        setUser(null);
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    const res = await apiLogin(username, password);
    const normalized = normalizeUser(res?.user);
    if (!normalized) {
      throw new Error("Invalid login response from server.");
    }
    setUser(normalized);
    const allowed = normalized.namespaces;
    if (!allowed.includes("*") && allowed.length > 0) {
      setSelectedNamespace(allowed[0]);
    }
    return normalized;
  }, [setSelectedNamespace]);

  const logout = useCallback(async () => {
    try {
      await apiLogout();
    } finally {
      setUser(null);
    }
  }, []);

  const hasAllNamespaces = useMemo(
    () => Boolean(user && Array.isArray(user.namespaces) && user.namespaces.includes("*")),
    [user],
  );

  const isNamespaceAllowed = useCallback(
    (namespace: string) => {
      if (!user || !Array.isArray(user.namespaces)) return false;
      if (user.namespaces.includes("*")) return true;
      return user.namespaces.includes(namespace);
    },
    [user],
  );

  const hasMinRole = useCallback(
    (role: Role) => {
      if (!user) return false;
      return ROLE_RANK[user.role] >= ROLE_RANK[role];
    },
    [user],
  );

  const canWrite = useCallback(
    (namespace?: string | null) => {
      if (!user) return false;
      if (user.role === "viewer") return false;
      if (namespace && isProtectedNamespace(namespace)) return false;
      if (user.role === "developer") {
        if (!namespace) return user.namespaces.length > 0;
        return user.namespaces.includes("*") || user.namespaces.includes(namespace);
      }
      // operator or admin
      return true;
    },
    [user],
  );

  const canDelete = useCallback(
    (namespace?: string | null) => {
      if (!user) return false;
      if (user.role !== "admin") return false;
      if (namespace && isProtectedNamespace(namespace)) return false;
      return true;
    },
    [user],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isLoading,
      isAdmin: user?.role === "admin",
      hasAllNamespaces,
      selectedNamespace,
      setSelectedNamespace,
      login,
      logout,
      hasMinRole,
      canWrite,
      canDelete,
      canUndo: user?.role === "admin",
      isNamespaceAllowed,
    }),
    [
      user,
      isLoading,
      hasAllNamespaces,
      selectedNamespace,
      setSelectedNamespace,
      login,
      logout,
      hasMinRole,
      canWrite,
      canDelete,
      isNamespaceAllowed,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
