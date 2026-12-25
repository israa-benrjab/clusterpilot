import { useEffect, useState } from "react";
import { X, Loader2, AlertTriangle, Scale, AlertCircle } from "lucide-react";
import { createPlan } from "@/api/plans";
import type { K8sObject, PlanOut } from "@/api/types";

export interface ScaleModalProps {
  open: boolean;
  deployment: K8sObject | null;
  namespace: string;
  isAdmin: boolean;
  onClose: () => void;
  onPlanCreated: (plan: PlanOut) => void;
}

export function ScaleModal({
  open,
  deployment,
  namespace,
  isAdmin,
  onClose,
  onPlanCreated,
}: ScaleModalProps) {
  const currentReplicas = Number(deployment?.spec?.replicas ?? 1);
  const [replicas, setReplicas] = useState<string>(String(currentReplicas));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setReplicas(String(Number(deployment?.spec?.replicas ?? 1)));
      setError(null);
    }
  }, [open, deployment]);

  if (!open || !deployment) return null;

  const parsed = Number(replicas);
  const isValid = Number.isInteger(parsed) && parsed >= 0;
  const isZero = isValid && parsed === 0;
  const name = deployment.metadata?.name ?? "";
  const effectiveNs = deployment.metadata?.namespace ?? namespace;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid) return;
    if (isZero && !isAdmin) {
      setError("Scaling to 0 is destructive and requires admin role.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const plan = await createPlan({
        action: "scale",
        kind: "deployments",
        namespace: effectiveNs,
        name,
        replicas: parsed,
      });
      onClose();
      onPlanCreated(plan);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create scale plan.",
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
      aria-label={`Scale ${name}`}
    >
      <form
        onSubmit={handleSubmit}
        className="animate-modal w-full max-w-md overflow-hidden rounded-2xl border border-[#3898FF]/35 bg-[#09152F]/95 shadow-[0_24px_80px_-16px_rgba(2,8,23,0.95)]"
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#31C5FF]/35 bg-[#237BFF]/15 text-[#31C5FF]">
              <Scale className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">Scale Deployment</h2>
              <p className="font-mono text-xs text-[#A9B7D0]">
                {effectiveNs}/{name}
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

        <div className="space-y-4 p-5">
          <div className="flex items-center justify-between rounded-xl border border-border bg-[#050B1C]/80 px-4 py-3 text-xs">
            <span className="text-[#A9B7D0]">Current replicas</span>
            <span className="font-mono text-base font-bold text-white">
              {currentReplicas}
            </span>
          </div>

          <div>
            <label
              htmlFor="scale-replicas-input"
              className="mb-1.5 block text-xs font-medium text-[#A9B7D0]"
            >
              Desired replicas
            </label>
            <input
              id="scale-replicas-input"
              type="number"
              min={0}
              step={1}
              value={replicas}
              onChange={(e) => setReplicas(e.target.value)}
              className="input-field font-mono text-base"
            />
          </div>

          {isZero && (
            <div className="flex items-start gap-2 rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-3.5 py-2.5 text-xs text-[#FCD34D]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
              <span>
                Scaling to 0 is destructive and requires admin.
                {!isAdmin && " Your current role cannot execute this action."}
              </span>
            </div>
          )}

          {error && (
            <div className="animate-shake flex items-start gap-2 rounded-xl border border-[#EF4444]/35 bg-[#EF4444]/12 px-3 py-2 text-xs text-[#FCA5A5]">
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
            disabled={!isValid || submitting || (isZero && !isAdmin)}
            className={isZero ? "btn-danger" : "btn-primary"}
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Preview Plan
          </button>
        </div>
      </form>
    </div>
  );
}
