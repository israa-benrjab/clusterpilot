import { useQuery } from "@tanstack/react-query";
import { AlertCircle, RefreshCw, Activity } from "lucide-react";
import { getResourceEvents } from "@/api/resources";
import { formatAge } from "@/utils/k8s";
import { StatusBadge } from "./StatusBadge";

export interface EventsListProps {
  kind: string;
  namespace: string;
  name: string;
}

export function EventsList({ kind, namespace, name }: EventsListProps) {
  const { data: events = [], isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ["resource-events", kind, namespace, name],
    queryFn: () => getResourceEvents(kind, namespace || "default", name),
  });

  if (isLoading) {
    return (
      <div className="space-y-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className="cp-skeleton h-12 rounded-xl" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-start gap-2.5 rounded-xl border border-[#EF4444]/35 bg-[#EF4444]/10 p-3.5 text-xs text-[#FCA5A5]">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]" />
        <span>
          {error instanceof Error ? error.message : "Failed to load events"}
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs text-[#A9B7D0]">
          <span className="font-mono font-semibold text-white">{events.length}</span>{" "}
          event{events.length === 1 ? "" : "s"} recorded
        </p>
        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isFetching}
          className="btn-ghost border border-border bg-[#08132B]"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isFetching ? "animate-spin text-[#31C5FF]" : ""}`}
          />
          Refresh
        </button>
      </div>

      {events.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border py-12 text-center text-xs text-[#71819E]">
          <Activity className="mb-2 h-5 w-5 text-[#31C5FF]/70" />
          No events found for this object.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-[#08132B]/75">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-[#0D1B38]/80 text-[10px] uppercase tracking-wider text-[#71819E]">
              <tr>
                <th className="px-3 py-2.5 font-semibold">Type</th>
                <th className="px-3 py-2.5 font-semibold">Reason</th>
                <th className="px-3 py-2.5 font-semibold">Message</th>
                <th className="px-3 py-2.5 text-right font-semibold">Count</th>
                <th className="px-3 py-2.5 text-right font-semibold">Age</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {events.map((ev, idx) => {
                const ageTs =
                  ev.lastTimestamp ??
                  ev.eventTime ??
                  ev.firstTimestamp ??
                  ev.metadata?.creationTimestamp;
                return (
                  <tr
                    key={ev.metadata?.uid ?? `${ev.reason}-${idx}`}
                    className="transition hover:bg-[#237BFF]/5"
                  >
                    <td className="px-3 py-2.5 align-top">
                      <StatusBadge status={ev.type ?? "Normal"} />
                    </td>
                    <td className="px-3 py-2.5 align-top font-mono font-semibold text-white">
                      {ev.reason ?? "—"}
                    </td>
                    <td className="px-3 py-2.5 align-top text-[#DCE7F7]">
                      {ev.message ?? "—"}
                    </td>
                    <td className="px-3 py-2.5 align-top text-right font-mono text-[#A9B7D0]">
                      {ev.count ?? 1}
                    </td>
                    <td className="px-3 py-2.5 align-top text-right font-mono text-[#71819E]">
                      {formatAge(ageTs)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
