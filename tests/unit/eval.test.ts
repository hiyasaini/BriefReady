import { describe, expect, it } from "vitest";
import { processAnalysis } from "@/lib/analysis-core";
import { predicted, scoreRequest, summarise, type EvalDataset } from "@/lib/eval";
import { ruleBasedAnalysis } from "@/lib/rules-analysis";

const req = { id: "t1", projectType: "website" as const, language: "en", text: "I need a modern website for my business. Make it look professional and launch it soon.", labels: { deliverable: "confirmed" as const, visual_style: "unclear" as const, deadline: "unclear" as const }, vague: ["modern", "soon"] };
const analysis = processAnalysis(req.text, true, "website", ruleBasedAnalysis(req.text, "website"), "built-in rules");

describe("accuracy evaluation", () => {
  it("reads one status per checklist decision, missing by default", () => {
    const p = predicted(analysis);
    expect(p.deliverable).toBe("confirmed");
    expect(p.deadline).toBe("unclear");
    expect(p.revisions).toBe("missing");
  });

  it("scores a request against its labels", () => {
    const r = scoreRequest(req, analysis);
    expect(r.mismatches).toEqual([]);
    expect(r.vagueFound).toEqual(["modern", "soon"]);
    expect(r.quotes.shownNotInRequest).toBe(0);
  });

  it("summarises agreement, open points caught, failures and quotes honestly", () => {
    const ds: EvalDataset = { version: 1, labelledBy: "test", requests: [req, { ...req, id: "t2" }] };
    const ok = scoreRequest(req, analysis);
    const failed = { ...ok, id: "t2", ok: false, error: "busy", mismatches: [] };
    const s = summarise(ds, [ok, failed], "rules", "built-in rules");
    expect(s.requests).toBe(2);
    expect(s.failed).toBe(1);
    expect(s.agreement).toEqual({ correct: 13, total: 13 }); // a failed request is not counted as correct
    expect(s.needsQuestion.shouldAsk).toBe(12);
    expect(s.needsQuestion.caught).toBe(12);
    expect(s.vague).toEqual({ found: 2, total: 2 });
  });
});
