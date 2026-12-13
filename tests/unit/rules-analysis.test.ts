import { describe, expect, it } from "vitest";
import { processAnalysis } from "@/lib/analysis-core";
import { ruleBasedAnalysis } from "@/lib/rules-analysis";
import { modelAnalysisSchema } from "@/lib/schemas";

const BUSINESS = "I need a modern website for my business. Make it look professional and launch it soon.";
const STORE = "We need an online store for our bakery with 20 products, a cart and online payments. Built on Shopify, ready by 15 March 2027. I will provide the photos. We already have a domain.";

describe("rule-based draft (used only when Gemini is unavailable)", () => {
  it("returns valid model-shaped output whose every quote is an exact slice of the request", () => {
    for (const text of [BUSINESS, STORE]) {
      const out = ruleBasedAnalysis(text, "website");
      expect(modelAnalysisSchema.safeParse(out).success).toBe(true);
      for (const f of out.findings) if (f.quote) expect(text.includes(f.quote)).toBe(true);
      expect(out.findings.every((f) => f.status !== "suggested")).toBe(true);
    }
  });

  it("finds the deliverable and flags vague words as unclear", () => {
    const out = ruleBasedAnalysis(BUSINESS, "website");
    const deliverable = out.findings.find((f) => f.checklistKey === "deliverable");
    expect(deliverable).toMatchObject({ status: "confirmed", quote: "website for my business", isDeliverable: true });
    const unclear = out.findings.filter((f) => f.status === "unclear").map((f) => f.quote);
    expect(unclear).toEqual(expect.arrayContaining(["modern", "soon"]));
  });

  it("finds stated quantities, features, dates, platform, content provider and hosting", () => {
    const out = ruleBasedAnalysis(STORE, "ecommerce");
    const byKey = (k: string) => out.findings.filter((f) => f.checklistKey === k);
    expect(byKey("quantity")[0]?.quote).toBe("20 products");
    expect(byKey("features").map((f) => f.quote)).toEqual(expect.arrayContaining(["cart", "online payments"]));
    expect(byKey("deadline")[0]?.quote).toMatch(/15 March 2027/);
    expect(byKey("platform")[0]?.quote).toBe("Shopify");
    expect(byKey("content_provider")[0]?.status).toBe("confirmed");
    expect(byKey("hosting")[0]?.status).toBe("confirmed");
  });

  it("goes through the same Quote Guard and checklist, so gaps become missing with questions", () => {
    const a = processAnalysis(BUSINESS, true, "website", ruleBasedAnalysis(BUSINESS, "website"), "built-in rules");
    expect(a.guard.rejected).toBe(0);
    expect(a.findings.filter((f) => f.status === "confirmed" || f.status === "unclear").every((f) => f.verification === "verified")).toBe(true);
    expect(a.findings.some((f) => f.status === "missing" && f.checklistKey === "quantity")).toBe(true);
  });

  it("does not treat a phrase like 'would like it on WordPress' as a visual reference", () => {
    const out = ruleBasedAnalysis("We would like it on WordPress, inspired by Notion.", "website");
    const refs = out.findings.filter((f) => f.checklistKey === "visual_style").map((f) => f.quote);
    expect(refs).toEqual(["inspired by Notion"]);
  });
});
