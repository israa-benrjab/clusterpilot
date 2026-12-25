import { useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  User,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { KubernetesLogo } from "@/components/KubernetesLogo";

function LoginHeroIllustration() {
  return (
    <div className="relative mx-auto mt-6 h-[290px] w-full max-w-[420px] select-none">
      {/* Ambient core glow */}
      <div className="animate-pulse-glow pointer-events-none absolute left-1/2 top-1/2 h-56 w-56 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#237BFF]/30 blur-3xl" />

      <svg
        viewBox="0 0 420 290"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="cpPlatTop" x1="110" y1="150" x2="310" y2="230">
            <stop offset="0%" stopColor="#31C5FF" stopOpacity="0.85" />
            <stop offset="50%" stopColor="#237BFF" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0.75" />
          </linearGradient>
          <linearGradient id="cpPlatMid" x1="110" y1="180" x2="310" y2="255">
            <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#0F172A" stopOpacity="0.9" />
          </linearGradient>
          <linearGradient id="cpOrbitLine" x1="0" y1="0" x2="420" y2="290">
            <stop offset="0%" stopColor="#31C5FF" stopOpacity="0.55" />
            <stop offset="50%" stopColor="#237BFF" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#A855F7" stopOpacity="0.5" />
          </linearGradient>
          <linearGradient id="cpCubeTop" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#60A5FA" />
            <stop offset="100%" stopColor="#31C5FF" />
          </linearGradient>
          <linearGradient id="cpCubeLeft" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2563EB" />
            <stop offset="100%" stopColor="#1E3A8A" />
          </linearGradient>
          <linearGradient id="cpCubeRight" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#1D4ED8" />
          </linearGradient>
        </defs>

        {/* Orbital rings inspired by KubeStellar constellation */}
        <g transform="translate(210 145)">
          <ellipse
            rx="168"
            ry="82"
            stroke="url(#cpOrbitLine)"
            strokeWidth="1.2"
            transform="rotate(-14)"
          />
          <ellipse
            rx="145"
            ry="110"
            stroke="#31C5FF"
            strokeOpacity="0.18"
            strokeWidth="1"
            strokeDasharray="4 6"
            transform="rotate(24)"
          />
          <circle
            r="112"
            stroke="#8B5CF6"
            strokeOpacity="0.16"
            strokeWidth="1"
          />
        </g>

        {/* Rotating orbiting satellite dots */}
        <g style={{ transformOrigin: "210px 145px" }} className="animate-orbit">
          <circle cx="322" cy="145" r="4" fill="#31C5FF" />
          <circle cx="322" cy="145" r="9" fill="#31C5FF" fillOpacity="0.2" />
          <circle cx="98" cy="145" r="3.5" fill="#A855F7" />
        </g>
        <g style={{ transformOrigin: "210px 145px" }} className="animate-orbit-rev">
          <circle cx="210" cy="40" r="3" fill="#22C55E" />
          <circle cx="210" cy="250" r="3" fill="#60A5FA" />
        </g>

        {/* Subtle glowing starfield nodes */}
        <circle cx="62" cy="64" r="1.5" fill="#93C5FD" opacity="0.6" />
        <circle cx="356" cy="58" r="1.8" fill="#C4B5FD" opacity="0.65" />
        <circle cx="378" cy="212" r="1.4" fill="#31C5FF" opacity="0.55" />
        <circle cx="52" cy="218" r="1.5" fill="#60A5FA" opacity="0.5" />

        {/* Layered 3D Isometric Kubernetes Platform */}
        <g className="animate-float-slow">
          {/* Bottom platform */}
          <path
            d="M210 250 L306 202 L210 156 L114 202 Z"
            fill="#0A1A3F"
            stroke="#237BFF"
            strokeOpacity="0.55"
            strokeWidth="1.5"
          />
          {/* Middle platform */}
          <path
            d="M210 228 L296 184 L210 142 L124 184 Z"
            fill="url(#cpPlatMid)"
            stroke="#31C5FF"
            strokeOpacity="0.6"
            strokeWidth="1.4"
          />
          {/* Top glowing platform */}
          <path
            d="M210 202 L280 166 L210 132 L140 166 Z"
            fill="url(#cpPlatTop)"
            fillOpacity="0.32"
            stroke="#7DD3FC"
            strokeWidth="1.6"
          />
          {/* Inner glowing hexagon core */}
          <path
            d="M210 184 L244 166 L210 148 L176 166 Z"
            fill="#326CE5"
            fillOpacity="0.45"
            stroke="#31C5FF"
            strokeWidth="1.5"
          />
        </g>

        {/* Floating Kubernetes wheel emblem rising from platform */}
        <g transform="translate(184 96)" className="animate-float-alt">
          <circle cx="26" cy="26" r="26" fill="#237BFF" fillOpacity="0.18" />
        </g>
        <foreignObject x="184" y="96" width="52" height="52" className="animate-float-alt">
          <div className="flex h-full w-full items-center justify-center">
            <KubernetesLogo size={46} glow />
          </div>
        </foreignObject>

        {/* Floating Isometric Cube Left */}
        <g transform="translate(86 112)" className="animate-float-alt">
          <polygon points="18,0 36,10 18,20 0,10" fill="url(#cpCubeTop)" opacity="0.85" />
          <polygon points="0,10 18,20 18,40 0,30" fill="url(#cpCubeLeft)" opacity="0.9" />
          <polygon points="36,10 18,20 18,40 36,30" fill="url(#cpCubeRight)" opacity="0.85" />
        </g>

        {/* Floating Isometric Cube Right */}
        <g transform="translate(302 96)" className="animate-float-slow">
          <polygon points="15,0 30,8.5 15,17 0,8.5" fill="url(#cpCubeTop)" opacity="0.85" />
          <polygon points="0,8.5 15,17 15,34 0,25.5" fill="url(#cpCubeLeft)" opacity="0.9" />
          <polygon points="30,8.5 15,17 15,34 30,25.5" fill="#8B5CF6" opacity="0.7" />
        </g>

        {/* Tiny floating node cube top-right */}
        <g transform="translate(278 66)" className="animate-float-alt">
          <polygon points="9,0 18,5 9,10 0,5" fill="#31C5FF" opacity="0.8" />
          <polygon points="0,5 9,10 9,20 0,15" fill="#1D4ED8" opacity="0.85" />
          <polygon points="18,5 9,10 9,20 18,15" fill="#60A5FA" opacity="0.75" />
        </g>
      </svg>
    </div>
  );
}

export function LoginPage() {
  const { isAuthenticated, isLoading, login } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorKey, setErrorKey] = useState(0);

  if (!isLoading && isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError("Please enter both username and password.");
      setErrorKey((k) => k + 1);
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await login(username.trim(), password);
      navigate("/", { replace: true });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Invalid credentials. Please try again.",
      );
      setErrorKey((k) => k + 1);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen w-full overflow-hidden bg-[#050B1C] text-[#F8FAFC]">
      {/* Background gradients */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "radial-gradient(ellipse 55% 65% at 22% 45%, rgba(35, 123, 255, 0.24), transparent 65%), radial-gradient(ellipse 45% 50% at 85% 20%, rgba(139, 92, 246, 0.16), transparent 60%)",
        }}
      />
      <div className="pointer-events-none absolute inset-0 cp-grid-bg opacity-30" />

      <div className="relative z-10 grid w-full grid-cols-1 lg:grid-cols-12">
        {/* LEFT PANEL — Hero Brand & Orbital 3D-inspired Kubernetes Illustration */}
        <section className="relative hidden flex-col justify-between overflow-hidden border-r border-border/60 p-10 lg:col-span-6 lg:flex xl:col-span-7 xl:p-14">
          <div className="animate-fade-up flex items-center gap-3">
            <KubernetesLogo size={42} glow />
            <div>
              <span className="text-xl font-extrabold tracking-tight text-white">
                Cluster<span className="text-[#31C5FF]">Pilot</span>
              </span>
              <span className="block text-[11px] font-medium text-[#71819E]">
                Enterprise Kubernetes Control Plane
              </span>
            </div>
          </div>

          <div className="my-auto flex flex-col items-center text-center">
            <div className="animate-fade-up stagger-1 flex flex-col items-center">
              <KubernetesLogo size={78} glow className="mb-4" />
              <h1 className="text-4xl font-extrabold tracking-tight text-white xl:text-5xl">
                Cluster<span className="text-[#31C5FF]">Pilot</span>
              </h1>
              <p className="mt-2.5 text-base font-medium text-[#E2E8F0]">
                AI-Powered Kubernetes Management Platform
              </p>
              <p className="mt-1.5 text-xs font-medium tracking-[0.18em] uppercase text-[#7DD3FC]">
                Explore · Manage · Optimize
              </p>
            </div>

            <LoginHeroIllustration />
          </div>

          <div className="flex items-center justify-between text-[11px] text-[#71819E]">
            <span>RBAC-Enforced · Dry-Run Plans · Full Audit Undo</span>
            <span className="font-mono">kind-clusterpilot</span>
          </div>
        </section>

        {/* RIGHT PANEL — Authentication Card */}
        <section className="flex flex-col items-center justify-center px-5 py-10 sm:px-8 lg:col-span-6 xl:col-span-5">
          {/* Mobile brand header */}
          <div className="mb-8 flex flex-col items-center text-center lg:hidden">
            <KubernetesLogo size={54} glow className="mb-3" />
            <h1 className="text-2xl font-extrabold tracking-tight text-white">
              Cluster<span className="text-[#31C5FF]">Pilot</span>
            </h1>
            <p className="mt-1 text-xs text-[#A9B7D0]">
              AI-Powered Kubernetes Management Platform
            </p>
          </div>

          <div className="animate-fade-up cp-glass w-full max-w-[430px] rounded-3xl p-7 sm:p-9 shadow-[0_24px_80px_-20px_rgba(2,8,23,0.95)]">
            <div className="mb-7 text-center">
              <div className="mx-auto mb-3.5 hidden h-12 w-12 items-center justify-center rounded-2xl border border-[#31C5FF]/35 bg-gradient-to-br from-[#237BFF]/30 to-[#326CE5]/15 shadow-cp-glow-sm lg:flex">
                <KubernetesLogo size={30} variant="wheel" />
              </div>
              <h2 className="text-2xl font-bold tracking-tight text-white">
                Welcome Back
              </h2>
              <p className="mt-1.5 text-xs text-[#A9B7D0]">
                Sign in to your ClusterPilot account
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="login-username"
                  className="mb-1.5 block text-xs font-medium text-[#A9B7D0]"
                >
                  Username
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71819E]" />
                  <input
                    id="login-username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="admin"
                    autoComplete="username"
                    autoFocus
                    className="input-field pl-10"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="mb-1.5 block text-xs font-medium text-[#A9B7D0]"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71819E]" />
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    className="input-field pl-10 pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#71819E] transition hover:bg-white/10 hover:text-white"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  key={errorKey}
                  className="animate-shake flex items-start gap-2 rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/12 px-3.5 py-2.5 text-xs text-[#FCA5A5]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="btn-primary mt-1 w-full py-3 text-sm"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Signing in...
                  </>
                ) : (
                  <>
                    Sign In
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            {/* Divider */}
            <div className="my-5 flex items-center gap-3 text-[11px] text-[#71819E]">
              <div className="h-px flex-1 bg-border" />
              <span>or</span>
              <div className="h-px flex-1 bg-border" />
            </div>

            {/* Demo Credentials */}
            <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-[#050B1C]/75 px-4 py-3 text-xs">
              <div className="flex items-center gap-2.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#22C55E] shadow-[0_0_8px_#22C55E]" />
                <div>
                  <div className="text-[11px] font-medium text-[#A9B7D0]">
                    Demo Credentials
                  </div>
                  <div className="font-mono text-xs font-semibold text-white">
                    admin / admin
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setUsername("admin");
                  setPassword("admin");
                  setError(null);
                }}
                className="rounded-lg border border-[#31C5FF]/35 bg-[#237BFF]/15 px-3 py-1.5 text-[11px] font-semibold text-[#7DD3FC] transition hover:bg-[#237BFF]/30 hover:text-white"
              >
                Fill
              </button>
            </div>

            <p className="mt-6 text-center text-[11px] text-[#71819E]">
              Secure · Reliable · Cloud-Native
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
