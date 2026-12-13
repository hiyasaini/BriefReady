import { describe, expect, it } from "vitest";
import { detectVagueTerms } from "@/lib/vague-terms";

describe("Vague-term rules", () => {
  it("flags the sample request's vague words with exact offsets", () => {
    const t = "I need a modern website for my business. Make it look professional and launch it soon.";
    const hits = detectVagueTerms(t);
    expect(hits.map((h) => h.phrase)).toEqual(["modern", "professional", "soon"]);
    for (const h of hits) expect(t.slice(h.start, h.end)).toBe(h.phrase);
  });

  it("handles ASAP, multi-word phrases and case", () => {
    const t = "Needs to be User-Friendly and ready ASAP with everything included.";
    expect(detectVagueTerms(t).map((h) => h.phrase)).toEqual(["User-Friendly", "ASAP", "everything"]);
  });

  it("does not match inside other words", () => {
    expect(detectVagueTerms("The modernisation of cleaning schedules").length).toBe(0);
  });

  it("flags quantities and speed in the logo sample", () => {
    const t = "I need a premium, clean logo for my new brand. Give me a few options quickly.";
    expect(detectVagueTerms(t).map((h) => h.ruleId)).toEqual(["premium", "clean", "few", "soon"]);
  });
});

describe("technical vague terms", () => {
  it("flags unmeasurable technical words", async () => {
    const { detectVagueTerms } = await import("@/lib/vague-terms");
    const hits = detectVagueTerms("It must be secure, scalable and load fast on phones.");
    expect(hits.map((h) => [h.phrase, h.dimension])).toEqual([
      ["secure", "technical"],
      ["scalable", "technical"],
      ["load fast", "technical"],
    ]);
  });
});
