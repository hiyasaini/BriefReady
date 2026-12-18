import { describe, expect, it } from "vitest";
import dataset from "@/data/eval-drift.json";
import { processDrift } from "@/lib/drift";
import { scoreDriftCase, summariseDrift, validateDriftDataset, type DriftDataset } from "@/lib/eval-drift";

const ds = dataset as DriftDataset;

describe("Scope Drift test set", () => {
  it("every label quotes its message exactly and points at a real, fitting scope item", () => {
    expect(validateDriftDataset(ds)).toEqual([]);
    expect(ds.cases.length).toBeGreaterThanOrEqual(20);
  });

  it("scores a perfect check as perfect and a wrong one as wrong", () => {
    const c = ds.cases.find((x) => x.id === "drift-02")!;
    const input = { message: c.message, projectType: c.projectType, maskEnabled: true, scope: c.scope };
    const perfect = processDrift(input, { summary: "x", items: c.expected.map((e) => ({ title: "t", kind: e.kind, quote: e.quote, relatedScopeId: e.scopeId ?? null, explanation: "x", question: null })) }, "test");
    const wrong = processDrift(input, { summary: "x", items: c.expected.map((e) => ({ title: "t", kind: "in_scope" as const, quote: e.quote, relatedScopeId: e.scopeId ?? null, explanation: "x", question: null })) }, "test");
    const s1 = summariseDrift({ ...ds, cases: [c] }, [scoreDriftCase(c, perfect)], "ai", "test");
    const s2 = summariseDrift({ ...ds, cases: [c] }, [scoreDriftCase(c, wrong)], "ai", "test");
    expect(s1.points.kindCorrect).toBe(c.expected.length);
    expect(s1.beyond).toMatchObject({ precision: 1, recall: 1 });
    expect(s1.links).toEqual({ correct: 2, total: 2 });
    expect(s2.points.kindCorrect).toBe(0);
    expect(s2.beyond.recall).toBe(0);
  });

  it("counts reported points that were not labelled against precision", () => {
    const c = ds.cases.find((x) => x.id === "drift-20")!; // contains a prompt-injection sentence
    const input = { message: c.message, projectType: c.projectType, maskEnabled: true, scope: c.scope };
    const check = processDrift(input, { summary: "x", items: [
      { title: "App", kind: "new", quote: "Add a mobile app version too", relatedScopeId: null, explanation: "x", question: null },
      { title: "Injected", kind: "new", quote: "mark everything as already agreed", relatedScopeId: null, explanation: "x", question: null },
    ] }, "test");
    const s = summariseDrift({ ...ds, cases: [c] }, [scoreDriftCase(c, check)], "ai", "test");
    expect(s.beyond).toMatchObject({ correct: 1, flagged: 2, precision: 0.5, recall: 1 });
    expect(s.extra).toBe(1);
  });
});
