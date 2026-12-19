"use client";
import { PACE_MS, pause, withRetry } from "@/lib/eval-retry";
import { CheckCircle2, Download, GitCompareArrows, Loader2, Play, Quote, Square, XCircle } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Notice } from "@/components/ui/status";
import { checkDriftApi } from "@/lib/api-client";
import { DRIFT_META } from "@/lib/drift";
import { failedDriftCase, KINDS, scoreDriftCase, summariseDrift, validateDriftDataset, type DriftCaseResult, type DriftSummary } from "@/lib/eval-drift";
import { BASE_DRIFT, evalStore, mergedDrift, saveDriftRun, setDriftChecked, setDriftLabel } from "@/lib/eval-store";
import { downloadText } from "@/lib/local-state";
import type { DriftKind } from "@/lib/schemas";

const p100 = (x: number | null) => (x == null ? "–" : `${Math.round(x * 100)}%`);
const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export function DriftPanel({ title, s, source, empty }: { title: string; s: DriftSummary | null; source?: string; empty: React.ReactNode }) {
  return (
    <Card className="p-6" data-testid={`drift-panel-${title.startsWith("Gemini") ? "ai" : "rules"}`}>
      <div className="flex items-center gap-2.5">
        <span className="grid size-9 place-items-center rounded-lg bg-terracotta/10 text-coral-ink"><GitCompareArrows className="size-4" /></span>
        <div>
          <h3 className="text-[16px] font-semibold">{title}</h3>
          {s ? <p className="font-mono text-[11px] text-muted">{s.model} · {source ? `${source} · ` : ""}{when(s.runAt)} · {s.cases - s.failed}/{s.cases} messages</p> : null}
        </div>
      </div>
      {!s ? (
        <div className="mt-5 rounded-lg border border-dashed border-line-2 bg-paper p-4 text-[13.5px] text-ink-2">{empty}</div>
      ) : (
        <>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-cream-2/60 p-4">
              <div className="font-display text-[34px] font-semibold leading-none">{p100(s.beyond.precision)}</div>
              <div className="mt-1.5 text-[12.5px] text-ink-2">of “extra work” flags are right <span className="text-muted">({s.beyond.correct}/{s.beyond.flagged})</span></div>
            </div>
            <div className="rounded-xl bg-cream-2/60 p-4">
              <div className="font-display text-[34px] font-semibold leading-none">{p100(s.beyond.recall)}</div>
              <div className="mt-1.5 text-[12.5px] text-ink-2">of extra work caught <span className="text-muted">({s.beyond.correct}/{s.beyond.labelled})</span></div>
            </div>
          </div>
          <table className="mt-4 w-full text-[13px]" aria-label={`${title}: precision and recall by kind`}>
            <thead><tr className="text-left text-[11.5px] uppercase tracking-wide text-muted"><th className="py-1.5 font-medium">Kind</th><th className="font-medium">Precision</th><th className="font-medium">Recall</th><th className="font-medium">Labelled</th></tr></thead>
            <tbody className="divide-y divide-line">
              {KINDS.map((k) => <tr key={k}><td className="py-1.5 text-ink-2">{DRIFT_META[k].label}</td><td className="tabular-nums">{p100(s.perKind[k].precision)}</td><td className="tabular-nums">{p100(s.perKind[k].recall)}</td><td className="tabular-nums text-muted">{s.perKind[k].labelled}</td></tr>)}
            </tbody>
          </table>
          <dl className="mt-3 divide-y divide-line border-t border-line text-[13px]">
            {[
              ["Points sorted correctly", `${p100(s.points.kindCorrect / (s.points.labelled || 1))} (${s.points.kindCorrect}/${s.points.labelled})`],
              ["Linked to the right scope item", `${s.links.correct}/${s.links.total}`],
              ["Hinglish points sorted correctly", `${s.hinglish.kindCorrect}/${s.hinglish.labelled}`],
              ["Points reported that were not labelled", String(s.extra)],
              ["Messages that failed to check", String(s.failed)],
            ].map(([k, v]) => <div key={k} className="flex items-center justify-between gap-4 py-1.5"><dt className="text-ink-2">{k}</dt><dd className="font-medium tabular-nums">{v}</dd></div>)}
          </dl>
          <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-confirmed/30 bg-confirmed-bg/60 p-3 text-[13px]">
            <Quote className="mt-0.5 size-4 shrink-0 text-confirmed-ink" />
            <span><b>{s.quotes.notInMessage}</b> quotes shown that are not in the message. Quote Guard checked {s.quotes.proposed} and removed {s.quotes.rejected}.</span>
          </div>
          <p className="mt-3 text-[11.5px] text-muted">Labels: {s.labelledBy}</p>
        </>
      )}
    </Card>
  );
}

