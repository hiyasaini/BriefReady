"use client";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, ClipboardPaste, FileSearch, FileText, History, MessagesSquare, Radar, ShieldCheck } from "lucide-react";
import { useMemo } from "react";
import { ClarityBars } from "@/components/app/clarity-bars";
import { ClarityRing } from "@/components/app/clarity-ring";
import { ProjectMenu } from "@/components/app/project-menu";
import { StudioComposer } from "@/components/app/studio-composer";
import { Button } from "@/components/ui/button";
import { StudioHero } from "@/components/app/studio-hero";
import { Tilt } from "@/components/ui/tilt";
import { PriorityTag } from "@/components/ui/status";
import { PageSkeleton } from "@/components/ui/states";
import { cn } from "@/lib/cn";
import { fmtDate, relTime, workflowStage } from "@/lib/format";
import { PROJECT_TYPE_LABEL, SAMPLES } from "@/lib/samples";
import { effectiveStatus, LEVEL_META, scoreScope } from "@/lib/scoring";
import { useActiveProject, useStore } from "@/lib/store";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function SamplesRow() {
  return (
    <div className="grid gap-3 md:grid-cols-3">
      {SAMPLES.map((s) => (
        <Tilt key={s.id} max={6} className="rounded-xl border border-line bg-white shadow-card">
        <Link href={`/app/new?sample=${s.id}`} className="group relative z-[2] flex items-start gap-3 rounded-xl p-4 outline-none">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-violet/15 text-violet-ink transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110"><ClipboardPaste className="size-4" /></span>
          <span className="min-w-0">
            <span className="flex items-center gap-2 text-[14px] font-semibold">{s.label}<span className="rounded bg-black/[0.05] px-1.5 py-px font-mono text-[9.5px] uppercase tracking-wide text-muted">Sample</span></span>
            <span className="mt-1 line-clamp-2 block font-mono text-[11.5px] leading-relaxed text-muted">“{s.text}”</span>
          </span>
          <ArrowRight className="ml-auto mt-1 size-4 shrink-0 text-faint transition-all group-hover:translate-x-1 group-hover:text-coral-ink" />
        </Link>
        </Tilt>
      ))}
    </div>
  );
}

function Onboarding() {
  return (
    <div className="mt-6 grid gap-4 xl:grid-cols-12">
      <section className="rounded-2xl border border-dashed border-line-2 bg-paper/60 p-7 xl:col-span-8">
        <div className="t-eyebrow text-muted">Your studio is empty</div>
        <h2 className="t-h2 mt-2 max-w-lg">Every project here starts with one client message.</h2>
        <div role="list" className="mt-6 grid gap-3 sm:grid-cols-3">
          {[
            { I: ClipboardPaste, t: "Paste the request above" },
            { I: ShieldCheck, t: "Check every finding's evidence" },
            { I: FileText, t: "Agree the brief with your client" },
          ].map((s, i) => (
            <Tilt key={s.t} max={6} className="flex items-center gap-3 rounded-xl border border-line bg-white px-4 py-3">
              <span className="font-mono text-[11px] text-faint">0{i + 1}</span>
              <s.I className="size-4 text-coral-ink" />
              <span className="text-[13.5px] font-medium">{s.t}</span>
            </Tilt>
          ))}
        </div>
      </section>
      <Tilt className="rounded-lg border border-line bg-white p-6 shadow-card xl:col-span-4">
        <h3 className="t-h3">What you will get</h3>
        <ul className="mt-4 space-y-3.5 text-[13.5px] text-ink-2">
          {[
            [FileSearch, "Findings traced to the client's exact words"],
            [Radar, "A clarity score across six dimensions"],
            [MessagesSquare, "Questions ready to send to your client"],
            [FileText, "A brief built only from confirmed facts"],
          ].map(([I, t]) => {
            const Icon = I as typeof FileSearch;
            return <li key={t as string} className="flex gap-3"><Icon className="mt-0.5 size-4 shrink-0 text-violet-ink" />{t as string}</li>;
          })}
        </ul>
      </Tilt>
      <div className="xl:col-span-12">
        <div className="t-eyebrow mb-3 text-muted">Or try a sample request</div>
        <SamplesRow />
      </div>
    </div>
  );
}

