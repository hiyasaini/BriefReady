import { describe, expect, it } from "vitest";
import { detectSensitive, mapSpanToOriginal, maskText, redactForDisplay } from "@/lib/privacy";

describe("Privacy mask", () => {
  const text = "Email me at priya.k@studio.in or call +91 98765 43210. Budget 25000, 5 pages, launch 2026.";

  it("detects emails and phone numbers but not prices, counts or years", () => {
    const hits = detectSensitive(text);
    expect(hits.map((h) => h.kind)).toEqual(["email", "phone"]);
  });

  it("masks with tokens and leaves the original untouched", () => {
    const r = maskText(text, true);
    expect(r.masked).toContain("[EMAIL_1]");
    expect(r.masked).toContain("[PHONE_1]");
    expect(r.masked).not.toContain("priya.k@studio.in");
    expect(text).toContain("priya.k@studio.in");
    expect(r.items).toHaveLength(2);
  });

  it("does nothing when disabled", () => {
    expect(maskText(text, false).masked).toBe(text);
  });

  it("maps spans in masked text back to the original", () => {
    const r = maskText(text, true);
    const q = "call [PHONE_1]";
    const ms = r.masked.indexOf(q);
    const span = mapSpanToOriginal(r.segments, ms, ms + q.length);
    expect(text.slice(span.start, span.end)).toBe("call +91 98765 43210");
    const b = r.masked.indexOf("Budget 25000");
    const s2 = mapSpanToOriginal(r.segments, b, b + 12);
    expect(text.slice(s2.start, s2.end)).toBe("Budget 25000");
  });

  it("redacts values for display", () => {
    expect(redactForDisplay("priya.k@studio.in", "email")).toMatch(/^p•+@studio\.in$/);
    expect(redactForDisplay("+91 98765 43210", "phone").endsWith("210")).toBe(true);
  });
});
