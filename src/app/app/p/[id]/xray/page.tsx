"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowUpRight, Calculator, MessageSquarePlus, Radar } from "lucide-react";
import { ClarityRing } from "@/components/app/clarity-ring";
import { toast } from "sonner";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { useCurrentProject } from "@/components/app/project-gate";
import { ScopeRadar } from "@/components/app/scope-radar";
import { ScopeObservatory } from "@/components/app/scope-observatory";
import { Button } from "@/components/ui/button";
import { Card, SectionLabel } from "@/components/ui/card";
import { PriorityTag, StatusBadge } from "@/components/ui/status";
import { cn } from "@/lib/cn";
import type { Dimension } from "@/lib/schemas";
import { effectiveStatus, LEVEL_META, scoreScope, type ClarityLevel } from "@/lib/scoring";
import { addQuestion } from "@/lib/store";

const LEVEL_STYLE: Record<ClarityLevel, string> = {
  high: "bg-confirmed-bg text-confirmed-ink",
  partial: "bg-unclear-bg text-unclear-ink",
  low: "bg-missing-bg text-missing-ink",
  insufficient: "bg-black/[0.06] text-ink-2",
};
const BAR: Record<ClarityLevel, string> = { high: "bg-confirmed", partial: "bg-unclear", low: "bg-missing", insufficient: "bg-white/30" };

