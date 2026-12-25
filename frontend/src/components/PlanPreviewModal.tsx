import { useEffect } from "react";
import { X, ShieldCheck } from "lucide-react";
import type { PlanOut } from "@/api/types";
import { PlanCard } from "./PlanCard";

export interface PlanPreviewModalProps {
  plan: PlanOut | null;
  onClose: () => void;
  onPlanUpdated?: (updated: PlanOut) => void;
}

export function PlanPreviewModal({
  plan,
  onClose,
  onPlanUpdated,
}: PlanPreviewModalProps) {
  useEffect(() => {
    if (!plan) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [plan, onClose]);

  if (!plan) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#020617]/75 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label={`Plan #${plan.id} preview`}
    >
      <div className="animate-modal relative w-full max-w-xl overflow-hidden rounded-2xl border border-[#3898FF]/35 bg-[#09152F]/95 shadow-[0_24px_80px_-16px_rgba(2,8,23,0.95),0_0_40px_-12px_rgba(35,123,255,0.45)]">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#31C5FF]/35 bg-[#237BFF]/15 text-[#31C5FF]">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">Plan Preview</h2>
              <p className="text-xs text-[#A9B7D0]">
                You are about to execute a validated Kubernetes plan.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#A9B7D0] transition hover:bg-white/10 hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[80vh] overflow-y-auto p-5">
          <PlanCard plan={plan} onUpdated={onPlanUpdated} onClose={onClose} />
        </div>
      </div>
    </div>
  );
}
