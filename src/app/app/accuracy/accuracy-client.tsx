"use client";
import { PACE_MS, pause, withRetry } from "@/lib/eval-retry";
import * as Tabs from "@radix-ui/react-tabs";
import { Bot, CheckCircle2, Cpu, Download, FlaskConical, Loader2, Play, Quote, RotateCcw, Square, XCircle } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/field";
import { Notice } from "@/components/ui/status";
import aiFile from "@/data/eval-ai.json";
import rulesFile from "@/data/eval-rules.json";
import rulesBefore from "@/data/eval-rules-before-hinglish.json";
import { useAiStatus } from "@/hooks/use-ai-status";
import { runAnalysis } from "@/lib/api-client";
import { CHECKLIST } from "@/lib/checklist";
import { cn } from "@/lib/cn";
import { scoreRequest, summarise, type EvalSummary, type Label as L, type RequestResult } from "@/lib/eval";
import { BASE, BASE_DRIFT, evalStore, mergedDataset, resetRequest, saveRun, setChecked, setLabel, setReviewers, setVague } from "@/lib/eval-store";
import { downloadText } from "@/lib/local-state";
import driftAiFile from "@/data/eval-drift-ai.json";
import driftRulesFile from "@/data/eval-drift-rules.json";
import type { DriftSummary } from "@/lib/eval-drift";
import { DriftPanel, DriftRun, DriftTestSet } from "./drift-accuracy";

const fileAi = ("notRun" in aiFile ? null : aiFile) as EvalSummary | null;
const fileRules = ("notRun" in rulesFile ? null : rulesFile) as EvalSummary | null;
const fileDriftAi = ("notRun" in driftAiFile ? null : driftAiFile) as unknown as DriftSummary | null;
const fileDriftRules = ("notRun" in driftRulesFile ? null : driftRulesFile) as unknown as DriftSummary | null;

function Segmented<T extends string>({ value, onChange, options, label, disabled }: { value: T; onChange: (v: T) => void; options: Array<[T, string]>; label: string; disabled?: boolean }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex gap-1 rounded-lg bg-cream-2/70 p-1">
      {options.map(([v, t]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} disabled={disabled} onClick={() => onChange(v)} className={cn("rounded-md px-3 py-1.5 text-[13px] font-medium", value === v ? "bg-white text-ink shadow-[0_1px_3px_rgba(50,29,39,0.12)]" : "text-muted hover:text-ink")}>{t}</button>
      ))}
    </div>
  );
}
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "–");
const p100 = (x: number | null) => (x == null ? "–" : `${Math.round(x * 100)}%`);
const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

/* ---------------- results ---------------- */

