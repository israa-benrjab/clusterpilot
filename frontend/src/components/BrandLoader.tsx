import { KubernetesLogo } from "./KubernetesLogo";

export interface BrandLoaderProps {
  message?: string;
}

export function BrandLoader({
  message = "Connecting to your cluster...",
}: BrandLoaderProps) {
  return (
    <div className="relative flex h-screen flex-col items-center justify-center overflow-hidden bg-[#050B1C] text-[#F8FAFC]">
      {/* Ambient radial glow */}
      <div className="animate-pulse-glow pointer-events-none absolute h-72 w-72 rounded-full bg-[#237BFF]/25 blur-3xl" />
      <div className="pointer-events-none absolute inset-0 cp-grid-bg opacity-40" />

      <div className="relative flex flex-col items-center">
        {/* Thin circular progress ring around Kubernetes logo */}
        <div className="relative flex h-28 w-28 items-center justify-center">
          <svg
            className="animate-orbit absolute inset-0 h-full w-full"
            viewBox="0 0 112 112"
            fill="none"
          >
            <circle
              cx="56"
              cy="56"
              r="50"
              stroke="rgba(56, 152, 255, 0.16)"
              strokeWidth="2.5"
            />
            <path
              d="M56 6a50 50 0 0 1 43.3 25"
              stroke="url(#cpLoaderGrad)"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <defs>
              <linearGradient id="cpLoaderGrad" x1="56" y1="6" x2="100" y2="32">
                <stop offset="0%" stopColor="#31C5FF" />
                <stop offset="100%" stopColor="#326CE5" />
              </linearGradient>
            </defs>
          </svg>
          <KubernetesLogo size={58} glow />
        </div>

        <h1 className="animate-fade-up mt-6 text-2xl font-bold tracking-tight text-white">
          Cluster<span className="text-[#31C5FF]">Pilot</span>
        </h1>
        <p className="animate-fade-up stagger-2 mt-2 text-xs font-medium text-[#A9B7D0]">
          {message}
        </p>
      </div>
    </div>
  );
}
