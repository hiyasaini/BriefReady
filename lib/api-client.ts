"use client";
import type { AnswerReview } from "./analysis-core";
import { authHeader } from "./cloud/auth";
import type { Analysis, ApiError, ProjectType, DriftCheck, DriftRequest } from "./schemas";

export type StageUpdate =
  | { stage: "reading"; masked: number }
  | { stage: "extracting" }
  | { stage: "busy"; attempt: number }
  | { stage: "fallback"; reason: string }
  | { stage: "vague"; flags: number }
  | { stage: "validating"; proposed: number; verified: number; rejected: number };

const NETWORK: ApiError = { code: "provider_error", message: "Could not reach the BriefReady server. Check your connection and try again.", retryable: true };

/** Streams real progress from /api/analyze. Resolves with the analysis or a typed error. */
export async function runAnalysis(
  input: { text: string; projectType: ProjectType; maskEnabled: boolean },
  onStage: (s: StageUpdate) => void,
  signal?: AbortSignal,
): Promise<{ ok: true; data: Analysis } | { ok: false; error: ApiError }> {
  let res: Response;
  try {
    res = await fetch("/api/analyze", { method: "POST", headers: { "Content-Type": "application/json", ...(await authHeader()) }, body: JSON.stringify(input), signal });
  } catch {
    return { ok: false, error: NETWORK };
  }
  if (!res.ok || !res.body) {
    try {
      const j = await res.json();
      return { ok: false, error: j.error ?? NETWORK };
    } catch {
      return { ok: false, error: { ...NETWORK, message: `The server returned an error (${res.status}).` } };
    }
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      let nl: number;
      while ((nl = buf.indexOf("\n")) !== -1) {
        const line = buf.slice(0, nl).trim();
        buf = buf.slice(nl + 1);
        if (!line) continue;
        const msg = JSON.parse(line);
        if (msg.type === "stage") onStage(msg);
        else if (msg.type === "result") return { ok: true, data: msg.data as Analysis };
        else if (msg.type === "error") return { ok: false, error: msg.error as ApiError };
      }
    }
  } catch {
    return { ok: false, error: { ...NETWORK, message: "The connection was interrupted during analysis. Please try again." } };
  }
  return { ok: false, error: { code: "empty_output", message: "The analysis ended without a result. Please try again.", retryable: true } };
}

export async function reviewAnswerApi(input: {
  question: string;
  findingTitle: string;
  answer: string;
  maskEnabled: boolean;
}): Promise<{ ok: true; data: AnswerReview } | { ok: false; error: ApiError }> {
  try {
    const res = await fetch("/api/answer", { method: "POST", headers: { "Content-Type": "application/json", ...(await authHeader()) }, body: JSON.stringify(input) });
    const j = await res.json();
    return j;
  } catch {
    return { ok: false, error: NETWORK };
  }
}

export async function checkDriftApi(input: DriftRequest): Promise<{ ok: true; data: DriftCheck } | { ok: false; error: ApiError }> {
  try {
    const res = await fetch("/api/drift", { method: "POST", headers: { "Content-Type": "application/json", ...(await authHeader()) }, body: JSON.stringify(input) });
    return await res.json();
  } catch {
    return { ok: false, error: NETWORK };
  }
}
