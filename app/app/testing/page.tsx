"use client";
import { Download, Play, Square, Trash2, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { fmtTime, useElapsed } from "@/components/app/testing-pill";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/field";
import { Notice } from "@/components/ui/status";
import { cn } from "@/lib/cn";
import { downloadText } from "@/lib/local-state";
import { deleteSession, endSession, saveFeedback, sessionsCsv, startSession, summariseSessions, testingStore, type TestSession } from "@/lib/testing-store";

const TASK = "You received this message from a new client. Use BriefReady to find out what you still need to ask them, then copy the questions you would send.";

function StartForm() {
  const [tester, setTester] = useState("");
  const [work, setWork] = useState("");
  const [consent, setConsent] = useState(false);
  const [agreed, setAgreed] = useState(false);
  return (
    <Card className="p-6">
      <h2 className="text-[16px] font-semibold">Start a session</h2>
      <p className="mt-1 text-[13.5px] text-ink-2">Ask a working freelancer to try BriefReady while you watch. Do not help unless they are completely stuck, and note it if you do.</p>
      <form
        className="mt-4 grid gap-4 md:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          startSession({ tester: tester.trim(), work: work.trim(), consentToQuote: consent });
        }}
      >
        <div><Label htmlFor="tester">Tester (name or initials)</Label><Input id="tester" className="mt-1.5" required value={tester} onChange={(e) => setTester(e.target.value)} /></div>
        <div><Label htmlFor="work">Their freelance work</Label><Input id="work" className="mt-1.5" required placeholder="e.g. web developer, 3 years" value={work} onChange={(e) => setWork(e.target.value)} /></div>
        <div className="md:col-span-2 space-y-2 text-[13.5px]">
          <label className="flex items-start gap-2"><input type="checkbox" className="mt-0.5" required checked={agreed} onChange={(e) => setAgreed(e.target.checked)} /> They agreed to take part and know their answers are written down here.</label>
          <label className="flex items-start gap-2"><input type="checkbox" className="mt-0.5" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> They agreed that their words may be quoted in our report (by name or initials as entered above).</label>
        </div>
        <div className="md:col-span-2 rounded-lg bg-cream-2/60 p-3 text-[13.5px]"><b>Task to read out:</b> {TASK}</div>
        <div><Button type="submit" variant="accent"><Play /> Start timer</Button></div>
      </form>
    </Card>
  );
}

function Running({ s }: { s: TestSession }) {
  const sec = useElapsed(s.startedAt);
  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[12px] uppercase tracking-wide text-muted">Session running</p>
          <h2 className="text-[18px] font-semibold">{s.tester} <span className="font-normal text-ink-2">· {s.work}</span></h2>
        </div>
        <div className="font-mono text-[34px] font-semibold tabular-nums" aria-live="off" data-testid="session-clock">{fmtTime(sec)}</div>
      </div>
      <p className="mt-3 text-[13.5px] text-ink-2">Hand over the device and let them use the app (<Link className="underline" href="/app/new">New Analysis</Link>). The timer keeps running on every page. Stop it when they finish or give up.</p>
      <Button className="mt-4" onClick={() => endSession(s.id)}><Square /> Stop and add feedback</Button>
    </Card>
  );
}

function FeedbackForm({ s }: { s: TestSession }) {
  const [f, setF] = useState({ finished: s.finished, neededHelp: s.neededHelp, rating: s.rating, stuck: s.stuck, confusing: s.confusing, missing: s.missing, quote: s.quote, notes: s.notes });
  const [saved, setSaved] = useState(false);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => { setF((x) => ({ ...x, [k]: v })); setSaved(false); };
  return (
    <form
      className="grid gap-3 border-t border-line pt-4 md:grid-cols-2"
      onSubmit={(e) => { e.preventDefault(); saveFeedback(s.id, f); setSaved(true); }}
    >
      <div className="md:col-span-2 flex flex-wrap gap-5 text-[13.5px]">
        <label className="flex items-center gap-2"><input type="checkbox" checked={f.finished} onChange={(e) => set("finished", e.target.checked)} /> Finished the task</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={f.neededHelp} onChange={(e) => set("neededHelp", e.target.checked)} /> Needed help from us</label>
      </div>
      <fieldset className="md:col-span-2">
        <legend className="text-[13px] font-medium">How useful would this be for a real client request? (their rating)</legend>
        <div className="mt-1.5 flex gap-1.5">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" aria-pressed={f.rating === n} onClick={() => set("rating", f.rating === n ? null : n)} className={cn("size-9 rounded-md border text-[14px] font-medium", f.rating === n ? "border-terracotta bg-terracotta text-white" : "border-line-2 bg-white hover:bg-paper")}>{n}</button>
          ))}
          <span className="self-center pl-2 text-[12px] text-muted">1 = not useful, 5 = very useful</span>
        </div>
      </fieldset>
      <div><Label htmlFor={`stuck-${s.id}`}>Where did they get stuck?</Label><Textarea id={`stuck-${s.id}`} className="mt-1.5" rows={2} value={f.stuck} onChange={(e) => set("stuck", e.target.value)} /></div>
      <div><Label htmlFor={`conf-${s.id}`}>What confused them?</Label><Textarea id={`conf-${s.id}`} className="mt-1.5" rows={2} value={f.confusing} onChange={(e) => set("confusing", e.target.value)} /></div>
      <div><Label htmlFor={`miss-${s.id}`}>What did they say is missing?</Label><Textarea id={`miss-${s.id}`} className="mt-1.5" rows={2} value={f.missing} onChange={(e) => set("missing", e.target.value)} /></div>
      <div>
        <Label htmlFor={`quote-${s.id}`}>Their exact words {s.consentToQuote ? "" : "(no consent to quote)"}</Label>
        <Textarea id={`quote-${s.id}`} className="mt-1.5" rows={2} disabled={!s.consentToQuote} placeholder={s.consentToQuote ? "Write down what they actually said" : "Not recorded: they did not agree to be quoted"} value={f.quote} onChange={(e) => set("quote", e.target.value)} />
      </div>
      <div className="md:col-span-2"><Label htmlFor={`notes-${s.id}`}>Your notes</Label><Textarea id={`notes-${s.id}`} className="mt-1.5" rows={2} value={f.notes} onChange={(e) => set("notes", e.target.value)} /></div>
      <div className="flex items-center gap-3"><Button type="submit" variant="accent">Save feedback</Button>{saved ? <span className="text-[13px] text-confirmed-ink" role="status">Saved in this browser</span> : null}</div>
    </form>
  );
}

