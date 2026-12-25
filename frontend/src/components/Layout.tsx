import { useMemo, useState, type ReactNode } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Compass,
  LayoutDashboard,
  Sparkles,
  History,
  LogOut,
  Menu,
  X,
  Lock,
  PanelLeftClose,
  PanelLeftOpen,
  Server,
} from "lucide-react";
import clsx from "clsx";
import { getHealth } from "@/api/auth";
import { listResources } from "@/api/resources";
import { useAuth } from "@/hooks/useAuth";
import { getInitials } from "@/utils/format";
import { isProtectedNamespace } from "@/utils/k8s";
import { ClusterPilotBrand, KubernetesLogo } from "./KubernetesLogo";
import { AmbientWaves } from "./AmbientWaves";
import { RoleBadge } from "./StatusBadge";

const DEFAULT_FALLBACK_NAMESPACES = [
  "demo",
  "default",
  "kube-system",
  "kube-public",
  "kube-node-lease",
];

export function Layout({ children }: { children: ReactNode }) {
  const {
    user,
    isAdmin,
    hasAllNamespaces,
    selectedNamespace,
    setSelectedNamespace,
    logout,
  } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const { data: health, isError: healthError } = useQuery({
    queryKey: ["healthz"],
    queryFn: getHealth,
    refetchInterval: 30_000,
    retry: 1,
  });

  const { data: nsResponse } = useQuery({
    queryKey: ["resources", "namespaces", "cluster"],
    queryFn: () => listResources({ kind: "namespaces" }),
    enabled: Boolean(user && hasAllNamespaces),
    staleTime: 60_000,
  });

  const namespaceOptions = useMemo(() => {
    if (!user) return ["default"];
    if (!hasAllNamespaces) {
      const allowed = Array.isArray(user.namespaces)
        ? user.namespaces.filter((n): n is string => typeof n === "string" && n.length > 0)
        : [];
      return allowed.length > 0 ? allowed : ["default"];
    }
    const fetched = (Array.isArray(nsResponse?.items) ? nsResponse.items : [])
      .map((item) => item?.metadata?.name)
      .filter((n): n is string => typeof n === "string" && n.length > 0);
    const merged = fetched.length > 0 ? fetched : DEFAULT_FALLBACK_NAMESPACES;
    const unique = Array.from(new Set(merged)).filter(
      (n): n is string => typeof n === "string" && n.length > 0,
    );
    return unique.sort((a, b) => {
      if (a === "demo") return -1;
      if (b === "demo") return 1;
      if (a === "default") return -1;
      if (b === "default") return 1;
      return String(a).localeCompare(String(b));
    });
  }, [user, hasAllNamespaces, nsResponse]);

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  const navItems = [
    { to: "/", label: "Overview", icon: LayoutDashboard, end: true },
    { to: "/explorer", label: "Explorer", icon: Compass, end: false },
    { to: "/copilot", label: "AI Copilot", icon: Sparkles, end: false },
    ...(isAdmin
      ? [{ to: "/audit", label: "Audit Log", icon: History, end: false }]
      : []),
  ];

  const isHealthy = !healthError && health?.status === "ok";
  const nsProtected = isProtectedNamespace(selectedNamespace);

  return (
    <div className="relative flex h-screen overflow-hidden bg-[#050B1C] text-[#F8FAFC]">
      <AmbientWaves />

      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-[#020617]/70 backdrop-blur-sm lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={clsx(
          "fixed inset-y-0 left-0 z-40 flex flex-col border-r border-border bg-[#09152F]/95 backdrop-blur-xl transition-all duration-200 lg:static lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full",
          collapsed ? "w-[74px]" : "w-64",
        )}
      >
        {/* Brand */}
        <div
          className={clsx(
            "flex h-16 items-center border-b border-border/80",
            collapsed ? "justify-center px-2" : "justify-between px-4",
          )}
        >
          {collapsed ? (
            <KubernetesLogo size={34} glow />
          ) : (
            <ClusterPilotBrand size="sm" subtitle="Kubernetes Control" />
          )}
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1 text-[#A9B7D0] hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-1.5 overflow-y-auto px-3 py-5">
          {!collapsed && (
            <p className="mb-2.5 px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#71819E]">
              Platform
            </p>
          )}
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                title={collapsed ? item.label : undefined}
                className={({ isActive }) =>
                  clsx(
                    "group relative flex items-center rounded-xl text-sm font-medium transition duration-150",
                    collapsed ? "justify-center p-2.5" : "gap-3 px-3.5 py-2.5",
                    isActive
                      ? "bg-gradient-to-r from-[#237BFF] via-[#326CE5] to-[#168BFF] text-white shadow-cp-active"
                      : "text-[#A9B7D0] hover:bg-[#13254A]/80 hover:text-white",
                  )
                }
              >
                <Icon className="h-[18px] w-[18px] shrink-0 transition-transform duration-150 group-hover:scale-105" />
                {!collapsed && <span>{item.label}</span>}
              </NavLink>
            );
          })}
        </nav>

        {/* Collapse toggle (desktop) */}
        <div className="hidden px-3 pb-2 lg:block">
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className={clsx(
              "flex w-full items-center rounded-xl border border-transparent py-2 text-xs text-[#71819E] transition hover:border-border hover:bg-[#0D1B38] hover:text-[#A9B7D0]",
              collapsed ? "justify-center px-0" : "gap-2 px-3",
            )}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <>
                <PanelLeftClose className="h-4 w-4" />
                <span>Collapse</span>
              </>
            )}
          </button>
        </div>

        {/* User Footer */}
        <div className="border-t border-border/80 p-3">
          {collapsed ? (
            <div className="flex flex-col items-center gap-2">
              <div
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#22C55E]/40 bg-[#22C55E]/15 font-mono text-xs font-bold text-[#86EFAC]"
                title={`${user?.username ?? ""} (${user?.role ?? ""})`}
              >
                {getInitials(user?.username)}
              </div>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="rounded-lg border border-border bg-[#050B1C] p-2 text-[#A9B7D0] transition hover:border-[#EF4444]/40 hover:bg-[#EF4444]/15 hover:text-[#FCA5A5]"
                title="Logout"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2.5 rounded-xl border border-border bg-[#050B1C]/65 p-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#22C55E]/45 bg-[#22C55E]/15 font-mono text-xs font-bold text-[#86EFAC]">
                  {getInitials(user?.username)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-semibold text-white">
                    {user?.username ?? "—"}
                  </div>
                  <div className="mt-1">
                    {user && <RoleBadge role={user.role} />}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-[#050B1C]/65 px-3 py-2 text-xs font-medium text-[#A9B7D0] transition hover:border-[#EF4444]/40 hover:bg-[#EF4444]/12 hover:text-[#FCA5A5]"
              >
                <LogOut className="h-3.5 w-3.5" />
                Logout
              </button>
            </>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border/80 bg-[#08132B]/75 px-4 backdrop-blur-xl lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-xl border border-border bg-[#0D1B38] p-2 text-[#A9B7D0] hover:text-white lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>

            {/* Cluster badge pill */}
            <div className="hidden items-center gap-2.5 rounded-xl border border-border bg-[#050B1C]/75 px-3 py-1.5 text-xs sm:flex">
              <Server className="h-3.5 w-3.5 text-[#31C5FF]" />
              <span className="font-mono font-medium text-white">
                kind-clusterpilot
              </span>
              <span className="h-3.5 w-px bg-border" />
              <span className="inline-flex items-center gap-1.5">
                <span
                  className={clsx(
                    "h-2 w-2 rounded-full",
                    isHealthy
                      ? "bg-[#22C55E] shadow-[0_0_8px_#22C55E]"
                      : "bg-[#EF4444] shadow-[0_0_8px_#EF4444]",
                  )}
                />
                <span
                  className={clsx(
                    "text-[11px] font-semibold",
                    isHealthy ? "text-[#86EFAC]" : "text-[#FCA5A5]",
                  )}
                >
                  {isHealthy ? "Connected" : "Disconnected"}
                </span>
              </span>
            </div>

            {/* Namespace selector */}
            <div className="flex items-center gap-2">
              <select
                value={selectedNamespace}
                onChange={(e) => setSelectedNamespace(e.target.value)}
                aria-label="Select namespace"
                className="rounded-xl border border-border bg-[#050B1C]/80 px-3 py-1.5 font-mono text-xs font-medium text-white transition focus:border-[#31C5FF]/70 focus:outline-none focus:ring-2 focus:ring-[#237BFF]/25"
              >
                {namespaceOptions.map((ns) => (
                  <option key={ns} value={ns}>
                    {ns}
                  </option>
                ))}
              </select>
              {nsProtected && (
                <span
                  className="hidden items-center gap-1 rounded-full border border-[#F59E0B]/35 bg-[#F59E0B]/12 px-2.5 py-0.5 text-[10px] font-semibold text-[#FCD34D] md:inline-flex"
                  title="Writes and deletes are blocked in protected system namespaces"
                >
                  <Lock className="h-2.5 w-2.5" />
                  Protected
                </span>
              )}
            </div>
          </div>

          {/* Right status indicator */}
          <div className="flex items-center gap-2.5">
            <div
              className={clsx(
                "flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold",
                isHealthy
                  ? "border-[#22C55E]/35 bg-[#22C55E]/10 text-[#86EFAC]"
                  : "border-[#EF4444]/35 bg-[#EF4444]/10 text-[#FCA5A5]",
              )}
              title={
                isHealthy
                  ? "Backend API /healthz OK"
                  : "Backend API unreachable"
              }
            >
              <span
                className={clsx(
                  "h-2 w-2 rounded-full",
                  isHealthy ? "bg-[#22C55E]" : "bg-[#EF4444]",
                )}
              />
              <span className="hidden sm:inline">
                {isHealthy ? "API Healthy" : "API Offline"}
              </span>
            </div>
          </div>
        </header>

        {/* Scrollable view */}
        <main className="flex-1 overflow-y-auto px-4 py-5 lg:px-7 lg:py-6">
          {children}
        </main>
      </div>
    </div>
  );
}
