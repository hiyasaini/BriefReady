import "server-only";
import type { ApiErrorCode } from "../schemas";
import { savedGeminiKey } from "./saved-key";

/**
 * Minimal, dependency-free Gemini client (REST generateContent).
 * Server-only: the API key never reaches the browser.
 */

export class GeminiError extends Error {
  constructor(
    public code: ApiErrorCode,
    message: string,
    public retryable: boolean,
  ) {
    super(message);
  }
}

export interface GenerateOptions {
  system: string;
  prompt: string;
  timeoutMs?: number;
  /** Told which model actually answered (it can be a backup model). */
  onModel?: (model: string) => void;
  /** Told when Gemini is busy and the call is being retried, so the UI can say so. */
  onRetry?: (info: { attempt: number; model: string; reason: string }) => void;
}

export type Generate = (opts: GenerateOptions) => Promise<string>;

/**
 * Models tried in order when GEMINI_MODEL is not set (or as backups after it).
 * Google retires model names over time, so the list is filtered against the models your key can actually use
 * (see availableModels below) and any newer Flash models Google lists are added automatically.
 */
export const PREFERRED_MODELS = [
  "gemini-3.8-flash",
  "gemini-3.6-flash",
  "gemini-3.5-flash-lite",
  "gemini-flash-latest",
  "gemini-3.1-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
];

export function geminiConfig() {
  const configured = process.env.GEMINI_MODEL?.trim() || "";
  const raw = process.env.GEMINI_FALLBACK_MODELS?.trim();
  const backups = raw === "none" ? [] : raw ? raw.split(",") : PREFERRED_MODELS;
  const model = configured || PREFERRED_MODELS[0];
  const fallbacks = [...new Set(backups.map((m) => m.trim()).filter((m) => m && m !== model))];
  return {
    apiKey: process.env.GEMINI_API_KEY?.trim() || savedGeminiKey(),
    /** the model asked first (GEMINI_MODEL, or the first preferred model) */
    model,
    /** true when GEMINI_MODEL is set: then it is always tried first if your key can use it */
    pinned: Boolean(configured),
    fallbacks,
    allowBackups: raw !== "none",
    baseUrl: (process.env.GEMINI_API_BASE?.trim() || "https://generativelanguage.googleapis.com").replace(/\/$/, ""),
  };
}

