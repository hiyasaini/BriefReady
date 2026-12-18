"use client";
import { ClipboardPaste, FileUp, Lock, ShieldCheck, Sparkles, TextSearch, Wand2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { AnalysisPipeline, type StageKey, type StageState } from "@/components/app/analysis-progress";
import { PageHeader } from "@/components/app/page-header";
import { PrivacyMaskToggle } from "@/components/app/privacy-mask-toggle";
import { RequestEditor } from "@/components/app/request-editor";
import { DRAFT_KEY } from "@/components/app/studio-composer";
import { FILE_ACCEPT, FileProgress, OcrNotice, useRequestFile, type FileOutcome } from "@/components/app/use-request-file";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FieldError, FieldHint, Input, Label, NativeSelect } from "@/components/ui/field";
import { Notice } from "@/components/ui/status";
import { ErrorState } from "@/components/ui/states";
import { useAiStatus } from "@/hooks/use-ai-status";
import { runAnalysis } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { detectSensitive } from "@/lib/privacy";
import { PROJECT_TYPE_LABEL, SAMPLES } from "@/lib/samples";
import { PROJECT_TYPES, type ApiError, type ProjectType } from "@/lib/schemas";
import { createProject, setAnalysis } from "@/lib/store";
import { detectVagueTerms } from "@/lib/vague-terms";

const MAX = 6000;
const MIN = 15;
const initialStates: Record<StageKey, StageState> = { reading: "pending", extracting: "pending", vague: "pending", validating: "pending", preparing: "pending" };

