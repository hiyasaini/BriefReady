import type { ApiError } from "@/lib/schemas";

/** Waits between benchmark retries: busy or rate-limited calls get another try after these pauses. */
export const RETRY_WAITS_MS = [30_000, 60_000, 60_000];
/** Gap between benchmark calls: 6 s keeps a run at about 10 calls a minute, under the server's 12-a-minute limit. */
export const PACE_MS = 6_000;

type Result<T> = { ok: true; data: T } | { ok: false; error: ApiError };

/** A failure worth retrying: rate limits, timeouts, a busy model, or a rule-based fallback because Gemini was unavailable. */
export function shouldRetry<T extends { engine?: string }>(r: Result<T>): boolean {
  if (r.ok) return r.data.engine === "rules";
  return r.error.retryable || r.error.code === "rate_limited";
}

/** Resolves after ms, or straight away (false) if the run is stopped. */
export function pause(ms: number, signal: AbortSignal): Promise<boolean> {
  return new Promise((done) => {
    if (signal.aborted) return done(false);
    const t = setTimeout(() => { signal.removeEventListener("abort", stop); done(true); }, ms);
    const stop = () => { clearTimeout(t); done(false); };
    signal.addEventListener("abort", stop, { once: true });
  });
}

/**
 * Runs one benchmark call, retrying a busy or rate-limited call after a pause.
 * The last result is returned as it is, so a call that still fails is counted as failed, never as a success.
 */
export async function withRetry<T extends { engine?: string }>(
  call: () => Promise<Result<T>>,
  signal: AbortSignal,
  onWait: (seconds: number, attempt: number) => void,
  waits: number[] = RETRY_WAITS_MS,
): Promise<Result<T>> {
  let r = await call();
  for (const [i, ms] of waits.entries()) {
    if (signal.aborted || !shouldRetry(r)) break;
    onWait(Math.round(ms / 1000), i + 1);
    if (!(await pause(ms, signal))) break;
    r = await call();
  }
  onWait(0, 0);
  return r;
}