export function isGeminiConfigured(): boolean {
  return geminiConfig().apiKey.length > 0;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/* ---- which models can this key use? (cached; a failed lookup just means "try the list as is") ---- */
let modelCache: { at: number; key: string; names: string[] } | null = null;
async function availableModels(): Promise<string[] | null> {
  const { apiKey, baseUrl } = geminiConfig();
  if (modelCache && modelCache.key === apiKey && Date.now() - modelCache.at < 10 * 60_000) return modelCache.names.length ? modelCache.names : null;
  try {
    const res = await fetch(`${baseUrl}/v1beta/models?pageSize=1000`, { headers: { "x-goog-api-key": apiKey }, cache: "no-store", signal: AbortSignal.timeout(6_000) });
    if (!res.ok) { modelCache = { at: Date.now() - 9 * 60_000, key: apiKey, names: [] }; return null; } // retry the lookup in a minute
    const body = (await res.clone().json()) as { models?: Array<{ name?: string; supportedGenerationMethods?: string[] }> };
    const names = (body.models ?? [])
      .filter((m) => m.name && (m.supportedGenerationMethods ?? []).includes("generateContent"))
      .map((m) => m.name!.replace(/^models\//, ""));
    if (!names.length) { modelCache = { at: Date.now() - 9 * 60_000, key: apiKey, names: [] }; return null; }
    modelCache = { at: Date.now(), key: apiKey, names };
    return names;
  } catch {
    return null;
  }
}

/** Models that just answered "busy" are tried last for a few minutes. */
const cooldown = new Map<string, number>();
const COOLDOWN_MS = 3 * 60_000;
const isCooling = (m: string) => (cooldown.get(m) ?? 0) > Date.now();

/** Tests only: forget cached model lists and busy models. */
export function resetGeminiStateForTests() {
  cooldown.clear();
  modelCache = null;
}

/** Newer Flash models Google lists that are not in our preference list (e.g. after a release), newest first. */
function extraFlash(names: string[], known: Set<string>) {
  const ver = (n: string) => Number(n.match(/gemini-(\d+(?:\.\d+)?)/)?.[1] ?? 0);
  return names
    .filter((n) => /^gemini-\d+(?:\.\d+)?-flash(?:-lite)?$/.test(n) && !known.has(n))
    .sort((a, b) => ver(b) - ver(a));
}

/** The order to try models in: GEMINI_MODEL first if pinned, then preferred backups; unusable names removed; busy ones last. */
export async function modelPlan(): Promise<{ models: string[]; unavailable: string[] }> {
  const { model, fallbacks, pinned, allowBackups } = geminiConfig();
  let list = [model, ...fallbacks];
  const names = await availableModels();
  const unavailable: string[] = [];
  if (names) {
    const have = new Set(names);
    unavailable.push(...list.filter((m) => !have.has(m)));
    list = list.filter((m) => have.has(m));
    if (allowBackups) list.push(...extraFlash(names, new Set(list)));
  }
  if (!list.length) list = [model, ...fallbacks]; // the lookup disagreed with everything: try the names anyway
  // GEMINI_MODEL goes first, unless it just answered "busy": then it waits its turn like the others
  const head = pinned && list[0] === model && !isCooling(model) ? [model] : [];
  const rest = list.filter((m) => !head.includes(m));
  const ordered = [...head, ...rest.filter((m) => !isCooling(m)), ...rest.filter(isCooling)];
  return { models: ordered.slice(0, 5), unavailable };
}

/** What the status endpoint shows: the model that would be asked first right now. */
export async function activeModel(): Promise<string> {
  return (await modelPlan()).models[0] ?? geminiConfig().model;
}

async function once({ system, prompt, timeoutMs = 45_000 }: GenerateOptions, model: string): Promise<string> {
  const { apiKey, baseUrl } = geminiConfig();
  if (!apiKey) {
    throw new GeminiError("not_configured", "The AI service is not configured. Run npm run set-key, or add GEMINI_API_KEY to the server environment.", false);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(`${baseUrl}/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0, responseMimeType: "application/json" },
      }),
      signal: controller.signal,
      cache: "no-store",
    });
  } catch (err) {
    if ((err as Error).name === "AbortError") {
      throw new GeminiError("timeout", "The AI service took too long to respond.", true);
    }
    throw new GeminiError("provider_error", "Could not reach the AI service. Check your connection and try again.", true);
  } finally {
    clearTimeout(timer);
  }

  if (res.status === 429) throw new GeminiError("rate_limited", "The AI service is receiving too many requests. Wait a minute and try again.", true);
  if (res.status === 401 || res.status === 403) {
    throw new GeminiError("auth_failed", "The AI service rejected the API key. Check GEMINI_API_KEY, or run npm run set-key with a new key.", false);
  }
  if (res.status === 404) {
    throw new GeminiError("provider_error", `The model "${model}" was not found. Check GEMINI_MODEL.`, false);
  }
  if (res.status === 503 || res.status === 500 || res.status === 502 || res.status === 504) {
    throw new GeminiError("provider_error", `Gemini is busy or temporarily unavailable (${res.status}).`, true);
  }
  if (!res.ok) throw new GeminiError("provider_error", `The AI service returned an error (${res.status}).`, res.status >= 500);

  let body: unknown;
  try {
    body = await res.json();
  } catch {
    throw new GeminiError("malformed_output", "The AI service returned an unreadable response.", true);
  }
  const candidate = (body as { candidates?: Array<{ finishReason?: string; content?: { parts?: Array<{ text?: string }> } }> })
    .candidates?.[0];
  if (!candidate) throw new GeminiError("empty_output", "The AI service returned no answer.", true);
  if (candidate.finishReason === "SAFETY" || candidate.finishReason === "PROHIBITED_CONTENT") {
    throw new GeminiError("provider_error", "The AI service declined to analyse this text.", false);
  }
  const text = (candidate.content?.parts ?? []).map((p) => p.text ?? "").join("").trim();
  if (!text) throw new GeminiError("empty_output", "The AI service returned an empty answer.", true);
  return text;
}

/**
 * Resilient call: Gemini often answers 503 ("overloaded") for a few seconds at a time.
 * For each model in the plan (see modelPlan):
 *   - busy errors (5xx, timeouts, network) are retried once after a short wait, then the next model is tried;
 *   - a rate limit or a missing model moves straight on to the next model;
 *   - a rejected key, or the AI declining the text, stops at once (another model would not help).
 * Everything stays inside a time budget so the request finishes before the route's 60 s limit.
 * Nothing is ever invented: if every attempt fails, the error is returned. The analysis route may then build a
 * clearly labelled rule-based draft (see run.ts); it never presents that as AI output.
 */
export const generateWithGemini: Generate = async (opts) => {
  const { models } = await modelPlan();
  const deadline = Date.now() + 50_000;
  let last: GeminiError | null = null;
  let attemptNo = 0;
  let busyCount = 0;
  for (const m of models) {
    for (let i = 0; i < 2; i++) {
      const remaining = deadline - Date.now();
      if (remaining < 4_000) break;
      try {
        const text = await once({ ...opts, timeoutMs: Math.min(opts.timeoutMs ?? 30_000, remaining - 1_000) }, m);
        cooldown.delete(m);
        opts.onModel?.(m);
        return text;
      } catch (err) {
        if (!(err instanceof GeminiError)) throw err;
        last = err;
        if (err.code === "auth_failed" || err.code === "not_configured") throw err;
        if (err.message.startsWith("The AI service declined")) throw err;
        const busy = err.retryable && err.code !== "rate_limited";
        if (busy || err.code === "rate_limited") cooldown.set(m, Date.now() + COOLDOWN_MS);
        if (!busy) break; // rate limit or missing model: go straight to the next model
        busyCount++;
        attemptNo++;
        opts.onRetry?.({ attempt: attemptNo, model: m, reason: err.message });
        if (i === 0) {
          const wait = 1_000 + Math.floor(Math.random() * 500);
          if (deadline - Date.now() < wait + 4_000) break;
          await sleep(wait);
        }
      }
    }
  }
  // say "busy" only when the last failure really was a busy or unreachable service; otherwise keep the real cause
  if (last && busyCount > 0 && last.retryable && (last.code === "provider_error" || last.code === "timeout")) {
    if (last.code === "timeout") throw new GeminiError("timeout", `Gemini did not answer in time (tried ${models.length} model${models.length === 1 ? "" : "s"}). Try again in a minute.`, true);
    throw new GeminiError("provider_error", `Gemini is busy right now (tried ${models.length} model${models.length === 1 ? "" : "s"}, ${attemptNo} time${attemptNo === 1 ? "" : "s"}). Try again in a minute.`, true);
  }
  throw last ?? new GeminiError("provider_error", "The AI service did not answer.", true);
};

/** Extracts a JSON value from model text, tolerating ```json fences. */
export function parseModelJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const raw = (fenced ? fenced[1] : text).trim();
  try {
    return JSON.parse(raw);
  } catch {
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(raw.slice(start, end + 1));
      } catch {
        /* fall through */
      }
    }
    throw new GeminiError("malformed_output", "The AI returned text that is not valid JSON.", true);
  }
}
