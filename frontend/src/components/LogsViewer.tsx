import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Copy, Check, RefreshCw, AlertCircle, Terminal } from "lucide-react";
import { getPodLogs } from "@/api/resources";
import { copyToClipboard } from "@/utils/format";
import { stripDataTags } from "@/utils/k8s";

export interface LogsViewerProps {
  namespace: string;
  podName: string;
  containers?: string[];
  initialPrevious?: boolean;
}

const TAIL_OPTIONS = [50, 100, 200, 500];

function renderLogLine(line: string, idx: number) {
  const isError = /\b(error|err|fatal|panic|exception|crash|failed)\b/i.test(line);
  const isWarn = /\b(warn|warning|retry|backoff)\b/i.test(line);

  return (
    <div
      key={idx}
      className="flex gap-3 rounded px-1.5 py-0.5 hover:bg-white/[0.03]"
    >
      <span className="w-8 shrink-0 select-none text-right font-mono text-[11px] text-[#4B6084]">
        {idx + 1}
      </span>
      <span
        className={
          isError
            ? "flex-1 whitespace-pre-wrap break-words font-mono text-[12px] text-[#FCA5A5]"
            : isWarn
              ? "flex-1 whitespace-pre-wrap break-words font-mono text-[12px] text-[#FCD34D]"
              : "flex-1 whitespace-pre-wrap break-words font-mono text-[12px] text-[#DCE7F7]"
        }
      >
        {line || " "}
      </span>
    </div>
  );
}

export function LogsViewer({
  namespace,
  podName,
  containers = [],
  initialPrevious = false,
}: LogsViewerProps) {
  const [container, setContainer] = useState<string>(containers[0] ?? "");
  const [tailLines, setTailLines] = useState<number>(200);
  const [previous, setPrevious] = useState<boolean>(initialPrevious);
  const [autoScroll, setAutoScroll] = useState<boolean>(true);
  const [copied, setCopied] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);

  const effectiveContainer =
    container || (containers.length > 0 ? containers[0] : undefined);

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: [
      "pod-logs",
      namespace,
      podName,
      effectiveContainer,
      tailLines,
      previous,
    ],
    queryFn: () =>
      getPodLogs({
        namespace,
        name: podName,
        container: effectiveContainer,
        tail_lines: tailLines,
        previous,
      }),
    retry: 1,
  });

  const cleanLogs = data?.logs ? stripDataTags(data.logs) : "";
  const lines = cleanLogs ? cleanLogs.split(/\r?\n/) : [];

  useEffect(() => {
    if (autoScroll && lines.length > 0) {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [autoScroll, lines.length]);

  const handleCopy = async () => {
    if (!cleanLogs) return;
    const ok = await copyToClipboard(cleanLogs);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div className="flex h-full flex-col gap-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-[#08132B]/90 p-2.5">
        {containers.length > 1 && (
          <label className="flex items-center gap-1.5 text-xs text-[#A9B7D0]">
            <span>Container</span>
            <select
              value={effectiveContainer ?? ""}
              onChange={(e) => setContainer(e.target.value)}
              className="rounded-lg border border-border bg-[#050B1C] px-2 py-1 font-mono text-xs text-white focus:border-[#31C5FF]/70 focus:outline-none"
            >
              {containers.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
        )}

        <label className="flex items-center gap-1.5 text-xs text-[#A9B7D0]">
          <span>Tail Lines</span>
          <select
            value={tailLines}
            onChange={(e) => setTailLines(Number(e.target.value))}
            className="rounded-lg border border-border bg-[#050B1C] px-2 py-1 font-mono text-xs text-white focus:border-[#31C5FF]/70 focus:outline-none"
          >
            {TAIL_OPTIONS.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>

        <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-[#050B1C] px-2.5 py-1 text-xs text-[#E2E8F0] hover:border-[#3898FF]/45">
          <input
            type="checkbox"
            checked={previous}
            onChange={(e) => setPrevious(e.target.checked)}
            className="h-3.5 w-3.5 rounded accent-[#237BFF]"
          />
          <span>Previous</span>
        </label>

        <div className="ml-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopy}
            disabled={!cleanLogs}
            className="btn-ghost border border-border bg-[#050B1C]"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-[#22C55E]" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copied ? "Copied" : "Copy"}
          </button>
          <button
            type="button"
            onClick={() => void refetch()}
            disabled={isFetching}
            className="btn-ghost border border-border bg-[#050B1C]"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isFetching ? "animate-spin text-[#31C5FF]" : ""}`}
            />
            Refresh
          </button>
        </div>
      </div>

      {/* Terminal output */}
      <div className="relative min-h-[280px] flex-1 overflow-auto rounded-2xl border border-border bg-[#040814] shadow-inner">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border/70 bg-[#060E24]/95 px-3.5 py-2 backdrop-blur">
          <div className="flex items-center gap-2 font-mono text-[11px] text-[#A9B7D0]">
            <Terminal className="h-3.5 w-3.5 text-[#31C5FF]" />
            <span>
              {namespace}/{podName}
              {effectiveContainer ? ` (${effectiveContainer})` : ""}
            </span>
          </div>
          <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-[#A9B7D0]">
            <span>Auto-scroll</span>
            <button
              type="button"
              role="switch"
              aria-checked={autoScroll}
              onClick={() => setAutoScroll((v) => !v)}
              className={`relative h-4 w-7 rounded-full transition ${
                autoScroll ? "bg-[#237BFF]" : "bg-slate-700"
              }`}
            >
              <span
                className={`absolute top-0.5 h-3 w-3 rounded-full bg-white transition ${
                  autoScroll ? "left-3.5" : "left-0.5"
                }`}
              />
            </button>
          </label>
        </div>

        <div className="p-2.5">
          {isLoading ? (
            <div className="flex h-48 items-center justify-center gap-2 text-xs text-[#A9B7D0]">
              <RefreshCw className="h-4 w-4 animate-spin text-[#31C5FF]" />
              Loading logs for {namespace}/{podName}...
            </div>
          ) : error ? (
            <div className="m-2 flex items-start gap-2.5 rounded-xl border border-[#EF4444]/35 bg-[#EF4444]/10 p-3.5 text-xs text-[#FCA5A5]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]" />
              <div>
                <p className="font-semibold">Unable to load logs</p>
                <p className="mt-0.5 opacity-90">
                  {error instanceof Error ? error.message : "Unknown error"}
                </p>
                {!previous && (
                  <button
                    type="button"
                    onClick={() => setPrevious(true)}
                    className="mt-2.5 rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/15 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#EF4444]/25"
                  >
                    Try previous container logs
                  </button>
                )}
              </div>
            </div>
          ) : lines.length === 0 ? (
            <div className="flex h-48 flex-col items-center justify-center gap-2 text-xs text-[#71819E]">
              <Terminal className="h-5 w-5" />
              <span>
                No log output returned
                {previous ? " for previous container" : ""}.
              </span>
            </div>
          ) : (
            <div className="space-y-0.5">
              {lines.map(renderLogLine)}
              <div ref={endRef} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
