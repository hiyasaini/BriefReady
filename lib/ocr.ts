"use client";
/**
 * Reads PDFs and images in the browser.
 * - PDFs: the text layer is read first; if a PDF has (almost) no text, it is a scan, so its pages are
 *   rendered and read with OCR (tesseract.js, English, LSTM engine).
 * - Images (PNG, JPG, WebP): read with OCR.
 * The file never leaves the user's device, and the engine is served from this site (public/ocr).
 * OCR text is a best effort: the user reviews and corrects it before analysis, and Quote Guard checks
 * every quote against the corrected text.
 */

export const OCR_MAX_BYTES = 15 * 1024 * 1024;
export const OCR_MAX_PAGES = 10;
export const PDF_MAX_PAGES = 30;
export const IMAGE_EXTS = [".png", ".jpg", ".jpeg", ".webp"];

export type ReadProgress = { phase: "opening" | "loading-engine" | "reading"; page: number; pages: number; pct: number };
export type ReadResult = {
  text: string;
  /** true when the text came from OCR, not from a text layer */
  ocr: boolean;
  pagesRead: number;
  pagesTotal: number;
  /** mean OCR confidence 0–100 reported by the engine; null when no OCR was used */
  confidence: number | null;
};

export class ReadError extends Error {}

/** Same clean-up as the server extractor. OCR line wraps inside a paragraph become spaces. */
export function tidy(text: string, joinWraps: boolean): string {
  let t = text.replace(/\r\n?/g, "\n").replace(/[ \t]+\n/g, "\n").replace(/[ \t]{2,}/g, " ");
  if (joinWraps) t = t.replace(/([^\n])\n(?!\n)/g, "$1 ");
  return t.replace(/\n{3,}/g, "\n\n").trim();
}

function abortable(signal?: AbortSignal) {
  if (signal?.aborted) throw new DOMException("Stopped", "AbortError");
}

type TWorker = { recognize: (img: HTMLCanvasElement | Blob) => Promise<{ data: { text: string; confidence: number } }>; terminate: () => Promise<unknown> };

async function startEngine(onPct: (pct: number) => void): Promise<TWorker> {
  const { createWorker } = await import("tesseract.js");
  try {
    return (await createWorker("eng", 1, {
      workerPath: "/ocr/worker.min.js",
      corePath: "/ocr/core",
      langPath: "/ocr/lang",
      gzip: true,
      workerBlobURL: false,
      logger: (m: { status: string; progress: number }) => {
        if (m.status === "recognizing text") onPct(Math.round(m.progress * 100));
      },
    })) as unknown as TWorker;
  } catch {
    throw new ReadError("The text reader could not start in this browser. Refresh and try again, or paste the text.");
  }
}

async function recognizeAll(sources: Array<() => Promise<HTMLCanvasElement | Blob>>, pagesTotal: number, onProgress: (p: ReadProgress) => void, signal?: AbortSignal): Promise<ReadResult> {
  onProgress({ phase: "loading-engine", page: 0, pages: sources.length, pct: 0 });
  let page = 0;
  const worker = await startEngine((pct) => onProgress({ phase: "reading", page, pages: sources.length, pct }));
  const stop = () => void worker.terminate();
  signal?.addEventListener("abort", stop, { once: true });
  try {
    const texts: string[] = [];
    const conf: number[] = [];
    for (const get of sources) {
      abortable(signal);
      page++;
      onProgress({ phase: "reading", page, pages: sources.length, pct: 0 });
      const { data } = await worker.recognize(await get());
      texts.push(data.text);
      if (data.text.trim()) conf.push(data.confidence);
    }
    abortable(signal);
    const text = tidy(texts.join("\n\n"), true);
    if (!text) throw new ReadError("No text could be read from this file. If it is a photo, try a sharper, well-lit picture, or paste the text.");
    return { text, ocr: true, pagesRead: sources.length, pagesTotal, confidence: conf.length ? Math.round(conf.reduce((a, b) => a + b, 0) / conf.length) : 0 };
  } catch (e) {
    if (signal?.aborted) throw new DOMException("Stopped", "AbortError");
    throw e instanceof ReadError ? e : new ReadError("The text reader stopped unexpectedly. Try again, or paste the text.");
  } finally {
    signal?.removeEventListener("abort", stop);
    void worker.terminate().catch(() => {});
  }
}

export async function readImage(file: File, onProgress: (p: ReadProgress) => void, signal?: AbortSignal): Promise<ReadResult> {
  if (file.size > OCR_MAX_BYTES) throw new ReadError(`This image is larger than ${OCR_MAX_BYTES / 1024 / 1024} MB. Use a smaller picture.`);
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const isPng = head[0] === 0x89 && head[1] === 0x50;
  const isJpg = head[0] === 0xff && head[1] === 0xd8;
  const isWebp = head[8] === 0x57 && head[9] === 0x45 && head[10] === 0x42 && head[11] === 0x50;
  if (!isPng && !isJpg && !isWebp) throw new ReadError("This file does not look like a PNG, JPG or WebP picture.");
  return recognizeAll([async () => file], 1, onProgress, signal);
}

export async function readPdf(file: File, onProgress: (p: ReadProgress) => void, signal?: AbortSignal): Promise<ReadResult> {
  if (file.size > OCR_MAX_BYTES) throw new ReadError(`This PDF is larger than ${OCR_MAX_BYTES / 1024 / 1024} MB. Paste the relevant part instead.`);
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!(bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46)) throw new ReadError("This file is named .pdf but is not a PDF.");
  onProgress({ phase: "opening", page: 0, pages: 0, pct: 0 });
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/ocr/pdf.worker.min.mjs";
  const task = pdfjs.getDocument({ data: bytes });
  let doc: Awaited<typeof task.promise>;
  try {
    doc = await task.promise;
  } catch (e) {
    const name = (e as Error)?.name ?? "";
    throw new ReadError(name === "PasswordException" ? "This PDF is password-protected. Remove the password or paste the text." : "This PDF could not be opened. It may be damaged. Paste the text instead.");
  }
  try {
    if (doc.numPages > PDF_MAX_PAGES) throw new ReadError(`This PDF has more than ${PDF_MAX_PAGES} pages. Paste the relevant part of the message instead.`);
    // 1. text layer
    const parts: string[] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      abortable(signal);
      const content = await (await doc.getPage(i)).getTextContent();
      parts.push(content.items.map((it) => ("str" in it ? it.str + (it.hasEOL ? "\n" : "") : "")).join(""));
    }
    const layer = tidy(parts.join("\n\n"), false);
    if (layer.replace(/\s/g, "").length >= 20 * doc.numPages) return { text: layer, ocr: false, pagesRead: doc.numPages, pagesTotal: doc.numPages, confidence: null };
    // 2. a scan: render pages and read them with OCR
    const n = Math.min(doc.numPages, OCR_MAX_PAGES);
    const sources = Array.from({ length: n }, (_, k) => async () => {
      const page = await doc.getPage(k + 1);
      const base = page.getViewport({ scale: 1 });
      const scale = Math.min(2.5, 2000 / Math.max(base.width, base.height));
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new ReadError("This browser cannot render PDF pages. Paste the text instead.");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, canvasContext: ctx, viewport }).promise;
      return canvas;
    });
    return await recognizeAll(sources, doc.numPages, onProgress, signal);
  } finally {
    void task.destroy();
  }
}
