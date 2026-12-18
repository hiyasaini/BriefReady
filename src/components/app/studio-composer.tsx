"use client";
import { FileUp, Lightbulb, Sparkles, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { SAMPLES } from "@/lib/samples";
import { FILE_ACCEPT, FileProgress, OcrNotice, REQUEST_MAX_CHARS, useRequestFile, type FileOutcome } from "./use-request-file";

export const DRAFT_KEY = "briefready.draft.v1";
const MAX = REQUEST_MAX_CHARS;

/** The focal point of Your Studio: paste or upload a client request, then continue to analysis. */
export function StudioComposer() {
  const router = useRouter();
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const reader = useRequestFile();
  const [outcome, setOutcome] = useState<FileOutcome | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const len = text.trim().length;

  function start() {
    if (len < 15) return setError(len ? "This is too short to analyse. Paste the full client message." : "Paste a client request first.");
    if (len > MAX) return setError(`Keep the request under ${MAX.toLocaleString()} characters.`);
    try {
      sessionStorage.setItem(DRAFT_KEY, text);
    } catch {
      /* storage unavailable: fall through, analyzer shows an empty editor */
    }
    router.push("/app/new?draft=1");
  }

  async function onFile(file: File | undefined) {
    const r = await reader.read(file);
    if (fileRef.current) fileRef.current.value = "";
    if (!r) return;
    setText(r.text);
    setError(null);
    setOutcome(r.ocr ? r : null);
    if (!r.ocr) toast.success(`Text extracted from ${r.name}`, { description: r.truncated ? `Trimmed to ${MAX.toLocaleString()} characters. Check nothing important was cut.` : "Check it reads correctly before analysing." });
    else if (r.truncated) toast.info(`Trimmed to ${MAX.toLocaleString()} characters`, { description: "Check nothing important was cut." });
  }

  return (
    <section aria-label="New analysis" data-tilt="off" className="fx-card relative overflow-hidden rounded-[22px] border border-line bg-white shadow-[0_1px_2px_rgba(50,29,39,0.04),0_24px_60px_-30px_rgba(50,29,39,0.28)]">
      <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-coral/20 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-28 left-1/3 size-72 rounded-full bg-sand/60 blur-3xl" />
      <div className="relative p-5 md:p-7">
        <label htmlFor="studio-request" className="t-eyebrow text-muted">Paste a client request</label>
        <textarea
          id="studio-request"
          value={text}
          onChange={(e) => { setText(e.target.value); if (error) setError(null); reader.clearError(); }}
          onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === "Enter") start(); }}
          placeholder="Paste a client request… for example “I need a modern website for my business. Make it look professional and launch it soon.”"
          rows={5}
          aria-invalid={Boolean(error)}
          aria-describedby="studio-request-err"
          className="mt-3 block w-full resize-y border-0 bg-transparent p-0 font-display text-[20px] leading-[1.55] text-ink placeholder:text-faint/90 focus:outline-none md:text-[23px]"
        />
        {error || reader.error ? <p id="studio-request-err" role="alert" className="mt-2 text-[13px] text-missing-ink">{error ?? reader.error}</p> : <span id="studio-request-err" />}
        <FileProgress busy={reader.busy} progress={reader.progress} onStop={reader.stop} />
        {outcome ? <OcrNotice outcome={outcome} onDismiss={() => setOutcome(null)} /> : null}
        <div className="mt-5 flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            <input ref={fileRef} type="file" accept={FILE_ACCEPT} className="sr-only" id="studio-file" aria-label="Upload a file" onChange={(e) => onFile(e.target.files?.[0])} />
            <Button variant="ghost" size="sm" disabled={reader.busy} onClick={() => fileRef.current?.click()}><FileUp /> {reader.busy ? "Reading file…" : "Upload PDF, Word, text or photo"}</Button>
            <Button variant="ghost" size="sm" disabled={reader.busy} onClick={() => { setText(SAMPLES[0].text); setError(null); setOutcome(null); }}><Lightbulb /> Example request</Button>
            <Button variant="ghost" size="sm" disabled={!text || reader.busy} onClick={() => { setText(""); setError(null); setOutcome(null); reader.clearError(); }}><X /> Clear</Button>
          </div>
          <div className="flex items-center gap-3">
            <span className={cn("font-mono text-[11.5px]", len > MAX ? "text-missing-ink" : "text-faint")}>{len.toLocaleString()} / {MAX.toLocaleString()}</span>
            <Button variant="accent" size="lg" onClick={start} disabled={reader.busy}><Sparkles /> Start analysis</Button>
          </div>
        </div>
      </div>
    </section>
  );
}