function Panel({ title, Icon, s, source, empty }: { title: string; Icon: typeof Bot; s: EvalSummary | null; source?: string; empty: React.ReactNode }) {
  return (
    <Card className="p-6">
      <div className="flex items-center gap-2.5">
        <span className="grid size-9 place-items-center rounded-lg bg-terracotta/10 text-coral-ink"><Icon className="size-4" /></span>
        <div>
          <h2 className="text-[16px] font-semibold">{title}</h2>
          {s ? <p className="font-mono text-[11px] text-muted">{s.model} · {source ? `${source} · ` : ""}{when(s.runAt)} · {s.requests - s.failed}/{s.requests} requests</p> : null}
        </div>
      </div>
      {!s ? (
        <div className="mt-5 rounded-lg border border-dashed border-line-2 bg-paper p-4 text-[13.5px] text-ink-2">{empty}</div>
      ) : (
        <>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-cream-2/60 p-4">
              <div className="font-display text-[34px] font-semibold leading-none">{pct(s.needsQuestion.caught, s.needsQuestion.shouldAsk)}</div>
              <div className="mt-1.5 text-[12.5px] text-ink-2">of open points caught <span className="text-muted">({s.needsQuestion.caught}/{s.needsQuestion.shouldAsk})</span></div>
            </div>
            <div className="rounded-xl bg-cream-2/60 p-4">
              <div className="font-display text-[34px] font-semibold leading-none">{pct(s.agreement.correct, s.agreement.total)}</div>
              <div className="mt-1.5 text-[12.5px] text-ink-2">exact agreement <span className="text-muted">({s.agreement.correct}/{s.agreement.total})</span></div>
            </div>
          </div>
          <table className="mt-4 w-full text-[13px]" aria-label={`${title}: precision and recall`}>
            <thead><tr className="text-left text-[11.5px] uppercase tracking-wide text-muted"><th className="py-1.5 font-medium">Status</th><th className="font-medium">Precision</th><th className="font-medium">Recall</th><th className="font-medium">Labelled</th></tr></thead>
            <tbody className="divide-y divide-line">
              {(["confirmed", "unclear", "missing"] as L[]).map((k) => (
                <tr key={k}><td className="py-1.5 capitalize text-ink-2">{k}</td><td className="tabular-nums">{p100(s.perStatus[k].precision)}</td><td className="tabular-nums">{p100(s.perStatus[k].recall)}</td><td className="tabular-nums text-muted">{s.perStatus[k].labelled}</td></tr>
              ))}
            </tbody>
          </table>
          <dl className="mt-3 divide-y divide-line border-t border-line text-[13px]">
            {[
              ["False alarms (clear points asked again)", String(s.needsQuestion.falseAlarms)],
              ["Vague phrases caught", `${pct(s.vague.found, s.vague.total)} (${s.vague.found}/${s.vague.total})`],
              ["Hinglish requests, exact agreement", pct(s.hinglish.correct, s.hinglish.total)],
              ...(s.hinglish.vagueTotal ? [["Hinglish vague phrases caught", `${pct(s.hinglish.vagueFound ?? 0, s.hinglish.vagueTotal)} (${s.hinglish.vagueFound}/${s.hinglish.vagueTotal})`]] : []),
              ["Requests that failed to analyse", String(s.failed)],
            ].map(([k, v]) => <div key={k} className="flex items-center justify-between gap-4 py-1.5"><dt className="text-ink-2">{k}</dt><dd className="font-medium tabular-nums">{v}</dd></div>)}
          </dl>
          <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-confirmed/30 bg-confirmed-bg/60 p-3 text-[13px]">
            <Quote className="mt-0.5 size-4 shrink-0 text-confirmed-ink" />
            <span><b>{s.quotes.shownNotInRequest}</b> quotes shown that are not in the request. Quote Guard checked {s.quotes.proposed} proposed quotes and removed {s.quotes.rejected}.</span>
          </div>
          <p className="mt-3 text-[11.5px] text-muted">Labels: {s.labelledBy}</p>
        </>
      )}
    </Card>
  );
}

/* ---------------- Hinglish before / after ---------------- */

function HinglishCompare({ after }: { after: EvalSummary }) {
  const before = rulesBefore as unknown as Omit<EvalSummary, "results">;
  const rows: Array<[string, string, string]> = [
    ["Hinglish vague phrases caught", `${pct(before.hinglish.vagueFound ?? 0, before.hinglish.vagueTotal ?? 0)} (${before.hinglish.vagueFound}/${before.hinglish.vagueTotal})`, `${pct(after.hinglish.vagueFound ?? 0, after.hinglish.vagueTotal ?? 0)} (${after.hinglish.vagueFound}/${after.hinglish.vagueTotal})`],
    ["Hinglish decisions, exact agreement", pct(before.hinglish.correct, before.hinglish.total), pct(after.hinglish.correct, after.hinglish.total)],
    ["All requests, exact agreement", pct(before.agreement.correct, before.agreement.total), pct(after.agreement.correct, after.agreement.total)],
    ["False alarms", String(before.needsQuestion.falseAlarms), String(after.needsQuestion.falseAlarms)],
  ];
  return (
    <Card className="mt-4 p-6" data-testid="hinglish-compare">
      <h2 className="text-[15px] font-semibold">Hinglish rules: before and after (built-in rules)</h2>
      <p className="mt-1 max-w-3xl text-[13px] text-ink-2">Round 3 added rules for Hinglish vague words such as “jaldi”, “achha sa”, “sab features” and “lagbhag 200”, in Roman and Devanagari script. Same {after.hinglish.requests} Hinglish requests, measured before and after. The 10 newest requests were written before the rules, but by the same team, so treat the “after” figure as an upper bound until the labels are reviewed.</p>
      <table className="mt-3 w-full max-w-2xl text-[13px]">
        <thead><tr className="text-left text-[11.5px] uppercase tracking-wide text-muted"><th className="py-1.5 font-medium">Measure</th><th className="font-medium">Before</th><th className="font-medium">After</th></tr></thead>
        <tbody className="divide-y divide-line">{rows.map(([k, b, a]) => <tr key={k}><td className="py-1.5 text-ink-2">{k}</td><td className="tabular-nums">{b}</td><td className="font-medium tabular-nums">{a}</td></tr>)}</tbody>
      </table>
    </Card>
  );
}

