import { useCallback, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Play,
  Pause,
  RefreshCw,
  FileCode2,
  Eye,
  FileText,
  Scale,
  RotateCw,
  Trash2,
  Search,
  Lock,
  AlertCircle,
  Box,
  Layers,
  Globe,
  Shield,
  Database,
  FileJson,
  Server,
} from "lucide-react";
import clsx from "clsx";
import {
  deleteResourcePlan,
  listResourceKinds,
  listResources,
} from "@/api/resources";
import { createPlan } from "@/api/plans";
import type { K8sObject, PlanOut, ResourceKind } from "@/api/types";
import { useAuth } from "@/hooks/useAuth";
import { useK8sWatch } from "@/hooks/useK8sWatch";
import { useToast } from "@/hooks/useToast";
import { StatusBadge } from "@/components/StatusBadge";
import { EmptyState } from "@/components/EmptyState";
import {
  ResourceDetailDrawer,
  type DrawerTab,
} from "@/components/ResourceDetailDrawer";
import { PlanPreviewModal } from "@/components/PlanPreviewModal";
import { YamlEditorModal } from "@/components/YamlEditorModal";
import { ScaleModal } from "@/components/ScaleModal";
import {
  derivePodStatus,
  deriveResourceStatus,
  formatAge,
  getPodReadyCount,
  getPodRestartCount,
  isDeploymentKind,
  isPodKind,
  isProtectedNamespace,
} from "@/utils/k8s";

type CategoryId =
  | "all"
  | "workloads"
  | "storage"
  | "networking"
  | "configuration"
  | "cluster";

const CATEGORIES: Array<{ id: CategoryId; label: string }> = [
  { id: "all", label: "All" },
  { id: "workloads", label: "Workloads" },
  { id: "networking", label: "Networking" },
  { id: "configuration", label: "Configuration" },
  { id: "storage", label: "Storage" },
  { id: "cluster", label: "Cluster" },
];

const QUICK_KINDS = [
  "pods",
  "deployments",
  "services",
  "ingresses",
  "configmaps",
  "secrets",
  "nodes",
  "namespaces",
];

function getKindCategory(plural: string): CategoryId {
  const p = plural.toLowerCase();
  if (
    [
      "pods",
      "deployments",
      "statefulsets",
      "daemonsets",
      "replicasets",
      "jobs",
      "cronjobs",
    ].includes(p)
  ) {
    return "workloads";
  }
  if (["services", "ingresses", "endpoints", "networkpolicies"].includes(p)) {
    return "networking";
  }
  if (["configmaps", "secrets"].includes(p)) return "configuration";
  if (
    ["persistentvolumes", "persistentvolumeclaims", "storageclasses"].includes(p)
  ) {
    return "storage";
  }
  return "cluster";
}

function getKindIcon(plural: string) {
  const p = plural.toLowerCase();
  if (p === "pods") return Box;
  if (p === "deployments") return Layers;
  if (p === "services" || p === "ingresses") return Globe;
  if (p === "secrets") return Shield;
  if (p === "configmaps") return FileJson;
  if (p.includes("volume") || p.includes("storage")) return Database;
  if (p === "nodes" || p === "namespaces") return Server;
  return Layers;
}

const FALLBACK_KINDS: ResourceKind[] = [
  { kind: "Pod", api_version: "v1", plural: "pods", namespaced: true, verbs: ["get", "list", "watch"] },
  { kind: "Deployment", api_version: "apps/v1", plural: "deployments", namespaced: true, verbs: ["get", "list", "watch"] },
  { kind: "Service", api_version: "v1", plural: "services", namespaced: true, verbs: ["get", "list", "watch"] },
  { kind: "Ingress", api_version: "networking.k8s.io/v1", plural: "ingresses", namespaced: true, verbs: ["get", "list", "watch"] },
  { kind: "ConfigMap", api_version: "v1", plural: "configmaps", namespaced: true, verbs: ["get", "list", "watch"] },
  { kind: "Secret", api_version: "v1", plural: "secrets", namespaced: true, verbs: ["get", "list", "watch"] },
  { kind: "Node", api_version: "v1", plural: "nodes", namespaced: false, verbs: ["get", "list", "watch"] },
  { kind: "Namespace", api_version: "v1", plural: "namespaces", namespaced: false, verbs: ["get", "list", "watch"] },
];

