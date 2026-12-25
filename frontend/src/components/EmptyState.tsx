import type { ReactNode } from "react";
import { KubernetesLogo } from "./KubernetesLogo";

export interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
}

export function EmptyState({
  title,
  description,
  icon,
  action,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#3898FF]/25 bg-[#08132B]/45 px-6 py-14 text-center">
      <div className="relative mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-border bg-[#0D1B38]/90 text-[#31C5FF] shadow-cp-glow-sm">
        {icon ?? <KubernetesLogo size={34} variant="wheel" className="opacity-70" />}
      </div>
      <h3 className="text-sm font-semibold text-white">{title}</h3>
      {description && (
        <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#A9B7D0]">
          {description}
        </p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
