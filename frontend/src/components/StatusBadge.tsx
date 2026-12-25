import clsx from "clsx";

export interface StatusBadgeProps {
  status: string;
  warning?: boolean;
  className?: string;
}

const POSITIVE_STATUSES = new Set([
  "running",
  "ready",
  "active",
  "bound",
  "ok",
  "success",
  "executed",
  "normal",
  "succeeded",
  "login",
]);

const WARNING_STATUSES = new Set([
  "pending",
  "containercreating",
  "terminating",
  "write",
  "warning",
  "init",
  "podinitializing",
  "cancelled",
  "expired",
  "apply",
  "patch",
]);

const DANGER_STATUSES = new Set([
  "crashloopbackoff",
  "imagepullbackoff",
  "errimagepull",
  "createcontainerconfigerror",
  "invalidimagename",
  "runcontainererror",
  "error",
  "failed",
  "notready",
  "destructive",
  "oomkilled",
  "delete",
]);

export function StatusBadge({ status, warning, className }: StatusBadgeProps) {
  const safeStatus = typeof status === "string" && status.length > 0 ? status : "Unknown";
  const normalized = safeStatus.toLowerCase();

  let tone = "border-slate-600/40 bg-slate-800/60 text-[#A9B7D0]";
  let dot = "bg-slate-400";

  if (warning) {
    tone = "border-[#F59E0B]/35 bg-[#F59E0B]/12 text-[#FCD34D]";
    dot = "bg-[#F59E0B]";
  } else if (DANGER_STATUSES.has(normalized)) {
    tone = "border-[#EF4444]/35 bg-[#EF4444]/12 text-[#FCA5A5]";
    dot = "bg-[#EF4444]";
  } else if (WARNING_STATUSES.has(normalized)) {
    tone = "border-[#F59E0B]/35 bg-[#F59E0B]/12 text-[#FCD34D]";
    dot = "bg-[#F59E0B]";
  } else if (POSITIVE_STATUSES.has(normalized)) {
    tone = "border-[#22C55E]/35 bg-[#22C55E]/12 text-[#86EFAC]";
    dot = "bg-[#22C55E]";
  } else if (normalized === "read" || normalized === "get") {
    tone = "border-[#38BDF8]/35 bg-[#38BDF8]/12 text-[#7DD3FC]";
    dot = "bg-[#38BDF8]";
  } else if (normalized === "post" || normalized === "put") {
    tone = "border-[#8B5CF6]/40 bg-[#8B5CF6]/15 text-[#C4B5FD]";
    dot = "bg-[#A855F7]";
  }

  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide",
        tone,
        className,
      )}
    >
      <span className={clsx("h-1.5 w-1.5 rounded-full", dot)} />
      {safeStatus}
    </span>
  );
}

export function RoleBadge({ role }: { role: string }) {
  const safeRole = typeof role === "string" && role.length > 0 ? role : "viewer";
  const r = safeRole.toLowerCase();
  const tone =
    r === "admin"
      ? "border-[#31C5FF]/40 bg-[#237BFF]/20 text-[#7DD3FC]"
      : r === "operator"
        ? "border-[#A855F7]/40 bg-[#8B5CF6]/20 text-[#DDD6FE]"
        : r === "developer"
          ? "border-[#22C55E]/40 bg-[#22C55E]/15 text-[#86EFAC]"
          : "border-slate-500/40 bg-slate-800/70 text-[#A9B7D0]";

  return (
    <span
      className={clsx(
        "inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider",
        tone,
      )}
    >
      {safeRole}
    </span>
  );
}
