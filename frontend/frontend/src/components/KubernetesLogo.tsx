import clsx from "clsx";

export interface KubernetesLogoProps {
  size?: number;
  className?: string;
  glow?: boolean;
  /** "badge" shows the official blue heptagon; "wheel" shows just the white/blue helm wheel */
  variant?: "badge" | "wheel";
}

const SPOKE_ANGLES = [0, 51.4285, 102.857, 154.285, 205.714, 257.142, 308.571];

/**
 * Official-proportion 7-spoke heptagonal Kubernetes helm wheel mark.
 * Pure inline SVG — zero network fetch, crisp at every DPI.
 */
export function KubernetesLogo({
  size = 36,
  className,
  glow = false,
  variant = "badge",
}: KubernetesLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 128 128"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={clsx(
        "shrink-0 select-none",
        glow && "drop-shadow-[0_0_16px_rgba(50,108,229,0.75)]",
        className,
      )}
      aria-hidden="true"
    >
      {variant === "badge" && (
        <>
          <defs>
            <radialGradient id="cpK8sFill" cx="50%" cy="28%" r="72%">
              <stop offset="0%" stopColor="#3B8BFF" />
              <stop offset="55%" stopColor="#326CE5" />
              <stop offset="100%" stopColor="#1D4ED8" />
            </radialGradient>
          </defs>
          <path
            d="M64 5.5 113.5 29.2 125.5 82.5 91.2 124.5H36.8L2.5 82.5 14.5 29.2 64 5.5Z"
            fill="url(#cpK8sFill)"
            stroke="#93C5FD"
            strokeOpacity="0.38"
            strokeWidth="2"
          />
        </>
      )}

      {/* Outer helm rim */}
      <circle cx="64" cy="66" r="30.5" stroke="#FFFFFF" strokeWidth="6.4" />

      {/* 7 spokes extending slightly past rim like official helm */}
      <g stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round">
        {SPOKE_ANGLES.map((angle) => (
          <line
            key={angle}
            x1="64"
            y1="23.5"
            x2="64"
            y2="56.5"
            transform={`rotate(${angle} 64 66)`}
          />
        ))}
      </g>

      {/* Center hub */}
      <circle cx="64" cy="66" r="10.2" fill="#FFFFFF" />
      <circle
        cx="64"
        cy="66"
        r="4.2"
        fill={variant === "badge" ? "#326CE5" : "#050B1C"}
      />
    </svg>
  );
}

export interface ClusterPilotBrandProps {
  size?: "sm" | "md" | "lg";
  subtitle?: string;
  stacked?: boolean;
  className?: string;
}

export function ClusterPilotBrand({
  size = "md",
  subtitle,
  stacked = false,
  className,
}: ClusterPilotBrandProps) {
  const logoPx = size === "lg" ? 68 : size === "sm" ? 30 : 38;
  const textClass =
    size === "lg"
      ? "text-3xl font-extrabold tracking-tight"
      : size === "sm"
        ? "text-[15px] font-bold tracking-tight"
        : "text-lg font-bold tracking-tight";

  return (
    <div
      className={clsx(
        "flex items-center",
        stacked ? "flex-col gap-3 text-center" : "gap-2.5",
        className,
      )}
    >
      <KubernetesLogo size={logoPx} glow />
      <div className="min-w-0">
        <div className={clsx(textClass, "text-white leading-none")}>
          Cluster<span className="text-[#31C5FF]">Pilot</span>
        </div>
        {subtitle && (
          <p
            className={clsx(
              "text-[#A9B7D0]",
              size === "lg" ? "mt-2 text-sm" : "mt-0.5 text-[10px] font-medium tracking-wide",
            )}
          >
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
}
