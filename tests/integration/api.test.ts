import { resetGeminiStateForTests } from "@/lib/server/gemini";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as analyze } from "@/app/api/analyze/route";
import { POST as answer } from "@/app/api/answer/route";
import { POST as drift } from "@/app/api/drift/route";
import { GET as status } from "@/app/api/status/route";
import { BUSINESS_REQUEST, goodBusiness } from "../fixtures/model-outputs";

// requests reach the server as on the developer's own computer (local development, no accounts)
const req = (body: unknown, host = "localhost:3000") => new Request(`http://${host}/api`, { method: "POST", headers: { "content-type": "application/json", host }, body: typeof body === "string" ? body : JSON.stringify(body) });
const geminiReply = (text: string, status = 200) =>
  new Response(JSON.stringify({ candidates: [{ finishReason: "STOP", content: { parts: [{ text }] } }] }), { status, headers: { "content-type": "application/json" } });
async function ndjson(res: Response) {
  return (await res.text()).trim().split("\n").map((l) => JSON.parse(l));
}

const genCalls = () => (global.fetch as unknown as ReturnType<typeof vi.fn>).mock.calls.filter((c) => String(c[0]).includes(":generateContent")).length;

describe("API routes", () => {
  const realFetch = global.fetch;
  beforeAll(() => {
    process.env.GEMINI_API_KEY = "unit-test-key";
  });
  beforeEach(() => {
    resetGeminiStateForTests();
    process.env.BRIEFREADY_RULES_FALLBACK = "off"; // these tests check the AI errors themselves; the fallback has its own test
  });
  afterAll(() => {
    global.fetch = realFetch;
    delete process.env.GEMINI_API_KEY;
    delete process.env.BRIEFREADY_RULES_FALLBACK;
  });

  it("status reports configuration without exposing the key", async () => {
    global.fetch = vi.fn().mockResolvedValue(new Response("{}", { status: 404 })) as typeof fetch; // model lookup unavailable
    const j = await (await status(new Request("http://localhost/api/status"))).json();
    expect(j.data.aiConfigured).toBe(true);
    expect(JSON.stringify(j)).not.toContain("unit-test-key");
  });

  it("a deployed site without accounts refuses AI work, and says why", async () => {
    const res = await analyze(req({ text: "We need a five page website for our bakery with an order form.", projectType: "website", maskEnabled: true }, "brief-ready.vercel.app"));
    expect(res.status).toBe(503);
    expect(await res.text()).toContain("Sign-in is not set up on this site yet");
    const st = await (await status(new Request("https://brief-ready.vercel.app/api/status", { headers: { host: "brief-ready.vercel.app" } }))).json();
    expect(st.data.localDev).toBe(false);
    expect(st.data.accounts).toBe(null);
  });

  it("rejects invalid input with 400", async () => {
    expect((await analyze(req({ text: "hi" }))).status).toBe(400);
    expect((await analyze(req("not json"))).status).toBe(400);
  });

  it("returns 503 when the key is missing", async () => {
    delete process.env.GEMINI_API_KEY;
    const r = await analyze(req({ text: BUSINESS_REQUEST }));
    expect(r.status).toBe(503);
    expect((await r.json()).error.code).toBe("not_configured");
    process.env.GEMINI_API_KEY = "unit-test-key";
  });

  it("streams real stages then a verified result", async () => {
    global.fetch = vi.fn().mockResolvedValue(geminiReply(JSON.stringify(goodBusiness))) as typeof fetch;
    const lines = await ndjson(await analyze(req({ text: BUSINESS_REQUEST, projectType: "website", maskEnabled: true })));
    expect(lines.map((l) => l.stage ?? l.type)).toEqual(["reading", "extracting", "vague", "validating", "result"]);
    const call = (global.fetch as ReturnType<typeof vi.fn>).mock.calls.find((c) => String(c[0]).includes(":generateContent"))!;
    expect(call[1].headers["x-goog-api-key"]).toBe("unit-test-key");
    expect(JSON.parse(call[1].body).generationConfig.temperature).toBe(0);
  });

  it("maps provider 429 to rate_limited and a busy 500 (after retries) to provider_error", async () => {
    process.env.GEMINI_FALLBACK_MODELS = "none"; // one model, so call counts are exact
    process.env.BRIEFREADY_RULES_FALLBACK = "off"; // test the AI error itself
    vi.useFakeTimers();
    try {
      global.fetch = vi.fn().mockResolvedValue(new Response("{}", { status: 429 })) as typeof fetch;
      let p = ndjson(await analyze(req({ text: BUSINESS_REQUEST })));
      await vi.runAllTimersAsync();
      let lines = await p;
      expect(lines.at(-1).error.code).toBe("rate_limited");
      expect(genCalls()).toBe(1);

      global.fetch = vi.fn().mockImplementation(async () => new Response("{}", { status: 500 })) as typeof fetch;
      p = ndjson(await analyze(req({ text: BUSINESS_REQUEST })));
      await vi.runAllTimersAsync();
      lines = await p;
      expect(lines.at(-1).error.code).toBe("provider_error");
      expect(lines.at(-1).error.message).toMatch(/Gemini is busy right now/);
      expect(lines.some((l: { stage?: string }) => l.stage === "busy")).toBe(true);
      expect(genCalls()).toBe(2); // one model: first try + one retry
    } finally {
      vi.useRealTimers();
      delete process.env.GEMINI_FALLBACK_MODELS;
      delete process.env.BRIEFREADY_RULES_FALLBACK;
    }
  });

  it("maps timeouts and empty output", async () => {
    process.env.GEMINI_FALLBACK_MODELS = "none";
    process.env.BRIEFREADY_RULES_FALLBACK = "off";
    vi.useFakeTimers();
    try {
      global.fetch = vi.fn().mockRejectedValue(Object.assign(new Error("aborted"), { name: "AbortError" })) as typeof fetch;
      let p = ndjson(await analyze(req({ text: BUSINESS_REQUEST })));
      await vi.runAllTimersAsync();
      let lines = await p;
      expect(lines.at(-1).error.code).toBe("timeout");

      global.fetch = vi.fn().mockImplementation(async () => new Response(JSON.stringify({ candidates: [] }), { status: 200 })) as typeof fetch;
      p = ndjson(await analyze(req({ text: BUSINESS_REQUEST })));
      await vi.runAllTimersAsync();
      lines = await p;
      expect(lines.at(-1).error.code).toBe("empty_output");
    } finally {
      vi.useRealTimers();
      delete process.env.GEMINI_FALLBACK_MODELS;
      delete process.env.BRIEFREADY_RULES_FALLBACK;
    }
  });

  it("falls back to a labelled rule-based draft when Gemini stays busy", async () => {
    process.env.GEMINI_FALLBACK_MODELS = "none";
    delete process.env.BRIEFREADY_RULES_FALLBACK;
    vi.useFakeTimers();
    try {
      global.fetch = vi.fn().mockImplementation(async () => new Response("{}", { status: 503 })) as typeof fetch;
      const p = ndjson(await analyze(req({ text: BUSINESS_REQUEST })));
      await vi.runAllTimersAsync();
      const lines = await p;
      expect(lines.some((l: { stage?: string }) => l.stage === "fallback")).toBe(true);
      const result = lines.at(-1);
      expect(result.type).toBe("result");
      expect(result.data.engine).toBe("rules");
      expect(result.data.model).toBe("built-in rules");
      expect(result.data.engineNote).toMatch(/Gemini is busy/);
      expect(result.data.guard.rejected).toBe(0);
    } finally {
      vi.useRealTimers();
      delete process.env.GEMINI_FALLBACK_MODELS;
    }
  });

  it("drift route validates input, verifies quotes and never trusts unknown scope ids", async () => {
    expect((await drift(req({ message: "hi", scope: [] }))).status).toBe(400);
    global.fetch = vi.fn().mockImplementation(async (url: string) =>
      String(url).includes(":generateContent")
        ? geminiReply(JSON.stringify({ summary: "Adds a blog.", items: [
            { title: "Blog", kind: "new", quote: "add a blog", relatedScopeId: null, explanation: "Not agreed." },
            { title: "Pages", kind: "change", quote: "8 pages", relatedScopeId: "not-a-real-id", explanation: "Was five." },
            { title: "Shop", kind: "new", quote: "an online shop", relatedScopeId: null, explanation: "Invented." },
          ] }))
        : new Response("{}", { status: 404 }),
    ) as typeof fetch;
    const body = { message: "Please add a blog, and we need 8 pages now.", projectType: "website", scope: [{ id: "f2", title: "Five pages", status: "confirmed", quote: "5 pages" }] };
    const j = await (await drift(req(body))).json();
    expect(j.ok).toBe(true);
    expect(j.data.engine).toBe("ai");
    expect(j.data.items.map((i: { title: string; kind: string }) => [i.title, i.kind])).toEqual([["Blog", "new"], ["Pages", "new"]]);
    expect(j.data.guard).toEqual({ proposed: 3, verified: 2, rejected: 1 });
  });

  it("drift route falls back to a labelled rule-based check when Gemini stays busy", async () => {
    delete process.env.BRIEFREADY_RULES_FALLBACK;
    process.env.GEMINI_FALLBACK_MODELS = "none";
    vi.useFakeTimers();
    try {
      global.fetch = vi.fn().mockImplementation(async () => new Response("{}", { status: 503 })) as typeof fetch;
      const p = drift(req({ message: "Please add a blog, and we need 8 pages now.", scope: [{ id: "f2", title: "Five pages", status: "confirmed", checklistKey: "quantity", quote: "5 pages" }] }));
      await vi.runAllTimersAsync();
      const j = await (await p).json();
      expect(j.ok).toBe(true);
      expect(j.data.engine).toBe("rules");
      expect(j.data.engineNote).toMatch(/Gemini is busy/);
      expect(j.data.items.find((i: { evidence: { quote: string } }) => i.evidence.quote === "8 pages")).toMatchObject({ kind: "change" });
    } finally {
      vi.useRealTimers();
      delete process.env.GEMINI_FALLBACK_MODELS;
    }
  });

  it("answer route validates and verifies the reply quote", async () => {
    global.fetch = vi.fn().mockResolvedValue(
      geminiReply(JSON.stringify({ verdict: "clear", quote: "15 March 2027", resolvedValue: "15 March 2027", proposedStatus: "confirmed", explanation: "Date." })),
    ) as typeof fetch;
    const j = await (await answer(req({ question: "When?", findingTitle: "Launch date", answer: "Go live 15 March 2027 please" }))).json();
    expect(j.ok).toBe(true);
    expect(j.data.verdict).toBe("clear");
    expect(j.data.evidence.quote).toBe("15 March 2027");
    expect((await answer(req({ question: "When?", answer: "" }))).status).toBe(400);
  });
});