/* ---------------- run ---------------- */

function RunTab({ onDone }: { onDone: () => void }) {
  const st = evalStore.use();
  const ai = useAiStatus();
  const [quick, setQuick] = useState(false);
  const [pace, setPace] = useState(true);
  const [waiting, setWaiting] = useState("");
  const [running, setRunning] = useState(false);
  const [set, setSet] = useState<"requests" | "drift">("requests");
  const [log, setLog] = useState<Array<{ id: string; ok: boolean; text: string }>>([]);
  const abort = useRef<AbortController | null>(null);
  const ds = mergedDataset(st);
  const list = quick ? ds.requests.slice(0, 5) : ds.requests;
  const aiOff = ai.state === "ready" && !ai.aiConfigured;

  async function run() {
    setRunning(true);
    setLog([]);
    const ctrl = new AbortController();
    abort.current = ctrl;
    const results: RequestResult[] = [];
    let model = "gemini";
    for (const [i, req] of list.entries()) {
      if (ctrl.signal.aborted) break;
      const r = await withRetry(() => runAnalysis({ text: req.text, projectType: req.projectType, maskEnabled: true }, () => {}, ctrl.signal), ctrl.signal, (sec, n) => setWaiting(sec ? `Gemini or the server is busy: waiting ${sec} s, then trying ${req.id} again (try ${n + 1} of 4)` : ""), pace ? undefined : []);
      if (ctrl.signal.aborted) break;
      let res: RequestResult;
      if (r.ok && r.data.engine !== "rules") {
        model = r.data.model;
        res = scoreRequest(req, r.data);
        setLog((l) => [...l, { id: req.id, ok: true, text: `${13 - res.mismatches.length}/13 decisions match · vague ${res.vagueFound.length}/${req.vague.length}` }]);
      } else {
        // a failure, or a rule-based draft made because Gemini was down, is counted as failed: never as an AI result
        const why = r.ok ? "Gemini unavailable (rule-based draft not counted)" : r.error.message;
        res = { id: req.id, language: req.language, ok: false, error: why, mismatches: [], vagueFound: [], vagueMissed: [], quotes: { proposed: 0, verified: 0, rejected: 0, shownNotInRequest: 0 } };
        setLog((l) => [...l, { id: req.id, ok: false, text: why }]);
      }
      results.push(res);
      if (pace && i < list.length - 1) await pause(PACE_MS, ctrl.signal);
    }
    setRunning(false);
    setWaiting("");
    if (ctrl.signal.aborted) return void toast.info("Benchmark stopped", { description: "Nothing was saved from the stopped run." });
    const summary = summarise({ ...ds, requests: list }, results, "ai", model);
    saveRun(summary);
    toast.success("Benchmark finished", { description: `${summary.requests - summary.failed}/${summary.requests} requests analysed.` });
    onDone();
  }

  return (
    <Card className="p-6">
      <h2 className="text-[16px] font-semibold">Run the benchmark with Gemini</h2>
      <div className="mt-3"><Segmented label="Test set to run" value={set} onChange={setSet} disabled={running} options={[["requests", `Client requests (${ds.requests.length})`], ["drift", `Scope Drift follow-ups (${BASE_DRIFT.cases.length})`]]} /></div>
      <p className="mt-3 max-w-3xl text-[13.5px] text-ink-2">{set === "requests" ? "Each test request is analysed by the real pipeline (Gemini, Zod validation and Quote Guard)" : "Each follow-up message is checked by the real Scope Drift pipeline (Gemini, Zod validation and Quote Guard) against its agreed scope"}, then compared with the labels as they are now in the Test set tab. Results stay in this browser; export them from the Results tab.</p>
      {aiOff ? <Notice tone="warning" title="AI is not configured" className="mt-4">Add GEMINI_API_KEY on the server to run the benchmark.</Notice> : null}
      <div className="mt-4 flex flex-wrap gap-4 text-[13.5px]">
        <label className="flex items-center gap-2"><input type="radio" checked={!quick} onChange={() => setQuick(false)} disabled={running} /> All {set === "requests" ? `${ds.requests.length} requests` : `${BASE_DRIFT.cases.length} messages`}</label>
        <label className="flex items-center gap-2"><input type="radio" checked={quick} onChange={() => setQuick(true)} disabled={running} /> Quick check (first 5)</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={pace} onChange={(e) => setPace(e.target.checked)} disabled={running} /> Pace requests 6 s apart and retry busy ones (recommended)</label>
      </div>
      {set === "drift" ? (
        <div className="mt-4">{aiOff ? null : <DriftRun quick={quick} pace={pace} running={running} setRunning={setRunning} onDone={onDone} />}</div>
      ) : (
      <div className="mt-4 flex gap-2">
        {running ? (
          <Button variant="outline" onClick={() => abort.current?.abort()}><Square /> Stop</Button>
        ) : (
          <Button variant="accent" onClick={run} disabled={aiOff}><Play /> Run benchmark</Button>
        )}
      </div>
      )}
      {set === "requests" && (running || log.length) ? (
        <div className="mt-5">
          <div className="flex items-center justify-between text-[12.5px] text-muted">
            <span>{running ? <span className="inline-flex items-center gap-1.5"><Loader2 className="size-3.5 animate-spin" /> Analysing {Math.min(log.length + 1, list.length)} of {list.length}…</span> : `Done: ${log.length} of ${list.length}`}</span>
            <span>{log.filter((x) => !x.ok).length} failed</span>
          </div>
          {waiting ? <p role="status" className="mt-1.5 text-[12.5px] text-unclear-ink">{waiting}</p> : null}
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-cream-2" role="progressbar" aria-label="Benchmark progress" aria-valuemin={0} aria-valuemax={list.length} aria-valuenow={log.length}>
            <div className="h-full rounded-full bg-terracotta transition-[width]" style={{ width: `${(log.length / list.length) * 100}%` }} />
          </div>
          <ul className="mt-3 max-h-64 overflow-auto rounded-lg border border-line bg-paper p-2 font-mono text-[12px]">
            {log.map((x) => <li key={x.id} className="flex items-center gap-2 px-1.5 py-0.5">{x.ok ? <CheckCircle2 className="size-3.5 text-confirmed" /> : <XCircle className="size-3.5 text-missing" />}<span className="w-20">{x.id}</span><span className="text-ink-2">{x.text}</span></li>)}
          </ul>
        </div>
      ) : null}
    </Card>
  );
}