export default function StudioPage() {
  const { ready, projects } = useStore();
  const active = useActiveProject();

  const data = useMemo(() => {
    const open = projects.flatMap((p) => p.questions.filter((q) => q.status !== "resolved").map((q) => ({ p, q })));
    const briefs = projects.filter((p) => p.brief).map((p) => ({ p, unresolved: (p.analysis?.findings ?? []).filter((f) => f.status !== "suggested" && effectiveStatus(f) !== "confirmed").length }));
    const activity = projects.flatMap((p) => p.history.map((h) => ({ p, h }))).sort((a, b) => b.h.at.localeCompare(a.h.at)).slice(0, 7);
    const clarity = projects.slice(0, 8).map((p) => { const s = scoreScope(p.analysis?.findings ?? []); return { name: p.name.length > 16 ? p.name.slice(0, 15) + "…" : p.name, score: s.overall, level: s.overallLevel }; });
    return { open, briefs, activity, clarity };
  }, [projects]);

  if (!ready) return <PageSkeleton />;

  const totalOpen = data.open.length;
  const header = (
    <StudioHero
      eyebrow={`Your Studio · ${fmtDate(new Date().toISOString())}`}
      title={`${greeting()}.`}
      accent="What are we making clear today?"
      stats={projects.length ? { projects: projects.length, open: totalOpen, briefs: data.briefs.length } : null}
    />
  );
  const composer = <div className="mt-6"><StudioComposer /></div>;

  if (!projects.length) {
    return <div className="container-app py-6 md:py-10">{header}{composer}<Onboarding /></div>;
  }

  const p = active!;
  const score = scoreScope(p.analysis?.findings ?? []);
  const base = `/app/p/${p.id}`;
  const counts = { confirmed: score.totals.confirmed, unclear: score.totals.unclear, missing: score.totals.missing };
  const pOpen = p.questions.filter((q) => q.status !== "resolved").length;

  return (
    <div className="container-app py-6 md:py-10">
      {header}
      {composer}
      <div className="mt-10" />

      <div className="mt-7 grid items-start gap-4 xl:grid-cols-12">
        {/* Featured project */}
        <Tilt max={2} className="overflow-hidden rounded-lg border border-line bg-white shadow-card xl:col-span-8">
          <div className="flex flex-col gap-6 p-6 md:flex-row md:p-7">
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <div className="t-eyebrow text-muted">Continue where you left off</div>
                <ProjectMenu project={p} />
              </div>
              <Link href={base} className="mt-2 block text-[24px] font-semibold leading-tight hover:underline">{p.name}</Link>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-muted">{PROJECT_TYPE_LABEL[p.projectType]} · updated {relTime(p.updatedAt)} <span className="rounded-full bg-terracotta/10 px-2 py-0.5 font-mono text-[10.5px] uppercase tracking-wide text-coral-ink">Stage · {workflowStage(p).stage}</span><span className="text-[12px]">{workflowStage(p).next}</span></div>
              <blockquote className="mt-4 line-clamp-3 border-l-2 border-coral pl-4 text-[15px] leading-relaxed text-ink-2">{p.request.original}</blockquote>
              <div className="mt-5 flex flex-wrap gap-2">
                <Button asChild size="sm"><Link href={`${base}/evidence`}><FileSearch /> Evidence Lens</Link></Button>
                <Button asChild size="sm" variant="outline"><Link href={`${base}/decisions`}><MessagesSquare /> Decisions{pOpen ? ` (${pOpen})` : ""}</Link></Button>
                <Button asChild size="sm" variant="outline"><Link href={`${base}/brief`}><FileText /> Brief</Link></Button>
              </div>
            </div>
            <div className="w-full shrink-0 rounded-xl border border-line bg-paper p-5 md:w-[300px]">
              <div className="flex items-center gap-4">
                <ClarityRing score={score.overall} level={score.overallLevel} size={68} stroke={6} />
                <div>
                  <div className="text-[13px] font-semibold">{LEVEL_META[score.overallLevel].label}</div>
                  <div className="font-mono text-[11.5px] text-muted">{counts.confirmed}C · {counts.unclear}U · {counts.missing}M</div>
                </div>
              </div>
              <div className="mt-4 space-y-2">
                {score.dimensions.map((d) => (
                  <div key={d.dimension} className="flex items-center gap-2.5 text-[12px]">
                    <span className="w-[100px] shrink-0 text-ink-2">{d.label}</span>
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-cream-2"><span className="block h-full rounded-full bg-charcoal" style={{ width: `${d.score}%` }} /></span>
                    <span className="w-8 text-right font-mono text-[11px] text-muted">{d.score}%</span>
                  </div>
                ))}
              </div>
              <Link href={`${base}/xray`} className="mt-3 inline-flex items-center gap-1 text-[12.5px] font-medium text-violet-ink hover:underline">Open Scope X-Ray <ArrowUpRight className="size-3.5" /></Link>
            </div>
          </div>
        </Tilt>

        {/* Clarity overview */}
        <Tilt dark max={4} role="region" aria-label="Scope clarity across your projects" className="surface-dark overflow-hidden rounded-2xl border border-white/5 p-6 xl:col-span-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="t-eyebrow text-white/45">Scope clarity</div>
              <h2 className="mt-1 text-[17px] font-semibold">Across your projects</h2>
            </div>
            <Radar className="size-5 text-lime" />
          </div>
          <div className="mt-5"><ClarityBars data={data.clarity} /></div>
          <p className="mt-3 font-mono text-[11px] text-white/40">Calculated from classified findings. See Scope X-Ray for the formula.</p>
        </Tilt>

        {/* Open decisions */}
        <Tilt max={2.5} className="rounded-lg border border-line bg-white shadow-card xl:col-span-5">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <div><h2 className="t-h3">Open client decisions</h2><p className="t-caption">Questions still waiting on a client</p></div>
            <span className="t-metric text-[26px]">{totalOpen}</span>
          </div>
          {data.open.length === 0 ? (
            <div className="px-5 py-6">
              <p className="text-[13.5px] text-muted">No open questions yet. Turn {p.name}&apos;s unclear and missing items into questions for the client.</p>
              <Button asChild size="sm" variant="outline" className="mt-3"><Link href={`${base}/questions`}><MessagesSquare /> Generate client questions</Link></Button>
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {data.open.slice(0, 6).map(({ p: pp, q }) => (
                <li key={q.id}>
                  <Link href={`/app/p/${pp.id}/decisions?q=${q.id}`} className="group flex items-start gap-3 px-5 py-3 relative transition-colors hover:bg-paper before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-full before:bg-coral before:opacity-0 before:transition-opacity hover:before:opacity-100 focus-visible:before:opacity-100 outline-none focus-visible:bg-paper">
                    <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", q.status === "answered" ? "bg-violet" : "bg-unclear")} />
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-1 text-[13.5px]">{q.text}</span>
                      <span className="mt-0.5 flex items-center gap-2 text-[12px] text-muted">{pp.name} · {q.status === "answered" ? "reply to review" : "awaiting"}</span>
                    </span>
                    <PriorityTag p={q.priority} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Tilt>

        {/* Briefs */}
        <Tilt max={3} className="rounded-lg border border-line bg-white shadow-card xl:col-span-3">
          <div className="border-b border-line px-5 py-4"><h2 className="t-h3">Briefs for review</h2><p className="t-caption">Unresolved items per brief</p></div>
          <ul className="divide-y divide-line">
            {data.briefs.slice(0, 5).map(({ p: pp, unresolved }) => (
              <li key={pp.id}>
                <Link href={`/app/p/${pp.id}/brief`} className="group flex items-center gap-3 px-5 py-3 relative transition-colors hover:bg-paper before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-full before:bg-coral before:opacity-0 before:transition-opacity hover:before:opacity-100 focus-visible:before:opacity-100 outline-none focus-visible:bg-paper">
                  <FileText className="size-4 shrink-0 text-muted" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-medium">{pp.name}</span>
                    <span className="block text-[12px] text-muted">{pp.brief!.editedByUser ? "Edited" : "Draft"} · {relTime(pp.brief!.savedAt ?? pp.brief!.generatedAt)}</span>
                  </span>
                  <span className={cn("rounded-full px-2 py-0.5 font-mono text-[11px]", unresolved ? "bg-unclear-bg text-unclear-ink" : "bg-confirmed-bg text-confirmed-ink")}>{unresolved ? `${unresolved} open` : "Ready"}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Tilt>

        {/* Activity */}
        <Tilt max={3} className="rounded-lg border border-line bg-white shadow-card xl:col-span-4">
          <div className="flex items-center justify-between border-b border-line px-5 py-4"><div><h2 className="t-h3">Recent activity</h2><p className="t-caption">Across all projects</p></div><History className="size-4 text-faint" /></div>
          <ol className="px-5 py-4">
            {data.activity.map(({ p: pp, h }, i) => (
              <li key={h.id} className="relative -mx-2 flex gap-3 rounded-lg px-2 pb-4 pt-1 transition-colors last:pb-1 hover:bg-paper">
                {i < data.activity.length - 1 ? <span aria-hidden className="absolute left-[12.5px] top-4 h-full w-px bg-line" /> : null}
                <span className="relative mt-1.5 size-2.5 shrink-0 rounded-full border-2 border-white bg-violet ring-1 ring-violet/30" />
                <div className="min-w-0">
                  <p className="line-clamp-2 text-[13px] leading-snug">{h.message}</p>
                  <p className="mt-0.5 font-mono text-[11px] text-faint">{pp.name} · {relTime(h.at)}</p>
                </div>
              </li>
            ))}
          </ol>
        </Tilt>

        <section aria-labelledby="gallery-h" className="xl:col-span-12">
          <div className="mb-3 flex items-end justify-between">
            <h2 id="gallery-h" className="t-eyebrow text-muted">Your projects · {projects.length}</h2>
            <Link href="/app/projects" className="text-[13px] font-medium text-coral-ink hover:underline">Search and sort all projects</Link>
          </div>
          <ol className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {projects.slice(0, 6).map((pp, i) => {
              const sc = scoreScope(pp.analysis?.findings ?? []);
              const st = workflowStage(pp);
              return (
                <li key={pp.id}>
                  <Tilt max={6} className="group flex h-full flex-col rounded-2xl border border-line bg-white p-5 shadow-card">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[12px] text-faint">{String(i + 1).padStart(2, "0")}</span>
                      <div className="relative z-[3] flex items-center gap-1.5">
                        <span className="rounded-full bg-terracotta/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wide text-coral-ink">{st.stage}</span>
                        <ProjectMenu project={pp} />
                      </div>
                    </div>
                    <Link href={`/app/p/${pp.id}`} className="mt-2 block truncate font-display text-[19px] font-semibold outline-none transition-colors after:absolute after:inset-0 after:z-[2] after:rounded-2xl group-hover:text-coral-ink focus-visible:after:ring-2 focus-visible:after:ring-coral">{pp.name}</Link>
                    <div className="mt-0.5 truncate text-[12.5px] text-muted">{PROJECT_TYPE_LABEL[pp.projectType]} · last edited {relTime(pp.updatedAt)}</div>
                    <div className="mt-4 flex items-end gap-4">
                      <ClarityRing score={sc.overall} level={sc.overallLevel} size={54} stroke={5} />
                      {/* six dimension bars: a small skyline of the scope */}
                      <div className="flex h-[54px] flex-1 items-end gap-1.5" aria-label={`Status: ${sc.overall}% · ${LEVEL_META[sc.overallLevel].label}`} role="img">
                        {sc.dimensions.map((d) => (
                          <span key={d.dimension} title={`${d.label}: ${d.score}%`} className="relative flex-1 rounded-t-[4px] bg-cream-2">
                            <span className="absolute inset-x-0 bottom-0 rounded-t-[4px] bg-gradient-to-t from-terracotta to-coral transition-[height] duration-500 group-hover:from-coral-ink" style={{ height: `${Math.max(6, d.score) * 0.54}px` }} />
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[12px] text-muted">
                      <span className="font-medium text-ink-2">{LEVEL_META[sc.overallLevel].label}</span>
                      <span className="ml-3 truncate font-mono text-[10.5px]">{st.next}</span>
                    </div>
                    <div className="relative z-[3] mt-4 flex justify-end pt-1">
                      <Button asChild size="sm" variant="outline"><Link href={`/app/p/${pp.id}`}>Continue <ArrowRight className="transition-transform group-hover:translate-x-0.5" /></Link></Button>
                    </div>
                  </Tilt>
                </li>
              );
            })}
          </ol>
        </section>

        <div className="xl:col-span-12">
          <div className="t-eyebrow mb-3 text-muted">Quick start from a sample</div>
          <SamplesRow />
        </div>
      </div>
    </div>
  );
}
