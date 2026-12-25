import { apiFetch } from "./client";
import type {
  K8sEvent,
  K8sObject,
  PlanOut,
  PodLogsResponse,
  ResourceKind,
  ResourceListResponse,
} from "./types";

export function listResourceKinds(): Promise<ResourceKind[]> {
  return apiFetch<ResourceKind[]>("/api/resources");
}

export interface ListResourcesParams {
  kind: string;
  namespace?: string;
  label_selector?: string;
  field_selector?: string;
}

export function listResources(
  params: ListResourcesParams,
): Promise<ResourceListResponse> {
  const sp = new URLSearchParams();
  if (params.namespace) sp.set("namespace", params.namespace);
  if (params.label_selector) sp.set("label_selector", params.label_selector);
  if (params.field_selector) sp.set("field_selector", params.field_selector);
  const qs = sp.toString();
  const encodedKind = encodeURIComponent(params.kind);
  return apiFetch<ResourceListResponse>(
    `/api/resources/${encodedKind}${qs ? `?${qs}` : ""}`,
  );
}

export function getResource(
  kind: string,
  namespace: string,
  name: string,
): Promise<K8sObject> {
  return apiFetch<K8sObject>(
    `/api/resources/${encodeURIComponent(kind)}/${encodeURIComponent(namespace || "default")}/${encodeURIComponent(name)}`,
  );
}

export function getResourceEvents(
  kind: string,
  namespace: string,
  name: string,
): Promise<K8sEvent[]> {
  return apiFetch<K8sEvent[]>(
    `/api/resources/${encodeURIComponent(kind)}/${encodeURIComponent(namespace || "default")}/${encodeURIComponent(name)}/events`,
  );
}

export function putResourcePlan(
  kind: string,
  namespace: string,
  name: string,
  manifest: Record<string, any>,
): Promise<PlanOut> {
  return apiFetch<PlanOut>(
    `/api/resources/${encodeURIComponent(kind)}/${encodeURIComponent(namespace || "default")}/${encodeURIComponent(name)}`,
    {
      method: "PUT",
      body: { manifest },
    },
  );
}

export function deleteResourcePlan(
  kind: string,
  namespace: string,
  name: string,
): Promise<PlanOut> {
  return apiFetch<PlanOut>(
    `/api/resources/${encodeURIComponent(kind)}/${encodeURIComponent(namespace || "default")}/${encodeURIComponent(name)}`,
    {
      method: "DELETE",
    },
  );
}

export interface PodLogsParams {
  namespace: string;
  name: string;
  container?: string;
  tail_lines?: number;
  previous?: boolean;
}

export function getPodLogs(params: PodLogsParams): Promise<PodLogsResponse> {
  const sp = new URLSearchParams();
  if (params.container) sp.set("container", params.container);
  sp.set("tail_lines", String(params.tail_lines ?? 200));
  sp.set("previous", String(Boolean(params.previous)));
  return apiFetch<PodLogsResponse>(
    `/api/pods/${encodeURIComponent(params.namespace)}/${encodeURIComponent(params.name)}/logs?${sp.toString()}`,
  );
}
