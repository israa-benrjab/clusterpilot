import { apiFetch } from "./client";
import type { AuditEventOut, AuditUndoResponse, RiskTier } from "./types";

export interface ListAuditParams {
  limit?: number;
  username?: string;
  source?: "" | "ui" | "ai";
  risk_tier?: "" | RiskTier;
}

export function listAuditEvents(
  params: ListAuditParams = {},
): Promise<AuditEventOut[]> {
  const sp = new URLSearchParams();
  sp.set("limit", String(params.limit ?? 100));
  if (params.username) sp.set("username", params.username);
  if (params.source) sp.set("source", params.source);
  if (params.risk_tier) sp.set("risk_tier", params.risk_tier);
  return apiFetch<AuditEventOut[]>(`/audit?${sp.toString()}`);
}

export function undoAuditEvent(eventId: number): Promise<AuditUndoResponse> {
  return apiFetch<AuditUndoResponse>(`/audit/${eventId}/undo`, {
    method: "POST",
  });
}
