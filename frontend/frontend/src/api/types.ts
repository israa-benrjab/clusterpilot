export type Role = "viewer" | "developer" | "operator" | "admin";

export interface User {
  id: number;
  username: string;
  role: Role;
  namespaces: string[]; // ["*"] means all namespaces
}

export interface AuthResponse {
  access_token: string;
  token_type: "bearer" | string;
  user: User;
}

export interface LogoutResponse {
  status: string;
}

export interface HealthResponse {
  status: string;
  log_level?: string;
}

export interface ResourceKind {
  kind: string;
  api_version: string;
  plural: string;
  namespaced: boolean;
  verbs: string[];
}

export interface K8sObjectMeta {
  name?: string;
  namespace?: string;
  uid?: string;
  creationTimestamp?: string;
  labels?: Record<string, string>;
  annotations?: Record<string, string>;
  resourceVersion?: string;
  [key: string]: unknown;
}

export interface K8sObject {
  apiVersion?: string;
  kind?: string;
  metadata?: K8sObjectMeta;
  spec?: Record<string, any>;
  status?: Record<string, any>;
  data?: Record<string, any>;
  stringData?: Record<string, any>;
  [key: string]: any;
}

export interface ResourceListResponse {
  kind: string;
  namespace: string | null;
  items: K8sObject[];
}

export interface K8sEvent {
  metadata?: K8sObjectMeta;
  type?: "Normal" | "Warning" | string;
  reason?: string;
  message?: string;
  count?: number;
  firstTimestamp?: string;
  lastTimestamp?: string;
  eventTime?: string;
  involvedObject?: {
    kind?: string;
    name?: string;
    namespace?: string;
  };
  source?: {
    component?: string;
    host?: string;
  };
  [key: string]: any;
}

export interface PodLogsResponse {
  pod: string;
  namespace: string;
  container: string | null;
  logs: string;
}

export type PlanAction =
  | "apply"
  | "patch"
  | "scale"
  | "rollout_restart"
  | "delete"
  | "delete_by_selector";

export type RiskTier = "read" | "write" | "destructive";

export interface PlanPreview {
  summary: string;
  action_type?: "create" | "update";
  namespace?: string | null;
  name?: string | null;
  label_selector?: string;
  patch?: Record<string, any>;
  old_replicas?: number;
  new_replicas?: number;
  affected_objects: Array<{
    kind: string;
    namespace?: string | null;
    name: string;
  }>;
}

export interface PlanOut {
  id: number;
  action: PlanAction;
  kind: string;
  namespace: string | null;
  name: string | null;
  risk_tier: RiskTier;
  payload_hash: string;
  preview: PlanPreview;
  dry_run_result: Record<string, any> | null;
  status: "pending" | "executed" | "cancelled" | "expired";
  requires_name_confirmation: boolean;
  expires_at: string;
  created_at: string | null;
  executed_at: string | null;
  audit_event_id: number | null;
}

export interface PlanCreateRequest {
  action: PlanAction;
  kind: string;
  namespace?: string | null;
  name?: string | null;
  manifest?: Record<string, any>;
  patch?: Record<string, any>;
  replicas?: number;
  label_selector?: string;
}

export interface PlanConfirmResponse {
  plan_id: number;
  status: "executed";
  result: Record<string, any>;
  audit_event_id: number | null;
}

export interface AICommandResponse {
  type: "plan" | "answer";
  message: string;
  plan: PlanOut | null;
  data: Record<string, any> | null;
  tool: string | null;
}

export interface AuditEventOut {
  id: number;
  timestamp: string | null;
  user_id: number | null;
  username: string | null;
  source: "ui" | "ai";
  method: string;
  path: string;
  risk_tier: RiskTier;
  plan_id: number | null;
  status: "success" | "error";
  status_code: number;
  error: string | null;
}

export interface AuditUndoResponse {
  status: string;
  event_id: number;
  snapshots_undone: number;
}
