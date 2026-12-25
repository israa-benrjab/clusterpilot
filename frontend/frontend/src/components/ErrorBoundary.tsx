import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, RefreshCw, LogIn } from "lucide-react";
import { setAccessToken } from "@/api/client";
import { KubernetesLogo } from "./KubernetesLogo";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
    error: null,
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("[ClusterPilot ErrorBoundary]", error, info.componentStack);
  }

  handleReload = (): void => {
    window.location.reload();
  };

  handleResetToLogin = (): void => {
    setAccessToken(null);
    window.location.assign("/login");
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#050B1C] p-6 text-[#F8FAFC]">
        <div className="cp-glass w-full max-w-lg rounded-3xl p-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#EF4444]/40 bg-[#EF4444]/15 text-[#EF4444]">
            <AlertTriangle className="h-7 w-7" />
          </div>
          <div className="mb-2 flex items-center justify-center gap-2">
            <KubernetesLogo size={22} />
            <span className="text-sm font-bold tracking-tight text-white">
              Cluster<span className="text-[#31C5FF]">Pilot</span>
            </span>
          </div>
          <h1 className="text-xl font-bold text-white">
            Something went wrong rendering this view
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[#A9B7D0]">
            A runtime error occurred instead of showing a blank screen. Try
            reloading, or sign in again if your session state is stale.
          </p>

          {this.state.error && (
            <pre className="mt-4 max-h-40 overflow-auto rounded-xl border border-border bg-[#040814] p-3 text-left font-mono text-[11px] text-[#FCA5A5]">
              {this.state.error.message || String(this.state.error)}
            </pre>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={this.handleReload}
              className="btn-primary"
            >
              <RefreshCw className="h-4 w-4" />
              Reload Page
            </button>
            <button
              type="button"
              onClick={this.handleResetToLogin}
              className="btn-secondary"
            >
              <LogIn className="h-4 w-4" />
              Sign In Again
            </button>
          </div>
        </div>
      </div>
    );
  }
}
