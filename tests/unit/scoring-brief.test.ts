import { describe, expect, it } from "vitest";
import { processAnalysis, validateModelAnalysis } from "@/lib/analysis-core";
import { docToMarkdown, generateBriefDoc } from "@/lib/brief";
import { composeClientMessage, generateQuestions } from "@/lib/questions";
import { scoreScope } from "@/lib/scoring";
import type { Finding, Project } from "@/lib/schemas";
import { BUSINESS_REQUEST, goodBusiness } from "../fixtures/model-outputs";

function project(): Project {
  const v = validateModelAnalysis(goodBusiness);
  if (!v.ok) throw new Error("bad fixture");
  return {
    id: "p1", name: "Business Website", projectType: "website", createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z",
    isSample: true, request: { original: BUSINESS_REQUEST, maskEnabled: true },
    analysis: processAnalysis(BUSINESS_REQUEST, true, "website", v.value, "m"),
    revision: 1, brief: null, questions: [], answers: [], history: [],
  };
}

const f = (status: Finding["status"], dimension: Finding["dimension"], verification: Finding["verification"] = "verified"): Finding => ({
  id: Math.random().toString(36), title: "x", status, dimension, checklistKey: null, isDeliverable: false, priority: "medium",
  explanation: "", clarificationQuestion: null, evidence: [], verification, origin: "ai",
});

describe("Scope X-Ray scoring", () => {
  it("uses the documented formula", () => {
    const s = scoreScope([f("confirmed", "design"), f("unclear", "design"), f("missing", "design"), f("missing", "design")]);
    const d = s.dimensions.find((x) => x.dimension === "design")!;
    expect(d.score).toBe(38); // (1 + 0.5) / 4 = 37.5%
    expect(d.level).toBe("low");
  });

  it("reports insufficient information when a dimension has only missing items", () => {
    const s = scoreScope([f("missing", "timeline"), f("missing", "timeline")]);
    expect(s.dimensions.find((x) => x.dimension === "timeline")!.level).toBe("insufficient");
  });

  it("treats an unverified 'confirmed' finding as unclear", () => {
    const s = scoreScope([f("confirmed", "content", "unverified")]);
    expect(s.dimensions.find((x) => x.dimension === "content")!.unclear).toBe(1);
  });

  it("ignores suggestions", () => {
    const s = scoreScope([f("suggested", "design"), f("confirmed", "design")]);
    expect(s.dimensions.find((x) => x.dimension === "design")!.total).toBe(1);
  });

  it("gives the vague sample a low overall score", () => {
    expect(scoreScope(project().analysis!.findings).overall).toBeLessThan(40);
  });
});

describe("Brief generation", () => {
  const p = project();
  const md = docToMarkdown(generateBriefDoc(p));

  it("contains all nine required sections", () => {
    for (const s of ["Project Overview", "Confirmed Deliverables", "Functional Requirements", "Design Direction", "Timeline", "Content Requirements", "Responsibilities", "Definition of Done", "Open Questions"]) {
      expect(md).toContain(s);
    }
  });

  it("lists only verified confirmed deliverables as agreed", () => {
    const section = md.split("## 2. Confirmed Deliverables")[1].split("## 3.")[0];
    expect(section).toContain("Business website");
    expect(section).not.toContain("Launch date");
  });

  it("marks unclear items 'To be confirmed' and missing ones 'Unresolved'", () => {
    expect(md).toMatch(/\*\*To be confirmed: \*\*Launch date/);
    expect(md).toMatch(/\*\*Unresolved: \*\*Number of pages/);
  });

  it("keeps suggestions in a separate, labelled section", () => {
    const [agreed, sugg] = md.split("AI Suggestions — not agreed scope");
    expect(sugg).toContain("Contact form");
    expect(agreed).not.toContain("Contact form");
  });
});

describe("Questions and client message", () => {
  it("creates one question per unclear/missing finding, high priority first", () => {
    const p = project();
    const qs = generateQuestions(p);
    const expected = p.analysis!.findings.filter((x) => x.status === "unclear" || x.status === "missing").length;
    expect(qs).toHaveLength(expected);
    expect(qs[0].priority).toBe("high");
    expect(generateQuestions({ ...p, questions: qs })).toHaveLength(0);
  });

  it("composes a polite numbered message", () => {
    const p = project();
    const msg = composeClientMessage(p, generateQuestions(p));
    expect(msg.startsWith("Hi,")).toBe(true);
    expect(msg).toContain("1. ");
    expect(msg).toContain("Thank you");
  });
});
