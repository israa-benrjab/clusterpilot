import { useEffect, useState } from "react";
import {
  X,
  Copy,
  Check,
  ShieldAlert,
  Pencil,
  Trash2,
  Scale,
  RotateCw,
} from "lucide-react";
import clsx from "clsx";
import type { K8sObject } from "@/api/types";
import { copyToClipboard, formatTimestamp } from "@/utils/format";
import {
  deriveResourceStatus,
  getPodContainers,
  isDeploymentKind,
  isPodKind,
  isSecretKind,
  redactSecretObject,
} from "@/utils/k8s";
import { EventsList } from "./EventsList";
import { LogsViewer } from "./LogsViewer";
import { StatusBadge } from "./StatusBadge";

export type DrawerTab = "overview" | "yaml" | "events" | "logs";

export interface ResourceDetailDrawerProps {
  open: boolean;
  kind: string;
  namespace: string;
  resource: K8sObject | null;
  initialTab?: DrawerTab;
  initialPreviousLogs?: boolean;
  canWrite?: boolean;
  canDelete?: boolean;
  onClose: () => void;
  onEdit?: (obj: K8sObject) => void;
  onScale?: (obj: K8sObject) => void;
  onRestart?: (obj: K8sObject) => void;
  onDelete?: (obj: K8sObject) => void;
}