export function ExplorerPage() {
  const {
    isAdmin,
    selectedNamespace,
    setSelectedNamespace,
    hasAllNamespaces,
    user,
    canWrite,
    canDelete,
  } = useAuth();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [selectedKind, setSelectedKind] = useState<string>(
    searchParams.get("kind") || "pods",
  );
  const [category, setCategory] = useState<CategoryId>("all");
  const [kindFilter, setKindFilter] = useState("");
  const [labelSelector, setLabelSelector] = useState("");
  const [liveEnabled, setLiveEnabled] = useState(false);

  const [drawerState, setDrawerState] = useState<{
    resource: K8sObject;
    tab: DrawerTab;
    previousLogs?: boolean;
  } | null>(null);
  const [activePlan, setActivePlan] = useState<PlanOut | null>(null);
  const [yamlModal, setYamlModal] = useState<{
    open: boolean;
    object?: K8sObject | null;
  }>({ open: false, object: null });
  const [scaleTarget, setScaleTarget] = useState<K8sObject | null>(null);
  const [actionBusyKey, setActionBusyKey] = useState<string | null>(null);

  const kindsQuery = useQuery({
    queryKey: ["resource-kinds"],
    queryFn: listResourceKinds,
    staleTime: 5 * 60_000,
  });

  const allKinds = useMemo(() => {
    const raw =
      Array.isArray(kindsQuery.data) && kindsQuery.data.length > 0
        ? kindsQuery.data
        : FALLBACK_KINDS;
    const seen = new Set<string>();
    const deduped: ResourceKind[] = [];
    for (const k of raw) {
      if (!k || typeof k !== "object") continue;
      const safePlural =
        typeof k.plural === "string" && k.plural.trim().length > 0
          ? k.plural.trim()
          : typeof k.kind === "string" && k.kind.trim().length > 0
            ? k.kind.trim().toLowerCase()
            : "";
      if (!safePlural || seen.has(safePlural)) continue;
      seen.add(safePlural);
      deduped.push({
        kind:
          typeof k.kind === "string" && k.kind.trim().length > 0
            ? k.kind.trim()
            : safePlural,
        api_version: typeof k.api_version === "string" ? k.api_version : "",
        plural: safePlural,
        namespaced: typeof k.namespaced === "boolean" ? k.namespaced : true,
        verbs: Array.isArray(k.verbs) ? k.verbs : [],
      });
    }
    return deduped.sort((a, b) => a.plural.localeCompare(b.plural));
  }, [kindsQuery.data]);

  const filteredKinds = useMemo(() => {
    const q = kindFilter.trim().toLowerCase();
    return allKinds.filter((k) => {
      const catOk = category === "all" || getKindCategory(k.plural) === category;
      const qOk =
        !q ||
        (k.plural ?? "").toLowerCase().includes(q) ||
        (k.kind ?? "").toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [allKinds, category, kindFilter]);

  const currentKindMeta = useMemo(
    () => allKinds.find((k) => k.plural === selectedKind),
    [allKinds, selectedKind],
  );

  const isNamespaced = currentKindMeta ? currentKindMeta.namespaced : true;
  const effectiveNs = isNamespaced ? selectedNamespace : undefined;

  const namespacesQuery = useQuery({
    queryKey: ["resources", "namespaces", "cluster"],
    queryFn: () => listResources({ kind: "namespaces" }),
    enabled: hasAllNamespaces,
    staleTime: 60_000,
  });

  const nsOptions = useMemo(() => {
    if (!hasAllNamespaces) {
      return Array.isArray(user?.namespaces) && user.namespaces.length > 0
        ? user.namespaces
        : ["default"];
    }
    const items = Array.isArray(namespacesQuery.data?.items)
      ? namespacesQuery.data.items
      : [];
    const names = items
      .map((i) => i?.metadata?.name)
      .filter((n): n is string => typeof n === "string" && n.length > 0);
    return Array.from(new Set(names.length ? names : ["demo", "default"])).sort(
      (a, b) => a.localeCompare(b),
    );
  }, [hasAllNamespaces, user, namespacesQuery.data]);

  const listQuery = useQuery({
    queryKey: [
      "resources",
      selectedKind,
      effectiveNs ?? "cluster",
      labelSelector.trim(),
    ],
    queryFn: () =>
      listResources({
        kind: selectedKind,
        namespace: effectiveNs,
        label_selector: labelSelector.trim() || undefined,
      }),
  });

  const handleWatchEvent = useCallback(
    (ev: { type: string; object: K8sObject }) => {
      const name = ev.object?.metadata?.name ?? "";
      void queryClient.invalidateQueries({
        queryKey: ["resources", selectedKind, effectiveNs ?? "cluster"],
      });
      if (ev.type === "ADDED" || ev.type === "DELETED") {
        toast.info(`Live: ${ev.type} ${selectedKind}/${name}`);
      }
    },
    [queryClient, selectedKind, effectiveNs, toast],
  );

  const watch = useK8sWatch(selectedKind, effectiveNs, liveEnabled, {
    namespaced: isNamespaced,
    onEvent: handleWatchEvent,
  });

  const items = Array.isArray(listQuery.data?.items) ? listQuery.data.items : [];
  const isPod = isPodKind(selectedKind);
  const isDeployment = isDeploymentKind(selectedKind);
  const nsProtected = isNamespaced && isProtectedNamespace(selectedNamespace);
  const allowWrite = canWrite(isNamespaced ? selectedNamespace : null);
  const allowDelete = canDelete(isNamespaced ? selectedNamespace : null);

  const handleSelectKind = (plural: string) => {
    setSelectedKind(plural);
    setSearchParams({ kind: plural }, { replace: true });
  };

  const handleRestartDeployment = async (obj: K8sObject) => {
    const name = obj.metadata?.name ?? "";
    const ns = obj.metadata?.namespace ?? selectedNamespace;
    setActionBusyKey(`restart-${ns}-${name}`);
    try {
      const plan = await createPlan({
        action: "rollout_restart",
        kind: "deployments",
        namespace: ns,
        name,
      });
      setActivePlan(plan);
    } catch (err) {
      toast.error(
        "Failed to create restart plan",
        err instanceof Error ? err.message : undefined,
      );
    } finally {
      setActionBusyKey(null);
    }
  };

  const handleDeleteObject = async (obj: K8sObject) => {
    const name = obj.metadata?.name ?? "";
    const ns = obj.metadata?.namespace ?? effectiveNs ?? "default";
    setActionBusyKey(`delete-${ns}-${name}`);
    try {
      const plan = await deleteResourcePlan(selectedKind, ns, name);
      setActivePlan(plan);
    } catch (err) {
      toast.error(
        "Failed to create delete plan",
        err instanceof Error ? err.message : undefined,
      );
    } finally {
      setActionBusyKey(null);
    }
  };

  return (
    <div className="animate-page mx-auto max-w-7xl space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-white">
            Resource Explorer
          </h1>
          <p className="mt-0.5 text-sm text-[#A9B7D0]">
            Discover, inspect, and safely manage your Kubernetes resources.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setLiveEnabled((v) => !v)}
            className={clsx(
              "inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition",
              liveEnabled
                ? "border-[#22C55E]/45 bg-[#22C55E]/15 text-[#86EFAC] shadow-[0_0_18px_-4px_rgba(34,197,94,0.45)]"
                : "border-border bg-[#0D1B38]/80 text-[#A9B7D0] hover:border-[#3898FF]/45 hover:text-white",
            )}
          >
            {liveEnabled ? (
              <>
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#22C55E] opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-[#22C55E]" />
                </span>
                <Pause className="h-3.5 w-3.5" />
                <span>
                  {watch.connected ? "LIVE" : "CONNECTING"}
                  {watch.eventCount > 0 ? ` · ${watch.eventCount}` : ""}
                </span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                <span>Live Watch</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => void listQuery.refetch()}
            disabled={listQuery.isFetching}
            className="btn-secondary py-2 text-xs"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${listQuery.isFetching ? "animate-spin text-[#31C5FF]" : ""}`}
            />
            Refresh
          </button>

          {allowWrite && (
            <button
              type="button"
              onClick={() => setYamlModal({ open: true, object: null })}
              className="btn-primary py-2 text-xs"
            >
              <FileCode2 className="h-3.5 w-3.5" />
              Apply YAML
            </button>
          )}
        </div>
      </div>

      {/* Controls Card */}
      <div className="card space-y-4 p-4 sm:p-5">
        {/* Category pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={clsx(
                "rounded-xl px-3.5 py-1.5 text-xs font-semibold transition",
                category === cat.id
                  ? "bg-gradient-to-r from-[#237BFF] to-[#326CE5] text-white shadow-cp-active"
                  : "border border-border bg-[#050B1C]/70 text-[#A9B7D0] hover:border-[#3898FF]/40 hover:text-white",
              )}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Visual quick kind tiles (matching showcase!) */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-8">
          {QUICK_KINDS.map((k) => {
            const Icon = getKindIcon(k);
            const active = selectedKind === k;
            return (
              <button
                key={k}
                type="button"
                onClick={() => handleSelectKind(k)}
                className={clsx(
                  "flex flex-col items-center gap-1.5 rounded-xl border px-3 py-3 text-center transition duration-150",
                  active
                    ? "border-[#31C5FF]/60 bg-gradient-to-b from-[#237BFF]/25 to-[#0D1B38] text-white shadow-cp-glow-sm"
                    : "border-border bg-[#050B1C]/65 text-[#A9B7D0] hover:-translate-y-0.5 hover:border-[#3898FF]/40 hover:text-white",
                )}
              >
                <Icon
                  className={clsx(
                    "h-5 w-5",
                    active ? "text-[#31C5FF]" : "text-[#60A5FA]/80",
                  )}
                />
                <span className="font-mono text-[11px] font-medium capitalize">
                  {k}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search + Kind select + Namespace + Label selector */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-3">
            <label className="mb-1 block text-[11px] font-medium text-[#A9B7D0]">
              Search Kinds
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#71819E]" />
              <input
                type="text"
                value={kindFilter}
                onChange={(e) => setKindFilter(e.target.value)}
                placeholder="Search resources..."
                className="input-field py-2 pl-9 text-xs"
              />
            </div>
          </div>

          <div className="md:col-span-3">
            <label className="mb-1 block text-[11px] font-medium text-[#A9B7D0]">
              Discovered Kind
            </label>
            <select
              value={selectedKind}
              onChange={(e) => handleSelectKind(e.target.value)}
              className="input-field py-2 font-mono text-xs"
            >
              {filteredKinds.map((k) => (
                <option key={k.plural} value={k.plural}>
                  {k.plural} ({k.kind})
                </option>
              ))}
            </select>
          </div>

          {isNamespaced && (
            <div className="md:col-span-3">
              <label className="mb-1 block text-[11px] font-medium text-[#A9B7D0]">
                Namespace
              </label>
              <select
                value={selectedNamespace}
                onChange={(e) => setSelectedNamespace(e.target.value)}
                className="input-field py-2 font-mono text-xs"
              >
                {nsOptions.map((ns) => (
                  <option key={ns} value={ns}>
                    {ns}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className={isNamespaced ? "md:col-span-3" : "md:col-span-6"}>
            <label className="mb-1 block text-[11px] font-medium text-[#A9B7D0]">
              Label Selector
            </label>
            <input
              type="text"
              value={labelSelector}
              onChange={(e) => setLabelSelector(e.target.value)}
              placeholder="e.g. app=nginx"
              className="input-field py-2 font-mono text-xs"
            />
          </div>
        </div>

        {nsProtected && (
          <div className="flex items-center gap-2 rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-3.5 py-2.5 text-xs text-[#FCD34D]">
            <Lock className="h-3.5 w-3.5 shrink-0 text-[#F59E0B]" />
            <span>
              <code className="font-mono text-white">{selectedNamespace}</code>{" "}
              is a protected system namespace. Write and delete actions are
              disabled in the UI.
            </span>
          </div>
        )}

        {watch.error && liveEnabled && (
          <div className="flex items-center gap-2 rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-3.5 py-2.5 text-xs text-[#FCD34D]">
            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[#F59E0B]" />
            <span>
              Live watch warning: {watch.error} (reconnecting automatically)
            </span>
          </div>
        )}
      </div>

      {/* Resource Table */}
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-border/80 px-5 py-3.5 text-xs text-[#A9B7D0]">
          <span>
            Showing{" "}
            <strong className="font-mono text-white">{items.length}</strong>{" "}
            <span className="font-mono text-[#7DD3FC]">{selectedKind}</span>
            {isNamespaced && (
              <>
                {" "}
                in <span className="font-mono text-white">{selectedNamespace}</span>
              </>
            )}
          </span>
          {currentKindMeta && (
            <span className="rounded-md border border-border bg-[#050B1C] px-2 py-0.5 font-mono text-[10px] text-[#71819E]">
              {currentKindMeta.api_version}
            </span>
          )}
        </div>

        {listQuery.isLoading ? (
          <div className="space-y-2.5 p-5">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="cp-skeleton h-12 rounded-xl" />
            ))}
          </div>
        ) : listQuery.error ? (
          <div className="p-5">
            <div className="flex items-start gap-2.5 rounded-xl border border-[#EF4444]/35 bg-[#EF4444]/10 p-4 text-xs text-[#FCA5A5]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]" />
              <div>
                <p className="font-semibold">Failed to load {selectedKind}</p>
                <p className="mt-1 opacity-90">
                  {listQuery.error instanceof Error
                    ? listQuery.error.message
                    : "Unknown error"}
                </p>
              </div>
            </div>
          </div>
        ) : items.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title={`No ${selectedKind} found`}
              description={
                labelSelector
                  ? `No resources match selector "${labelSelector}". Try clearing the label filter.`
                  : isNamespaced
                    ? `Switch namespaces (for example "demo") or pick another resource kind above.`
                    : `The cluster returned no ${selectedKind} objects.`
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-[#0D1B38]/80 text-[10px] uppercase tracking-wider text-[#71819E]">
                <tr>
                  <th className="px-5 py-3 font-semibold">Name</th>
                  {isNamespaced && (
                    <th className="px-4 py-3 font-semibold">Namespace</th>
                  )}
                  <th className="px-4 py-3 font-semibold">Status</th>
                  {isPod && (
                    <>
                      <th className="px-4 py-3 text-right font-semibold">
                        Ready
                      </th>
                      <th className="px-4 py-3 text-right font-semibold">
                        Restarts
                      </th>
                    </>
                  )}
                  <th className="px-4 py-3 text-right font-semibold">Age</th>
                  <th className="px-5 py-3 text-right font-semibold">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 bg-[#050B1C]/45">
                {items.map((obj) => {
                  const name = obj.metadata?.name ?? "unknown";
                  const ns = obj.metadata?.namespace ?? selectedNamespace;
                  const derived = deriveResourceStatus(selectedKind, obj);
                  const readyInfo = isPod ? getPodReadyCount(obj) : null;
                  const restarts = isPod ? getPodRestartCount(obj) : 0;

                  const itemCanWrite = canWrite(isNamespaced ? ns : null);
                  const itemCanDelete = canDelete(isNamespaced ? ns : null);
                  const isBusyRestart = actionBusyKey === `restart-${ns}-${name}`;
                  const isBusyDelete = actionBusyKey === `delete-${ns}-${name}`;

                  return (
                    <tr
                      key={obj.metadata?.uid ?? `${ns}/${name}`}
                      className="transition duration-150 hover:bg-[#237BFF]/8"
                    >
                      <td className="px-5 py-3.5">
                        <button
                          type="button"
                          onClick={() =>
                            setDrawerState({ resource: obj, tab: "overview" })
                          }
                          className="font-mono font-semibold text-white transition hover:text-[#31C5FF]"
                        >
                          {name}
                        </button>
                      </td>
                      {isNamespaced && (
                        <td className="px-4 py-3.5 font-mono text-[#A9B7D0]">
                          {ns}
                        </td>
                      )}
                      <td className="px-4 py-3.5">
                        <StatusBadge
                          status={derived.label}
                          warning={derived.warning}
                        />
                      </td>
                      {isPod && (
                        <>
                          <td className="px-4 py-3.5 text-right font-mono text-[#E2E8F0]">
                            {readyInfo?.label}
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono text-[#E2E8F0]">
                            {restarts}
                          </td>
                        </>
                      )}
                      <td className="px-4 py-3.5 text-right font-mono text-[#71819E]">
                        {formatAge(obj.metadata?.creationTimestamp)}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setDrawerState({ resource: obj, tab: "overview" })
                            }
                            className="btn-ghost border border-border bg-[#08132B]"
                            title="Inspect details"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">Details</span>
                          </button>

                          {isPod && (
                            <button
                              type="button"
                              onClick={() =>
                                setDrawerState({
                                  resource: obj,
                                  tab: "logs",
                                  previousLogs:
                                    derivePodStatus(obj) === "CrashLoopBackOff",
                                })
                              }
                              className="btn-ghost border border-border bg-[#08132B]"
                              title="View pod logs"
                            >
                              <FileText className="h-3.5 w-3.5 text-[#31C5FF]" />
                              <span className="hidden sm:inline">Logs</span>
                            </button>
                          )}

                          {isDeployment && itemCanWrite && (
                            <>
                              <button
                                type="button"
                                onClick={() => setScaleTarget(obj)}
                                className="btn-ghost border border-[#31C5FF]/30 bg-[#237BFF]/12 text-[#7DD3FC] hover:bg-[#237BFF]/25 hover:text-white"
                                title="Scale deployment"
                              >
                                <Scale className="h-3.5 w-3.5" />
                                <span className="hidden md:inline">Scale</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleRestartDeployment(obj)}
                                disabled={isBusyRestart}
                                className="btn-ghost border border-[#F59E0B]/30 bg-[#F59E0B]/12 text-[#FCD34D] hover:bg-[#F59E0B]/25 hover:text-white"
                                title="Rollout restart"
                              >
                                <RotateCw
                                  className={`h-3.5 w-3.5 ${isBusyRestart ? "animate-spin" : ""}`}
                                />
                                <span className="hidden md:inline">Restart</span>
                              </button>
                            </>
                          )}

                          {itemCanDelete && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteObject(obj)}
                              disabled={isBusyDelete}
                              className="btn-ghost border border-[#EF4444]/35 bg-[#EF4444]/12 text-[#FCA5A5] hover:bg-[#EF4444]/25 hover:text-white"
                              title="Delete resource (creates destructive plan)"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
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

      {/* Drawers & Modals */}
      <ResourceDetailDrawer
        open={Boolean(drawerState)}
        kind={selectedKind}
        namespace={effectiveNs ?? "default"}
        resource={drawerState?.resource ?? null}
        initialTab={drawerState?.tab ?? "overview"}
        initialPreviousLogs={drawerState?.previousLogs ?? false}
        canWrite={allowWrite}
        canDelete={allowDelete}
        onClose={() => setDrawerState(null)}
        onEdit={(obj) => {
          setDrawerState(null);
          setYamlModal({ open: true, object: obj });
        }}
        onScale={(obj) => {
          setDrawerState(null);
          setScaleTarget(obj);
        }}
        onRestart={(obj) => {
          setDrawerState(null);
          void handleRestartDeployment(obj);
        }}
        onDelete={(obj) => {
          setDrawerState(null);
          void handleDeleteObject(obj);
        }}
      />

      <YamlEditorModal
        open={yamlModal.open}
        kind={selectedKind}
        namespace={effectiveNs ?? "default"}
        initialObject={yamlModal.object}
        onClose={() => setYamlModal({ open: false, object: null })}
        onPlanCreated={(plan) => setActivePlan(plan)}
      />

      <ScaleModal
        open={Boolean(scaleTarget)}
        deployment={scaleTarget}
        namespace={selectedNamespace}
        isAdmin={isAdmin}
        onClose={() => setScaleTarget(null)}
        onPlanCreated={(plan) => setActivePlan(plan)}
      />

      <PlanPreviewModal
        plan={activePlan}
        onClose={() => setActivePlan(null)}
      />
    </div>
  );
}
