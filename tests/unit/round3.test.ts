import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { processAnalysis, validateModelAnalysis } from "@/lib/analysis-core";
import { generateBriefDoc } from "@/lib/brief";
import { addSection, listSections, regenerateSection, removeSection } from "@/lib/brief-sections";
import { detectForSharing, redactForSharing } from "@/lib/privacy";
import { computeRisks } from "@/lib/risks";
import type { Project } from "@/lib/schemas";
import { ExtractError, extractText, kindFor } from "@/lib/server/extract";
import { BUSINESS_REQUEST, goodBusiness } from "../fixtures/model-outputs";

function project(text = BUSINESS_REQUEST): Project {
  const v = validateModelAnalysis(goodBusiness);
  if (!v.ok) throw new Error("bad fixture");
  return {
    id: "p1", name: "Business Website", projectType: "website", createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z",
    isSample: true, request: { original: text, maskEnabled: true },
    analysis: processAnalysis(text, true, "website", v.value, "m"),
    revision: 1, brief: null, questions: [], answers: [], decisions: [], history: [],
  };
}

describe("Cost Risk Flags", () => {
  it("flags open risks from real findings, with quotes taken from the request", () => {
    const p = project();
    const risks = computeRisks(p);
    const open = risks.filter((r) => !r.cleared);
    expect(open.map((r) => r.id)).toEqual(expect.arrayContaining(["deliverables", "timeline", "content", "revisions", "support"]));
    for (const r of risks) for (const e of r.evidence) expect(p.request.original.slice(e.start, e.end)).toBe(e.quote);
    const timeline = risks.find((r) => r.id === "timeline")!;
    expect(timeline.evidence.map((e) => e.quote)).toContain("launch it soon");
  });

  it("never mentions money amounts", () => {
    const text = JSON.stringify(computeRisks(project()));
    expect(text).not.toMatch(/[₹$€£]\s?\d|\d+\s?(?:rupees|dollars|usd|inr)/i);
  });

  it("clears a risk once its related findings are confirmed with evidence", () => {
    const p = project();
    for (const f of p.analysis!.findings) if (f.checklistKey === "handover") Object.assign(f, { status: "confirmed", verification: "verified" });
    expect(computeRisks(p).find((r) => r.id === "support")!.cleared).toBe(true);
  });

  it("reports integrations when the client mentions services such as payments", () => {
    const p = project("I need an online store with product pages and payment integration. It should be ready ASAP.");
    const r = computeRisks(p).find((x) => x.id === "integrations")!;
    expect(r.severity).toBe("high");
    expect(r.evidence.map((e) => e.quote.toLowerCase())).toEqual(expect.arrayContaining(["payment", "integration"]));
  });
});

describe("Brief sections", () => {
  const doc = generateBriefDoc(project());

  it("has technical, assumptions, exclusions and approval sections", () => {
    const keys = listSections(doc).map((s) => s.key);
    expect(keys).toEqual(expect.arrayContaining(["technical requirements", "assumptions", "exclusions", "open questions", "approval"]));
  });

  it("regenerates one section without touching edits elsewhere", () => {
    const edited = JSON.parse(JSON.stringify(doc));
    const ov = listSections(edited).find((s) => s.key === "project overview")!;
    edited.content.splice(ov.start + 1, 0, { type: "paragraph", content: [{ type: "text", text: "MY EDIT" }] });
    const tl = listSections(edited).find((s) => s.key === "timeline")!;
    edited.content[tl.start + 1] = { type: "paragraph", content: [{ type: "text", text: "BROKEN" }] };
    const next = regenerateSection(edited, doc, "timeline") as typeof doc;
    const s = JSON.stringify(next);
    expect(s).toContain("MY EDIT");
    expect(s).not.toContain("BROKEN");
  });

  it("adds a section before Approval and removes one", () => {
    const added = addSection(doc, "Payment terms");
    const keys = listSections(added).map((s) => s.key);
    expect(keys.indexOf("payment terms")).toBe(keys.indexOf("approval") - 1);
    expect(listSections(removeSection(added, "payment terms")).map((s) => s.key)).not.toContain("payment terms");
  });
});

describe("Share-safe redaction", () => {
  const text = "Contact Rhea at rhea@shop.in or +91 98765 43210. Studio: 12 MG Road, Indore 452001. PAN ABCDE1234F.";

  it("detects emails, phones, likely addresses, ID numbers and custom terms", () => {
    const kinds = detectForSharing(text, ["Rhea"]).map((i) => i.kind);
    expect(kinds).toEqual(expect.arrayContaining(["email", "phone", "address", "id_number", "custom"]));
  });

  it("redacts only the selected items and leaves the input unchanged", () => {
    const items = detectForSharing(text, ["Rhea"]);
    const out = redactForSharing(text, items.filter((i) => i.kind !== "custom"));
    expect(out).not.toContain("rhea@shop.in");
    expect(out).not.toContain("98765");
    expect(out).not.toContain("ABCDE1234F");
    expect(out).toContain("Rhea");
    expect(text).toContain("rhea@shop.in");
  });
});

describe("Document import", () => {
  it("extracts text from a Word file", async () => {
    const bytes = new Uint8Array(await readFile("tests/fixtures/client-request.docx"));
    const text = await extractText(kindFor("request.docx", bytes), bytes);
    expect(text).toContain("online store for my candles");
    expect(text).toContain("Launch ASAP");
  });

  it("extracts text from a PDF", async () => {
    const bytes = new Uint8Array(await readFile("tests/fixtures/client-request.pdf"));
    const text = await extractText(kindFor("request.pdf", bytes), bytes);
    expect(text).toContain("booking website for our salon");
  });

  it("rejects disguised and unsupported files", () => {
    const fakePdf = new TextEncoder().encode("not really a pdf");
    expect(() => kindFor("x.pdf", fakePdf)).toThrow(ExtractError);
    expect(() => kindFor("x.exe", fakePdf)).toThrow(/Unsupported/);
    expect(() => kindFor("old.doc", fakePdf)).toThrow(/\.docx/);
    expect(() => kindFor("bin.txt", new Uint8Array([104, 0, 105]))).toThrow(/plain text/);
  });
});

describe("PDF export", () => {
  it("builds a branded multi-section PDF from the saved brief, readable as text", async () => {
    const { briefToPdf } = await import("@/lib/pdf");
    const doc = generateBriefDoc(project());
    const bytes = await briefToPdf(doc, { projectName: "Business Website", clarity: "20%" });
    expect(bytes.length).toBeGreaterThan(2000);
    const { extractText: pdfText, getDocumentProxy } = await import("unpdf");
    const pdf = await getDocumentProxy(new Uint8Array(bytes));
    const { text } = await pdfText(pdf, { mergePages: true });
    const t = Array.isArray(text) ? text.join(" ") : text;
    for (const s of ["BRIEFREADY", "Business Website", "Confirmed Deliverables", "Technical Requirements", "Assumptions", "Exclusions", "Open Questions", "Approval", "Page 1 of"]) expect(t).toContain(s);
  });

  it("replaces characters standard PDF fonts cannot encode instead of failing", async () => {
    const { toWinAnsi } = await import("@/lib/pdf");
    expect(toWinAnsi("Budget ₹40,000 → launch ✓ 🚀 “quoted”")).toBe("Budget Rs.40,000 -> launch [x] ? “quoted”");
  });
});