export default function XRayPage() {
  const { project, analysis } = useCurrentProject();
  const score = useMemo(() => scoreScope(analysis.findings), [analysis.findings]);
  const [sel, setSel] = useState<Dimension>(() => [...score.dimensions].sort((a, b) => a.score - b.score)[0].dimension);
  const [view, setView] = useState<"observatory" | "radar">("observatory");
  const d = score.dimensions.find((x) => x.dimension === sel)!;
  const items = analysis.findings.filter((f) => d.findingIds.includes(f.id));
  const groups = (["confirmed", "unclear", "missing"] as const).map((s) => ({ s, list: items.filter((f) => effectiveStatus(f) === s) }));
  const qFindingIds = new Set(project.questions.map((q) => q.findingId));
  const base = `/app/p/${project.id}`;
  const PRI = { high: 0, medium: 1, low: 2 } as const;
  const unresolved = analysis.findings
    .filter((f) => f.status !== "suggested" && effectiveStatus(f) !== "confirmed")
    .sort((a, b) => PRI[a.priority] - PRI[b.priority]);

  return (
    <PageBody>
      <PageHeader
        icon={Radar}
        eyebrow="Clarity Observatory · Scope X-Ray"
        title="How clearly is this project defined?"
        description="Clarity is calculated in code from the classified findings, not guessed by the AI. Scores update as you correct findings and record client answers."
      />

      <div className="mt-6 grid gap-5 xl:grid-cols-[300px_minmax(0,1fr)] 2xl:grid-cols-[300px_minmax(0,1fr)_360px]">
        <Card className="p-6">
          <SectionLabel>Overall scope clarity</SectionLabel>
          <div className="mt-4 flex items-center gap-4">
            <ClarityRing score={score.overall} level={score.overallLevel} size={84} stroke={7} />
            <div>
              <div className="t-metric text-[46px]">{score.overall}%</div>
              <span className={cn("mt-1 inline-block rounded-full px-2.5 py-1 text-[12px] font-medium", LEVEL_STYLE[score.overallLevel])}>{LEVEL_META[score.overallLevel].label}</span>
            </div>
          </div>
          <div className="mt-5 grid grid-cols-3 gap-2 text-center">
            {[
              { l: "Confirmed", v: score.totals.confirmed, c: "text-confirmed-ink" },
              { l: "Unclear", v: score.totals.unclear, c: "text-unclear-ink" },
              { l: "Missing", v: score.totals.missing, c: "text-missing-ink" },
            ].map((t) => (
              <div key={t.l} className="rounded-lg bg-paper py-3">
                <div className={cn("t-metric text-[24px]", t.c)}>{t.v}</div>
                <div className="mt-1 text-[11.5px] text-muted">{t.l}</div>
              </div>
            ))}
          </div>
          <div className="fx-card mt-5 rounded-lg border border-line bg-paper p-4">
            <div className="flex items-center gap-2 text-[13px] font-semibold"><Calculator className="size-4" /> Scoring method</div>
            <ul className="mt-2 space-y-1 text-[12.5px] leading-relaxed text-ink-2">
              <li>Confirmed with a verified quote = <b>1 point</b></li>
              <li>Unclear, or confirmed but unverified = <b>0.5</b></li>
              <li>Missing = <b>0</b></li>
              <li>Clarity = points ÷ items in the dimension</li>
              <li className="pt-1 text-muted">High ≥ 75% · Partial 40–74% · Low &lt; 40% · Insufficient when nothing is confirmed or mentioned. Suggestions are not scored.</li>
            </ul>
          </div>
        </Card>

        <section className="fx-card surface-dark relative overflow-hidden rounded-2xl p-6" aria-label="Clarity by dimension">
          <div aria-hidden className="grid-lines absolute inset-0 opacity-50 [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_75%)]" />
          <div className="relative">
            <div className="flex items-center justify-between">
              <div>
                <div className="t-eyebrow text-white/45">Clarity Observatory</div>
                <h2 className="mt-1 text-[17px] font-semibold">Where the scope is still blurry</h2>
              </div>
              <div role="radiogroup" aria-label="Chart view" className="inline-flex rounded-full border border-white/15 p-0.5 text-[12px]">
                {(["observatory", "radar"] as const).map((v) => (
                  <button key={v} role="radio" aria-checked={view === v} onClick={() => setView(v)} className={cn("rounded-full px-3 py-1 capitalize transition-colors", view === v ? "bg-white/15 text-white" : "text-white/55 hover:text-white")}>{v}</button>
                ))}
              </div>
            </div>
            {view === "observatory" ? (
              <>
                <ScopeObservatory dimensions={score.dimensions} findings={analysis.findings} selected={sel} onSelect={(d) => { setSel(d); requestAnimationFrame(() => { const el = document.getElementById("xray-detail"); if (el && el.getBoundingClientRect().top > window.innerHeight - 120) el.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); }); }} overall={score.overall} />
                <div className="-mt-2 mb-3 flex flex-wrap justify-center gap-4 font-mono text-[11px] text-white/55">
                  <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-gradient-to-b from-[#a6e8c6] to-[#3f9a70]" /> Confirmed unit</span>
                  <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-gradient-to-b from-[#f6cf8f]/70 to-[#a76b20]/70" /> Unclear unit</span>
                  <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm border border-dashed border-coral" /> Missing fragment (pulled out of place)</span>
                </div>
              </>
            ) : (
              <ScopeRadar dimensions={score.dimensions} onSelect={setSel} dark selected={sel} />
            )}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 2xl:grid-cols-6" role="tablist" aria-label="Scope dimensions">
              {score.dimensions.map((x) => (
                <button
                  key={x.dimension}
                  role="tab"
                  aria-selected={x.dimension === sel}
                  onClick={() => setSel(x.dimension)}
                  className={cn("rounded-xl border p-3 text-left transition-all", x.dimension === sel ? "border-lime/60 bg-white/[0.08]" : "border-white/10 bg-white/[0.03] hover:border-white/25")}
                >
                  <div className="truncate text-[12.5px] font-medium text-white/80">{x.label}</div>
                  <div className="t-metric mt-1.5 text-[24px] text-white">{x.score}%</div>
                  <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/10"><div className={cn("h-full rounded-full", BAR[x.level])} style={{ width: `${Math.max(x.score, 3)}%` }} /></div>
                  <div className="mt-1.5 font-mono text-[10.5px] text-white/45">{x.confirmed}C · {x.unclear}U · {x.missing}M</div>
                </button>
              ))}
            </div>
          </div>
        </section>

        <Card className="flex flex-col overflow-hidden xl:col-span-2 2xl:col-span-1">
          <div className="border-b border-line px-5 py-4">
            <h2 className="t-h3 text-[15px]">Unresolved items</h2>
            <p className="t-caption">{unresolved.length} {unresolved.length === 1 ? "item" : "items"} keep the score down, highest priority first</p>
          </div>
          <ul className="scrollbar-thin grid flex-1 divide-y divide-line overflow-y-auto xl:grid-cols-2 xl:divide-y-0 2xl:max-h-[560px] 2xl:grid-cols-1 2xl:divide-y">
            {unresolved.map((f) => (
              <li key={f.id}>
                <Link href={`${base}/evidence?finding=${f.id}`} className="flex items-start gap-3 px-5 py-3 transition-colors hover:bg-paper">
                  <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", effectiveStatus(f) === "unclear" ? "bg-unclear" : "bg-missing")} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-medium">{f.title}</span>
                    <span className="block text-[12px] text-muted">{score.dimensions.find((x) => x.dimension === f.dimension)?.label}</span>
                  </span>
                  <PriorityTag p={f.priority} />
                </Link>
              </li>
            ))}
            {unresolved.length === 0 ? <li className="px-5 py-6 text-[13.5px] text-muted">Nothing unresolved. Every scored item is confirmed.</li> : null}
          </ul>
        </Card>
      </div>

      <Card id="xray-detail" className="mt-5 scroll-mt-20 overflow-hidden" role="tabpanel" aria-label={`${d.label} details`}>
        <div className="flex flex-col gap-3 border-b border-line px-5 py-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-[17px] font-semibold">{d.label}</h2>
              <span className={cn("rounded-full px-2 py-0.5 text-[11.5px] font-medium", LEVEL_STYLE[d.level])}>{LEVEL_META[d.level].label}</span>
            </div>
            <p className="mt-1 text-[13px] text-muted">{d.description}</p>
          </div>
          <p className="font-mono text-[12px] text-ink-2 md:max-w-md md:text-right">{d.explanation}</p>
        </div>
        <div className="grid gap-px bg-line md:grid-cols-3">
          {groups.map(({ s, list }) => (
            <div key={s} className="bg-white p-5">
              <div className="mb-3 flex items-center justify-between">
                <StatusBadge status={s} size="sm" />
                <span className="font-mono text-[12px] text-muted">{list.length}</span>
              </div>
              {list.length === 0 ? (
                <p className="text-[13px] text-faint">{s === "confirmed" ? "Nothing confirmed yet." : s === "unclear" ? "Nothing unclear." : "Nothing missing."}</p>
              ) : (
                <ul className="space-y-3">
                  {list.map((f) => (
                    <li key={f.id} className="rounded-md border border-line p-3">
                      <Link href={`${base}/evidence?finding=${f.id}`} className="group flex items-start justify-between gap-2">
                        <span className="text-[13.5px] font-medium group-hover:underline">{f.title}</span>
                        <ArrowUpRight className="size-3.5 shrink-0 text-faint" />
                      </Link>
                      {f.evidence[0] ? <p className="mt-1 truncate font-mono text-[11.5px] text-muted">“{f.evidence[f.evidence.length - 1].quote}”</p> : null}
                      {s !== "confirmed" && f.clarificationQuestion ? (
                        <div className="mt-2 flex items-start justify-between gap-2 rounded bg-paper px-2.5 py-2">
                          <p className="text-[12.5px] leading-snug text-ink-2">{f.clarificationQuestion}</p>
                          {!qFindingIds.has(f.id) ? (
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Add question about ${f.title} to Decision Room`}
                              onClick={() => {
                                addQuestion(project.id, { text: f.clarificationQuestion!, dimension: f.dimension, priority: f.priority, findingId: f.id });
                                toast.success("Added to Decision Room");
                              }}
                            >
                              <MessageSquarePlus />
                            </Button>
                          ) : null}
                        </div>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      </Card>
    </PageBody>
  );
}
