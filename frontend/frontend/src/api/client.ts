import type { AuthResponse } from "./types";

const TOKEN_KEY = "cp_access_token";

export class ApiError extends Error {
  status: number;
  detail: unknown;

  constructor(status: number, detail: unknown, message?: string) {
    const formatted = message ?? formatErrorDetail(detail, status);
    super(formatted);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

export function formatErrorDetail(detail: unknown, status: number): string {
  if (typeof detail === "string" && detail.trim().length > 0) {
    return detail;
  }
  if (detail && typeof detail === "object") {
    const obj = detail as Record<string, unknown>;
    if (typeof obj.message === "string") return obj.message;
    if (typeof obj.error === "string") return obj.error;
    if (typeof obj.detail === "string") return obj.detail;
    try {
      return JSON.stringify(detail);
    } catch {
      return `Request failed with status ${status}`;
    }
  }
  return `Request failed with status ${status}`;
}

export function getAccessToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAccessToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Ignore storage errors (private mode / quota)
  }
}

type AuthFailureHandler = () => void;
let onAuthFailure: AuthFailureHandler | null = null;

export function registerAuthFailureHandler(handler: AuthFailureHandler | null): void {
  onAuthFailure = handler;
}

let refreshPromise: Promise<string | null> | null = null;

export async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    try {
      const res = await fetch("/auth/refresh", {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) {
        setAccessToken(null);
        return null;
      }
      const data = (await res.json()) as Partial<AuthResponse> | null;
      if (!data || typeof data.access_token !== "string" || !data.access_token) {
        setAccessToken(null);
        return null;
      }
      setAccessToken(data.access_token);
      return data.access_token;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

function handleAuthExpired(): void {
  setAccessToken(null);
  if (onAuthFailure) {
    onAuthFailure();
  }
  if (window.location.pathname !== "/login") {
    window.history.replaceState(null, "", "/login");
    window.dispatchEvent(new PopStateEvent("popstate"));
  }
}

export interface ApiFetchOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  skipAuthRefresh?: boolean;
}

export async function apiFetch<T>(
  path: string,
  options: ApiFetchOptions = {},
): Promise<T> {
  const { body, headers: customHeaders, skipAuthRefresh, ...rest } = options;

  const isAuthEndpoint =
    path.startsWith("/auth/login") || path.startsWith("/auth/refresh");

  const buildHeaders = (token: string | null): Headers => {
    const h = new Headers(customHeaders);
    if (token && !h.has("Authorization")) {
      h.set("Authorization", `Bearer ${token}`);
    }
    if (body !== undefined && !h.has("Content-Type")) {
      h.set("Content-Type", "application/json");
    }
    return h;
  };

  const serializedBody =
    body === undefined
      ? undefined
      : typeof body === "string"
        ? body
        : JSON.stringify(body);

  let response = await fetch(path, {
    ...rest,
    credentials: "include",
    headers: buildHeaders(getAccessToken()),
    body: serializedBody,
  });

  if (response.status === 401 && !isAuthEndpoint && !skipAuthRefresh) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      response = await fetch(path, {
        ...rest,
        credentials: "include",
        headers: buildHeaders(newToken),
        body: serializedBody,
      });
    } else {
      handleAuthExpired();
      throw new ApiError(401, "Session expired. Please sign in again.");
    }
  }

  const contentType = response.headers.get("content-type") ?? "";
  let payload: unknown = null;

  if (response.status !== 204) {
    if (contentType.includes("application/json")) {
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
    } else {
      try {
        payload = await response.text();
      } catch {
        payload = null;
      }
    }
  }

  if (!response.ok) {
    const detail =
      payload && typeof payload === "object" && "detail" in payload
        ? (payload as Record<string, unknown>).detail
        : payload;
    throw new ApiError(response.status, detail);
  }

  return payload as T;
}
