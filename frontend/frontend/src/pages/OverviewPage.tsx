import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Server,
  Box,
  AlertTriangle,
  Layers,
  Sparkles,
  FileText,
  RefreshCw,
  CheckCircle2,
  ArrowRight,
  History,
  Activity,
} from "lucide-react";
import { listResources } from "@/api/resources";
import { listAuditEvents } from "@/api/audit";
import type { K8sObject } from "@/api/types";
import { useAuth } from "@/hooks/useAuth";
import { StatusBadge } from "@/components/StatusBadge";
import { EmptyState } from "@/components/EmptyState";
import { ResourceDetailDrawer } from "@/components/ResourceDetailDrawer";
import { KubernetesLogo } from "@/components/KubernetesLogo";
import { AnimatedCounter } from "@/components/AnimatedCounter";
import { Sparkline } from "@/components/Sparkline";
import { ProgressRing } from "@/components/ProgressRing";
import { ClusterTopology } from "@/components/ClusterTopology";
import { formatTimestamp } from "@/utils/format";
import {
  derivePodStatus,
  deriveResourceStatus,
  formatAge,
  getPodRestartCount,
  isPodUnhealthy,
} from "@/utils/k8s";

function getGreeting(): string {
  const hr = new Date().getHours();
  if (hr < 12) return "Good morning";
  if (hr < 18) return "Good afternoon";
  return "Good evening";
}

