import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Send,
  User as UserIcon,
  Wrench,
  AlertCircle,
  Loader2,
  Trash2,
  Sparkles,
} from "lucide-react";
import { sendAICommand } from "@/api/ai";
import type { AICommandResponse, PlanOut } from "@/api/types";
import { PlanCard } from "@/components/PlanCard";
import { StatusBadge } from "@/components/StatusBadge";
import { KubernetesLogo } from "@/components/KubernetesLogo";
import { deriveResourceStatus, formatAge, stripDataTags } from "@/utils/k8s";

const SUGGESTED_PROMPTS = [
  "list pods in demo",
  "scale the nginx deployment in demo to 3 replicas",
  "show logs for crashloop-demo in demo",
  "why is crashloop-demo crashing?",
  "delete crashloop-demo pod in demo",
];

interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "error";
  content: string;
  response?: AICommandResponse;
  timestamp: number;
}

function renderStructuredData(
  data: Record<string, any> | null,
  tool: string | null,
) {
  if (!data) return null;

  if (Array.isArray(data.items) && data.items.length > 0) {
    const inferredKind =
      typeof data.kind === "string"
        ? data.kind
        : tool === "list_resources"
          ? String(data.items[0]?.kind ?? "pods")
          : "pods";
    return (
      <div className="mt-3 overflow-x-auto rounded-xl border border-border bg-[#050B1C]/85">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-[#0D1B38]/80 text-[10px] uppercase tracking-wider text-[#71819E]">
            <tr>
              <th className="px-3 py-2 font-semibold">Name</th>
              <th className="px-3 py-2 font-semibold">Namespace</th>
              <th className="px-3 py-2 font-semibold">Status</th>
              <th className="px-3 py-2 text-right font-semibold">Age</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {data.items.slice(0, 25).map((item: any, idx: number) => {
              const name = item?.metadata?.name ?? item?.name ?? "—";
              const ns = item?.metadata?.namespace ?? item?.namespace ?? "—";
              const derived = deriveResourceStatus(
                item?.kind ?? inferredKind,
                item,
              );
              const statusLabel = item?.status_label ?? derived.label;
              const age = formatAge(
                item?.metadata?.creationTimestamp ?? item?.created_at,
              );
              return (
                <tr
                  key={item?.metadata?.uid ?? `${name}-${idx}`}
                  className="hover:bg-[#237BFF]/6"
                >
                  <td className="px-3 py-2 font-mono font-semibold text-white">
                    {name}
                  </td>
                  <td className="px-3 py-2 font-mono text-[#A9B7D0]">{ns}</td>
                  <td className="px-3 py-2">
                    <StatusBadge
                      status={String(statusLabel)}
                      warning={derived.warning}
                    />
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-[#71819E]">
                    {age}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }

  if (typeof data.logs === "string") {
    const cleaned = stripDataTags(data.logs);
    return (
      <pre className="mt-3 max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-border bg-[#040814] p-3.5 font-mono text-[11px] leading-relaxed text-[#DCE7F7]">
        {cleaned || "(empty log output)"}
      </pre>
    );
  }

  if (Array.isArray(data.events) && data.events.length > 0) {
    return (
      <div className="mt-3 space-y-2 rounded-xl border border-border bg-[#050B1C]/80 p-3">
        {data.events.slice(0, 20).map((ev: any, idx: number) => (
          <div
            key={ev?.metadata?.uid ?? idx}
            className="flex flex-wrap items-start gap-2 border-b border-border/50 pb-2 text-xs last:border-b-0 last:pb-0"
          >
            <StatusBadge status={ev?.type ?? "Normal"} />
            <span className="font-mono font-semibold text-white">
              {ev?.reason ?? "Event"}
            </span>
            <span className="flex-1 text-[#A9B7D0]">
              {ev?.message ?? JSON.stringify(ev)}
            </span>
          </div>
        ))}
      </div>
    );
  }

  if (typeof data.summary === "string" && data.summary.trim().length > 0) {
    return (
      <div className="mt-3 whitespace-pre-wrap rounded-xl border border-border bg-[#050B1C]/80 p-3.5 text-xs leading-relaxed text-[#E2E8F0]">
        {stripDataTags(data.summary)}
      </div>
    );
  }

  if (Object.keys(data).length > 0) {
    return (
      <details className="mt-3 rounded-xl border border-border bg-[#050B1C]/80">
        <summary className="cursor-pointer px-3.5 py-2 text-[11px] font-medium text-[#A9B7D0] hover:text-white">
          Inspect structured data
        </summary>
        <pre className="max-h-60 overflow-auto border-t border-border p-3 font-mono text-[11px] text-[#7DD3FC]">
          {JSON.stringify(data, null, 2)}
        </pre>
      </details>
    );
  }

  return null;
}

export function CopilotPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const autoSentPromptRef = useRef<string | null>(null);

  const sendPrompt = async (rawPrompt: string) => {
    const prompt = rawPrompt.trim();
    if (!prompt || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: prompt,
      timestamp: Date.now(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const res = await sendAICommand(prompt);
      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: "assistant",
        content: res.message,
        response: res,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      const errMsg: ChatMessage = {
        id: `e-${Date.now()}`,
        role: "error",
        content:
          err instanceof Error
            ? err.message
            : "Something went wrong while contacting ClusterPilot AI Copilot.",
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, errMsg]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const initial = searchParams.get("prompt");
    if (initial && autoSentPromptRef.current !== initial) {
      autoSentPromptRef.current = initial;
      setSearchParams({}, { replace: true });
      void sendPrompt(initial);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const handlePlanUpdated = (messageId: string, updatedPlan: PlanOut) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId && m.response
          ? { ...m, response: { ...m.response, plan: updatedPlan } }
          : m,
      ),
    );
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void sendPrompt(input);
    }
  };

  return (
    <div className="animate-page mx-auto flex h-[calc(100vh-7.5rem)] max-w-4xl flex-col">
      {/* Header */}
      <div className="mb-3.5 flex shrink-0 items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-[#31C5FF]/35 bg-[#237BFF]/15 shadow-cp-glow-sm">
            <KubernetesLogo size={26} glow />
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-white">
              AI Copilot
            </h1>
            <p className="text-xs text-[#A9B7D0]">
              Your Kubernetes assistant · every mutation uses dry-run plan confirmation.
            </p>
          </div>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={() => setMessages([])}
            className="btn-ghost border border-border bg-[#08132B]"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear Chat
          </button>
        )}
      </div>

      {/* Conversation area */}
      <div className="card flex-1 overflow-y-auto p-4 sm:p-6">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <div className="relative mb-5">
              <div className="animate-pulse-glow absolute inset-0 rounded-full bg-[#237BFF]/30 blur-2xl" />
              <div className="relative flex h-20 w-20 items-center justify-center rounded-3xl border border-[#31C5FF]/35 bg-[#08132B]/90 shadow-cp-glow">
                <KubernetesLogo size={48} glow />
              </div>
            </div>
            <h2 className="text-xl font-bold tracking-tight text-white">
              Your Kubernetes cluster, one conversation away.
            </h2>
            <p className="mt-2 max-w-md text-xs leading-relaxed text-[#A9B7D0]">
              Ask ClusterPilot to inspect, explain, and safely manage your
              infrastructure with validated dry-run plans.
            </p>

            <div className="mt-7 grid w-full max-w-2xl grid-cols-1 gap-2.5 sm:grid-cols-2">
              {SUGGESTED_PROMPTS.map((prompt, idx) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void sendPrompt(prompt)}
                  className={`animate-fade-up stagger-${idx + 1} group flex items-center gap-2.5 rounded-xl border border-border bg-[#050B1C]/75 px-4 py-3 text-left text-xs text-[#DCE7F7] transition hover:-translate-y-0.5 hover:border-[#31C5FF]/50 hover:bg-[#13254A]/80 hover:text-white`}
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#31C5FF] transition-transform group-hover:scale-110" />
                  <span>{prompt}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {messages.map((msg) => {
              if (msg.role === "user") {
                return (
                  <div
                    key={msg.id}
                    className="animate-fade-up flex justify-end gap-2.5"
                  >
                    <div className="max-w-[82%] rounded-2xl rounded-tr-sm bg-gradient-to-br from-[#237BFF] to-[#326CE5] px-4 py-2.5 text-sm font-medium text-white shadow-cp-active">
                      {msg.content}
                    </div>
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#31C5FF]/35 bg-[#0D1B38] text-[#7DD3FC]">
                      <UserIcon className="h-4 w-4" />
                    </div>
                  </div>
                );
              }

              if (msg.role === "error") {
                return (
                  <div
                    key={msg.id}
                    className="animate-shake flex items-start gap-2.5"
                  >
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#EF4444]/40 bg-[#EF4444]/15 text-[#EF4444]">
                      <AlertCircle className="h-4 w-4" />
                    </div>
                    <div className="max-w-[88%] rounded-2xl rounded-tl-sm border border-[#EF4444]/35 bg-[#EF4444]/12 px-4 py-3 text-sm text-[#FCA5A5]">
                      {msg.content}
                    </div>
                  </div>
                );
              }

              const res = msg.response;
              return (
                <div
                  key={msg.id}
                  className="animate-fade-up flex items-start gap-3"
                >
                  <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#31C5FF]/40 bg-[#08132B] shadow-cp-glow-sm">
                    <KubernetesLogo size={20} glow />
                  </div>
                  <div className="min-w-0 flex-1 space-y-2.5">
                    <div className="rounded-2xl rounded-tl-sm border border-[#3898FF]/25 bg-[#0D1B38]/85 px-4 py-3.5 shadow-cp-card">
                      {res?.tool && (
                        <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-[#31C5FF]/30 bg-[#050B1C]/80 px-2.5 py-0.5 font-mono text-[10px] font-medium text-[#7DD3FC]">
                          <Wrench className="h-2.5 w-2.5 text-[#31C5FF]" />
                          {res.tool}
                        </div>
                      )}
                      <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#F8FAFC]">
                        {msg.content}
                      </p>

                      {res?.type === "answer" &&
                        renderStructuredData(res.data, res.tool)}
                    </div>

                    {res?.type === "plan" && res.plan && (
                      <PlanCard
                        plan={res.plan}
                        compact
                        onUpdated={(updated) => handlePlanUpdated(msg.id, updated)}
                      />
                    )}
                  </div>
                </div>
              );
            })}

            {loading && (
              <div className="animate-fade-up flex items-center gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#31C5FF]/40 bg-[#08132B] shadow-cp-glow-sm">
                  <KubernetesLogo size={20} glow />
                </div>
                <div className="inline-flex items-center gap-2 rounded-2xl border border-[#3898FF]/25 bg-[#0D1B38]/85 px-4 py-3 text-xs text-[#A9B7D0]">
                  <span>Thinking</span>
                  <span className="flex items-center gap-1">
                    <span className="cp-typing-dot h-1.5 w-1.5 rounded-full bg-[#31C5FF]" />
                    <span
                      className="cp-typing-dot h-1.5 w-1.5 rounded-full bg-[#31C5FF]"
                      style={{ animationDelay: "160ms" }}
                    />
                    <span
                      className="cp-typing-dot h-1.5 w-1.5 rounded-full bg-[#31C5FF]"
                      style={{ animationDelay: "320ms" }}
                    />
                  </span>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* Quick prompt pills while chatting */}
      {messages.length > 0 && (
        <div className="mt-2 flex gap-1.5 overflow-x-auto pb-1">
          {SUGGESTED_PROMPTS.slice(0, 3).map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => void sendPrompt(prompt)}
              disabled={loading}
              className="shrink-0 rounded-full border border-border bg-[#08132B]/90 px-3 py-1 text-[11px] text-[#A9B7D0] transition hover:border-[#31C5FF]/45 hover:text-white disabled:opacity-50"
            >
              {prompt}
            </button>
          ))}
        </div>
      )}

      {/* Message composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendPrompt(input);
        }}
        className="mt-2.5 flex shrink-0 items-end gap-2 rounded-2xl border border-[#3898FF]/30 bg-[#08132B]/90 p-2 shadow-cp-card backdrop-blur focus-within:border-[#31C5FF]/70 focus-within:ring-2 focus-within:ring-[#237BFF]/20"
      >
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={1}
          placeholder="Ask ClusterPilot... (e.g. scale the nginx deployment in demo to 3 replicas)"
          className="max-h-32 min-h-[40px] flex-1 resize-none bg-transparent px-3 py-2 text-sm text-white placeholder-[#71819E] focus:outline-none"
        />
        <button
          type="submit"
          disabled={!input.trim() || loading}
          className="btn-primary h-10 shrink-0 px-4"
          aria-label="Send prompt"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
          <span className="hidden sm:inline">Send</span>
        </button>
      </form>
    </div>
  );
}
