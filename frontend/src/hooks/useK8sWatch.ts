import { useEffect, useRef, useState } from "react";
import { getAccessToken, refreshAccessToken } from "@/api/client";
import type { K8sObject } from "@/api/types";

export type WatchEventType = "ADDED" | "MODIFIED" | "DELETED";

export interface K8sWatchEvent {
  type: WatchEventType;
  object: K8sObject;
}

export interface UseK8sWatchOptions {
  namespaced?: boolean;
  onEvent?: (event: K8sWatchEvent) => void;
}

export interface UseK8sWatchResult {
  connected: boolean;
  error: string | null;
  eventCount: number;
  lastEvent: K8sWatchEvent | null;
}

function parseSseFrame(rawFrame: string): K8sWatchEvent | null {
  const lines = rawFrame.split(/\r?\n/);
  let eventType = "";
  const dataLines: string[] = [];

  for (const line of lines) {
    if (!line || line.startsWith(":")) continue;
    if (line.startsWith("event:")) {
      eventType = line.slice(6).trim();
    } else if (line.startsWith("data:")) {
      dataLines.push(line.slice(5).trimStart());
    }
  }

  if (dataLines.length === 0) return null;

  const normalizedType = eventType.toUpperCase();
  if (
    normalizedType !== "ADDED" &&
    normalizedType !== "MODIFIED" &&
    normalizedType !== "DELETED"
  ) {
    return null;
  }

  try {
    const object = JSON.parse(dataLines.join("\n")) as K8sObject;
    return { type: normalizedType, object };
  } catch {
    return null;
  }
}

export function useK8sWatch(
  kind: string,
  namespace: string | undefined,
  enabled: boolean,
  options: UseK8sWatchOptions = {},
): UseK8sWatchResult {
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [eventCount, setEventCount] = useState(0);
  const [lastEvent, setLastEvent] = useState<K8sWatchEvent | null>(null);

  const onEventRef = useRef(options.onEvent);
  onEventRef.current = options.onEvent;

  const namespaced = options.namespaced ?? true;

  useEffect(() => {
    if (!enabled || !kind) {
      setConnected(false);
      setError(null);
      return;
    }

    let cancelled = false;
    let controller: AbortController | null = null;
    let reconnectTimer: number | null = null;
    let retryAttempt = 0;

    const connect = async (hasRetriedAuth = false) => {
      if (cancelled) return;
      controller = new AbortController();

      const params = new URLSearchParams();
      if (namespaced && namespace) {
        params.set("namespace", namespace);
      }
      const qs = params.toString();
      const url = `/api/stream/${encodeURIComponent(kind)}${qs ? `?${qs}` : ""}`;

      const token = getAccessToken();
      const headers: HeadersInit = {
        Accept: "text/event-stream",
      };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      try {
        const response = await fetch(url, {
          method: "GET",
          credentials: "include",
          headers,
          signal: controller.signal,
        });

        if (response.status === 401 && !hasRetriedAuth) {
          const newToken = await refreshAccessToken();
          if (newToken && !cancelled) {
            await connect(true);
            return;
          }
          if (!cancelled) {
            setConnected(false);
            setError("Authentication required for live watch");
          }
          return;
        }

        if (!response.ok) {
          throw new Error(`Stream error (${response.status})`);
        }
        if (!response.body) {
          throw new Error("Readable stream unavailable");
        }

        retryAttempt = 0;
        if (!cancelled) {
          setConnected(true);
          setError(null);
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder("utf-8");
        let buffer = "";

        while (!cancelled) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split(/\r?\n\r?\n/);
          buffer = frames.pop() ?? "";

          for (const frame of frames) {
            const parsed = parseSseFrame(frame);
            if (parsed && !cancelled) {
              setEventCount((c) => c + 1);
              setLastEvent(parsed);
              onEventRef.current?.(parsed);
            }
          }
        }

        if (!cancelled) {
          setConnected(false);
          retryAttempt += 1;
          const delay = Math.min(10000, 1000 * retryAttempt);
          reconnectTimer = window.setTimeout(() => void connect(false), delay);
        }
      } catch (err) {
        if (cancelled) return;
        if (err instanceof DOMException && err.name === "AbortError") return;

        setConnected(false);
        setError(err instanceof Error ? err.message : "Live watch disconnected");
        retryAttempt += 1;
        const delay = Math.min(15000, 2000 * retryAttempt);
        reconnectTimer = window.setTimeout(() => void connect(false), delay);
      }
    };

    void connect(false);

    return () => {
      cancelled = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      controller?.abort();
      setConnected(false);
    };
  }, [kind, namespace, enabled, namespaced]);

  return { connected, error, eventCount, lastEvent };
}