/* ---------------- test set ---------------- */

function TestSetTab() {
  const st = evalStore.use();
  const ds = mergedDataset(st);
  const [open, setOpen] = useState<string | null>(null);
  const checked = BASE.requests.filter((r) => st.checked[r.id]).length;
  const [set, setSet] = useState<"requests" | "drift">("requests");
  return (
    <Card className="p-6">
      <h2 className="text-[16px] font-semibold">Review the test labels</h2>
      <div className="mt-3"><Segmented label="Test set to review" value={set} onChange={setSet} options={[["requests", `Client requests (${BASE.requests.length})`], ["drift", `Scope Drift follow-ups (${BASE_DRIFT.cases.length})`]]} /></div>
      <p className="mt-3 max-w-3xl text-[13.5px] text-ink-2">{set === "drift" ? "Enter your names, then review the Scope Drift labels below." : <>For each request, check that every decision is labelled the way you would label it: <b>Confirmed</b> = stated concretely, <b>Unclear</b> = mentioned but too vague, <b>Missing</b> = not mentioned. Tick “Checked” when you agree. Edits are saved in this browser.</>}</p>
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <div className="min-w-64 flex-1"><Label htmlFor="reviewers">Reviewed by</Label><Input id="reviewers" className="mt-1.5" placeholder="Your names, e.g. Hiya Saini and Loveyansh Singh" value={st.reviewers} onChange={(e) => setReviewers(e.target.value)} /></div>
        {set === "requests" ? <>
        <div className="pb-2 text-[13px] text-muted"><b className="text-ink">{checked}</b> of {BASE.requests.length} checked</div>
        <Button variant="outline" onClick={() => downloadText("eval-requests.json", JSON.stringify(ds, null, 1))}><Download /> Export reviewed labels</Button>
        </> : null}
      </div>
      {set === "drift" ? <div className="mt-5"><DriftTestSet /></div> : <>
      <p className="mt-2 text-[12px] text-muted">To use the reviewed labels for <code className="font-mono">npm run eval</code> too, replace <code className="font-mono">src/data/eval-requests.json</code> with the exported file.</p>
      <ul className="mt-5 divide-y divide-line rounded-xl border border-line">
        {ds.requests.map((r) => {
          const isOpen = open === r.id;
          return (
            <li key={r.id}>
              <div className="flex items-center gap-3 px-4 py-2.5">
                <input type="checkbox" aria-label={`Checked ${r.id}`} checked={Boolean(st.checked[r.id])} onChange={(e) => setChecked(r.id, e.target.checked)} />
                <button type="button" onClick={() => setOpen(isOpen ? null : r.id)} aria-expanded={isOpen} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                  <span className="w-16 shrink-0 font-mono text-[12px] text-muted">{r.id}</span>
                  <span className="truncate text-[13.5px]">{r.text}</span>
                  {r.language === "hinglish" ? <span className="shrink-0 rounded-full bg-suggested-bg px-2 py-0.5 text-[11px] text-suggested-ink">Hinglish</span> : null}
                  {st.overrides[r.id] ? <span className="shrink-0 rounded-full bg-manual-bg px-2 py-0.5 text-[11px] text-manual-ink">Edited</span> : null}
                </button>
              </div>
              {isOpen ? (
                <div className="border-t border-line bg-paper px-4 py-4">
                  <p className="rounded-lg bg-white p-3 text-[13.5px] leading-relaxed">{r.text}</p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                    {CHECKLIST.map((c) => {
                      const v: L = r.labels[c.key] ?? "missing";
                      return (
                        <label key={c.key} className="flex items-center justify-between gap-2 rounded-lg border border-line bg-white px-3 py-2 text-[12.5px]">
                          <span className="text-ink-2">{c.label}</span>
                          <select aria-label={`${r.id} ${c.label}`} value={v} onChange={(e) => setLabel(r.id, c.key, e.target.value as L)} className={cn("rounded-md border border-line-2 bg-white px-1.5 py-1 text-[12.5px]", v === "confirmed" && "text-confirmed-ink", v === "unclear" && "text-unclear-ink", v === "missing" && "text-missing-ink")}>
                            <option value="confirmed">Confirmed</option>
                            <option value="unclear">Unclear</option>
                            <option value="missing">Missing</option>
                          </select>
                        </label>
                      );
                    })}
                  </div>
                  <div className="mt-3">
                    <Label htmlFor={`vague-${r.id}`}>Vague phrases (comma-separated, exactly as written)</Label>
                    <Input id={`vague-${r.id}`} className="mt-1.5" defaultValue={r.vague.join(", ")} onBlur={(e) => setVague(r.id, e.target.value.split(",").map((x) => x.trim()).filter(Boolean))} />
                  </div>
                  {st.overrides[r.id] ? <Button variant="ghost" size="sm" className="mt-2" onClick={() => resetRequest(r.id)}><RotateCcw /> Undo my edits</Button> : null}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      </>}
    </Card>
  );
}

/* ---------------- page ---------------- */

export function AccuracyClient() {
  const st = evalStore.use();
  const [tab, setTab] = useState("results");
  const ai = st.lastRun ?? fileAi;
  const aiSource = st.lastRun ? "run in this browser" : fileAi ? "saved results file" : undefined;
  const draft = [BASE.labelledBy, BASE_DRIFT.labelledBy].some((l) => l.includes("DRAFT"));
  const trigger = "rounded-md px-3.5 py-1.5 text-[13.5px] font-medium text-muted outline-none transition-colors hover:text-ink data-[state=active]:bg-white data-[state=active]:text-ink data-[state=active]:shadow-[0_1px_3px_rgba(50,29,39,0.12)] focus-visible:ring-2 focus-visible:ring-coral";
  return (
    <PageBody>
      <PageHeader eyebrow="Settings" title="Accuracy" description="How BriefReady's findings compare with labels on a fixed set of test requests. Every number comes from running the real analysis; nothing is estimated." />
      <Tabs.Root value={tab} onValueChange={setTab} className="mt-6">
        <Tabs.List aria-label="Accuracy" className="inline-flex gap-1 rounded-lg bg-cream-2/70 p-1">
          <Tabs.Trigger value="results" className={trigger}>Results</Tabs.Trigger>
          <Tabs.Trigger value="run" className={trigger}>Run benchmark</Tabs.Trigger>
          <Tabs.Trigger value="labels" className={trigger}>Test set</Tabs.Trigger>
        </Tabs.List>

        <Tabs.Content value="results" className="mt-5 outline-none">
          {draft ? <Notice tone="warning" title="Some labels are not reviewed yet" className="mb-4">Labels marked DRAFT below were written for testing and have not been checked by the team. Review them in the Test set tab; until then, treat those numbers as provisional.</Notice> : null}
          <div className="grid gap-4 xl:grid-cols-2">
            <Panel title="Gemini analysis" Icon={Bot} s={ai} source={aiSource} empty={<>Not run yet. Open <b>Run benchmark</b> to run it here, or run <code className="font-mono">npm run eval</code>.</>} />
            <Panel title="Built-in rules (fallback)" Icon={Cpu} s={fileRules} source={fileRules ? "saved results file" : undefined} empty={<>Not run yet. Run <code className="font-mono">npm run eval:rules</code>.</>} />
          </div>
          {st.lastRun ? <Button variant="outline" className="mt-4" onClick={() => downloadText("eval-ai.json", JSON.stringify(st.lastRun, null, 1))}><Download /> Export this browser&apos;s results</Button> : null}
          {fileRules?.hinglish.vagueTotal ? <HinglishCompare after={fileRules} /> : null}
          <h2 className="mt-8 text-[18px] font-semibold">Scope Drift: is a later message extra work?</h2>
          <p className="mt-1 max-w-3xl text-[13.5px] text-ink-2">{BASE_DRIFT.cases.length} follow-up client messages, each checked against an agreed scope. Every point is labelled as new work, a change, an answer, already agreed or unclear. The headline is how far you can trust an “extra work” flag before you ask a client for more money or time.</p>
          <div className="mt-4 grid gap-4 xl:grid-cols-2">
            <DriftPanel title="Gemini Scope Drift" s={st.lastDriftRun ?? fileDriftAi} source={st.lastDriftRun ? "run in this browser" : fileDriftAi ? "saved results file" : undefined} empty={<>Not run yet. Open <b>Run benchmark</b>, choose Scope Drift follow-ups, and run it here.</>} />
            <DriftPanel title="Built-in rules (fallback)" s={fileDriftRules} source={fileDriftRules ? "saved results file" : undefined} empty={<>Not run yet. Run <code className="font-mono">npm run eval:drift:rules</code>.</>} />
          </div>
          {st.lastDriftRun ? <Button variant="outline" className="mt-4" onClick={() => downloadText("eval-drift-ai.json", JSON.stringify(st.lastDriftRun, null, 1))}><Download /> Export this browser&apos;s Scope Drift results</Button> : null}
          <Card className="mt-4 p-6">
            <div className="flex items-center gap-2.5"><FlaskConical className="size-4 text-coral-ink" /><h2 className="text-[15px] font-semibold">How this is measured</h2></div>
            <ul className="mt-3 space-y-1.5 text-[13.5px] leading-relaxed text-ink-2">
              <li><b>Test set:</b> {BASE.requests.length} realistic client requests (websites, stores, apps, logos and other work, some in Hinglish), written for testing. No real client data.</li>
              <li><b>Labels:</b> all 13 checklist decisions per request are marked Confirmed, Unclear or Missing, plus the vague phrases to ask about.</li>
              <li><b>Open points caught:</b> of the decisions labelled Unclear or Missing, how many BriefReady also flagged. A missed gap becomes a dispute later, so this matters most.</li>
              <li><b>Precision:</b> when BriefReady says a status, how often the label agrees. <b>Recall:</b> of the decisions labelled with a status, how many BriefReady found.</li>
              <li><b>Quotes:</b> every quote shown must appear word for word in the request; Quote Guard removes any that do not.</li>
              <li>A request that fails, or that Gemini could not analyse, counts as failed; a rule-based draft is never counted as an AI result. The prompts and rules were not tuned to these labels; one rules bug found while testing (the words “like it” read as a design reference) was fixed.</li>
            </ul>
          </Card>
        </Tabs.Content>
        <Tabs.Content value="run" className="mt-5 outline-none"><RunTab onDone={() => setTab("results")} /></Tabs.Content>
        <Tabs.Content value="labels" className="mt-5 outline-none"><TestSetTab /></Tabs.Content>
      </Tabs.Root>
    </PageBody>
  );
}
