import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { processAnalysis, processAnswer, validateModelAnalysis } from "@/lib/analysis-core";
import { CHECKLIST } from "@/lib/checklist";
import { analyzeRequest, reviewAnswer } from "@/lib/server/run";
import { GeminiError, parseModelJson } from "@/lib/server/gemini";
import { BUSINESS_REQUEST, fabricated, goodBusiness } from "../fixtures/model-outputs";

const asText = (o: unknown) => JSON.stringify(o);

describe("processAnalysis (Quote Guard + checklist + vague terms)", () => {
  const v = validateModelAnalysis(goodBusiness);
  if (!v.ok) throw new Error(v.issues);
  const a = processAnalysis(BUSINESS_REQUEST, true, "website", v.value, "test-model");

  it("verifies real quotes with correct offsets into the original", () => {
    const site = a.findings.find((f) => f.title === "Business website")!;
    expect(site.verification).toBe("verified");
    const e = site.evidence[0];
    expect(BUSINESS_REQUEST.slice(e.start, e.end)).toBe("website for my business");
  });

  it("removes duplicate findings", () => {
    expect(a.findings.filter((f) => f.title === "Business website")).toHaveLength(1);
  });

  it("never attaches quotes to missing or suggested findings", () => {
    for (const f of a.findings.filter((x) => x.status === "missing" || x.status === "suggested")) {
      expect(f.evidence).toHaveLength(0);
      expect(f.verification).toBe("not_applicable");
    }
  });

  it("adds a Missing finding for every checklist key the model skipped", () => {
    for (const c of CHECKLIST) {
      expect(a.findings.some((f) => f.checklistKey === c.key && f.status !== "suggested")).toBe(true);
    }
    expect(a.findings.find((f) => f.checklistKey === "content_provider")?.origin).toBe("checklist");
  });

  it("merges rule and AI vague terms and ignores AI phrases not in the text", () => {
    const phrases = a.vagueFlags.map((f) => f.phrase);
    expect(phrases).toEqual(["modern", "professional", "soon"]);
    expect(a.vagueFlags.find((f) => f.phrase === "modern")?.detectedBy).toBe("rule+ai");
    expect(phrases).not.toContain("cutting-edge");
  });

  it("links vague flags to the finding whose evidence contains them", () => {
    const soon = a.vagueFlags.find((f) => f.phrase === "soon")!;
    expect(a.findings.find((f) => f.id === soon.findingId)?.title).toBe("Launch date");
  });

  it("reports guard statistics", () => {
    expect(a.guard.verified).toBe(a.guard.proposed);
  });

  it("marks findings with fabricated quotes as unverified and keeps the rejected quote for review", () => {
    const vf = validateModelAnalysis(fabricated);
    if (!vf.ok) throw new Error(vf.issues);
    const b = processAnalysis(BUSINESS_REQUEST, true, "website", vf.value, "m");
    const five = b.findings.find((f) => f.title === "Five pages")!;
    expect(five.verification).toBe("unverified");
    expect(five.evidence).toHaveLength(0);
    expect(five.rejectedQuote).toBe("a five page website");
    expect(b.guard.rejected).toBe(2);
  });
});

