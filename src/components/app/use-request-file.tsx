"use client";
import { Loader2, ScanText, Square, TriangleAlert } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { authHeader } from "@/lib/cloud/auth";
import { IMAGE_EXTS, OCR_MAX_PAGES, ReadError, readImage, readPdf, type ReadProgress, type ReadResult } from "@/lib/ocr";

export const REQUEST_MAX_CHARS = 6000;
const SERVER_MAX_BYTES = 2 * 1024 * 1024;
const SERVER_EXTS = [".txt", ".md", ".eml", ".docx"];
export const FILE_ACCEPT = [...SERVER_EXTS, ".pdf", ...IMAGE_EXTS].join(",");

export type FileOutcome = { text: string; name: string; truncated: boolean; ocr: ReadResult | null };

/**
 * Turns an uploaded file into request text: text and Word files on the server; PDFs and pictures in the
 * browser, with OCR for scans. Never fills the request with anything the file does not contain.
 */
export function useRequestFile() {
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<ReadProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ctrl = useRef<AbortController | null>(null);

  async function read(file: File | undefined): Promise<FileOutcome | null> {
    if (!file || busy) return null;
    setError(null);
    const ext = file.name.includes(".") ? file.name.slice(file.name.lastIndexOf(".")).toLowerCase() : "";
    if (file.size === 0) return fail(`“${file.name}” is empty.`);
    if (ext === ".doc") return fail("Old .doc files are not supported. Save it as .docx or PDF, or paste the text.");
    const isImage = IMAGE_EXTS.includes(ext);
    if (!isImage && ext !== ".pdf" && !SERVER_EXTS.includes(ext)) return fail(`“${file.name}” isn't supported. Upload a PDF, Word, text file or a photo (PNG, JPG), or paste the text.`);
    setBusy(true);
    const ac = new AbortController();
    ctrl.current = ac;
    try {
      if (isImage || ext === ".pdf") {
        const r = isImage ? await readImage(file, setProgress, ac.signal) : await readPdf(file, setProgress, ac.signal);
        return { text: r.text.slice(0, REQUEST_MAX_CHARS), name: file.name, truncated: r.text.length > REQUEST_MAX_CHARS, ocr: r.ocr ? r : null };
      }
      if (file.size > SERVER_MAX_BYTES) return fail(`“${file.name}” is larger than 2 MB. Paste the relevant part of the message instead.`);
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/extract", { method: "POST", body, headers: await authHeader(), signal: ac.signal });
      const json = (await res.json().catch(() => null)) as { ok: boolean; data?: { text: string; truncated: boolean }; error?: { message: string } } | null;
      if (!json?.ok || !json.data) return fail(json?.error?.message ?? `“${file.name}” could not be read. Try again or paste the text.`);
      return { text: json.data.text, name: file.name, truncated: json.data.truncated, ocr: null };
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return null;
      return fail(e instanceof ReadError ? e.message : `“${file.name}” could not be read. Check your connection and try again, or paste the text.`);
    } finally {
      setBusy(false);
      setProgress(null);
      ctrl.current = null;
    }
  }

  function fail(message: string): null {
    setError(message);
    return null;
  }

  return { read, busy, progress, error, clearError: () => setError(null), stop: () => ctrl.current?.abort() };
}

/** Progress line with a Stop button while a file is being read. */
export function FileProgress({ busy, progress, onStop }: { busy: boolean; progress: ReadProgress | null; onStop: () => void }) {
  if (!busy) return null;
  const label = !progress || progress.phase === "opening"
    ? "Opening file…"
    : progress.phase === "loading-engine"
      ? "This looks like a scan. Starting the text reader…"
      : `Reading text from page ${progress.page} of ${progress.pages}… ${progress.pct}%`;
  const pct = progress?.phase === "reading" && progress.pages ? ((progress.page - 1 + progress.pct / 100) / progress.pages) * 100 : 5;
  return (
    <div className="mt-3 rounded-lg border border-line bg-paper p-3" role="status" aria-live="polite" data-testid="file-progress">
      <div className="flex items-center justify-between gap-3 text-[13px] text-ink-2">
        <span className="inline-flex items-center gap-2"><Loader2 className="size-4 animate-spin" aria-hidden /> {label}</span>
        <Button variant="ghost" size="sm" onClick={onStop}><Square /> Stop</Button>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-cream-2"><div className="h-full rounded-full bg-terracotta transition-[width]" style={{ width: `${Math.max(5, pct)}%` }} /></div>
    </div>
  );
}

/** Shown after OCR, until the user edits or replaces the text: OCR is a best effort and must be checked. */
export function OcrNotice({ outcome, onDismiss }: { outcome: FileOutcome; onDismiss: () => void }) {
  const r = outcome.ocr;
  if (!r) return null;
  const low = r.confidence != null && r.confidence < 70;
  return (
    <div className={`mt-3 flex items-start gap-2.5 rounded-lg border p-3 text-[13px] ${low ? "border-unclear/40 bg-unclear-bg/60" : "border-line bg-paper"}`} data-testid="ocr-notice">
      {low ? <TriangleAlert className="mt-0.5 size-4 shrink-0 text-unclear-ink" aria-hidden /> : <ScanText className="mt-0.5 size-4 shrink-0 text-coral-ink" aria-hidden />}
      <div className="min-w-0 flex-1">
        <p>
          <b>Text read from a scan</b> of “{outcome.name}”: {r.pagesRead === r.pagesTotal ? `${r.pagesRead} page${r.pagesRead === 1 ? "" : "s"}` : `first ${r.pagesRead} of ${r.pagesTotal} pages (limit ${OCR_MAX_PAGES})`}
          {r.confidence != null ? `, reader confidence ${r.confidence}%` : ""}.
        </p>
        <p className="mt-0.5 text-ink-2">{low ? "Parts of this scan were hard to read. " : ""}Check names, numbers and dates against the original and correct anything wrong before analysing. Quotes are checked against the text as it is here.</p>
      </div>
      <button type="button" onClick={onDismiss} className="shrink-0 text-[12px] text-muted underline-offset-2 hover:underline">Done checking</button>
    </div>
  );
}