export function AnalyzerScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const ai = useAiStatus();
  const [name, setName] = useState("");
  const [type, setType] = useState<ProjectType>("website");
  const [text, setText] = useState("");
  const [mask, setMask] = useState(true);
  const [sampleId, setSampleId] = useState<string | null>(null);
  const reader = useRequestFile();
  const [outcome, setOutcome] = useState<FileOutcome | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  async function onFile(file: File | undefined) {
    const r = await reader.read(file);
    if (fileRef.current) fileRef.current.value = "";
    if (!r) return;
    setText(r.text);
    setSampleId(null);
    setOutcome(r.ocr ? r : null);
    if (!name.trim()) setName(r.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").slice(0, 80));
    if (!r.ocr) toast.success(`Text extracted from ${r.name}`, { description: r.truncated ? `Trimmed to ${MAX.toLocaleString()} characters. Check nothing important was cut.` : "Check it reads correctly before analysing." });
    else if (r.truncated) toast.info(`Trimmed to ${MAX.toLocaleString()} characters`, { description: "Check nothing important was cut." });
  }
  const [touched, setTouched] = useState(false);
  const [running, setRunning] = useState(false);
  const [states, setStates] = useState(initialStates);
  const [details, setDetails] = useState<Partial<Record<StageKey, string>>>({});
  const [error, setError] = useState<ApiError | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const s = SAMPLES.find((x) => x.id === params.get("sample"));
    if (s) applySample(s.id);
    else if (params.get("draft")) {
      try {
        const d = sessionStorage.getItem(DRAFT_KEY);
        if (d) {
          setText(d);
          const sample = SAMPLES.find((x) => x.text === d);
          if (sample) applySample(sample.id);
          sessionStorage.removeItem(DRAFT_KEY);
        }
      } catch {
        /* storage unavailable */
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => () => abortRef.current?.abort(), []);

  function applySample(id: string) {
    const s = SAMPLES.find((x) => x.id === id);
    if (!s) return;
    setSampleId(s.id);
    setOutcome(null);
    reader.clearError();
    setName(s.projectName);
    setType(s.projectType);
    setText(s.text);
    setError(null);
  }

  const vague = useMemo(() => detectVagueTerms(text), [text]);
  const pii = useMemo(() => detectSensitive(text), [text]);
  const len = text.trim().length;
  const textError = !touched ? null : len === 0 ? "Paste the client's request to analyse it." : len < MIN ? "This is too short to analyse. Paste the full client message." : len > MAX ? `Keep the request under ${MAX.toLocaleString()} characters.` : null;
  const nameError = touched && !name.trim() ? "Give the project a name so you can find it later." : null;
  const aiMissing = ai.state === "ready" && !ai.aiConfigured;
  const showPipeline = running || (error !== null && states.reading !== "pending");

  const inFlight = useRef(false);
  async function analyse() {
    setTouched(true);
    if (!name.trim() || len < MIN || len > MAX || reader.busy) return;
    if (inFlight.current) return; // a second click or Enter while the first is starting
    inFlight.current = true;
    setRunning(true);
    setError(null);
    setDetails({});
    setStates({ ...initialStates, reading: "active" });
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    const result = await runAnalysis({ text, projectType: type, maskEnabled: mask }, (u) => {
      if (u.stage === "reading") {
        setStates((s) => ({ ...s, reading: "done", extracting: "active" }));
        setDetails((d) => ({ ...d, reading: mask ? (u.masked ? `${u.masked} ${u.masked === 1 ? "detail" : "details"} masked` : "Nothing to mask") : "Mask off" }));
      } else if (u.stage === "fallback") {
        setDetails((d) => ({ ...d, extracting: "Gemini unavailable · using built-in rules" }));
      } else if (u.stage === "busy") {
        setDetails((d) => ({ ...d, extracting: `Gemini is busy · retrying (${u.attempt})…` }));
      } else if (u.stage === "vague") {
        setStates((s) => ({ ...s, extracting: "done", vague: "done", validating: "active" }));
        setDetails((d) => ({ ...d, extracting: "Requirements classified", vague: `${u.flags} ${u.flags === 1 ? "term" : "terms"} flagged` }));
      } else if (u.stage === "validating") {
        setStates((s) => ({ ...s, validating: "done", preparing: "active" }));
        setDetails((d) => ({ ...d, validating: `${u.verified}/${u.proposed} quotes verified${u.rejected ? `, ${u.rejected} rejected` : ""}` }));
      }
    }, ctrl.signal);
    if (!result.ok) {
      setStates((s) => {
        const active = (Object.keys(s) as StageKey[]).find((k) => s[k] === "active") ?? "extracting";
        return { ...s, [active]: "error" };
      });
      setError(result.error);
      setRunning(false);
      inFlight.current = false;
      return;
    }
    const project = createProject({ name, projectType: type, request: text, maskEnabled: mask, isSample: Boolean(sampleId && SAMPLES.find((s) => s.id === sampleId)?.text === text) });
    setAnalysis(project.id, result.data);
    setStates((s) => ({ ...s, preparing: "done" }));
    setDetails((d) => ({ ...d, preparing: "Draft brief ready" }));
    if (result.data.engine === "rules") {
      toast.warning("Rule-based draft created", { description: "Gemini was unavailable, so BriefReady's built-in rules made a draft. Re-run with AI from the project when Gemini is back." });
    } else {
      toast.success("Analysis complete", { description: `${result.data.findings.length} findings in ${name}.` });
    }
    router.push(`/app/p/${project.id}`);
  }

  return (
    <div className="container-app py-6 md:py-8">
      <PageHeader icon={Wand2} eyebrow="Request Analyzer" title="Analyse a client request" description="Paste the message exactly as you received it. BriefReady separates what the client said from what is vague or still undecided." />

      {aiMissing ? (
        <Notice tone="warning" title="AI analysis is not configured" className="mt-6">
          The server has no Gemini key, so analysis cannot run. On this computer, run <code className="font-mono">npm run set-key</code> once and paste your key; on Vercel, add <code className="font-mono">GEMINI_API_KEY</code> in the project settings. BriefReady never shows made-up results.
        </Notice>
      ) : null}

      <div className="mt-7 grid gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="min-w-0">
          {showPipeline ? (
            <div className="space-y-4">
              <AnalysisPipeline states={states} details={details} text={text} />
              {error ? (
                <ErrorState title={error.code === "not_configured" ? "AI is not configured" : "Analysis failed"} message={error.message} onRetry={error.retryable ? analyse : undefined}>
                  <Button variant="ghost" size="sm" className="mt-3" onClick={() => { setError(null); setStates(initialStates); }}>Edit request</Button>
                </ErrorState>
              ) : null}
            </div>
          ) : (
            <form id="analyzer-form" noValidate onSubmit={(e) => { e.preventDefault(); analyse(); }} className="space-y-3">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <Label htmlFor="client-request" className="text-[14px]">Client request</Label>
                <div className="flex items-center gap-3 font-mono text-[11.5px] text-muted">
                  <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-sm bg-unclear" />vague</span>
                  <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-sm bg-violet" />personal detail</span>
                  <span aria-live="polite" className={len > MAX ? "text-missing-ink" : ""}>{len.toLocaleString()} / {MAX.toLocaleString()}</span>
                </div>
              </div>
              <RequestEditor value={text} onChange={(v) => { setText(v); if (sampleId) setSampleId(null); reader.clearError(); }} maskEnabled={mask} invalid={Boolean(textError)} describedBy="client-request-hint client-request-err" />
              <FieldHint id="client-request-hint">Paste it unedited: BriefReady quotes the client&apos;s exact words, so don&apos;t fix typos. Highlights are an instant rule-based preview; the full analysis uses Gemini and the Quote Guard.</FieldHint>
              <FieldError id="client-request-err">{textError ?? reader.error}</FieldError>
              <div className="flex flex-wrap items-center gap-2">
                <input ref={fileRef} type="file" accept={FILE_ACCEPT} className="sr-only" id="analyzer-file" aria-label="Upload a file" onChange={(e) => onFile(e.target.files?.[0])} />
                <Button type="button" variant="outline" size="sm" disabled={reader.busy || running} onClick={() => fileRef.current?.click()}><FileUp /> {reader.busy ? "Reading file…" : "Upload PDF, Word, text or photo"}</Button>
                <span className="text-[12px] text-muted">Scanned PDFs and photos are read on this device.</span>
              </div>
              <FileProgress busy={reader.busy} progress={reader.progress} onStop={reader.stop} />
              {outcome ? <OcrNotice outcome={outcome} onDismiss={() => setOutcome(null)} /> : null}
              <div className="pt-2">
                <div className="t-eyebrow mb-2.5 text-muted">Or start from a sample</div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {SAMPLES.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => applySample(s.id)}
                      aria-pressed={sampleId === s.id}
                      data-tilt-max={6}
                      className={cn("fx-card group flex w-full min-w-0 items-center gap-2.5 overflow-hidden rounded-xl border px-3.5 py-3 text-left", sampleId === s.id ? "border-violet bg-violet/15 shadow-[0_0_0_3px_rgba(199,140,134,0.2)]" : "border-line bg-white hover:border-line-2")}
                    >
                      <ClipboardPaste className={cn("size-4 shrink-0 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110", sampleId === s.id ? "text-violet-ink" : "text-faint group-hover:text-coral-ink")} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13.5px] font-medium">{s.label}</span>
                        <span className="block truncate font-mono text-[11px] text-muted">{s.text}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </form>
          )}
        </div>

        <aside className="space-y-4">
          <Card className="p-5">
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="project-name">Project name</Label>
                <Input id="project-name" form="analyzer-form" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Sharma Bakery website" maxLength={80} aria-invalid={Boolean(nameError)} aria-describedby="project-name-err" disabled={running} />
                <FieldError id="project-name-err">{nameError}</FieldError>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="project-type">Project type</Label>
                <NativeSelect id="project-type" value={type} onChange={(e) => setType(e.target.value as ProjectType)} disabled={running}>
                  {PROJECT_TYPES.map((t) => <option key={t} value={t}>{PROJECT_TYPE_LABEL[t]}</option>)}
                </NativeSelect>
                <FieldHint>Changes which standard decisions are checked.</FieldHint>
              </div>
            </div>
          </Card>

          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
              <h2 className="t-h3 text-[15px]">Instant pre-scan</h2>
              <span className="rounded bg-black/[0.05] px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wide text-muted">Rules only</span>
            </div>
            <div className="grid grid-cols-2 divide-x divide-line border-b border-line">
              <div className="px-5 py-4"><div className="t-metric text-[30px] text-unclear-ink">{vague.length}</div><div className="t-caption mt-1 flex items-center gap-1"><TextSearch className="size-3.5" /> vague terms</div></div>
              <div className="px-5 py-4"><div className="t-metric text-[30px] text-violet-ink">{pii.length}</div><div className="t-caption mt-1 flex items-center gap-1"><Lock className="size-3.5" /> personal details</div></div>
            </div>
            <div className="px-5 py-3.5">
              {vague.length ? (
                <div className="flex flex-wrap gap-1.5">{vague.slice(0, 10).map((v) => <span key={v.start} className="rounded-md bg-unclear-bg px-2 py-0.5 font-mono text-[11.5px] text-unclear-ink">“{v.phrase}”</span>)}</div>
              ) : (
                <p className="text-[12.5px] text-faint">{len ? "No common vague words found yet." : "Start typing to see vague words flagged live."}</p>
              )}
            </div>
          </Card>

          <PrivacyMaskToggle text={text} enabled={mask} onChange={setMask} />

          <Button type="submit" form="analyzer-form" variant="accent" size="lg" className="h-12 w-full text-[15px]" disabled={aiMissing || running || reader.busy}>
            <Sparkles /> {running ? "Analysing…" : "Analyse request"}
          </Button>
          <p className="flex items-start gap-2 text-[12px] leading-relaxed text-muted">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-confirmed-ink" />
            Only the request text{mask ? " (masked)" : ""} is sent to Google Gemini. Every quote it returns is verified against your text.
          </p>
        </aside>
      </div>
    </div>
  );
}
