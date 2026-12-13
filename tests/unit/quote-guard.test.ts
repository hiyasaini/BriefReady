import { describe, expect, it } from "vitest";
import { cleanProposedQuote, verifyQuote } from "@/lib/quote-guard";

const SRC = "I need a modern website for my business. Make it look professional and launch it soon.";

describe("Quote Guard", () => {
  it("verifies an exact quote and returns the source's own offsets", () => {
    const m = verifyQuote(SRC, "modern website for my business");
    expect(m).not.toBeNull();
    expect(SRC.slice(m!.start, m!.end)).toBe("modern website for my business");
    expect(m!.matchType).toBe("exact");
  });

  it("rejects fabricated quotes", () => {
    expect(verifyQuote(SRC, "a five-page website with a blog")).toBeNull();
    expect(verifyQuote(SRC, "launch it next Friday")).toBeNull();
  });

  it("rejects quotes that are too short to be evidence", () => {
    expect(verifyQuote(SRC, "a")).toBeNull();
    expect(verifyQuote(SRC, "  ")).toBeNull();
    expect(verifyQuote(SRC, null)).toBeNull();
  });

  it("strips wrapping quote marks the model adds", () => {
    expect(cleanProposedQuote("“launch it soon”")).toBe("launch it soon");
    const m = verifyQuote(SRC, '"launch it soon"');
    expect(m?.quote).toBe("launch it soon");
  });

  it("tolerates whitespace and typographic quote differences but keeps original text", () => {
    const src = "Client said:  “make it\n  pop” please";
    const m = verifyQuote(src, 'make it pop');
    expect(m).not.toBeNull();
    expect(m!.matchType).toBe("normalized");
    expect(src.slice(m!.start, m!.end)).toBe("make it\n  pop");
  });

  it("accepts a case-only difference only when the match is unique", () => {
    expect(verifyQuote("We need a Logo.", "we need a logo")?.matchType).toBe("case_insensitive");
    expect(verifyQuote("FAST. Very Fast.", "fast")).toBeNull(); // 2 case-insensitive hits: ambiguous -> rejected
  });

  it("spreads duplicate phrases across occurrences when one is already taken", () => {
    const src = "Add a page for news and a page for events.";
    const first = verifyQuote(src, "a page")!;
    const second = verifyQuote(src, "a page", [[first.start, first.end]])!;
    expect(first.occurrences).toBe(2);
    expect(second.start).not.toBe(first.start);
  });

  it("never returns the model's wording instead of the source's", () => {
    const src = "Deadline is ‘end of March’.";
    const m = verifyQuote(src, "'end of March'");
    expect(m?.quote).toBe("end of March");
  });
});
