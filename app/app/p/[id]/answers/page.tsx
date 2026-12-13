"use client";
import Link from "next/link";
import { ArrowRight, Bot, FileText, History, MessageSquareQuote, Quote, RefreshCcw, ShieldCheck, UserCheck } from "lucide-react";
import { EvidenceText } from "@/components/app/evidence-text";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { useCurrentProject } from "@/components/app/project-gate";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status";
import { EmptyState } from "@/components/ui/states";
import { cn } from "@/lib/cn";
import { fmtDate } from "@/lib/format";
import { effectiveStatus } from "@/lib/scoring";

const VERDICT: Record<string, { label: string; cls: string }> = {
  pending: { label: "Not reviewed yet", cls: "bg-black/[0.05] text-ink-2" },
  clear: { label: "Clear answer", cls: "bg-confirmed-bg text-confirmed-ink" },
  ambiguous: { label: "Still ambiguous", cls: "bg-unclear-bg text-unclear-ink" },
  unrelated: { label: "Does not answer it", cls: "bg-missing-bg text-missing-ink" },
  manual: { label: "Reviewed by you", cls: "bg-violet/15 text-violet-ink" },
};

function Step({ n, icon: Icon, title, children, last = false, tone = "default" }: { n: number; icon: typeof Quote; title: string; children: React.ReactNode; last?: boolean; tone?: "default" | "accent" }) {
  return (
    <li className="relative flex gap-4 pb-6 last:pb-0">
      {!last ? <span aria-hidden className="absolute left-[17px] top-10 h-[calc(100%-36px)] w-px bg-[linear-gradient(var(--color-line-2),var(--color-line))]" /> : null}
      <span className={cn("relative z-10 grid size-9 shrink-0 place-items-center rounded-full border", tone === "accent" ? "border-coral/40 bg-coral/10 text-coral-ink" : "border-line bg-white text-ink-2")}>
        <Icon className="size-4" />
      </span>
      <div className="min-w-0 flex-1 pt-1">
        <div className="flex items-baseline gap-2"><span className="font-mono text-[11px] text-faint">0{n}</span><h3 className="text-[14px] font-semibold">{title}</h3></div>
        <div className="mt-2">{children}</div>
      </div>
    </li>
  );
}

