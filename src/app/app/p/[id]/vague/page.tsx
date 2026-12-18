"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Bot, CheckCheck, ChevronDown, FileSearch, ListChecks, MapPin, MessageSquarePlus, RotateCcw, TextSearch, ThumbsDown } from "lucide-react";
import { toast } from "sonner";
import { EvidenceText } from "@/components/app/evidence-text";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { useCurrentProject } from "@/components/app/project-gate";
import { Button } from "@/components/ui/button";
import { Card, SectionLabel } from "@/components/ui/card";
import { DimensionTag } from "@/components/ui/status";
import { EmptyState } from "@/components/ui/states";
import { DIMENSION_META } from "@/lib/checklist";
import { cn } from "@/lib/cn";
import { addQuestion, setVagueState } from "@/lib/store";
import { VAGUE_RULES } from "@/lib/vague-terms";

export default function VagueTermsPage() {
  const { project, analysis } = useCurrentProject();
  const [showDismissed, setShowDismissed] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const flagged = analysis.vagueFlags.filter((f) => f.state === "flagged");
  const list = showDismissed ? analysis.vagueFlags : flagged;
  const [selId, setSelId] = useState<string | null>(flagged[0]?.id ?? null);
  const sel = analysis.vagueFlags.find((f) => f.id === selId) ?? list[0];
  const asked = useMemo(() => new Set(project.questions.map((q) => q.text)), [project.questions]);
  const base = `/app/p/${project.id}`;
  const text = project.request.original;
  const line = sel ? text.slice(0, sel.start).split("\n").length : 0;
  const linked = sel?.findingId ? analysis.findings.find((f) => f.id === sel.findingId) : undefined;

  return (
    <PageBody>
      <PageHeader
        icon={TextSearch}
        eyebrow="Investigation Studio · Vague-Term Flags"
        title={`${flagged.length} vague ${flagged.length === 1 ? "phrase" : "phrases"} to pin down`}
        description="Words that sound clear but mean different things to different people. Each is caught by BriefReady's rule list or the AI, and linked to its exact place in the request."
      />

      {analysis.vagueFlags.length === 0 ? (
        <EmptyState className="mt-6" icon={TextSearch} title="No vague terms flagged" description="Neither the rule list nor the AI found vague wording in this request. Missing decisions may still exist, so check the Scope X-Ray." action={<Button asChild variant="outline"><Link href={`${base}/xray`}>Open Scope X-Ray</Link></Button>} />
      ) : (
        <>
          {/* request with every vague phrase underlined */}
          <Card className="mt-6 overflow-hidden">
            <div className="flex items-center justify-between border-b border-line bg-unclear-bg/40 px-5 py-3">
              <span className="t-eyebrow text-unclear-ink">Original request · vague phrases underlined</span>
              <span className="font-mono text-[11.5px] text-muted">click a phrase to investigate</span>
            </div>
            <div className="px-6 py-5">
              <EvidenceText
                text={text}
                marks={analysis.vagueFlags.filter((f) => f.state === "flagged").map((f) => ({ id: f.id, start: f.start, end: f.end, tone: "unclear" as const, label: `“${f.phrase}”` }))}
                activeIds={sel ? [sel.id] : []}
                onSelect={setSelId}
                className="text-[17px]"
              />
            </div>
          </Card>

          <div className="mt-5 grid gap-5 xl:grid-cols-[360px_minmax(0,1fr)]">
            {/* navigator */}
            <Card className="h-fit overflow-hidden xl:sticky xl:top-20">
              <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
                <h2 className="t-h3 text-[15px]">Flagged phrases</h2>
                <span className="font-mono text-[12px] text-muted">{flagged.length}</span>
              </div>
              <ul className="divide-y divide-line">
                {list.map((f) => (
                  <li key={f.id}>
                    <button onClick={() => setSelId(f.id)} aria-current={sel?.id === f.id ? "true" : undefined} className={cn("relative flex w-full items-center gap-3 px-5 py-3 text-left transition-colors hover:bg-paper", sel?.id === f.id && "bg-unclear-bg/50 hover:bg-unclear-bg/60", f.state === "dismissed" && "opacity-55")}>
                      {sel?.id === f.id ? <span aria-hidden className="absolute inset-y-2 left-0 w-[3px] rounded-r bg-unclear" /> : null}
                      <span className="rounded-md bg-unclear-bg px-2 py-0.5 font-mono text-[13px] font-medium text-unclear-ink">“{f.phrase}”</span>
                      <span className="min-w-0 flex-1 truncate text-[12.5px] text-muted">{DIMENSION_META[f.dimension].label}</span>
                      {f.state !== "flagged" ? <span className={cn("font-mono text-[10px] uppercase", f.state === "resolved" ? "text-confirmed-ink" : "text-faint")}>{f.state}</span> : null}
                    </button>
                  </li>
                ))}
              </ul>
              {analysis.vagueFlags.length !== flagged.length ? (
                <div className="border-t border-line px-5 py-2.5">
                  <Button variant="ghost" size="sm" onClick={() => setShowDismissed((s) => !s)}>{showDismissed ? "Hide" : "Show"} {analysis.vagueFlags.length - flagged.length} resolved or dismissed</Button>
                </div>
              ) : null}
            </Card>

            {/* investigation */}
            {sel ? (
              <div className="space-y-5">
                <Card className="overflow-hidden">
                  <div className="relative border-b border-line bg-[linear-gradient(135deg,var(--color-unclear-bg),white_60%)] px-6 py-6">
                    <div className="flex flex-wrap items-center gap-2">
                      <DimensionTag d={sel.dimension} />
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] uppercase tracking-wide text-muted">
                        {sel.detectedBy === "ai" ? <Bot className="size-3.5" /> : <ListChecks className="size-3.5" />}
                        {sel.detectedBy === "rule" ? "Rule list" : sel.detectedBy === "ai" ? "AI-detected, quote verified" : "Rule list + AI"}
                      </span>
                      {sel.state === "dismissed" ? <span className="rounded-full bg-black/[0.06] px-2 py-0.5 text-[11px] text-ink-2">Marked not vague</span> : sel.state === "resolved" ? <span className="rounded-full bg-confirmed-bg px-2 py-0.5 text-[11px] text-confirmed-ink">Resolved</span> : null}
                    </div>
                    <div className="mt-4 font-display text-[40px] font-semibold leading-none tracking-tight text-unclear-ink">“{sel.phrase}”</div>
                    <div className="mt-3 flex items-center gap-1.5 font-mono text-[12px] text-muted"><MapPin className="size-3.5" /> Line {line} · characters {sel.start}–{sel.end} of the original request</div>
                  </div>
                  <div className="grid gap-px bg-line md:grid-cols-2">
                    <div className="bg-white p-6">
                      <SectionLabel className="mb-2">Why it is ambiguous</SectionLabel>
                      <p className="text-[14.5px] leading-relaxed text-ink-2">{sel.reason}</p>
                    </div>
                    <div className="bg-white p-6">
                      <SectionLabel className="mb-2">Scope dimension affected</SectionLabel>
                      <p className="text-[14.5px] font-medium">{DIMENSION_META[sel.dimension].label}</p>
                      <p className="mt-1 text-[13.5px] text-muted">{DIMENSION_META[sel.dimension].description}</p>
                      {linked ? <p className="mt-3 text-[13px]">Linked finding: <Link href={`${base}/evidence?finding=${linked.id}`} className="font-medium text-violet-ink hover:underline">{linked.title}</Link></p> : null}
                    </div>
                  </div>
                  <div className="border-t border-line bg-paper p-6">
                    <SectionLabel className="mb-2">Suggested clarification</SectionLabel>
                    <p className="text-[17px] leading-relaxed text-ink">{sel.suggestion}</p>
                    <div className="mt-5 flex flex-wrap gap-2">
                      {sel.state === "flagged" ? (
                        <>
                          <Button disabled={asked.has(sel.suggestion)} onClick={() => { addQuestion(project.id, { text: sel.suggestion, dimension: sel.dimension, priority: "medium", findingId: sel.findingId }); toast.success("Question added to Client Questions"); }}>
                            <MessageSquarePlus /> {asked.has(sel.suggestion) ? "Already asked" : "Ask the client"}
                          </Button>
                          <Button asChild variant="outline"><Link href={`${base}/evidence?flag=${sel.id}`}><FileSearch /> View in Evidence Lens</Link></Button>
                          <Button variant="ghost" onClick={() => { setVagueState(project.id, sel.id, "dismissed"); toast("Marked as not vague", { description: `“${sel.phrase}” is clear in this context.` }); }}><ThumbsDown /> Not vague here</Button>
                          <Button variant="ghost" onClick={() => { setVagueState(project.id, sel.id, "resolved"); toast.success("Marked resolved", { description: `“${sel.phrase}” has been clarified with the client.` }); }}><CheckCheck /> Mark resolved</Button>
                        </>
                      ) : (
                        <Button variant="outline" onClick={() => setVagueState(project.id, sel.id, "flagged")}><RotateCcw /> Flag again</Button>
                      )}
                    </div>
                  </div>
                </Card>

                <Card>
                  <button onClick={() => setShowRules((s) => !s)} aria-expanded={showRules} className="flex w-full items-center justify-between px-6 py-4 text-left">
                    <span>
                      <span className="t-h3 block text-[15px]">How detection works</span>
                      <span className="t-caption">A rule list of {VAGUE_RULES.length} patterns ({VAGUE_RULES.filter((r) => r.hinglish).length} for Hinglish, in Roman and Devanagari script) runs in code on every request; AI phrases count only if the Quote Guard finds them.</span>
                    </span>
                    <ChevronDown className={cn("size-4 shrink-0 transition-transform", showRules && "rotate-180")} />
                  </button>
                  {showRules ? (
                    <ul className="grid gap-x-6 gap-y-2 border-t border-line px-6 py-4 sm:grid-cols-2 lg:grid-cols-3">
                      {VAGUE_RULES.map((r) => (
                        <li key={r.id} className="flex items-center justify-between gap-2 text-[13px]"><span className="font-medium">{r.label}{r.hinglish ? <span className="ml-1.5 rounded-full bg-suggested-bg px-1.5 py-0.5 text-[10.5px] text-suggested-ink">Hinglish</span> : null}</span><DimensionTag d={r.dimension} /></li>
                      ))}
                    </ul>
                  ) : null}
                </Card>
              </div>
            ) : null}
          </div>
        </>
      )}
    </PageBody>
  );
}
