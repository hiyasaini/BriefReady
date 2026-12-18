"use client";
import { ArrowRight, Copy, GitCompareArrows, History, Loader2, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { PrivacyMaskToggle } from "@/components/app/privacy-mask-toggle";
import { useCurrentProject } from "@/components/app/project-gate";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Label, Textarea } from "@/components/ui/field";
import { ErrorState } from "@/components/ui/states";
import { Notice } from "@/components/ui/status";
import { useCopy } from "@/hooks/use-copy";
import { checkDriftApi } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { changeRequestNote, DRIFT_META, DRIFT_ORDER } from "@/lib/drift";
import { fmtDate } from "@/lib/format";
import type { ApiError, DriftCheck, DriftItem, DriftKind, DriftRequest } from "@/lib/schemas";
import { effectiveStatus } from "@/lib/scoring";
import { addDriftCheck, deleteDriftCheck } from "@/lib/store";

/** Colours per kind: strong for points that need action, calm for points that are fine. */
const TONE: Record<DriftKind, { chip: string; mark: string; dot: string }> = {
  new: { chip: "bg-missing-bg text-missing-ink border-missing/30", mark: "bg-missing-bg decoration-missing", dot: "bg-missing" },
  change: { chip: "bg-unclear-bg text-unclear-ink border-unclear/30", mark: "bg-unclear-bg decoration-unclear", dot: "bg-unclear" },
  unclear: { chip: "bg-suggested-bg text-suggested-ink border-suggested/30", mark: "bg-suggested-bg decoration-suggested", dot: "bg-suggested" },
  answers: { chip: "bg-manual-bg text-manual-ink border-manual/30", mark: "bg-manual-bg decoration-manual", dot: "bg-manual" },
  in_scope: { chip: "bg-confirmed-bg text-confirmed-ink border-confirmed/30", mark: "bg-confirmed-bg decoration-confirmed", dot: "bg-confirmed" },
};

/** The client's message with each point highlighted. The original characters are rendered unchanged. */
function MarkedMessage({ check, active, onPick }: { check: DriftCheck; active: string | null; onPick: (id: string) => void }) {
  const parts: React.ReactNode[] = [];
  let at = 0;
  for (const it of [...check.items].sort((a, b) => a.evidence.start - b.evidence.start)) {
    if (it.evidence.start < at) continue;
    if (it.evidence.start > at) parts.push(check.message.slice(at, it.evidence.start));
    parts.push(
      <button
        key={it.id}
        type="button"
        onClick={() => onPick(it.id)}
        title={DRIFT_META[it.kind].label}
        className={cn("rounded-[3px] px-0.5 underline decoration-2 underline-offset-[3px] transition-shadow", TONE[it.kind].mark, active === it.id && "ring-2 ring-coral")}
      >
        {check.message.slice(it.evidence.start, it.evidence.end)}
      </button>,
    );
    at = it.evidence.end;
  }
  parts.push(check.message.slice(at));
  return <p className="whitespace-pre-wrap text-[14.5px] leading-[1.9] text-ink">{parts}</p>;
}

function ItemCard({ it, active }: { it: DriftItem; active: boolean }) {
  return (
    <li id={`drift-${it.id}`} className={cn("fx-card rounded-xl border bg-white p-4 shadow-card", active ? "border-coral" : "border-line")}>
      <div className="flex flex-wrap items-center gap-2">
        <span className={cn("rounded-full border px-2 py-0.5 text-[11.5px] font-medium", TONE[it.kind].chip)}>{DRIFT_META[it.kind].label}</span>
        <h3 className="text-[14.5px] font-semibold">{it.title}</h3>
      </div>
      <p className="mt-2 font-mono text-[12.5px] text-ink-2">“{it.evidence.quote}”</p>
      <p className="mt-1.5 text-[13.5px] text-ink-2">{it.explanation}</p>
      {it.related ? (
        <p className="mt-2 rounded-lg bg-paper px-3 py-2 text-[12.5px] text-muted">
          {it.kind === "answers" ? "Open point: " : "Agreed: "}<b className="text-ink-2">{it.related.title}</b>{it.related.quote ? <> · “{it.related.quote}”</> : null}
        </p>
      ) : null}
      {it.question ? <p className="mt-2 text-[13px] text-ink"><span className="font-medium">Ask: </span>{it.question}</p> : null}
    </li>
  );
}