export default function AnswerLoopPage() {
  const { project, analysis } = useCurrentProject();
  const base = `/app/p/${project.id}`;
  const answers = [...project.answers].reverse();
  const applied = project.answers.filter((a) => a.review.appliedAt).length;

  return (
    <PageBody>
      <PageHeader
        icon={RefreshCcw}
        eyebrow="Resolution Space · Answer Loop"
        title="From client reply to updated scope"
        description="Every recorded reply, traced from the original request through the AI review and your decision to the finding and brief it changed. Nothing changes until you apply it."
        actions={<Button asChild variant="outline"><Link href={`${base}/history`}><History /> Full history</Link></Button>}
      />

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { l: "Replies recorded", v: project.answers.length },
          { l: "Approved changes", v: applied },
          { l: "Rejected changes", v: project.answers.filter((a) => a.review.rejectedAt).length },
          { l: "Awaiting your decision", v: project.answers.filter((a) => !a.review.appliedAt && !a.review.rejectedAt).length },
        ].map((t) => (
          <div key={t.l} className="fx-card rounded-xl border border-line bg-white px-5 py-4 shadow-card">
            <div className="t-metric text-[30px]">{t.v}</div>
            <div className="t-caption mt-1">{t.l}</div>
          </div>
        ))}
      </div>

      {answers.length === 0 ? (
        <EmptyState
          className="mt-6"
          icon={MessageSquareQuote}
          title="No client replies recorded yet"
          description="When the client answers a question, record their reply on it. BriefReady will check whether it really answers the question and show the full trail here."
          action={<Button asChild variant="accent"><Link href={`${base}/questions`}>Go to Client Questions <ArrowRight /></Link></Button>}
        />
      ) : (
        <div className="mt-6 space-y-5">
          {answers.map((a) => {
            const q = project.questions.find((x) => x.id === a.questionId);
            const f = q?.findingId ? analysis.findings.find((x) => x.id === q.findingId) : undefined;
            const reqEv = f?.evidence.find((e) => e.source === "request");
            const ansEv = a.review.evidence;
            const v = VERDICT[a.review.state] ?? VERDICT.pending;
            return (
              <article key={a.id} className="fx-card overflow-hidden rounded-2xl border border-line bg-white shadow-card">
                <header className="flex flex-col gap-2 border-b border-line bg-paper px-6 py-4 md:flex-row md:items-center md:justify-between">
                  <div className="min-w-0">
                    <div className="t-eyebrow text-muted">Question · {fmtDate(a.createdAt)}</div>
                    <h2 className="mt-1 text-[16px] font-semibold leading-snug">{q?.text ?? "Deleted question"}</h2>
                  </div>
                  <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-[12px] font-medium", a.review.appliedAt ? "bg-confirmed-bg text-confirmed-ink" : a.review.rejectedAt ? "bg-missing-bg text-missing-ink" : "bg-black/[0.05] text-ink-2")}>
                    {a.review.appliedAt ? `Approved ${fmtDate(a.review.appliedAt)}` : a.review.rejectedAt ? `Rejected ${fmtDate(a.review.rejectedAt)}` : "Awaiting your decision"}
                  </span>
                </header>
                <ol className="px-6 py-5">
                  <Step n={1} icon={Quote} title="Original request">
                    {reqEv ? (
                      <p className="rounded-lg border border-line bg-paper px-4 py-3 text-[14px] text-ink-2">… <mark className="evidence-mark rounded px-0.5" data-tone="unclear">{reqEv.quote}</mark> …</p>
                    ) : (
                      <p className="text-[13.5px] text-muted">{f ? "The request did not mention this. It was flagged as missing." : "This question is not linked to a finding."}</p>
                    )}
                  </Step>
                  <Step n={2} icon={MessageSquareQuote} title="Client reply" tone="accent">
                    <div className="rounded-lg border border-coral/25 bg-coral/[0.04] px-4 py-3 text-[14.5px] leading-relaxed">
                      {ansEv ? <EvidenceText text={a.text} marks={[{ id: a.id, start: ansEv.start, end: ansEv.end, tone: "confirmed", label: "Verified supporting words" }]} activeIds={[]} /> : <span className="whitespace-pre-wrap">{a.text}</span>}
                    </div>
                  </Step>
                  <Step n={3} icon={Bot} title="Reviewed classification">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={cn("rounded-full px-2.5 py-1 text-[12px] font-medium", v.cls)}>{v.label}</span>
                      {ansEv ? <span className="inline-flex items-center gap-1 text-[12px] text-confirmed-ink"><ShieldCheck className="size-3.5" /> Supporting words verified in the reply</span> : null}
                    </div>
                    {a.review.explanation ? <p className="mt-2 text-[13.5px] text-ink-2">{a.review.explanation}</p> : null}
                  </Step>
                  <Step n={4} icon={a.review.appliedAt ? UserCheck : FileText} title={a.review.rejectedAt ? "Your decision" : "Updated finding and brief"} last>
                    {f ? (
                      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-line px-4 py-3">
                        <StatusBadge status={effectiveStatus(f)} />
                        <span className="text-[14px] font-medium">{f.title}</span>
                        {f.resolvedValue ? <span className="text-[13.5px] text-ink-2">→ {f.resolvedValue}</span> : null}
                        <span className="ml-auto flex gap-2">
                          <Button asChild variant="ghost" size="sm"><Link href={`${base}/evidence?finding=${f.id}`}>Evidence</Link></Button>
                          <Button asChild variant="ghost" size="sm"><Link href={`${base}/brief`}>Brief</Link></Button>
                        </span>
                      </div>
                    ) : (
                      <p className="text-[13.5px] text-muted">No linked finding to update.</p>
                    )}
                    {a.review.rejectedAt ? <p className="mt-3 text-[13px] text-missing-ink">You rejected this change, so the scope stayed as it was.</p> : null}
                    {!a.review.appliedAt && !a.review.rejectedAt && q && q.status !== "resolved" ? (
                      <Button asChild size="sm" variant="outline" className="mt-3"><Link href={`${base}/decisions?q=${q.id}`}>Review in Decision Room</Link></Button>
                    ) : null}
                  </Step>
                </ol>
              </article>
            );
          })}
        </div>
      )}
    </PageBody>
  );
}
