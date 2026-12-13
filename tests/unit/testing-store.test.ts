import { describe, expect, it } from "vitest";
import { sessionsCsv, summariseSessions, type TestSession } from "@/lib/testing-store";

const base: TestSession = { id: "a", tester: "R.K.", work: "web dev", consentToQuote: true, startedAt: "2026-12-01T10:00:00.000Z", endedAt: "2026-12-01T10:05:00.000Z", seconds: 300, finished: true, neededHelp: false, rating: 4, stuck: "", confusing: "", missing: "", quote: "Saves me a call", notes: "" };

describe("user testing summary", () => {
  it("is empty with no finished sessions, and ignores a running one", () => {
    expect(summariseSessions([])).toMatchObject({ sessions: 0, avgRating: null, avgSeconds: null });
    expect(summariseSessions([{ ...base, endedAt: null, seconds: null }]).sessions).toBe(0);
  });
  it("averages only what was entered and counts help honestly", () => {
    const s = summariseSessions([
      base,
      { ...base, id: "b", seconds: 500, rating: 2, neededHelp: true },
      { ...base, id: "c", seconds: 900, finished: false, rating: null },
    ]);
    expect(s).toEqual({ sessions: 3, finished: 2, withoutHelp: 1, avgRating: 3, avgSeconds: 400, quotable: 3 });
  });
  it("never exports a quote without consent, and escapes CSV", () => {
    const csv = sessionsCsv([{ ...base, consentToQuote: false, quote: "secret" }, { ...base, quote: 'He said "nice", ok' }]);
    expect(csv).not.toContain("secret");
    expect(csv).toContain("(no consent)");
    expect(csv).toContain('"He said ""nice"", ok"');
  });
});
