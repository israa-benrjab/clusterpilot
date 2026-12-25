import clsx from "clsx";

export function AmbientWaves({ className }: { className?: string }) {
  return (
    <div
      className={clsx("pointer-events-none fixed inset-0 overflow-hidden", className)}
      aria-hidden="true"
    >
      {/* Top-right luminous flowing ribbon curves */}
      <svg
        className="absolute -right-24 -top-16 h-[460px] w-[820px] opacity-55"
        viewBox="0 0 820 460"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="cpWave1" x1="120" y1="0" x2="820" y2="320">
            <stop offset="0%" stopColor="#31C5FF" stopOpacity="0" />
            <stop offset="45%" stopColor="#237BFF" stopOpacity="0.45" />
            <stop offset="78%" stopColor="#8B5CF6" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#326CE5" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="cpWave2" x1="160" y1="60" x2="820" y2="380">
            <stop offset="0%" stopColor="#326CE5" stopOpacity="0" />
            <stop offset="50%" stopColor="#31C5FF" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M60 220 C220 260, 340 90, 520 120 C650 142, 720 40, 820 10"
          stroke="url(#cpWave1)"
          strokeWidth="2.5"
        />
        <path
          d="M110 265 C270 305, 380 130, 560 165 C680 188, 740 85, 830 55"
          stroke="url(#cpWave2)"
          strokeWidth="1.5"
        />
        <path
          d="M160 170 C300 220, 420 50, 610 85 C710 104, 770 25, 840 0"
          stroke="url(#cpWave1)"
          strokeWidth="1"
          strokeOpacity="0.65"
        />
        <ellipse cx="640" cy="110" rx="220" ry="120" fill="#237BFF" fillOpacity="0.08" />
        <ellipse cx="740" cy="200" rx="160" ry="90" fill="#8B5CF6" fillOpacity="0.07" />
      </svg>

      {/* Bottom-left soft violet-blue aura */}
      <div
        className="absolute -bottom-32 -left-24 h-80 w-80 rounded-full opacity-25 blur-3xl"
        style={{ background: "radial-gradient(circle, #326CE5 0%, transparent 70%)" }}
      />
    </div>
  );
}
