import { useEffect, useState } from "react";
import { X, Loader2, AlertCircle, FileCode2, CheckCircle2 } from "lucide-react";
import { putResourcePlan } from "@/api/resources";
import type { K8sObject, PlanOut } from "@/api/types";
import { isSecretKind, redactSecretObject } from "@/utils/k8s";

export interface YamlEditorModalProps {
  open: boolean;
  kind: string;
  namespace: string;
  initialObject?: K8sObject | null;
  onClose: () => void;
  onPlanCreated: (plan: PlanOut) => void;
}

function buildTemplate(kind: string, namespace: string): Record<string, any> {
  const k = kind.toLowerCase();
  if (k === "configmaps" || k === "configmap") {
    return {
      apiVersion: "v1",
      kind: "ConfigMap",
      metadata: { name: "example-config", namespace },
      data: { key: "value" },
    };
  }
  if (k === "deployments" || k === "deployment") {
    return {
      apiVersion: "apps/v1",
      kind: "Deployment",
      metadata: { name: "example-app", namespace },
      spec: {
        replicas: 1,
        selector: { matchLabels: { app: "example-app" } },
        template: {
          metadata: { labels: { app: "example-app" } },
          spec: {
            containers: [
              {
                name: "app",
                image: "nginx:alpine",
                ports: [{ containerPort: 80 }],
              },
            ],
          },
        },
      },
    };
  }
  return {
    apiVersion: "v1",
    kind: kind.endsWith("s") ? kind.slice(0, -1) : kind,
    metadata: { name: "example-resource", namespace },
  };
}

export function YamlEditorModal({
  open,
  kind,
  namespace,
  initialObject,
  onClose,
  onPlanCreated,
}: YamlEditorModalProps) {
  const [content, setContent] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (initialObject) {
      const safe = isSecretKind(kind)
        ? redactSecretObject(initialObject, kind)
        : initialObject;
      setContent(JSON.stringify(safe, null, 2));
    } else {
      setContent(
        JSON.stringify(buildTemplate(kind, namespace || "default"), null, 2),
      );
    }
  }, [open, kind, namespace, initialObject]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const lineCount = Math.max(1, content.split("\n").length);
  let jsonValid = true;
  try {
    const parsed = JSON.parse(content);
    jsonValid = Boolean(parsed && typeof parsed === "object" && !Array.isArray(parsed));
  } catch {
    jsonValid = false;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    let manifest: Record<string, any>;
    try {
      const parsed = JSON.parse(content);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("Manifest must be a JSON object.");
      }
      manifest = parsed as Record<string, any>;
    } catch (err) {
      setError(
        err instanceof Error
          ? `Invalid JSON manifest: ${err.message}`
          : "Invalid JSON manifest.",
      );
      return;
    }

    const name =
      manifest?.metadata?.name ?? initialObject?.metadata?.name ?? "";
    const targetNs =
      manifest?.metadata?.namespace ??
      initialObject?.metadata?.namespace ??
      namespace ??
      "default";

    if (!name || typeof name !== "string") {
      setError("manifest.metadata.name is required.");
      return;
    }

    setSubmitting(true);
    try {
      const plan = await putResourcePlan(kind, targetNs, name, manifest);
      onClose();
      onPlanCreated(plan);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create apply plan.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#020617]/75 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Apply manifest"
    >
      <form
        onSubmit={handleSubmit}
        className="animate-modal flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#3898FF]/35 bg-[#09152F]/95 shadow-[0_24px_80px_-16px_rgba(2,8,23,0.95)]"
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#31C5FF]/35 bg-[#237BFF]/15 text-[#31C5FF]">
              <FileCode2 className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">
                {initialObject
                  ? `Edit ${kind}/${initialObject.metadata?.name}`
                  : `Apply ${kind} Manifest`}
              </h2>
              <p className="text-xs text-[#A9B7D0]">
                Submits a dry-run Plan Preview before touching the cluster.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#A9B7D0] transition hover:bg-white/10 hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-medium text-[#A9B7D0]">
              Manifest Editor (JSON)
            </span>
            <span
              className={
                jsonValid
                  ? "inline-flex items-center gap-1 text-[#86EFAC]"
                  : "inline-flex items-center gap-1 text-[#FCA5A5]"
              }
            >
              {jsonValid ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Valid JSON
                </>
              ) : (
                <>
                  <AlertCircle className="h-3.5 w-3.5" />
                  Syntax issue
                </>
              )}
            </span>
          </div>

          <div className="flex overflow-hidden rounded-xl border border-border bg-[#040814] focus-within:border-[#31C5FF]/70 focus-within:ring-2 focus-within:ring-[#237BFF]/25">
            <div
              className="select-none border-r border-border/60 bg-[#060E24] px-3 py-3 text-right font-mono text-[12px] leading-[1.6] text-[#4B6084]"
              aria-hidden="true"
            >
              {Array.from({ length: lineCount }, (_, i) => (
                <div key={i}>{i + 1}</div>
              ))}
            </div>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={Math.max(16, Math.min(26, lineCount))}
              spellCheck={false}
              className="w-full resize-none bg-transparent p-3 font-mono text-[12px] leading-[1.6] text-[#A5D8FF] focus:outline-none"
            />
          </div>

          {error && (
            <div className="animate-shake mt-3 flex items-start gap-2 rounded-xl border border-[#EF4444]/35 bg-[#EF4444]/12 px-3 py-2 text-xs text-[#FCA5A5]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]" />
              <span>{error}</span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-border px-5 py-3.5">
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || !jsonValid}
            className="btn-primary"
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Preview Plan
          </button>
        </div>
      </form>
    </div>
  );
}
