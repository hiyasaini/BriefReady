import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GeminiError, generateWithGemini, modelPlan, resetGeminiStateForTests } from "@/lib/server/gemini";

/** A fake Gemini API: the model list, and per-model scripted statuses for generateContent. */
function script(plan: Record<string, number[]>, listed: string[] | null = null) {
  const calls: string[] = [];
  const fetchMock = vi.fn(async (url: string) => {
    if (!url.includes(":generateContent")) {
      if (!listed) return new Response("{}", { status: 404 });
      return new Response(JSON.stringify({ models: listed.map((n) => ({ name: `models/${n}`, supportedGenerationMethods: ["generateContent"] })) }), { status: 200 });
    }
    const model = decodeURIComponent(url.split("/models/")[1].split(":")[0]);
    calls.push(model);
    const status = plan[model]?.shift() ?? 503;
    if (status === 200) {
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }] }), { status: 200 });
    }
    return new Response(JSON.stringify({ error: { code: status } }), { status });
  });
  vi.stubGlobal("fetch", fetchMock);
  return calls;
}

async function run(opts: Parameters<typeof generateWithGemini>[0] = { system: "s", prompt: "p" }) {
  const p = generateWithGemini(opts);
  const settled = p.then((v) => ({ ok: true as const, v }), (e: unknown) => ({ ok: false as const, e }));
  await vi.runAllTimersAsync();
  return settled;
}

describe("Gemini model choice, retries and backup models", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetGeminiStateForTests();
    process.env.GEMINI_API_KEY = "test-key";
    process.env.GEMINI_MODEL = "main-model";
    process.env.GEMINI_FALLBACK_MODELS = "backup-a,backup-b";
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    delete process.env.GEMINI_FALLBACK_MODELS;
    delete process.env.GEMINI_MODEL;
  });

  it("retries a busy (503) model once and succeeds on it", async () => {
    const calls = script({ "main-model": [503, 200] });
    const used: string[] = [];
    const retries: number[] = [];
    const r = await run({ system: "s", prompt: "p", onModel: (m) => used.push(m), onRetry: (i) => retries.push(i.attempt) });
    expect(r.ok).toBe(true);
    expect(calls).toEqual(["main-model", "main-model"]);
    expect(used).toEqual(["main-model"]);
    expect(retries).toEqual([1]);
  });

  it("moves to a backup model when the main one stays busy, and reports which model answered", async () => {
    const calls = script({ "main-model": [503, 503], "backup-a": [200] });
    const used: string[] = [];
    const r = await run({ system: "s", prompt: "p", onModel: (m) => used.push(m) });
    expect(r.ok).toBe(true);
    expect(calls).toEqual(["main-model", "main-model", "backup-a"]);
    expect(used).toEqual(["backup-a"]);
  });

  it("tries a recently busy model last on the next request, even if it is GEMINI_MODEL", async () => {
    script({ "main-model": [503, 503], "backup-a": [200] });
    await run();
    const plan = await modelPlan();
    expect(plan.models[0]).toBe("backup-a");
    expect(plan.models.at(-1)).toBe("main-model");
  });

  it("skips a rate-limited or missing model without waiting", async () => {
    const calls = script({ "main-model": [429], "backup-a": [404], "backup-b": [200] });
    const r = await run();
    expect(r.ok).toBe(true);
    expect(calls).toEqual(["main-model", "backup-a", "backup-b"]);
  });

  it("only uses models the key can actually use, and adds newer Flash models Google lists", async () => {
    script({}, ["backup-b", "gemini-9.1-flash", "text-embedding-4"]);
    const plan = await modelPlan();
    expect(plan.unavailable).toEqual(["main-model", "backup-a"]);
    expect(plan.models).toEqual(["backup-b", "gemini-9.1-flash"]);
  });

  it("stops at once when the key is rejected", async () => {
    const calls = script({ "main-model": [401] });
    const r = await run();
    expect(r.ok).toBe(false);
    expect(calls).toEqual(["main-model"]);
    expect((r as { e: GeminiError }).e.code).toBe("auth_failed");
  });

  it("fails honestly when every model stays busy", async () => {
    script({});
    const r = await run();
    expect(r.ok).toBe(false);
    const e = (r as { e: GeminiError }).e;
    expect(e).toBeInstanceOf(GeminiError);
    expect(e.retryable).toBe(true);
    expect(e.message).toMatch(/Gemini is busy right now/);
  });
});
