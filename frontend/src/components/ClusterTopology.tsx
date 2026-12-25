import type { K8sObject } from "@/api/types";
import { deriveResourceStatus, isPodUnhealthy } from "@/utils/k8s";
import { KubernetesLogo } from "./KubernetesLogo";

export interface ClusterTopologyProps {
  namespace: string;
  nodes: K8sObject[];
  deployments: K8sObject[];
  pods: K8sObject[];
}

/**
 * Data-driven SVG cluster topology built ONLY from discovered API resources.
 * Never fabricates nodes, deployments, or pods.
 */
export function ClusterTopology({
  namespace,
  nodes,
  deployments,
  pods,
}: ClusterTopologyProps) {
  const visibleNodes = nodes.slice(0, 3);
  const visibleDeps = deployments.slice(0, 4);
  const visiblePods = pods.slice(0, 6);

  const w = 620;
  const h = 230;
  const cpX = 76;
  const cpY = h / 2;

  const colNodesX = 220;
  const colDepsX = 385;
  const colPodsX = 540;

  const spreadY = (count: number, idx: number, padY = 44) => {
    if (count <= 1) return h / 2;
    const usable = h - padY * 2;
    return padY + (idx / (count - 1)) * usable;
  };

  return (
    <div className="relative overflow-hidden rounded-xl border border-border bg-[#060E24]/80 cp-grid-bg">
      <div className="flex items-center justify-between border-b border-border/60 px-3.5 py-2 text-[11px] text-[#71819E]">
        <span>
          Live Topology ·{" "}
          <span className="font-mono text-[#A9B7D0]">{namespace}</span>
        </span>
        <span className="font-mono">
          {nodes.length}N · {deployments.length}D · {pods.length}P
        </span>
      </div>

      <div className="overflow-x-auto p-2">
        <svg
          viewBox={`0 0 ${w} ${h}`}
          className="h-[220px] w-full min-w-[520px]"
          role="img"
          aria-label="Cluster topology visualization"
        >
          <defs>
            <radialGradient id="cpTopoGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#326CE5" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#326CE5" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Column headers */}
          <text x={cpX} y={18} textAnchor="middle" fill="#71819E" fontSize="10" fontWeight="600">
            CONTROL PLANE
          </text>
          <text x={colNodesX} y={18} textAnchor="middle" fill="#71819E" fontSize="10" fontWeight="600">
            NODES ({nodes.length})
          </text>
          <text x={colDepsX} y={18} textAnchor="middle" fill="#71819E" fontSize="10" fontWeight="600">
            DEPLOYMENTS ({deployments.length})
          </text>
          <text x={colPodsX} y={18} textAnchor="middle" fill="#71819E" fontSize="10" fontWeight="600">
            PODS ({pods.length})
          </text>

          {/* Links: Control Plane -> Nodes */}
          {visibleNodes.map((n, i) => {
            const ny = spreadY(visibleNodes.length, i, 56);
            return (
              <path
                key={`l-cp-${n.metadata?.name ?? i}`}
                d={`M${cpX + 26},${cpY} C${(cpX + colNodesX) / 2},${cpY} ${(cpX + colNodesX) / 2},${ny} ${colNodesX - 36},${ny}`}
                stroke="#31C5FF"
                strokeOpacity="0.45"
                strokeWidth="1.5"
                fill="none"
                className="animate-dash-flow"
              />
            );
          })}

          {/* Links: Nodes -> Deployments (or Pods if no deployments) */}
          {visibleNodes.length > 0 &&
            (visibleDeps.length > 0
              ? visibleDeps.map((d, di) => {
                  const dy = spreadY(visibleDeps.length, di, 48);
                  const ni = di % visibleNodes.length;
                  const ny = spreadY(visibleNodes.length, ni, 56);
                  return (
                    <path
                      key={`l-nd-${d.metadata?.name ?? di}`}
                      d={`M${colNodesX + 36},${ny} C${(colNodesX + colDepsX) / 2},${ny} ${(colNodesX + colDepsX) / 2},${dy} ${colDepsX - 42},${dy}`}
                      stroke="#237BFF"
                      strokeOpacity="0.38"
                      strokeWidth="1.4"
                      fill="none"
                      className="animate-dash-flow"
                    />
                  );
                })
              : visiblePods.map((p, pi) => {
                  const py = spreadY(visiblePods.length, pi, 38);
                  const ny = spreadY(visibleNodes.length, 0, 56);
                  return (
                    <path
                      key={`l-np-${p.metadata?.name ?? pi}`}
                      d={`M${colNodesX + 36},${ny} C${(colNodesX + colPodsX) / 2},${ny} ${(colNodesX + colPodsX) / 2},${py} ${colPodsX - 48},${py}`}
                      stroke="#237BFF"
                      strokeOpacity="0.35"
                      strokeWidth="1.2"
                      fill="none"
                    />
                  );
                }))}

          {/* Links: Deployments -> Pods */}
          {visibleDeps.length > 0 &&
            visiblePods.map((p, pi) => {
              const py = spreadY(visiblePods.length, pi, 38);
              const podName = p.metadata?.name ?? "";
              const matchedIdx = visibleDeps.findIndex((d) =>
                podName.startsWith(`${d.metadata?.name ?? ""}—`) ||
                (d.metadata?.name && podName.includes(d.metadata.name)),
              );
              const di = matchedIdx >= 0 ? matchedIdx : pi % visibleDeps.length;
              const dy = spreadY(visibleDeps.length, di, 48);
              const bad = isPodUnhealthy(p);
              return (
                <path
                  key={`l-dp-${podName || pi}`}
                  d={`M${colDepsX + 42},${dy} C${(colDepsX + colPodsX) / 2},${dy} ${(colDepsX + colPodsX) / 2},${py} ${colPodsX - 48},${py}`}
                  stroke={bad ? "#EF4444" : "#22C55E"}
                  strokeOpacity={bad ? "0.55" : "0.35"}
                  strokeWidth="1.3"
                  fill="none"
                />
              );
            })}

          {/* Control Plane node */}
          <circle cx={cpX} cy={cpY} r="44" fill="url(#cpTopoGlow)" />
          <foreignObject x={cpX - 24} y={cpY - 24} width="48" height="48">
            <div className="flex h-full w-full items-center justify-center">
              <KubernetesLogo size={42} glow />
            </div>
          </foreignObject>
          <text
            x={cpX}
            y={cpY + 38}
            textAnchor="middle"
            fill="#F8FAFC"
            fontSize="10"
            fontFamily="JetBrains Mono, monospace"
          >
            API Server
          </text>

          {/* Nodes */}
          {visibleNodes.map((n, i) => {
            const ny = spreadY(visibleNodes.length, i, 56);
            const name = n.metadata?.name ?? `node-${i + 1}`;
            const status = deriveResourceStatus("nodes", n).label;
            const ok = status === "Ready";
            return (
              <g key={n.metadata?.uid ?? name}>
                <rect
                  x={colNodesX - 38}
                  y={ny - 18}
                  width="76"
                  height="36"
                  rx="8"
                  fill="#0D1B38"
                  stroke={ok ? "rgba(34,197,94,0.5)" : "rgba(239,68,68,0.5)"}
                  strokeWidth="1.2"
                />
                <circle
                  cx={colNodesX - 26}
                  cy={ny}
                  r="3.5"
                  fill={ok ? "#22C55E" : "#EF4444"}
                />
                <text
                  x={colNodesX - 18}
                  y={ny + 3.5}
                  fill="#F8FAFC"
                  fontSize="9.5"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {name.length > 9 ? `${name.slice(0, 8)}…` : name}
                </text>
              </g>
            );
          })}

          {/* Deployments */}
          {visibleDeps.map((d, i) => {
            const dy = spreadY(visibleDeps.length, i, 48);
            const name = d.metadata?.name ?? `deploy-${i + 1}`;
            const derived = deriveResourceStatus("deployments", d);
            return (
              <g key={d.metadata?.uid ?? name}>
                <rect
                  x={colDepsX - 44}
                  y={dy - 17}
                  width="88"
                  height="34"
                  rx="8"
                  fill="#0D1B38"
                  stroke={
                    derived.warning
                      ? "rgba(245,158,11,0.55)"
                      : "rgba(139,92,246,0.5)"
                  }
                  strokeWidth="1.2"
                />
                <text
                  x={colDepsX}
                  y={dy - 2}
                  textAnchor="middle"
                  fill="#F8FAFC"
                  fontSize="9.5"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {name.length > 12 ? `${name.slice(0, 11)}…` : name}
                </text>
                <text
                  x={colDepsX}
                  y={dy + 10}
                  textAnchor="middle"
                  fill="#A9B7D0"
                  fontSize="8.5"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {derived.label.replace("Ready ", "")} ready
                </text>
              </g>
            );
          })}

          {/* Pods */}
          {visiblePods.map((p, i) => {
            const py = spreadY(visiblePods.length, i, 38);
            const name = p.metadata?.name ?? `pod-${i + 1}`;
            const bad = isPodUnhealthy(p);
            return (
              <g key={p.metadata?.uid ?? name}>
                <rect
                  x={colPodsX - 50}
                  y={py - 12}
                  width="100"
                  height="24"
                  rx="6"
                  fill="#0D1B38"
                  stroke={
                    bad ? "rgba(239,68,68,0.55)" : "rgba(34,197,94,0.45)"
                  }
                  strokeWidth="1.1"
                />
                <circle
                  cx={colPodsX - 40}
                  cy={py}
                  r="3"
                  fill={bad ? "#EF4444" : "#22C55E"}
                />
                <text
                  x={colPodsX - 32}
                  y={py + 3}
                  fill="#E2E8F0"
                  fontSize="9"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {name.length > 13 ? `${name.slice(0, 12)}…` : name}
                </text>
              </g>
            );
          })}

          {visibleNodes.length === 0 &&
            visibleDeps.length === 0 &&
            visiblePods.length === 0 && (
              <text
                x={w / 2 + 40}
                y={h / 2}
                textAnchor="middle"
                fill="#71819E"
                fontSize="11"
              >
                No discovered resources in this namespace
              </text>
            )}
        </svg>
      </div>
    </div>
  );
}
