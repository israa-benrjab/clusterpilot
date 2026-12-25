import type { K8sObject } from "@/api/types";

export const PROTECTED_NAMESPACES = [
  "kube-system",
  "kube-public",
  "kube-node-lease",
  "clusterpilot-system",
] as const;

export function isProtectedNamespace(namespace?: string | null): boolean {
  if (!namespace) return false;
  return (PROTECTED_NAMESPACES as readonly string[]).includes(namespace);
}

export function isSecretKind(kind?: string | null): boolean {
  if (!kind) return false;
  const k = kind.toLowerCase();
  return k === "secret" || k === "secrets";
}

export function isPodKind(kind?: string | null): boolean {
  if (!kind) return false;
  const k = kind.toLowerCase();
  return k === "pod" || k === "pods";
}

export function isDeploymentKind(kind?: string | null): boolean {
  if (!kind) return false;
  const k = kind.toLowerCase();
  return k === "deployment" || k === "deployments";
}

export function redactSecretObject<T extends K8sObject>(
  obj: T,
  kindOverride?: string,
): T {
  const effectiveKind = kindOverride ?? obj?.kind ?? "";
  if (!isSecretKind(effectiveKind) || !obj || typeof obj !== "object") {
    return obj;
  }

  const clone: Record<string, any> = { ...obj };
  if (obj.data && typeof obj.data === "object") {
    const redacted: Record<string, string> = {};
    for (const key of Object.keys(obj.data)) {
      redacted[key] = "[REDACTED]";
    }
    clone.data = redacted;
  }
  if (obj.stringData && typeof obj.stringData === "object") {
    const redacted: Record<string, string> = {};
    for (const key of Object.keys(obj.stringData)) {
      redacted[key] = "[REDACTED]";
    }
    clone.stringData = redacted;
  }
  return clone as T;
}

export const UNHEALTHY_WAITING_REASONS = new Set([
  "CrashLoopBackOff",
  "ImagePullBackOff",
  "ErrImagePull",
  "CreateContainerConfigError",
  "InvalidImageName",
  "RunContainerError",
]);

export function getPodWaitingReason(pod: K8sObject): string | null {
  const status = pod?.status;
  if (!status) return null;
  const lists = [
    ...(Array.isArray(status.initContainerStatuses)
      ? status.initContainerStatuses
      : []),
    ...(Array.isArray(status.containerStatuses) ? status.containerStatuses : []),
  ];
  for (const cs of lists) {
    const reason = cs?.state?.waiting?.reason;
    if (reason) return reason;
  }
  return null;
}

export function getPodRestartCount(pod: K8sObject): number {
  const status = pod?.status;
  if (!status) return 0;
  const lists = [
    ...(Array.isArray(status.initContainerStatuses)
      ? status.initContainerStatuses
      : []),
    ...(Array.isArray(status.containerStatuses) ? status.containerStatuses : []),
  ];
  return lists.reduce(
    (sum: number, cs: any) => sum + (Number(cs?.restartCount) || 0),
    0,
  );
}

export function getPodReadyCount(pod: K8sObject): {
  ready: number;
  total: number;
  label: string;
} {
  const containers = Array.isArray(pod?.spec?.containers)
    ? pod.spec.containers
    : [];
  const statuses = Array.isArray(pod?.status?.containerStatuses)
    ? pod.status.containerStatuses
    : [];
  const total = containers.length || statuses.length;
  const ready = statuses.filter((cs: any) => Boolean(cs?.ready)).length;
  return { ready, total, label: `${ready}/${total}` };
}

export function getPodContainers(pod: K8sObject): string[] {
  const containers = Array.isArray(pod?.spec?.containers)
    ? pod.spec.containers
    : [];
  return containers
    .map((c: any) => c?.name)
    .filter((name: unknown): name is string => typeof name === "string");
}

export function derivePodStatus(pod: K8sObject): string {
  if (pod?.metadata?.deletionTimestamp) return "Terminating";

  const waitingReason = getPodWaitingReason(pod);
  if (waitingReason) return waitingReason;

  const statuses = Array.isArray(pod?.status?.containerStatuses)
    ? pod.status.containerStatuses
    : [];
  for (const cs of statuses) {
    const termReason = cs?.state?.terminated?.reason;
    if (termReason && termReason !== "Completed") return termReason;
  }

  return pod?.status?.phase ?? "Unknown";
}

export function isPodUnhealthy(pod: K8sObject): boolean {
  const phase = pod?.status?.phase;
  if (phase === "Succeeded") return false;
  const waitingReason = getPodWaitingReason(pod);
  if (waitingReason && UNHEALTHY_WAITING_REASONS.has(waitingReason)) {
    return true;
  }
  if (phase !== "Running") return true;
  return false;
}

export interface DerivedStatus {
  label: string;
  warning?: boolean;
}

export function deriveResourceStatus(
  kind: string,
  obj: K8sObject,
): DerivedStatus {
  const k = kind.toLowerCase();

  if (k === "pod" || k === "pods") {
    return { label: derivePodStatus(obj) };
  }

  if (k === "deployment" || k === "deployments") {
    const desired = Number(obj?.spec?.replicas ?? 1);
    const available = Number(obj?.status?.availableReplicas ?? 0);
    const ready = Number(obj?.status?.readyReplicas ?? 0);
    const warning = available < desired;
    return {
      label: `Ready ${ready}/${desired}`,
      warning,
    };
  }

  if (k === "statefulset" || k === "statefulsets") {
    const desired = Number(obj?.spec?.replicas ?? 0);
    const ready = Number(obj?.status?.readyReplicas ?? 0);
    return { label: `Ready ${ready}/${desired}`, warning: ready < desired };
  }

  if (k === "daemonset" || k === "daemonsets") {
    const desired = Number(obj?.status?.desiredNumberScheduled ?? 0);
    const ready = Number(obj?.status?.numberReady ?? 0);
    return { label: `Ready ${ready}/${desired}`, warning: ready < desired };
  }

  if (k === "node" || k === "nodes") {
    const conditions = Array.isArray(obj?.status?.conditions)
      ? obj.status.conditions
      : [];
    const readyCond = conditions.find((c: any) => c?.type === "Ready");
    return {
      label: readyCond?.status === "True" ? "Ready" : "NotReady",
    };
  }

  if (k === "namespace" || k === "namespaces") {
    return { label: obj?.status?.phase ?? "Active" };
  }

  if (k === "persistentvolumeclaim" || k === "persistentvolumeclaims") {
    return { label: obj?.status?.phase ?? "Pending" };
  }

  if (k === "service" || k === "services") {
    return { label: obj?.spec?.type ?? "ClusterIP" };
  }

  if (k === "job" || k === "jobs") {
    if ((obj?.status?.succeeded ?? 0) > 0) return { label: "Succeeded" };
    if ((obj?.status?.failed ?? 0) > 0) return { label: "Failed" };
    if ((obj?.status?.active ?? 0) > 0) return { label: "Active" };
    return { label: "Pending" };
  }

  return { label: obj?.status?.phase ?? "Active" };
}

export function formatAge(timestamp?: string | null): string {
  if (!timestamp) return "—";
  const created = Date.parse(timestamp);
  if (Number.isNaN(created)) return "—";
  const diffSec = Math.max(0, Math.floor((Date.now() - created) / 1000));

  if (diffSec < 60) return `${diffSec}s`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 48) return `${diffHr}h`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 365) return `${diffDay}d`;
  return `${Math.floor(diffDay / 365)}y`;
}

export function stripDataTags(text: string): string {
  return text.replace(/<\/?data>/g, "").trim();
}
