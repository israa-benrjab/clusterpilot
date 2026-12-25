import { apiFetch } from "./client";
import type { AICommandResponse } from "./types";

export function sendAICommand(prompt: string): Promise<AICommandResponse> {
  return apiFetch<AICommandResponse>("/ai/command", {
    method: "POST",
    body: { prompt },
  });
}
