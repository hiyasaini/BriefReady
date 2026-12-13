import { describe, expect, it } from "vitest";
import { changeRequestNote, processDrift, ruleBasedDrift } from "@/lib/drift";
import type { DriftRequest } from "@/lib/schemas";

const scope: DriftRequest["scope"] = [
  { id: "f1", title: "Business website", status: "confirmed", checklistKey: "deliverable", quote: "website for my business" },
  { id: "f2", title: "Five pages", status: "confirmed", checklistKey: "quantity", quote: "5 pages" },
  { id: "f3", title: "Launch date", status: "unclear", checklistKey: "deadline", quote: "launch it soon" },
];
const input: DriftRequest = { message: "Love it! Can you also add a blog? We now need 8 pages, and it must be live by 15 January 2027.", projectType: "website", maskEnabled: true, scope };

describe("Scope Drift Detector", () => {
  it("keeps only points whose quote is in the message, and checks every scope link", () => {
    const check = processDrift(input, {
      summary: "Two points go beyond scope.",
      items: [
        { title: "Blog", kind: "new", quote: "add a blog", relatedScopeId: null, explanation: "Not agreed." },
        { title: "More pages", kind: "change", quote: "8 pages", relatedScopeId: "f2", explanation: "Was 5." },
        { title: "Launch date", kind: "answers", quote: "15 January 2027", relatedScopeId: "f3", explanation: "Gives the date." },
        { title: "Mobile app", kind: "new", quote: "a mobile app too", relatedScopeId: null, explanation: "Invented." },
        { title: "Bad link", kind: "change", quote: "Love it", relatedScopeId: "nope", explanation: "Unknown id." },
      ],
    }, "test-model");
    expect(check.guard).toEqual({ proposed: 5, verified: 4, rejected: 1 });
    expect(check.items.map((i) => [i.title, i.kind, i.related?.id ?? null])).toEqual([
      ["Bad link", "new", null], // a change needs a real agreed item; without one it is treated as new
      ["Blog", "new", null],
      ["More pages", "change", "f2"],
      ["Launch date", "answers", "f3"],
    ]);
    for (const i of check.items) expect(input.message.slice(i.evidence.start, i.evidence.end)).toBe(i.evidence.quote);
  });

  it("downgrades kinds that do not fit their link", () => {
    const check = processDrift(input, {
      summary: "x",
      items: [
        { title: "Date", kind: "change", quote: "15 January 2027", relatedScopeId: "f3", explanation: "f3 is open, so this answers it" },
        { title: "Site", kind: "answers", quote: "Love it", relatedScopeId: "f1", explanation: "f1 is agreed, so this is in scope" },
      ],
    }, "m");
    expect(check.items.map((i) => i.kind)).toEqual(["in_scope", "answers"]);
  });

  it("rule-based fallback sorts stated points against the scope", () => {
    const out = ruleBasedDrift(input);
    const by = (q: string) => out.items.find((i) => i.quote.includes(q));
    expect(by("blog")?.kind).toBe("new");
    expect(by("8 pages")).toMatchObject({ kind: "change", relatedScopeId: "f2" });
    expect(by("15 January 2027")).toMatchObject({ kind: "answers", relatedScopeId: "f3" });
    for (const i of out.items) expect(input.message.includes(i.quote)).toBe(true);
  });

  it("drafts a change-request note that asks, and never claims anything was agreed or sent", () => {
    const check = processDrift(input, ruleBasedDrift(input), "built-in rules", "rules");
    const note = changeRequestNote(check);
    expect(note).toMatch(/additional work/);
    expect(note).toMatch(/“add a blog”|blog/i);
    expect(note).toMatch(/we had agreed “5 pages”/);
    expect(note).toMatch(/Once you confirm/);
    expect(note).not.toMatch(/has been sent|already agreed to/i);
  });
});
