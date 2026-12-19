import { describe, expect, it } from "vitest";
import { shouldRetry, withRetry } from "@/lib/eval-retry";

const busy = { ok: false as const, error: { code: "rate_limited" as const, message: "Too many", retryable: true } };
const bad = { ok: false as const, error: { code: "invalid_input" as const, message: "Bad", retryable: false } };
const good = { ok: true as const, data: { engine: undefined as string | undefined } };
const rules = { ok: true as const, data: { engine: "rules" } };

describe("benchmark retry", () => {
  it("retries rate limits and rule-based fallbacks, not real errors or AI results", () => {
    expect(shouldRetry(busy)).toBe(true);
    expect(shouldRetry(rules)).toBe(true);
    expect(shouldRetry(bad)).toBe(false);
    expect(shouldRetry(good)).toBe(false);
  });

  it("tries again after a rate limit and returns the later success", async () => {
    const results = [busy, busy, good];
    let calls = 0;
    const waits: number[] = [];
    const r = await withRetry(async () => results[calls++], new AbortController().signal, (s) => waits.push(s), [1, 1, 1]);
    expect(r.ok).toBe(true);
    expect(calls).toBe(3);
  });

  it("gives up after the last wait and returns the failure as it is", async () => {
    let calls = 0;
    const r = await withRetry(async () => { calls++; return busy; }, new AbortController().signal, () => {}, [1, 1]);
    expect(r.ok).toBe(false);
    expect(calls).toBe(3);
  });

  it("stops waiting when the run is stopped", async () => {
    const ctrl = new AbortController();
    let calls = 0;
    const p = withRetry(async () => { calls++; return busy; }, ctrl.signal, () => {}, [60_000]);
    ctrl.abort();
    await p;
    expect(calls).toBe(1);
  });
});

describe("server rate limit", () => {
  it("lets 12 calls a minute through and does not count refused calls", async () => {
    const { vi } = await import("vitest");
    vi.useFakeTimers();
    const { rateLimited } = await import("@/lib/server/http");
    const req = () => new Request("http://localhost/api/analyze", { headers: { "x-forwarded-for": "203.0.113.9" } });
    for (let i = 0; i < 12; i++) expect(rateLimited(req())).toBe(false);
    expect(rateLimited(req())).toBe(true);
    vi.advanceTimersByTime(30_000);
    expect(rateLimited(req())).toBe(true); // still within the minute
    vi.advanceTimersByTime(31_000);
    expect(rateLimited(req())).toBe(false); // the refused calls did not keep it blocked
    vi.useRealTimers();
  });
});
