import { apiFetch, setAccessToken } from "./client";
import type { AuthResponse, HealthResponse, LogoutResponse } from "./types";

export async function login(
  username: string,
  password: string,
): Promise<AuthResponse> {
  const data = await apiFetch<AuthResponse>("/auth/login", {
    method: "POST",
    body: { username, password },
    skipAuthRefresh: true,
  });
  setAccessToken(data.access_token);
  return data;
}

export async function refreshSession(): Promise<AuthResponse> {
  const data = await apiFetch<AuthResponse>("/auth/refresh", {
    method: "POST",
    skipAuthRefresh: true,
  });
  setAccessToken(data.access_token);
  return data;
}

export async function logout(): Promise<LogoutResponse> {
  try {
    return await apiFetch<LogoutResponse>("/auth/logout", {
      method: "POST",
      skipAuthRefresh: true,
    });
  } finally {
    setAccessToken(null);
  }
}

export function getHealth(): Promise<HealthResponse> {
  return apiFetch<HealthResponse>("/healthz", {
    skipAuthRefresh: true,
  });
}