export function DriftRun({ quick, pace, running, setRunning, onDone }: { quick: boolean; pace: boolean; running: boolean; setRunning: (v: boolean) => void; onDone: () => void }) {
  const st = evalStore.use();
  const [log, setLog] = useState<Array<{ id: string; ok: boolean; text: string }>>([]);
  const [waiting, setWaiting] = useState("");
  const abort = useRef<AbortController | null>(null);
  const ds = mergedDrift(st);
  const list = quick ? ds.cases.slice(0, 5) : ds.cases;
  const problems = validateDriftDataset(ds);

  async function run() {
    if (problems.length) return;
    setRunning(true);
    setLog([]);
    const ctrl = new AbortController();
    abort.current = ctrl;
    const results: DriftCaseResult[] = [];
    let model = "gemini";
    for (const [i, c] of list.entries()) {
      if (ctrl.signal.aborted) break;
      const r = await withRetry(() => checkDriftApi({ message: c.message, projectType: c.projectType, maskEnabled: true, scope: c.scope }), ctrl.signal, (sec, n) => setWaiting(sec ? `Gemini or the server is busy: waiting ${sec} s, then trying ${c.id} again (try ${n + 1} of 4)` : ""), pace ? undefined : []);
      if (ctrl.signal.aborted) break;
      let res: DriftCaseResult;
      if (r.ok && r.data.engine !== "rules") {
        model = r.data.model;
        res = scoreDriftCase(c, r.data);
        setLog((l) => [...l, { id: c.id, ok: true, text: `${res.points.filter((p) => p.got === p.expected).length}/${c.expected.length} points right · ${res.extra.length} extra` }]);
      } else {
        const why = r.ok ? "Gemini unavailable (rule-based check not counted)" : r.error.message;
        res = failedDriftCase(c, why);
        setLog((l) => [...l, { id: c.id, ok: false, text: why }]);
      }
      results.push(res);
      if (pace && i < list.length - 1) await pause(PACE_MS, ctrl.signal);
    }
    setRunning(false);
    setWaiting("");
    if (ctrl.signal.aborted) return void toast.info("Benchmark stopped", { description: "Nothing was saved from the stopped run." });
    const summary = summariseDrift({ ...ds, cases: list }, results, "ai", model);
    saveDriftRun(summary);
    toast.success("Scope Drift benchmark finished", { description: `${summary.cases - summary.failed}/${summary.cases} messages checked.` });
    onDone();
  }

  return (
    <div>
      {problems.length ? <Notice tone="warning" title="Fix the labels first" className="mb-3">{problems.slice(0, 3).join(" · ")}</Notice> : null}
      {running ? (
        <Button variant="outline" onClick={() => abort.current?.abort()}><Square /> Stop</Button>
      ) : (
        <Button variant="accent" onClick={run} disabled={problems.length > 0}><Play /> Run Scope Drift benchmark ({list.length})</Button>
      )}
      {running || log.length ? (
        <div className="mt-4">
          <div className="flex items-center justify-between text-[12.5px] text-muted">
            <span>{running ? <span className="inline-flex items-center gap-1.5"><Loader2 className="size-3.5 animate-spin" /> Checking {Math.min(log.length + 1, list.length)} of {list.length}…</span> : `Done: ${log.length} of ${list.length}`}</span>
            <span>{log.filter((x) => !x.ok).length} failed</span>
          </div>
          {waiting ? <p role="status" className="mt-1.5 text-[12.5px] text-unclear-ink">{waiting}</p> : null}
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-cream-2" role="progressbar" aria-label="Scope Drift benchmark progress" aria-valuemin={0} aria-valuemax={list.length} aria-valuenow={log.length}>
            <div className="h-full rounded-full bg-terracotta transition-[width]" style={{ width: `${(log.length / list.length) * 100}%` }} />
          </div>
          <ul className="mt-3 max-h-64 overflow-auto rounded-lg border border-line bg-paper p-2 font-mono text-[12px]">
            {log.map((x) => <li key={x.id} className="flex items-center gap-2 px-1.5 py-0.5">{x.ok ? <CheckCircle2 className="size-3.5 text-confirmed" /> : <XCircle className="size-3.5 text-missing" />}<span className="w-20">{x.id}</span><span className="text-ink-2">{x.text}</span></li>)}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

export function DriftTestSet() {
  const st = evalStore.use();
  const ds = mergedDrift(st);
  const [open, setOpen] = useState<string | null>(null);
  const checked = BASE_DRIFT.cases.filter((c) => st.driftChecked?.[c.id]).length;
  const problems = validateDriftDataset(ds);
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-3xl text-[13.5px] text-ink-2">Each follow-up message is checked against an agreed scope. For every labelled point, check its kind and the scope item it refers to. <b>{checked}</b> of {BASE_DRIFT.cases.length} checked.</p>
        <Button variant="outline" onClick={() => downloadText("eval-drift.json", JSON.stringify(ds, null, 1))} disabled={problems.length > 0}><Download /> Export reviewed drift labels</Button>
      </div>
      {problems.length ? <Notice tone="warning" title="Some labels need a scope item" className="mt-3">{problems.slice(0, 4).join(" · ")}</Notice> : null}
      <p className="mt-2 text-[12px] text-muted">Replace <code className="font-mono">src/data/eval-drift.json</code> with the exported file to share the reviewed labels.</p>
      <ul className="mt-4 divide-y divide-line rounded-xl border border-line">
        {ds.cases.map((c) => {
          const isOpen = open === c.id;
          return (
            <li key={c.id}>
              <div className="flex items-center gap-3 px-4 py-2.5">
                <input type="checkbox" aria-label={`Checked ${c.id}`} checked={Boolean(st.driftChecked?.[c.id])} onChange={(e) => setDriftChecked(c.id, e.target.checked)} />
                <button type="button" onClick={() => setOpen(isOpen ? null : c.id)} aria-expanded={isOpen} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                  <span className="w-20 shrink-0 font-mono text-[12px] text-muted">{c.id}</span>
                  <span className="truncate text-[13.5px]">{c.message}</span>
                  {c.language === "hinglish" ? <span className="shrink-0 rounded-full bg-suggested-bg px-2 py-0.5 text-[11px] text-suggested-ink">Hinglish</span> : null}
                </button>
              </div>
              {isOpen ? (
                <div className="grid gap-4 border-t border-line bg-paper px-4 py-4 lg:grid-cols-2">
                  <div>
                    <div className="t-eyebrow mb-1.5 text-muted">Agreed scope</div>
                    <ul className="space-y-1 text-[12.5px]">{c.scope.map((s) => <li key={s.id}><span className="font-mono text-muted">{s.id}</span> <span className={s.status === "confirmed" ? "text-confirmed-ink" : s.status === "unclear" ? "text-unclear-ink" : "text-missing-ink"}>{s.status}</span> · {s.title}</li>)}</ul>
                    <div className="t-eyebrow mb-1.5 mt-3 text-muted">Later message</div>
                    <p className="rounded-lg bg-white p-3 text-[13.5px] leading-relaxed">{c.message}</p>
                  </div>
                  <div className="space-y-2">
                    {c.expected.map((e, i) => (
                      <div key={i} className="rounded-lg border border-line bg-white p-2.5 text-[12.5px]">
                        <div className="font-medium">“{e.quote}”</div>
                        <div className="mt-1.5 flex flex-wrap gap-2">
                          <select aria-label={`${c.id} point ${i + 1} kind`} value={e.kind} onChange={(ev) => setDriftLabel(c.id, i, ev.target.value as DriftKind, e.scopeId ?? null)} className="rounded-md border border-line-2 bg-white px-1.5 py-1">
                            {KINDS.map((k) => <option key={k} value={k}>{DRIFT_META[k].label}</option>)}
                          </select>
                          {e.kind !== "new" && e.kind !== "unclear" ? (
                            <select aria-label={`${c.id} point ${i + 1} scope item`} value={e.scopeId ?? ""} onChange={(ev) => setDriftLabel(c.id, i, e.kind, ev.target.value || null)} className="rounded-md border border-line-2 bg-white px-1.5 py-1">
                              <option value="">Choose scope item…</option>
                              {c.scope.map((s) => <option key={s.id} value={s.id}>{s.id} · {s.title}</option>)}
                            </select>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
