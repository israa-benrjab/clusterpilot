import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Loader2,
  Shield,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import clsx from "clsx";
import { cancelPlan, confirmPlan } from "@/api/plans";
import type { PlanOut } from "@/api/types";
import { useToast } from "@/hooks/useToast";
import { formatCountdown } from "@/utils/format";
import { StatusBadge } from "./StatusBadge";

function useExpiryCountdown(expiresAt: string, active: boolean) {
  const computeRemaining = () => {
    const ms = Date.parse(expiresAt) - Date.now();
    return Number.isNaN(ms) ? 0 : Math.max(0, Math.floor(ms / 1000));
  };

  const [remaining, setRemaining] = useState<number>(computeRemaining);

  useEffect(() => {
    setRemaining(computeRemaining());
    if (!active) return;
    const id = window.setInterval(() => {
      setRemaining(computeRemaining());
    }, 1000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expiresAt, active]);

  return remaining;
}

export interface PlanCardProps {
  plan: PlanOut;
  onUpdated?: (updated: PlanOut) => void;
  onClose?: () => void;
  compact?: boolean;
}

export function PlanCard({ plan, onUpdated, onClose, compact }: PlanCardProps) {
  const queryClient = useQueryClient();
  const toast = useToast();

  const [confirmName, setConfirmName] = useState("");
  const [ackRisk, setAckRisk] = useState(Boolean(compact));
  const [submitting, setSubmitting] = useState<"confirm" | "cancel" | null>(
    null,
  );
  const [localError, setLocalError] = useState<string | null>(null);
  const [executionResult, setExecutionResult] = useState<Record<
    string,
    any
  > | null>(null);

  const isPending = plan.status === "pending";
  const remaining = useExpiryCountdown(plan.expires_at, isPending);
  const isExpired = isPending && remaining === 0;

  const isDestructive = plan.risk_tier === "destructive";
  const needsTypedName = plan.requires_name_confirmation && Boolean(plan.name);
  const typedNameMatches = !needsTypedName || confirmName === plan.name;
  const riskAcknowledged = compact || needsTypedName || ackRisk;
  const dryRunOk =
    plan.dry_run_result === null ||
    plan.dry_run_result.status === "ok" ||
    plan.dry_run_result.status === undefined;

  const canConfirm =
    isPending &&
    !isExpired &&
    typedNameMatches &&
    riskAcknowledged &&
    submitting === null;

  const handleConfirm = async () => {
    if (!canConfirm) return;
    setLocalError(null);
    setSubmitting("confirm");
    try {
      const res = await confirmPlan(
        plan.id,
        needsTypedName ? confirmName : null,
      );
      setExecutionResult(res.result);
      const updated: PlanOut = {
        ...plan,
        status: "executed",
        executed_at: new Date().toISOString(),
        audit_event_id: res.audit_event_id,
      };
      onUpdated?.(updated);
      toast.success(
        `Plan #${plan.id} executed`,
        plan.preview?.summary || `${plan.action} ${plan.kind}`,
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["resources"] }),
        queryClient.invalidateQueries({ queryKey: ["overview"] }),
        queryClient.invalidateQueries({ queryKey: ["audit"] }),
      ]);
      onClose?.();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to execute plan";
      setLocalError(msg);
      toast.error("Plan confirmation failed", msg);
    } finally {
      setSubmitting(null);
    }
  };

  const handleCancel = async () => {
    if (!isPending || submitting !== null) return;
    setLocalError(null);
    setSubmitting("cancel");
    try {
      const updated = await cancelPlan(plan.id);
      onUpdated?.(updated);
      toast.info(`Plan #${plan.id} cancelled`);
      onClose?.();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to cancel plan";
      setLocalError(msg);
      toast.error("Cancel failed", msg);
    } finally {
      setSubmitting(null);
    }
  };

  const preview = plan.preview ?? {
    summary: "",
    affected_objects: [],
  };

  const displayStatus = isExpired ? "expired" : plan.status;

  return (
    <div
      className={clsx(
        "animate-fade-up rounded-2xl border bg-[#08132B]/90 shadow-cp-card",
        isDestructive
          ? "border-[#EF4444]/40"
          : plan.status === "executed"
            ? "border-[#22C55E]/40"
            : "border-[#3898FF]/30",
        compact ? "p-4" : "p-5",
      )}
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <div
            className={clsx(
              "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border",
              isDestructive
                ? "border-[#EF4444]/35 bg-[#EF4444]/15 text-[#FCA5A5]"
                : "border-[#31C5FF]/35 bg-[#237BFF]/15 text-[#31C5FF]",
            )}
          >
            {isDestructive ? (
              <ShieldAlert className="h-4.5 w-4.5" />
            ) : (
              <Shield className="h-4.5 w-4.5" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold text-[#71819E]">
                Plan #{plan.id}
              </span>
              <span className="rounded-md border border-[#3898FF]/30 bg-[#237BFF]/15 px-2 py-0.5 font-mono text-[11px] font-medium text-[#7DD3FC]">
                {plan.action}
              </span>
              <StatusBadge status={plan.risk_tier} />
              {displayStatus !== "pending" && (
                <StatusBadge status={displayStatus} />
              )}
            </div>
            <h4 className="mt-1.5 font-mono text-sm font-semibold text-white">
              {plan.kind}
              {plan.name ? `/${plan.name}` : ""}
              {plan.namespace && (
                <span className="font-sans text-xs font-normal text-[#A9B7D0]">
                  {" "}
                  in <span className="font-mono text-white">{plan.namespace}</span>
                </span>
              )}
            </h4>
          </div>
        </div>

        {isPending && (
          <div
            className={clsx(
              "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-xs",
              isExpired || remaining < 30
                ? "border-[#EF4444]/40 bg-[#EF4444]/12 text-[#FCA5A5]"
                : "border-border bg-[#050B1C]/80 text-[#A9B7D0]",
            )}
            title="Plan expiry countdown"
          >
            <Clock className="h-3.5 w-3.5" />
            {isExpired ? "Expired" : formatCountdown(remaining)}
          </div>
        )}
      </div>

      {/* Summary */}
      <p className="mt-3 text-sm leading-relaxed text-[#E2E8F0]">
        {preview.summary}
      </p>

      {/* Replica diff */}
      {(preview.old_replicas !== undefined ||
        preview.new_replicas !== undefined) && (
        <div className="mt-3 flex items-center gap-3 rounded-xl border border-border bg-[#050B1C]/80 px-3.5 py-2.5">
          <span className="text-xs font-medium text-[#A9B7D0]">Replicas</span>
          <div className="flex items-center gap-2 font-mono text-sm font-bold">
            <span className="rounded-lg bg-[#0D1B38] px-2.5 py-0.5 text-[#A9B7D0]">
              {preview.old_replicas ?? "?"}
            </span>
            <ArrowRight className="h-4 w-4 text-[#31C5FF]" />
            <span
              className={clsx(
                "rounded-lg px-2.5 py-0.5",
                preview.new_replicas === 0
                  ? "bg-[#EF4444]/20 text-[#FCA5A5]"
                  : "bg-[#237BFF]/25 text-[#7DD3FC]",
              )}
            >
              {preview.new_replicas ?? "?"}
            </span>
          </div>
        </div>
      )}

      {/* Affected objects */}
      {Array.isArray(preview.affected_objects) &&
        preview.affected_objects.length > 0 && (
          <div className="mt-3">
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#71819E]">
              Affected Objects ({preview.affected_objects.length})
            </p>
            <div className="flex flex-wrap gap-1.5">
              {preview.affected_objects.map((obj, idx) => (
                <span
                  key={`${obj.kind}-${obj.namespace ?? ""}-${obj.name}-${idx}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-[#050B1C]/80 px-2.5 py-1 font-mono text-xs text-[#E2E8F0]"
                >
                  <span className="text-[#71819E]">{obj.kind}</span>
                  <span>
                    {obj.namespace ? `${obj.namespace}/` : ""}
                    {obj.name}
                  </span>
                </span>
              ))}
            </div>
          </div>
        )}

      {/* Patch preview */}
      {preview.patch && Object.keys(preview.patch).length > 0 && (
        <div className="mt-3">
          <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#71819E]">
            Patch Preview
          </p>
          <pre className="max-h-40 overflow-auto rounded-xl border border-border bg-[#040916] p-3 font-mono text-[11px] leading-relaxed text-[#7DD3FC]">
            {JSON.stringify(preview.patch, null, 2)}
          </pre>
        </div>
      )}

      {/* Dry-run banner */}
      <div
        className={clsx(
          "mt-3 flex items-center gap-2 rounded-xl border px-3 py-2 text-xs",
          isDestructive
            ? "border-[#EF4444]/30 bg-[#EF4444]/10 text-[#FCA5A5]"
            : dryRunOk
              ? "border-[#22C55E]/30 bg-[#22C55E]/10 text-[#86EFAC]"
              : "border-[#F59E0B]/30 bg-[#F59E0B]/10 text-[#FCD34D]",
        )}
      >
        {plan.dry_run_result?.status === "ok" ? (
          <>
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#22C55E]" />
            <span>Dry-run passed · validated against cluster API</span>
          </>
        ) : !dryRunOk ? (
          <>
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#F59E0B]" />
            <span>Dry-run status: {String(plan.dry_run_result?.status)}</span>
          </>
        ) : (
          <>
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#22C55E]" />
            <span>Validated by ClusterPilot planner</span>
          </>
        )}
      </div>

      {/* Destructive typed confirmation OR modal risk ack */}
      {isPending && !isExpired && needsTypedName && (
        <div className="mt-4 rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-3.5">
          <div className="mb-2 flex items-center gap-2 text-xs font-medium text-[#FCA5A5]">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>
              Type{" "}
              <code className="rounded bg-[#EF4444]/25 px-1.5 py-0.5 font-mono text-white">
                {plan.name}
              </code>{" "}
              to confirm this operation.
            </span>
          </div>
          <input
            type="text"
            value={confirmName}
            onChange={(e) => setConfirmName(e.target.value)}
            placeholder={`Type ${plan.name} to confirm`}
            className="input-field border-[#EF4444]/45 font-mono text-xs focus:border-[#EF4444] focus:ring-[#EF4444]/25"
            autoComplete="off"
          />
        </div>
      )}

      {isPending && !isExpired && !compact && !needsTypedName && (
        <label className="mt-4 flex cursor-pointer items-center gap-2.5 rounded-xl border border-border bg-[#050B1C]/65 px-3.5 py-2.5 text-xs text-[#E2E8F0] transition hover:border-[#3898FF]/40">
          <input
            type="checkbox"
            checked={ackRisk}
            onChange={(e) => setAckRisk(e.target.checked)}
            className="h-4 w-4 rounded border-border accent-[#237BFF]"
          />
          <span>I understand the risks and confirm this action.</span>
        </label>
      )}

      {/* Error */}
      {localError && (
        <div className="animate-shake mt-3 flex items-start gap-2 rounded-xl border border-[#EF4444]/35 bg-[#EF4444]/12 px-3 py-2 text-xs text-[#FCA5A5]">
          <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]" />
          <span>{localError}</span>
        </div>
      )}

      {/* Executed state */}
      {plan.status === "executed" && (
        <div className="mt-3 rounded-xl border border-[#22C55E]/35 bg-[#22C55E]/10 px-3.5 py-2.5 text-xs text-[#86EFAC]">
          <div className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-4 w-4 text-[#22C55E]" />
            <span>
              Plan executed successfully
              {plan.audit_event_id ? ` · Audit #${plan.audit_event_id}` : ""}
            </span>
          </div>
          {executionResult && (
            <details className="mt-2">
              <summary className="cursor-pointer text-[11px] text-[#86EFAC]/80 hover:text-white">
                View execution result
              </summary>
              <pre className="mt-1.5 max-h-36 overflow-auto rounded-lg bg-[#040916] p-2.5 font-mono text-[11px] text-[#E2E8F0]">
                {JSON.stringify(executionResult, null, 2)}
              </pre>
            </details>
          )}
        </div>
      )}

      {/* Actions */}
      {isPending && (
        <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={handleCancel}
            disabled={submitting !== null}
            className="btn-secondary"
          >
            {submitting === "cancel" && (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            )}
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={!canConfirm}
            className={isDestructive ? "btn-danger" : "btn-primary"}
          >
            {submitting === "confirm" && (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            )}
            {isExpired
              ? "Plan Expired"
              : isDestructive
                ? "Confirm Delete"
                : compact
                  ? "Confirm Plan"
                  : "Execute Plan"}
            {!isExpired && submitting !== "confirm" && (
              <ArrowRight className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      )}
    </div>
  );
}
