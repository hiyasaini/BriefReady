"use client";
import { FileUp, Lightbulb, Sparkles, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { SAMPLES } from "@/lib/samples";
import { authHeader } from "@/lib/cloud/auth";

export const DRAFT_KEY = "briefready.draft.v1";
const MAX = 6000;
const MAX_FILE_BYTES = 2 * 1024 * 1024;
const ACCEPT = [".txt", ".md", ".eml", ".pdf", ".docx"];

/** The focal point of Your Studio: paste or upload a client request, then continue to analysis. */
export function StudioComposer() {
  const router = useRouter();
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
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
    if (!file) return;
    const ext = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
    if (!ACCEPT.includes(ext)) return setError(`“${file.name}” isn't supported. Upload a .txt, .md, .eml, .pdf or .docx file, or paste the text.`);
    if (file.size > MAX_FILE_BYTES) return setError(`“${file.name}” is larger than 2 MB. Paste the relevant part of the message instead.`);
    setUploading(true);
    setError(null);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/extract", { method: "POST", body, headers: await authHeader() });
      const json = (await res.json().catch(() => null)) as { ok: boolean; data?: { text: string; truncated: boolean }; error?: { message: string } } | null;
      if (!json?.ok || !json.data) return setError(json?.error?.message ?? `“${file.name}” could not be read. Try again or paste the text.`);
      setText(json.data.text);
      toast.success(`Text extracted from ${file.name}`, { description: json.data.truncated ? `Trimmed to ${MAX.toLocaleString()} characters. Check nothing important was cut.` : "Check it reads correctly before analysing." });
    } catch {
      setError("Upload failed: check your connection and try again, or paste the text.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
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
          onChange={(e) => { setText(e.target.value); if (error) setError(null); }}
          onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === "Enter") start(); }}
          placeholder="Paste a client request… for example “I need a modern website for my business. Make it look professional and launch it soon.”"
          rows={5}
          aria-invalid={Boolean(error)}
          aria-describedby="studio-request-err"
          className="mt-3 block w-full resize-y border-0 bg-transparent p-0 font-display text-[20px] leading-[1.55] text-ink placeholder:text-faint/90 focus:outline-none md:text-[23px]"
        />
        {error ? <p id="studio-request-err" role="alert" className="mt-2 text-[13px] text-missing-ink">{error}</p> : <span id="studio-request-err" />}
        <div className="mt-5 flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            <input ref={fileRef} type="file" accept={ACCEPT.join(",")} className="sr-only" id="studio-file" onChange={(e) => onFile(e.target.files?.[0])} />
            <Button variant="ghost" size="sm" disabled={uploading} onClick={() => fileRef.current?.click()}><FileUp /> {uploading ? "Reading file…" : "Upload PDF, Word or text"}</Button>
            <Button variant="ghost" size="sm" onClick={() => { setText(SAMPLES[0].text); setError(null); }}><Lightbulb /> Example request</Button>
            <Button variant="ghost" size="sm" disabled={!text} onClick={() => { setText(""); setError(null); }}><X /> Clear</Button>
          </div>
          <div className="flex items-center gap-3">
            <span className={cn("font-mono text-[11.5px]", len > MAX ? "text-missing-ink" : "text-faint")}>{len.toLocaleString()} / {MAX.toLocaleString()}</span>
            <Button variant="accent" size="lg" onClick={start}><Sparkles /> Start analysis</Button>
          </div>
        </div>
      </div>
    </section>
  );
}
