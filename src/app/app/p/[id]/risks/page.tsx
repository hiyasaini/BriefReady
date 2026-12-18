"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ChevronDown, CircleCheck, Coins, FileSearch, MessageSquarePlus, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { useCurrentProject } from "@/components/app/project-gate";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { computeRisks, type CostRisk, type RiskSeverity } from "@/lib/risks";
import { addQuestion } from "@/lib/store";

const SEV: Record<RiskSeverity, { label: string; edge: string; pill: string }> = {
  high: { label: "High impact", edge: "bg-terracotta", pill: "bg-missing-bg text-missing-ink" },
  medium: { label: "Medium impact", edge: "bg-unclear", pill: "bg-unclear-bg text-unclear-ink" },
  low: { label: "Low impact", edge: "bg-line-2", pill: "bg-black/[0.05] text-ink-2" },
};

export default function CostRiskPage() {
  const { project } = useCurrentProject();
  const risks = useMemo(() => computeRisks(project), [project]);
  const open = risks.filter((r) => !r.cleared);
  const cleared = risks.filter((r) => r.cleared);
  const [showCleared, setShowCleared] = useState(false);
  const asked = new Set(project.questions.map((q) => q.text));
  const base = `/app/p/${project.id}`;

  function ask(r: CostRisk) {
    const todo = r.questions.filter((q) => !asked.has(q));
    const linked = r.findings.filter((f) => f.status !== "confirmed");
    todo.forEach((text, i) => {
      const f = linked.find((x) => x.clarificationQuestion === text) ?? linked[i];
      addQuestion(project.id, { text, dimension: f?.dimension ?? "functionality", priority: r.severity === "low" ? "low" : r.severity, findingId: f?.id ?? null });
    });
    toast.success(`${todo.length} ${todo.length === 1 ? "question" : "questions"} added to Client Questions`);
  }

  return (
    <PageBody>
      <PageHeader
        icon={Coins}
        eyebrow="Clarity Observatory · Cost Risk Flags"
        title={open.length ? `${open.length} thing${open.length === 1 ? "" : "s"} to settle before you quote` : "Nothing open before you quote"}
        description="Requirements that change effort, cost or project boundaries, found by fixed rules over the analysed findings and the client's own words. BriefReady never estimates a price: it shows what must be clear before you set one."
      />

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        {(["high", "medium", "low"] as const).map((s) => (
          <div key={s} className="fx-card relative overflow-hidden rounded-xl border border-line bg-white px-5 py-4 shadow-card">
            <span aria-hidden className={cn("absolute inset-y-0 left-0 w-1", SEV[s].edge)} />
            <div className="t-metric text-[30px]">{open.filter((r) => r.severity === s).length}</div>
            <div className="t-caption mt-1">{SEV[s].label} risks open</div>
          </div>
        ))}
      </div>

      {open.length === 0 ? (
        <Card className="mt-6 flex items-center gap-4 p-6">
          <CircleCheck className="size-6 text-confirmed-ink" />
          <p className="text-[14.5px]">Every cost risk these rules check is cleared by confirmed findings. Review the brief before you quote.</p>
        </Card>
      ) : (
        <ol className="mt-6 space-y-4">
          {open.map((r) => {
            const todo = r.questions.filter((q) => !asked.has(q));
            return (
              <li key={r.id} className="fx-card relative overflow-hidden rounded-2xl border border-line bg-white shadow-card">
                <span aria-hidden className={cn("absolute inset-y-0 left-0 w-1.5", SEV[r.severity].edge)} />
                <div className="grid gap-6 p-6 pl-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={cn("rounded-full px-2.5 py-0.5 text-[11.5px] font-medium", SEV[r.severity].pill)}>{SEV[r.severity].label}</span>
                      <span className="font-mono text-[11px] uppercase tracking-wider text-faint">Risk</span>
                    </div>
                    <h2 className="mt-2 font-display text-[21px] font-semibold leading-snug">{r.title}</h2>
                    <p className="mt-2 text-[14px] leading-relaxed text-ink-2"><b className="text-ink">Why it matters:</b> {r.why}</p>
                    <p className="mt-2 text-[14px] leading-relaxed text-ink-2"><b className="text-ink">Potential impact:</b> {r.impact}</p>
                    <p className="mt-2 text-[14px] leading-relaxed text-ink-2"><b className="text-ink">Suggested action:</b> {r.action}</p>
                  </div>
                  <div className="space-y-4">
                    <div>
                      <div className="t-eyebrow text-muted">Supporting evidence</div>
                      {r.evidence.length ? (
                        <ul className="mt-2 flex flex-wrap gap-1.5">
                          {r.evidence.map((e) => (
                            <li key={`${e.start}-${e.end}`}>
                              <Link href={e.findingId ? `${base}/evidence?finding=${e.findingId}` : `${base}/evidence`} className="inline-block rounded-md bg-unclear-bg px-2 py-0.5 font-mono text-[12px] text-unclear-ink hover:underline">“{e.quote}”</Link>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-2 flex items-center gap-1.5 text-[13px] text-muted"><ShieldAlert className="size-4" /> Not mentioned anywhere in the request. The silence is the risk.</p>
                      )}
                    </div>
                    {r.questions.length ? (
                      <div>
                        <div className="t-eyebrow text-muted">Questions that clear it</div>
                        <ul className="mt-2 space-y-1.5 text-[13.5px]">
                          {r.questions.map((q) => (
                            <li key={q} className="flex gap-2"><span className="text-faint">–</span><span>{q}{asked.has(q) ? <span className="ml-1.5 text-[11.5px] text-confirmed-ink">· already asked</span> : null}</span></li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant={todo.length ? "primary" : "outline"} disabled={!todo.length} onClick={() => ask(r)}>
                        <MessageSquarePlus /> {todo.length ? `Ask the client (${todo.length})` : "All questions asked"}
                      </Button>
                      {r.findings.length ? <Button asChild size="sm" variant="ghost"><Link href={`${base}/evidence?finding=${r.findings[0].id}`}><FileSearch /> View findings</Link></Button> : null}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {cleared.length ? (
        <Card className="mt-6">
          <button onClick={() => setShowCleared((v) => !v)} aria-expanded={showCleared} className="flex w-full items-center justify-between px-6 py-4 text-left">
            <span className="text-[14px] font-semibold">{cleared.length} risk{cleared.length === 1 ? "" : "s"} cleared by confirmed findings</span>
            <ChevronDown className={cn("size-4 transition-transform", showCleared && "rotate-180")} />
          </button>
          {showCleared ? (
            <ul className="divide-y divide-line border-t border-line">
              {cleared.map((r) => (
                <li key={r.id} className="flex items-center gap-3 px-6 py-3 text-[13.5px]"><CircleCheck className="size-4 text-confirmed-ink" /> {r.title}</li>
              ))}
            </ul>
          ) : null}
        </Card>
      ) : null}

      <p className="mt-6 text-[12.5px] text-muted">How it works: each rule checks specific checklist items (pages and features, revisions and approval, platform and hosting, content, deadline, maintenance) and the client&apos;s wording. A risk clears when its related findings are confirmed with evidence.</p>
    </PageBody>
  );
}