describe("analyzeRequest (validation, retries, failures)", () => {
  // these tests check the AI failures themselves; the rule-based fallback is tested separately
  beforeAll(() => { process.env.BRIEFREADY_RULES_FALLBACK = "off"; });
  afterAll(() => { delete process.env.BRIEFREADY_RULES_FALLBACK; });
  const input = { text: BUSINESS_REQUEST, projectType: "website" as const, maskEnabled: true };

  it("returns a validated analysis for good output", async () => {
    const gen = vi.fn().mockResolvedValue(asText(goodBusiness));
    const a = await analyzeRequest(input, gen);
    expect(a.findings.length).toBeGreaterThan(5);
    expect(gen).toHaveBeenCalledTimes(1);
  });

  it("accepts JSON wrapped in code fences", async () => {
    const gen = vi.fn().mockResolvedValue("```json\n" + asText(goodBusiness) + "\n```");
    await expect(analyzeRequest(input, gen)).resolves.toBeTruthy();
  });

  it("retries once on malformed output, then succeeds", async () => {
    const gen = vi.fn().mockResolvedValueOnce("not json at all").mockResolvedValueOnce(asText(goodBusiness));
    await expect(analyzeRequest(input, gen)).resolves.toBeTruthy();
    expect(gen).toHaveBeenCalledTimes(2);
  });

  it("fails (no fake success) when output is malformed twice", async () => {
    const gen = vi.fn().mockResolvedValue(asText({ summary: "x" }));
    await expect(analyzeRequest(input, gen)).rejects.toMatchObject({ code: "malformed_output" });
  });

  it("fails when the model returns empty findings", async () => {
    const gen = vi.fn().mockResolvedValue(asText({ summary: "ok", findings: [] }));
    await expect(analyzeRequest(input, gen)).rejects.toBeInstanceOf(GeminiError);
  });

  it("rejects an analysis where no quote could be verified", async () => {
    const gen = vi.fn().mockResolvedValue(asText(fabricated));
    await expect(analyzeRequest(input, gen)).rejects.toMatchObject({ code: "no_verified_evidence" });
  });

  it("passes provider errors through (timeout, rate limit)", async () => {
    const t = vi.fn().mockRejectedValue(new GeminiError("timeout", "slow", true));
    await expect(analyzeRequest(input, t)).rejects.toMatchObject({ code: "timeout" });
    const r = vi.fn().mockRejectedValue(new GeminiError("rate_limited", "busy", true));
    await expect(analyzeRequest(input, r)).rejects.toMatchObject({ code: "rate_limited" });
  });

  it("sends masked text to the model, never the raw email", async () => {
    const gen = vi.fn().mockResolvedValue(asText(goodBusiness));
    await analyzeRequest({ ...input, text: BUSINESS_REQUEST + " Reach me at sam@acme.com." }, gen);
    const prompt = gen.mock.calls[0][0].prompt as string;
    expect(prompt).toContain("[EMAIL_1]");
    expect(prompt).not.toContain("sam@acme.com");
  });
});

describe("answer review", () => {
  it("accepts a clear answer only with verified words from the reply", () => {
    const r = processAnswer("We want to go live on 15 March 2027.", true, {
      verdict: "clear",
      quote: "go live on 15 March 2027",
      resolvedValue: "15 March 2027",
      proposedStatus: "confirmed",
      explanation: "Exact date given.",
    });
    expect(r.verdict).toBe("clear");
    expect(r.evidence?.source).toBe("answer");
    expect(r.proposedStatus).toBe("confirmed");
  });

  it("downgrades a 'clear' verdict to ambiguous when the quote is not in the reply", () => {
    const r = processAnswer("Maybe sometime in spring.", true, {
      verdict: "clear",
      quote: "15 March",
      resolvedValue: "15 March",
      proposedStatus: "confirmed",
      explanation: "Date given.",
    });
    expect(r.verdict).toBe("ambiguous");
    expect(r.evidence).toBeNull();
    expect(r.proposedStatus).toBe("unclear");
  });

  it("reviewAnswer validates model output", async () => {
    const gen = vi.fn().mockResolvedValue(asText({ verdict: "ambiguous", quote: "next month", resolvedValue: null, proposedStatus: "unclear", explanation: "Not a date." }));
    const r = await reviewAnswer({ question: "When?", findingTitle: "Launch date", answer: "Probably next month", maskEnabled: true }, gen);
    expect(r.verdict).toBe("ambiguous");
  });
});

describe("parseModelJson", () => {
  it("extracts JSON surrounded by prose", () => {
    expect(parseModelJson('Here you go: {"a":1} thanks')).toEqual({ a: 1 });
  });
  it("throws malformed_output for garbage", () => {
    expect(() => parseModelJson("nothing here")).toThrow(GeminiError);
  });
});

describe("six-dimension coverage (Round 2)", () => {
  const v = validateModelAnalysis(goodBusiness);
  if (!v.ok) throw new Error(v.issues);
  const a = processAnalysis(BUSINESS_REQUEST, true, "website", v.value, "test-model");

  it("adds Missing technical findings when the request is silent about platform and hosting", () => {
    const tech = a.findings.filter((f) => f.dimension === "technical");
    expect(tech.map((f) => f.checklistKey).sort()).toEqual(["hosting", "platform"]);
    for (const f of tech) {
      expect(f.status).toBe("missing");
      expect(f.evidence).toHaveLength(0);
      expect(f.clarificationQuestion).toBeTruthy();
    }
  });

  it("covers every checklist key, across all six dimensions", () => {
    const keys = new Set(a.findings.map((f) => f.checklistKey));
    for (const c of CHECKLIST) expect(keys.has(c.key)).toBe(true);
    expect(new Set(CHECKLIST.map((c) => c.dimension)).size).toBe(6);
  });
});