export default function DriftPage() {
  const { project, analysis } = useCurrentProject();
  const copy = useCopy();
  const [message, setMessage] = useState("");
  const [mask, setMask] = useState(project.request.maskEnabled);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [viewId, setViewId] = useState<string | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const checks = project.driftChecks ?? [];
  const check = checks.find((c) => c.id === viewId) ?? checks[0] ?? null;

  // the scope sent for comparison: agreed (confirmed) and open (unclear or missing) points, never suggestions or rejected ones
  const scope = useMemo<DriftRequest["scope"]>(() => analysis.findings
    .map((f) => ({ f, st: effectiveStatus(f) }))
    .filter(({ st }) => st === "confirmed" || st === "unclear" || st === "missing")
    .slice(0, 80)
    .map(({ f, st }) => ({ id: f.id, title: f.title.slice(0, 200), status: st as "confirmed" | "unclear" | "missing", checklistKey: f.checklistKey, quote: (f.resolvedValue ?? f.evidence[0]?.quote ?? null)?.slice(0, 400) ?? null })), [analysis.findings]);
  const agreedCount = scope.filter((s) => s.status === "confirmed").length;

  const [inputError, setInputError] = useState<string | null>(null);
  async function run() {
    if (busy) return;
    const len = message.trim().length;
    if (len < 10) return setInputError(len ? "This is too short to check. Paste the client's full message." : "Paste the client's new message first.");
    setInputError(null);
    setBusy(true);
    setError(null);
    const r = await checkDriftApi({ message: message.trim(), projectType: project.projectType, maskEnabled: mask, scope });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    addDriftCheck(project.id, r.data);
    setViewId(r.data.id);
    setMessage("");
    const n = r.data.items.filter((i) => i.kind === "new" || i.kind === "change").length;
    if (r.data.engine === "rules") toast.warning("Rule-based check", { description: "Gemini was unavailable, so the built-in rules checked this message." });
    else toast.success(n ? `${n} point${n === 1 ? " goes" : "s go"} beyond the agreed scope` : "Nothing beyond the agreed scope");
  }

  const note = check ? changeRequestNote(check) : "";
  const counts = check ? DRIFT_ORDER.map((k) => ({ k, n: check.items.filter((i) => i.kind === k).length })) : [];

  return (
    <PageBody>
      <PageHeader icon={GitCompareArrows} eyebrow="Client decisions" title="Scope Drift" description="Paste a client's later message. BriefReady checks it against what you agreed and shows what is new work, what changes the scope and what is already covered, with the client's exact words. Your agreed scope never changes unless you change it." />

      <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-5">
          <Card className="p-5">
            <Label htmlFor="drift-msg">Client&apos;s new message</Label>
            <Textarea id="drift-msg" className="mt-2 min-h-32" placeholder="For example: “Looks great! Can you also add a blog and an online store? And we now need it by next Friday.”" value={message} onChange={(e) => { setMessage(e.target.value); if (inputError) setInputError(null); }} maxLength={6000} aria-invalid={Boolean(inputError)} aria-describedby="drift-msg-err" />
            {inputError ? <p id="drift-msg-err" role="alert" className="mt-2 text-[13px] text-missing-ink">{inputError}</p> : <span id="drift-msg-err" />}
            <div className="mt-3">
              <PrivacyMaskToggle text={message} enabled={mask} onChange={setMask} />
            </div>
            {agreedCount === 0 ? <Notice tone="warning" title="Nothing is agreed yet" className="mt-3">Every point will look new until findings are confirmed. Confirm the scope in the Evidence Lens or the Answer Loop first for a useful check.</Notice> : null}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <span className="text-[12.5px] text-muted">Compared with {agreedCount} agreed and {scope.length - agreedCount} open {scope.length - agreedCount === 1 ? "point" : "points"}.</span>
              <Button onClick={run} disabled={busy}>{busy ? <><Loader2 className="animate-spin" /> Checking…</> : <>Check for scope drift <ArrowRight /></>}</Button>
            </div>
            {error ? <div className="mt-4"><ErrorState title="Check failed" message={error.message} onRetry={error.retryable ? run : undefined} /></div> : null}
          </Card>

          {check ? (
            <Card className="p-5">
              {check.engine === "rules" ? (
                <Notice tone="warning" title="Rule-based check, not AI" className="mb-4">Gemini was unavailable{check.engineNote ? ` (${check.engineNote.replace(/\.$/, "")})` : ""}. The built-in rules compared stated points with your scope; meaning was not interpreted. Check again when Gemini is back.</Notice>
              ) : null}
              <div className="flex flex-wrap items-center gap-2" aria-label="Summary">
                {counts.map(({ k, n }) => (
                  <span key={k} className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-medium", n ? TONE[k].chip : "border-line text-faint")}>
                    <span className={cn("size-1.5 rounded-full", n ? TONE[k].dot : "bg-line-2")} /> {DRIFT_META[k].label} · {n}
                  </span>
                ))}
              </div>
              <p className="mt-3 text-[13.5px] text-ink-2">{check.summary}</p>
              <div className="mt-4 rounded-xl border border-line bg-paper p-4">
                <MarkedMessage check={check} active={active} onPick={(id) => { setActive(id); document.getElementById(`drift-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }); }} />
              </div>
              <p className="mt-2 font-mono text-[11px] text-muted">{fmtDate(check.createdAt)} · {check.model} · {check.guard.verified}/{check.guard.proposed} quotes verified{check.guard.rejected ? `, ${check.guard.rejected} rejected by Quote Guard` : ""}{check.maskApplied ? " · Privacy Mask applied" : ""}</p>

              {check.items.length === 0 ? (
                <p className="mt-5 text-[13.5px] text-muted">No points that need action were found in this message.</p>
              ) : (
                DRIFT_ORDER.filter((k) => check.items.some((i) => i.kind === k)).map((k) => (
                  <section key={k} className="mt-6" aria-label={DRIFT_META[k].label}>
                    <h2 className="text-[14px] font-semibold">{DRIFT_META[k].label} <span className="font-normal text-muted">· {DRIFT_META[k].description}</span></h2>
                    <ul className="mt-2.5 grid gap-2.5 md:grid-cols-2">
                      {check.items.filter((i) => i.kind === k).map((it) => <ItemCard key={it.id} it={it} active={active === it.id} />)}
                    </ul>
                    {k === "answers" ? <p className="mt-2 text-[12.5px] text-muted">To record these answers, use the <Link href={`/app/p/${project.id}/answers`} className="font-medium text-coral-ink hover:underline">Answer Loop</Link>; you approve each change there.</p> : null}
                  </section>
                ))
              )}
            </Card>
          ) : null}
        </div>

        <div className="space-y-5">
          <Card className="p-5">
            <h2 className="text-[15px] font-semibold">Change-request message</h2>
            <p className="mt-1 text-[12.5px] text-muted">Ready to copy and send yourself. BriefReady does not send anything.</p>
            {note ? (
              <>
                <Textarea readOnly value={note} aria-label="Change-request message" className="mt-3 min-h-64 bg-paper text-[13px]" />
                <Button variant="outline" className="mt-3 w-full" onClick={() => copy(note, "Message copied")}><Copy /> Copy message</Button>
              </>
            ) : (
              <p className="mt-3 rounded-lg border border-dashed border-line-2 bg-paper p-3 text-[13px] text-muted">{check ? "Nothing in this message needs a change request." : "Check a message to draft one."}</p>
            )}
          </Card>

          {checks.length ? (
            <Card>
              <CardHeader title={<span className="inline-flex items-center gap-2"><History className="size-4 text-muted" /> Earlier checks</span>} />
              <ul className="divide-y divide-line">
                {checks.map((c) => {
                  const n = c.items.filter((i) => i.kind === "new" || i.kind === "change").length;
                  return (
                    <li key={c.id} className={cn("flex items-center gap-2 px-5 py-2.5", c.id === check?.id && "bg-paper")}>
                      <button type="button" onClick={() => { setViewId(c.id); setActive(null); }} className="min-w-0 flex-1 text-left">
                        <span className="block truncate text-[13px] text-ink">“{c.message.slice(0, 60)}{c.message.length > 60 ? "…" : ""}”</span>
                        <span className="text-[11.5px] text-muted">{fmtDate(c.createdAt)} · {n} beyond scope{c.engine === "rules" ? " · rule-based" : ""}</span>
                      </button>
                      <button type="button" aria-label="Delete this check" onClick={() => { deleteDriftCheck(project.id, c.id); if (viewId === c.id) setViewId(null); }} className="grid size-8 place-items-center rounded-md text-faint hover:bg-black/[0.05] hover:text-missing-ink"><Trash2 className="size-4" /></button>
                    </li>
                  );
                })}
              </ul>
            </Card>
          ) : null}
        </div>
      </div>
    </PageBody>
  );
}
