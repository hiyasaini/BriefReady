import { describe, expect, it } from "vitest";
import { tidy } from "@/lib/ocr";

describe("OCR text clean-up", () => {
  it("joins line wraps inside a paragraph but keeps paragraphs", () => {
    expect(tidy("We need a modern\nwebsite with  a menu.\n\n\n\nBudget is\r\nRs 60,000.  \n", true)).toBe("We need a modern website with a menu.\n\nBudget is Rs 60,000.");
  });
  it("keeps line breaks from a PDF text layer", () => {
    expect(tidy("Line one\nLine two\n", false)).toBe("Line one\nLine two");
  });
});
