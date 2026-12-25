import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  RefreshCw,
  Undo2,
  ShieldAlert,
  AlertCircle,
  Loader2,
  X,
  Bot,
  Monitor,
  History,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { listAuditEvents, undoAuditEvent } from "@/api/audit";
import type { AuditEventOut, RiskTier } from "@/api/types";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/useToast";
import { StatusBadge } from "@/components/StatusBadge";
import { EmptyState } from "@/components/EmptyState";
import { AnimatedCounter } from "@/components/AnimatedCounter";
import { formatTimestamp, truncate } from "@/utils/format";

export function AuditPage() {
  const { isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const toast = useToast();

  const [username, setUsername] = useState("");
  const [source, setSource] = useState<"" | "ui" | "ai">("");
  const [riskTier, setRiskTier] = useState<"" | RiskTier>("");
  const [limit, setLimit] = useState<number>(100);

  const [undoTarget, setUndoTarget] = useState<AuditEventOut | null>(null);
  const [undoing, setUndoing] = useState(false);

  const auditQuery = useQuery({
    queryKey: ["audit", limit, username.trim(), source, riskTier],
    queryFn: () =>
      listAuditEvents({
        limit,
        username: username.trim() || undefined,
        source,
        risk_tier: riskTier,
      }),
    enabled: isAdmin,
  });

  const events = Array.isArray(auditQuery.data) ? auditQuery.data : [];

  const stats = useMemo(() => {
    let success = 0;
    let failed = 0;
    let destructive = 0;
    for (const ev of events) {
      if (ev.status === "success") success += 1;
      else failed += 1;
      if (ev.risk_tier === "destructive") destructive += 1;
    }
    return { total: events.length, success, failed, destructive };
  }, [events]);

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-xl py-16">
        <EmptyState
          icon={<ShieldAlert className="h-6 w-6 text-[#EF4444]" />}
          title="Admin access required"
          description="The Audit Log and snapshot-backed Undo controls are restricted to administrators."
        />
      </div>
    );
  }

  const handleConfirmUndo = async () => {
    if (!undoTarget) return;
    setUndoing(true);
    try {
      const res = await undoAuditEvent(undoTarget.id);
      toast.success(
        `Reverted Audit Event #${res.event_id}`,
        `${res.snapshots_undone} snapshot${res.snapshots_undone === 1 ? "" : "s"} restored.`,
      );
      setUndoTarget(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["audit"] }),
        queryClient.invalidateQueries({ queryKey: ["resources"] }),
        queryClient.invalidateQueries({ queryKey: ["overview"] }),
      ]);
    } catch (err) {
      toast.error(
        "Undo failed",
        err instanceof Error ? err.message : "Could not revert audit event.",
      );
    } finally {
      setUndoing(false);
    }
  };

  const summaryCards = [
    {
      label: "Total Events",
      value: stats.total,
      icon: History,
      tone: "border-[#31C5FF]/35 bg-[#237BFF]/15 text-[#31C5FF]",
    },
    {
      label: "Successful Actions",
      value: stats.success,
      icon: CheckCircle2,
      tone: "border-[#22C55E]/35 bg-[#22C55E]/15 text-[#86EFAC]",
    },
    {
      label: "Failed Actions",
      value: stats.failed,
      icon: XCircle,
      tone: "border-[#F59E0B]/35 bg-[#F59E0B]/15 text-[#FCD34D]",
    },
    {
      label: "Destructive Ops",
      value: stats.destructive,
      icon: ShieldAlert,
      tone: "border-[#EF4444]/35 bg-[#EF4444]/15 text-[#FCA5A5]",
    },
  ];

  return (
    <div className="animate-page mx-auto max-w-7xl space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-white">
            Audit Log
          </h1>
          <p className="mt-0.5 text-sm text-[#A9B7D0]">
            Monitor and review actions performed across your Kubernetes
            environment.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void auditQuery.refetch()}
          disabled={auditQuery.isFetching}
          className="btn-secondary"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${auditQuery.isFetching ? "animate-spin text-[#31C5FF]" : ""}`}
          />
          Refresh
        </button>
      </div>

      {/* Real Summary Stats */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {summaryCards.map((c, idx) => {
          const Icon = c.icon;
          return (
            <div
              key={c.label}
              className={`card-interactive animate-fade-up stagger-${idx + 1} flex items-center gap-3.5 p-4`}
            >
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${c.tone}`}
              >
                <Icon className="h-4.5 w-4.5" />
              </div>
              <div>
                <div className="text-[11px] font-medium text-[#A9B7D0]">
                  {c.label}
                </div>
                <div className="font-mono text-xl font-bold text-white">
                  {auditQuery.isLoading ? (
                    <span className="cp-skeleton inline-block h-6 w-10 rounded" />
                  ) : (
                    <AnimatedCounter value={c.value} />
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Filters */}
      <div className="card grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="mb-1 block text-[11px] font-medium text-[#A9B7D0]">
            Username
          </label>
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Filter by user..."
            className="input-field py-2 text-xs"
          />
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium text-[#A9B7D0]">
            Source
          </label>
          <select
            value={source}
            onChange={(e) => setSource(e.target.value as "" | "ui" | "ai")}
            className="input-field py-2 text-xs"
          >
            <option value="">All sources</option>
            <option value="ui">UI</option>
            <option value="ai">AI Copilot</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium text-[#A9B7D0]">
            Risk Tier
          </label>
          <select
            value={riskTier}
            onChange={(e) => setRiskTier(e.target.value as "" | RiskTier)}
            className="input-field py-2 text-xs"
          >
            <option value="">All risk tiers</option>
            <option value="read">Read</option>
            <option value="write">Write</option>
            <option value="destructive">Destructive</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium text-[#A9B7D0]">
            Limit
          </label>
          <select
            value={limit}
            onChange={(e) => setLimit(Number(e.target.value))}
            className="input-field py-2 font-mono text-xs"
          >
            <option value={50}>50 events</option>
            <option value={100}>100 events</option>
            <option value={200}>200 events</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        {auditQuery.isLoading ? (
          <div className="space-y-2.5 p-5">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="cp-skeleton h-12 rounded-xl" />
            ))}
          </div>
        ) : auditQuery.error ? (
          <div className="p-5">
            <div className="flex items-start gap-2.5 rounded-xl border border-[#EF4444]/35 bg-[#EF4444]/10 p-4 text-xs text-[#FCA5A5]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]" />
              <span>
                {auditQuery.error instanceof Error
                  ? auditQuery.error.message
                  : "Failed to load audit events."}
              </span>
            </div>
          </div>
        ) : events.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title="No audit events match your filters"
              description="Try widening the source, username, or risk tier filters."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-[#0D1B38]/80 text-[10px] uppercase tracking-wider text-[#71819E]">
                <tr>
                  <th className="px-4 py-3 font-semibold">ID</th>
                  <th className="px-4 py-3 font-semibold">Timestamp</th>
                  <th className="px-4 py-3 font-semibold">User</th>
                  <th className="px-4 py-3 font-semibold">Source</th>
                  <th className="px-4 py-3 font-semibold">Method</th>
                  <th className="px-4 py-3 font-semibold">Path</th>
                  <th className="px-4 py-3 font-semibold">Risk</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Error</th>
                  <th className="px-4 py-3 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 bg-[#050B1C]/45">
                {events.map((ev) => {
                  const canUndoEvent =
                    (ev.risk_tier === "write" ||
                      ev.risk_tier === "destructive") &&
                    ev.status === "success";

                  return (
                    <tr
                      key={ev.id}
                      className="transition duration-150 hover:bg-[#237BFF]/6"
                    >
                      <td className="px-4 py-3 font-mono text-[#71819E]">
                        #{ev.id}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-[#A9B7D0]">
                        {formatTimestamp(ev.timestamp)}
                      </td>
                      <td className="px-4 py-3 font-medium text-white">
                        {ev.username ?? "—"}
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1 rounded-md border border-border bg-[#08132B] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#DCE7F7]">
                          {ev.source === "ai" ? (
                            <Bot className="h-3 w-3 text-[#31C5FF]" />
                          ) : (
                            <Monitor className="h-3 w-3 text-[#A9B7D0]" />
                          )}
                          {ev.source}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={ev.method} />
                      </td>
                      <td
                        className="max-w-[240px] truncate px-4 py-3 font-mono text-[#E2E8F0]"
                        title={ev.path}
                      >
                        {ev.path}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={ev.risk_tier} />
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={ev.status} />
                      </td>
                      <td
                        className="max-w-[180px] truncate px-4 py-3 text-[#FCA5A5]"
                        title={ev.error ?? undefined}
                      >
                        {ev.error ? truncate(ev.error, 40) : "—"}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {canUndoEvent ? (
                          <button
                            type="button"
                            onClick={() => setUndoTarget(ev)}
                            className="btn-ghost border border-[#F59E0B]/35 bg-[#F59E0B]/12 text-[#FCD34D] hover:bg-[#F59E0B]/25 hover:text-white"
                          >
                            <Undo2 className="h-3.5 w-3.5" />
                            Undo
                          </button>
                        ) : (
                          <span className="text-[#4B6084]">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Undo Confirmation Dialog */}
      {undoTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#020617]/75 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm undo"
        >
          <div className="animate-modal w-full max-w-md overflow-hidden rounded-2xl border border-[#F59E0B]/40 bg-[#09152F]/95 shadow-[0_24px_80px_-16px_rgba(2,8,23,0.95)]">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#F59E0B]/35 bg-[#F59E0B]/15 text-[#FCD34D]">
                  <Undo2 className="h-4 w-4" />
                </div>
                <h2 className="text-sm font-bold text-white">
                  Undo Audit Event #{undoTarget.id}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setUndoTarget(null)}
                className="rounded-lg p-1 text-[#A9B7D0] hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 p-5 text-xs text-[#DCE7F7]">
              <p>
                This will restore the pre-change Kubernetes snapshot(s) saved
                before executing:
              </p>
              <div className="rounded-xl border border-border bg-[#050B1C]/85 p-3.5 font-mono">
                <div className="font-semibold text-white">
                  {undoTarget.method} {undoTarget.path}
                </div>
                <div className="mt-1 text-[#A9B7D0]">
                  By {undoTarget.username ?? "unknown"} ·{" "}
                  {formatTimestamp(undoTarget.timestamp)}
                </div>
              </div>
              <p className="text-[#FCD34D]">
                Cluster state will immediately revert to the captured snapshot.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-border px-5 py-3.5">
              <button
                type="button"
                onClick={() => setUndoTarget(null)}
                disabled={undoing}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmUndo()}
                disabled={undoing}
                className="btn-danger"
              >
                {undoing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Confirm Undo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