export function ResourceDetailDrawer({
  open,
  kind,
  namespace,
  resource,
  initialTab = "overview",
  initialPreviousLogs = false,
  canWrite = false,
  canDelete = false,
  onClose,
  onEdit,
  onScale,
  onRestart,
  onDelete,
}: ResourceDetailDrawerProps) {
  const [tab, setTab] = useState<DrawerTab>(initialTab);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
    }
  }, [open, initialTab, resource?.metadata?.uid, resource?.metadata?.name]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open || !resource) return null;

  const isPod = isPodKind(kind);
  const isDeployment = isDeploymentKind(kind);
  const isSecret = isSecretKind(kind) || isSecretKind(resource.kind);

  const safeObj = redactSecretObject(resource, kind);
  const name = resource.metadata?.name ?? "unknown";
  const effectiveNs = resource.metadata?.namespace ?? namespace ?? "default";
  const derived = deriveResourceStatus(kind, resource);
  const containers = isPod ? getPodContainers(resource) : [];
  const prettyJson = JSON.stringify(safeObj, null, 2);

  const labels = Object.entries(resource.metadata?.labels ?? {});
  const annotations = Object.entries(resource.metadata?.annotations ?? {});

  const handleCopyJson = async () => {
    const ok = await copyToClipboard(prettyJson);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const tabs: Array<{ id: DrawerTab; label: string }> = [
    { id: "overview", label: "Overview" },
    { id: "yaml", label: "YAML / JSON" },
    { id: "events", label: "Events" },
    ...(isPod ? [{ id: "logs" as const, label: "Logs" }] : []),
  ];

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-[#020617]/65 backdrop-blur-[3px]">
      <div className="flex-1" onClick={onClose} aria-hidden="true" />
      <aside
        className="animate-drawer flex h-full w-full max-w-[640px] flex-col border-l border-[#3898FF]/30 bg-[#08132B]/95 shadow-[-20px_0_60px_-10px_rgba(2,8,23,0.9)] backdrop-blur-xl"
        role="dialog"
        aria-label={`${kind} ${name} details`}
      >
        {/* Header */}
        <div className="border-b border-border px-5 py-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md border border-[#3898FF]/30 bg-[#237BFF]/15 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#7DD3FC]">
                  {kind}
                </span>
                <StatusBadge status={derived.label} warning={derived.warning} />
              </div>
              <h2 className="mt-2 truncate font-mono text-base font-bold text-white">
                {name}
              </h2>
              <p className="mt-0.5 text-xs text-[#A9B7D0]">
                Namespace:{" "}
                <span className="font-mono text-white">{effectiveNs}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-[#A9B7D0] transition hover:bg-white/10 hover:text-white"
              aria-label="Close drawer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Action toolbar */}
          {(canWrite || canDelete) && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {canWrite && isDeployment && onScale && (
                <button
                  type="button"
                  onClick={() => onScale(resource)}
                  className="btn-ghost border border-border bg-[#0D1B38]"
                >
                  <Scale className="h-3.5 w-3.5 text-[#31C5FF]" />
                  Scale
                </button>
              )}
              {canWrite && isDeployment && onRestart && (
                <button
                  type="button"
                  onClick={() => onRestart(resource)}
                  className="btn-ghost border border-border bg-[#0D1B38]"
                >
                  <RotateCw className="h-3.5 w-3.5 text-[#F59E0B]" />
                  Restart
                </button>
              )}
              {canWrite && onEdit && !isSecret && (
                <button
                  type="button"
                  onClick={() => onEdit(resource)}
                  className="btn-ghost border border-border bg-[#0D1B38]"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit Manifest
                </button>
              )}
              {canDelete && onDelete && (
                <button
                  type="button"
                  onClick={() => onDelete(resource)}
                  className="btn-ghost border border-[#EF4444]/35 bg-[#EF4444]/12 text-[#FCA5A5] hover:bg-[#EF4444]/25 hover:text-white"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              )}
            </div>
          )}

          {/* Tabs */}
          <div className="mt-4 flex gap-1 rounded-xl border border-border bg-[#050B1C]/70 p-1">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={clsx(
                  "flex-1 rounded-lg px-3 py-1.5 text-xs font-medium transition",
                  tab === t.id
                    ? "bg-gradient-to-r from-[#237BFF] to-[#326CE5] text-white shadow-cp-active"
                    : "text-[#A9B7D0] hover:bg-white/5 hover:text-white",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {isSecret && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-3.5 py-2.5 text-xs text-[#FCD34D]">
              <ShieldAlert className="h-4 w-4 shrink-0 text-[#F59E0B]" />
              <span>
                Secret safety active — <code className="font-mono">.data</code>{" "}
                and <code className="font-mono">.stringData</code> values are redacted.
              </span>
            </div>
          )}

          {tab === "overview" && (
            <div className="space-y-5">
              <section>
                <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-[#71819E]">
                  Metadata
                </h3>
                <dl className="divide-y divide-border/70 rounded-2xl border border-border bg-[#050B1C]/70 text-xs">
                  <div className="grid grid-cols-3 gap-2 px-4 py-2.5">
                    <dt className="text-[#71819E]">Name</dt>
                    <dd className="col-span-2 break-all font-mono text-white">
                      {name}
                    </dd>
                  </div>
                  <div className="grid grid-cols-3 gap-2 px-4 py-2.5">
                    <dt className="text-[#71819E]">Namespace</dt>
                    <dd className="col-span-2 font-mono text-[#E2E8F0]">
                      {resource.metadata?.namespace ?? "— (cluster-scoped)"}
                    </dd>
                  </div>
                  <div className="grid grid-cols-3 gap-2 px-4 py-2.5">
                    <dt className="text-[#71819E]">UID</dt>
                    <dd className="col-span-2 break-all font-mono text-[#A9B7D0]">
                      {resource.metadata?.uid ?? "—"}
                    </dd>
                  </div>
                  <div className="grid grid-cols-3 gap-2 px-4 py-2.5">
                    <dt className="text-[#71819E]">Created</dt>
                    <dd className="col-span-2 font-mono text-[#A9B7D0]">
                      {formatTimestamp(resource.metadata?.creationTimestamp)}
                    </dd>
                  </div>
                  {resource.apiVersion && (
                    <div className="grid grid-cols-3 gap-2 px-4 py-2.5">
                      <dt className="text-[#71819E]">API Version</dt>
                      <dd className="col-span-2 font-mono text-[#7DD3FC]">
                        {resource.apiVersion}
                      </dd>
                    </div>
                  )}
                </dl>
              </section>

              <section>
                <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-[#71819E]">
                  Labels ({labels.length})
                </h3>
                {labels.length === 0 ? (
                  <p className="text-xs text-[#71819E]">No labels set.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {labels.map(([k, v]) => (
                      <span
                        key={k}
                        className="rounded-lg border border-border bg-[#050B1C]/80 px-2.5 py-1 font-mono text-[11px]"
                      >
                        <span className="text-[#A9B7D0]">{k}</span>
                        <span className="text-[#4B6084]">=</span>
                        <span className="text-[#31C5FF]">{String(v)}</span>
                      </span>
                    ))}
                  </div>
                )}
              </section>

              <section>
                <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-[#71819E]">
                  Annotations ({annotations.length})
                </h3>
                {annotations.length === 0 ? (
                  <p className="text-xs text-[#71819E]">No annotations set.</p>
                ) : (
                  <div className="divide-y divide-border/70 rounded-2xl border border-border bg-[#050B1C]/70 text-xs">
                    {annotations.map(([k, v]) => (
                      <div key={k} className="px-4 py-2.5">
                        <div className="break-all font-mono text-[11px] text-[#71819E]">
                          {k}
                        </div>
                        <div className="mt-0.5 break-all font-mono text-[11px] text-[#E2E8F0]">
                          {String(v)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {isSecret && safeObj.data && (
                <section>
                  <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-[#71819E]">
                    Data Keys (Redacted)
                  </h3>
                  <div className="divide-y divide-border/70 rounded-2xl border border-border bg-[#050B1C]/70 text-xs">
                    {Object.entries(safeObj.data).map(([k, v]) => (
                      <div
                        key={k}
                        className="flex items-center justify-between px-4 py-2.5"
                      >
                        <span className="font-mono text-white">{k}</span>
                        <span className="rounded-md bg-[#F59E0B]/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#FCD34D]">
                          {String(v)}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}

          {tab === "yaml" && (
            <div className="flex h-full flex-col gap-3">
              <div className="flex items-center justify-between">
                <p className="text-xs text-[#A9B7D0]">
                  {isSecret ? "Redacted Secret JSON" : "Resource Manifest (JSON)"}
                </p>
                <button
                  type="button"
                  onClick={handleCopyJson}
                  className="btn-ghost border border-border bg-[#050B1C]"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-[#22C55E]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copied ? "Copied" : "Copy JSON"}
                </button>
              </div>
              <pre className="flex-1 overflow-auto rounded-2xl border border-border bg-[#040814] p-4 font-mono text-[12px] leading-relaxed text-[#A5D8FF]">
                {prettyJson}
              </pre>
            </div>
          )}

          {tab === "events" && (
            <EventsList kind={kind} namespace={effectiveNs} name={name} />
          )}

          {tab === "logs" && isPod && (
            <LogsViewer
              namespace={effectiveNs}
              podName={name}
              containers={containers}
              initialPrevious={initialPreviousLogs}
            />
          )}
        </div>
      </aside>
    </div>
  );
}
