import { apiFetch } from "./client";
import type { PlanConfirmResponse, PlanCreateRequest, PlanOut } from "./types";

export function createPlan(body: PlanCreateRequest): Promise<PlanOut> {
  return apiFetch<PlanOut>("/api/plans", {
    method: "POST",
    body,
  });
}

export function getPlan(planId: number): Promise<PlanOut> {
  return apiFetch<PlanOut>(`/plans/${planId}`);
}

export function cancelPlan(planId: number): Promise<PlanOut> {
  return apiFetch<PlanOut>(`/plans/${planId}/cancel`, {
    method: "POST",
  });
}

export function confirmPlan(
  planId: number,
  confirmName: string | null,
): Promise<PlanConfirmResponse> {
  return apiFetch<PlanConfirmResponse>(`/plans/${planId}/confirm`, {
    method: "POST",
    body: { confirm_name: confirmName },
  });
}