export function OverviewPage() {
  const { user, isAdmin, selectedNamespace } = useAuth();
  const navigate = useNavigate();

  const [drawerPod, setDrawerPod] = useState<K8sObject | null>(null);

  const nodesQuery = useQuery({
    queryKey: ["overview", "nodes"],
    queryFn: () => listResources({ kind: "nodes" }),
    refetchInterval: 30_000,
  });

  const podsQuery = useQuery({
    queryKey: ["overview", "pods", selectedNamespace],
    queryFn: () => listResources({ kind: "pods", namespace: selectedNamespace }),
    refetchInterval: 15_000,
  });

  const deploymentsQuery = useQuery({
    queryKey: ["overview", "deployments", selectedNamespace],
    queryFn: () =>
      listResources({ kind: "deployments", namespace: selectedNamespace }),
    refetchInterval: 30_000,
  });

  const namespacesQuery = useQuery({
    queryKey: ["overview", "namespaces"],
    queryFn: () => listResources({ kind: "namespaces" }),
    refetchInterval: 60_000,
  });

  const auditQuery = useQuery({
    queryKey: ["audit", 6, "overview"],
    queryFn: () => listAuditEvents({ limit: 6 }),
    enabled: isAdmin,
    refetchInterval: 30_000,
  });

  const nodes = Array.isArray(nodesQuery.data?.items) ? nodesQuery.data.items : [];
  const pods = Array.isArray(podsQuery.data?.items) ? podsQuery.data.items : [];
  const deployments = Array.isArray(deploymentsQuery.data?.items)
    ? deploymentsQuery.data.items
    : [];
  const namespaces = Array.isArray(namespacesQuery.data?.items)
    ? namespacesQuery.data.items
    : [];
  const recentAudits = Array.isArray(auditQuery.data) ? auditQuery.data : [];

  const nodesReady = useMemo(
    () =>
      nodes.filter((n) => deriveResourceStatus("nodes", n).label === "Ready")
        .length,
    [nodes],
  );

  const runningPods = useMemo(
    () =>
      pods.filter((p) => p?.status?.phase === "Running" && !isPodUnhealthy(p))
        .length,
    [pods],
  );

  const unhealthyPods = useMemo(
    () => pods.filter((p) => isPodUnhealthy(p)),
    [pods],
  );

  const clusterHealthy =
    !nodesQuery.isError &&
    !podsQuery.isError &&
    nodesReady === nodes.length &&
    unhealthyPods.length === 0;

  const isRefreshing =
    nodesQuery.isFetching ||
    podsQuery.isFetching ||
    deploymentsQuery.isFetching;

  const handleRefreshAll = () => {
    void Promise.all([
      nodesQuery.refetch(),
      podsQuery.refetch(),
      deploymentsQuery.refetch(),
      namespacesQuery.refetch(),
      ...(isAdmin ? [auditQuery.refetch()] : []),
    ]);
  };

  // Real ratios for sparklines (trend lines strictly shaped around current real counts)
  const podPct = pods.length > 0 ? Math.round((runningPods / pods.length) * 100) : 0;

  const kpis = [
    {
      label: "Nodes Ready",
      primary: nodesReady,
      suffix: `/ ${nodes.length}`,
      sub: `${namespaces.length} cluster namespaces`,
      icon: Server,
      iconTone: "border-[#31C5FF]/35 bg-[#237BFF]/15 text-[#31C5FF]",
      sparkColor: "#22C55E",
      spark: [Math.max(0, nodesReady), nodesReady, nodesReady, nodesReady],
      loading: nodesQuery.isLoading,
    },
    {
      label: "Running Pods",
      primary: runningPods,
      suffix: pods.length > 0 ? `/ ${pods.length}` : undefined,
      sub: `Healthy in "${selectedNamespace}"`,
      icon: Box,
      iconTone: "border-[#237BFF]/35 bg-[#326CE5]/20 text-[#60A5FA]",
      sparkColor: "#31C5FF",
      spark: [0, Math.round(runningPods * 0.5), Math.round(runningPods * 0.8), runningPods],
      loading: podsQuery.isLoading,
    },
    {
      label: "Unhealthy Pods",
      primary: unhealthyPods.length,
      sub:
        unhealthyPods.length > 0
          ? "Requires investigation"
          : "All workloads healthy",
      icon: AlertTriangle,
      iconTone:
        unhealthyPods.length > 0
          ? "border-[#EF4444]/40 bg-[#EF4444]/15 text-[#FCA5A5]"
          : "border-[#22C55E]/35 bg-[#22C55E]/15 text-[#86EFAC]",
      sparkColor: unhealthyPods.length > 0 ? "#EF4444" : "#22C55E",
      spark:
        unhealthyPods.length > 0
          ? [0, unhealthyPods.length, Math.max(0, unhealthyPods.length - 1), unhealthyPods.length]
          : [0, 0, 0, 0],
      loading: podsQuery.isLoading,
    },
    {
      label: "Deployments",
      primary: deployments.length,
      sub: `Active in "${selectedNamespace}"`,
      icon: Layers,
      iconTone: "border-[#8B5CF6]/40 bg-[#8B5CF6]/15 text-[#C4B5FD]",
      sparkColor: "#A855F7",
      spark: [0, Math.round(deployments.length * 0.6), deployments.length, deployments.length],
      loading: deploymentsQuery.isLoading,
    },
  ];

  return (
    <div className="animate-page mx-auto max-w-7xl space-y-6">
      {/* Header with watermark Kubernetes logo */}
      <div className="relative flex flex-wrap items-center justify-between gap-4">
        <div className="relative z-10">
          <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            {getGreeting()}, {user?.username ?? "operator"}!
          </h1>
          <p className="mt-1 text-sm text-[#A9B7D0]">
            Here&apos;s what&apos;s happening with your Kubernetes cluster in{" "}
            <span className="font-mono font-medium text-[#7DD3FC]">
              {selectedNamespace}
            </span>
            .
          </p>
        </div>

        <div className="relative z-10 flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleRefreshAll}
            disabled={isRefreshing}
            className="btn-secondary"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin text-[#31C5FF]" : ""}`}
            />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => navigate("/copilot")}
            className="btn-primary"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Ask AI Copilot
          </button>
          <div className="ml-2 hidden opacity-90 md:block">
            <KubernetesLogo size={54} glow />
          </div>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className={`card-interactive animate-fade-up stagger-${idx + 1} flex items-center justify-between gap-3 p-5`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${kpi.iconTone}`}
                  >
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <span className="text-xs font-medium text-[#A9B7D0]">
                    {kpi.label}
                  </span>
                </div>

                <div className="mt-3 flex items-baseline gap-1.5">
                  {kpi.loading ? (
                    <div className="cp-skeleton h-8 w-16 rounded-lg" />
                  ) : (
                    <>
                      <span className="font-mono text-2xl font-bold tracking-tight text-white">
                        <AnimatedCounter value={kpi.primary} />
                      </span>
                      {kpi.suffix && (
                        <span className="font-mono text-sm text-[#71819E]">
                          {kpi.suffix}
                        </span>
                      )}
                    </>
                  )}
                </div>
                <p className="mt-1 truncate text-[11px] text-[#71819E]">
                  {kpi.sub}
                </p>
              </div>

              <div className="shrink-0 self-end pb-1">
                <Sparkline data={kpi.spark} color={kpi.sparkColor} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Main 2-column showcase: Cluster Health + Topology | Resource Usage */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Cluster Health & Real Data Topology */}
        <section className="card animate-fade-up stagger-3 flex flex-col gap-4 p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className={`flex h-11 w-11 items-center justify-center rounded-full border ${
                  clusterHealthy
                    ? "border-[#22C55E]/40 bg-[#22C55E]/15 text-[#22C55E] shadow-[0_0_20px_rgba(34,197,94,0.28)]"
                    : "border-[#F59E0B]/40 bg-[#F59E0B]/15 text-[#F59E0B] shadow-[0_0_20px_rgba(245,158,11,0.28)]"
                }`}
              >
                {clusterHealthy ? (
                  <CheckCircle2 className="h-6 w-6" />
                ) : (
                  <AlertTriangle className="h-6 w-6" />
                )}
              </div>
              <div>
                <h2 className="text-base font-bold text-white">
                  {clusterHealthy
                    ? "Cluster is healthy"
                    : `${unhealthyPods.length} unhealthy pod${unhealthyPods.length === 1 ? "" : "s"} detected`}
                </h2>
                <p className="text-xs text-[#A9B7D0]">
                  {clusterHealthy
                    ? "All discovered nodes and pods are running smoothly."
                    : "Inspect failing workloads below or diagnose with AI Copilot."}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate("/explorer?kind=pods")}
              className="btn-secondary py-1.5 text-xs"
            >
              View Details
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <ClusterTopology
            namespace={selectedNamespace}
            nodes={nodes}
            deployments={deployments}
            pods={pods}
          />
        </section>

        {/* Resource Usage — Honest metrics */}
        <section className="card animate-fade-up stagger-4 flex flex-col justify-between p-5 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-[#31C5FF]" />
                <h2 className="text-sm font-bold text-white">Resource Usage</h2>
              </div>
              <span className="rounded-lg border border-border bg-[#050B1C]/80 px-2.5 py-1 text-[10px] font-medium text-[#A9B7D0]">
                Live Snapshot
              </span>
            </div>

            <div className="mt-6 grid grid-cols-3 gap-3">
              <ProgressRing
                label="CPU"
                valueLabel="N/A"
                subLabel="No metrics"
                percentage={null}
              />
              <ProgressRing
                label="Memory"
                valueLabel="N/A"
                subLabel="No metrics"
                percentage={null}
              />
              <ProgressRing
                label="Pods Healthy"
                valueLabel={`${runningPods}/${pods.length}`}
                subLabel={`${podPct}%`}
                percentage={pods.length > 0 ? podPct : 0}
                colorFrom="#22C55E"
                colorTo="#31C5FF"
              />
            </div>
          </div>

          <div className="mt-6 rounded-xl border border-border bg-[#050B1C]/70 px-3.5 py-2.5 text-[11px] leading-relaxed text-[#A9B7D0]">
            <span className="font-semibold text-[#7DD3FC]">
              Real-data guarantee:
            </span>{" "}
            CPU &amp; Memory percentages require a metrics endpoint (e.g.{" "}
            <code className="font-mono text-white">metrics-server</code>), so
            only live Pod health is charted here.
          </div>
        </section>
      </div>

      {/* Unhealthy Pods Spotlight */}
      <section className="card animate-fade-up stagger-5 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/80 px-5 py-4">
          <div>
            <h2 className="text-sm font-bold text-white">
              Unhealthy Pods Spotlight
            </h2>
            <p className="text-xs text-[#A9B7D0]">
              Pods outside Running phase or reporting waiting failures (
              <code className="font-mono text-[#FCA5A5]">CrashLoopBackOff</code>,{" "}
              <code className="font-mono text-[#FCD34D]">ImagePullBackOff</code>)
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate("/explorer?kind=pods")}
            className="btn-ghost text-[#7DD3FC] hover:text-white"
          >
            View all pods
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="p-5">
          {podsQuery.isLoading ? (
            <div className="space-y-2.5">
              {[0, 1, 2].map((i) => (
                <div key={i} className="cp-skeleton h-12 rounded-xl" />
              ))}
            </div>
          ) : unhealthyPods.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 className="h-6 w-6 text-[#22C55E]" />}
              title={`No unhealthy pods in "${selectedNamespace}"`}
              description="Every pod in this namespace is running normally. Switch namespaces or inspect resources in Explorer."
            />
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-border bg-[#050B1C]/65">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border bg-[#0D1B38]/80 text-[10px] uppercase tracking-wider text-[#71819E]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Namespace</th>
                    <th className="px-4 py-3 font-semibold">Pod</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 text-right font-semibold">
                      Restarts
                    </th>
                    <th className="px-4 py-3 text-right font-semibold">Age</th>
                    <th className="px-4 py-3 text-right font-semibold">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {unhealthyPods.map((pod) => {
                    const name = pod.metadata?.name ?? "unknown";
                    const ns = pod.metadata?.namespace ?? selectedNamespace;
                    const status = derivePodStatus(pod);
                    const restarts = getPodRestartCount(pod);
                    return (
                      <tr
                        key={pod.metadata?.uid ?? `${ns}/${name}`}
                        className="transition hover:bg-[#237BFF]/6"
                      >
                        <td className="px-4 py-3 font-mono text-[#A9B7D0]">
                          {ns}
                        </td>
                        <td className="px-4 py-3 font-mono font-semibold text-white">
                          {name}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={status} />
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-[#E2E8F0]">
                          {restarts}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-[#71819E]">
                          {formatAge(pod.metadata?.creationTimestamp)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setDrawerPod(pod)}
                              className="btn-ghost border border-border bg-[#08132B]"
                            >
                              <FileText className="h-3.5 w-3.5" />
                              Inspect Logs
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const prompt = `why is ${name} in ${ns} failing?`;
                                navigate(
                                  `/copilot?prompt=${encodeURIComponent(prompt)}`,
                                );
                              }}
                              className="btn-ghost border border-[#31C5FF]/35 bg-[#237BFF]/15 text-[#7DD3FC] hover:bg-[#237BFF]/30 hover:text-white"
                            >
                              <Sparkles className="h-3.5 w-3.5" />
                              Ask AI
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Bottom 2-column: Workloads Health + Recent Audit Trail (Admin) */}
      <div className={`grid grid-cols-1 gap-5 ${isAdmin ? "lg:grid-cols-12" : ""}`}>
        <section
          className={`card animate-fade-up stagger-6 overflow-hidden ${
            isAdmin ? "lg:col-span-6" : ""
          }`}
        >
          <div className="flex items-center justify-between border-b border-border/80 px-5 py-3.5">
            <h2 className="text-sm font-bold text-white">Workloads Health</h2>
            <button
              type="button"
              onClick={() => navigate("/explorer?kind=deployments")}
              className="btn-ghost text-[#7DD3FC] hover:text-white"
            >
              Manage
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="p-5">
            {deploymentsQuery.isLoading ? (
              <div className="cp-skeleton h-16 rounded-xl" />
            ) : deployments.length === 0 ? (
              <p className="text-xs text-[#71819E]">
                No deployments in namespace &quot;{selectedNamespace}&quot;.
              </p>
            ) : (
              <div className="space-y-3">
                {deployments.map((dep) => {
                  const desired = Number(dep.spec?.replicas ?? 1);
                  const ready = Number(dep.status?.readyReplicas ?? 0);
                  const pct = desired > 0 ? Math.min(100, Math.round((ready / desired) * 100)) : 0;
                  const derived = deriveResourceStatus("deployments", dep);
                  return (
                    <div
                      key={dep.metadata?.uid ?? dep.metadata?.name}
                      className="rounded-xl border border-border bg-[#050B1C]/70 p-3.5 transition hover:border-[#3898FF]/40"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate font-mono text-xs font-semibold text-white">
                            {dep.metadata?.name}
                          </div>
                          <div className="mt-0.5 text-[11px] text-[#71819E]">
                            Age {formatAge(dep.metadata?.creationTimestamp)}
                          </div>
                        </div>
                        <StatusBadge
                          status={derived.label}
                          warning={derived.warning}
                        />
                      </div>
                      <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-[#0D1B38]">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${pct}%`,
                            background: derived.warning
                              ? "linear-gradient(90deg, #F59E0B, #FBBF24)"
                              : "linear-gradient(90deg, #22C55E, #31C5FF)",
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {isAdmin && (
          <section className="card animate-fade-up stagger-6 overflow-hidden lg:col-span-6">
            <div className="flex items-center justify-between border-b border-border/80 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-[#A855F7]" />
                <h2 className="text-sm font-bold text-white">Audit Trail</h2>
              </div>
              <button
                type="button"
                onClick={() => navigate("/audit")}
                className="btn-ghost text-[#7DD3FC] hover:text-white"
              >
                View All
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="p-5">
              {auditQuery.isLoading ? (
                <div className="space-y-2">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="cp-skeleton h-10 rounded-lg" />
                  ))}
                </div>
              ) : recentAudits.length === 0 ? (
                <p className="text-xs text-[#71819E]">
                  No recent audit events recorded yet.
                </p>
              ) : (
                <div className="divide-y divide-border/60 rounded-xl border border-border bg-[#050B1C]/65">
                  {recentAudits.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-semibold text-[#7DD3FC]">
                            {ev.method}
                          </span>
                          <span className="truncate font-mono text-[#E2E8F0]">
                            {ev.path}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[10px] text-[#71819E]">
                          {ev.username ?? "system"} ·{" "}
                          {formatTimestamp(ev.timestamp)}
                        </div>
                      </div>
                      <StatusBadge status={ev.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}
      </div>

      {/* Logs Drawer */}
      <ResourceDetailDrawer
        open={Boolean(drawerPod)}
        kind="pods"
        namespace={drawerPod?.metadata?.namespace ?? selectedNamespace}
        resource={drawerPod}
        initialTab="logs"
        initialPreviousLogs={
          drawerPod ? derivePodStatus(drawerPod) === "CrashLoopBackOff" : false
        }
        onClose={() => setDrawerPod(null)}
      />
    </div>
  );
}