function SessionCard({ s }: { s: TestSession }) {
  const [open, setOpen] = useState(s.rating == null);
  return (
    <li className="rounded-xl border border-line bg-white p-4">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="flex-1 text-left" onClick={() => setOpen(!open)} aria-expanded={open}>
          <span className="font-medium">{s.tester}</span> <span className="text-ink-2">· {s.work}</span>
          <span className="ml-2 text-[12.5px] text-muted">{new Date(s.startedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} · {s.seconds != null ? fmtTime(s.seconds) : "–"} · {s.rating != null ? `rated ${s.rating}/5` : "no feedback yet"}</span>
        </button>
        <Button variant="ghost" size="icon-sm" aria-label={`Delete session with ${s.tester}`} onClick={() => { if (confirm(`Delete the session with ${s.tester}? This cannot be undone.`)) deleteSession(s.id); }}><Trash2 /></Button>
      </div>
      {open ? <div className="mt-3"><FeedbackForm s={s} /></div> : null}
    </li>
  );
}

export default function TestingPage() {
  const st = testingStore.use();
  const active = st.sessions.find((s) => s.id === st.activeId) ?? null;
  const done = st.sessions.filter((s) => s.endedAt);
  const sum = summariseSessions(st.sessions);
  const stamp = new Date().toISOString().slice(0, 10);
  return (
    <PageBody>
      <PageHeader eyebrow="Settings" title="User testing" description="Run timed sessions with real freelancers and write down what happened. Nothing here is generated: every rating and quote is what you enter." />
      <Notice tone="info" title="Stored in this browser only" className="mt-6">Sessions are not uploaded. Export them before clearing your browser data.</Notice>
      <div className="mt-4">{active ? <Running s={active} /> : <StartForm />}</div>

      <Card className="mt-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5"><Users className="size-4 text-coral-ink" /><h2 className="text-[16px] font-semibold">Results</h2></div>
          {done.length ? (
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => downloadText(`briefready-testing-${stamp}.csv`, sessionsCsv(done), "text/csv")}><Download /> CSV</Button>
              <Button variant="outline" size="sm" onClick={() => downloadText(`briefready-testing-${stamp}.json`, JSON.stringify(done, null, 1))}><Download /> JSON</Button>
            </div>
          ) : null}
        </div>
        {done.length === 0 ? (
          <p className="mt-4 text-[13.5px] text-ink-2">No sessions yet.</p>
        ) : (
          <>
            <dl className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4" data-testid="testing-summary">
              {[
                ["Sessions", String(sum.sessions)],
                ["Finished without help", `${sum.withoutHelp} of ${sum.sessions}`],
                ["Average time (finished)", sum.avgSeconds == null ? "–" : fmtTime(sum.avgSeconds)],
                ["Average rating", sum.avgRating == null ? "–" : `${sum.avgRating.toFixed(1)} / 5`],
              ].map(([k, v]) => <div key={k} className="rounded-xl bg-cream-2/60 p-4"><dt className="text-[12.5px] text-ink-2">{k}</dt><dd className="mt-1 font-display text-[24px] font-semibold">{v}</dd></div>)}
            </dl>
            <ul className="mt-4 space-y-2">{done.map((s) => <SessionCard key={s.id} s={s} />)}</ul>
          </>
        )}
      </Card>
    </PageBody>
  );
}

