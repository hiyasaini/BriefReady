import "server-only";

/**
 * Safe text extraction from uploaded client documents.
 * - Only .txt, .md, .eml, .pdf and .docx; checked by extension AND by file signature.
 * - 2 MB limit. Text is returned to the browser only; nothing is stored or logged.
 * - Extracted text is untrusted client data: it is analysed, never followed as instructions.
 */
export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
export const MAX_TEXT_CHARS = 6000;

export type ExtractKind = "text" | "pdf" | "docx";
export class ExtractError extends Error {
  constructor(message: string) {
    super(message);
  }
}

export function kindFor(name: string, bytes: Uint8Array): ExtractKind {
  const ext = name.slice(name.lastIndexOf(".")).toLowerCase();
  const sig = (s: number[]) => s.every((b, i) => bytes[i] === b);
  if (ext === ".pdf") {
    if (!sig([0x25, 0x50, 0x44, 0x46])) throw new ExtractError("This file is named .pdf but is not a PDF.");
    return "pdf";
  }
  if (ext === ".docx") {
    if (!sig([0x50, 0x4b, 0x03, 0x04])) throw new ExtractError("This file is named .docx but is not a Word document.");
    return "docx";
  }
  if ([".txt", ".md", ".eml"].includes(ext)) {
    if (bytes.subarray(0, 4096).includes(0)) throw new ExtractError("This file does not look like plain text.");
    return "text";
  }
  if (ext === ".doc") throw new ExtractError("Old .doc files are not supported. Save it as .docx or PDF, or paste the text.");
  throw new ExtractError("Unsupported file type. Upload .txt, .md, .eml, .pdf or .docx, or paste the text.");
}

export async function extractText(kind: ExtractKind, bytes: Uint8Array): Promise<string> {
  let text = "";
  if (kind === "text") {
    text = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  } else if (kind === "pdf") {
    const { extractText: pdfText, getDocumentProxy } = await import("unpdf");
    const pdf = await getDocumentProxy(bytes);
    if (pdf.numPages > 30) throw new ExtractError("This PDF has more than 30 pages. Paste the relevant part of the message instead.");
    const r = await pdfText(pdf, { mergePages: true });
    text = Array.isArray(r.text) ? r.text.join("\n") : r.text;
  } else {
    const mammoth = await import("mammoth");
    const r = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
    text = r.value;
  }
  text = text.replace(/\r\n?/g, "\n").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (!text) throw new ExtractError(kind === "pdf" ? "No readable text found. If this is a scanned PDF, upload it in the app, which reads scans on your device, or paste the text." : "No readable text found in this file.");
  return text;
}
