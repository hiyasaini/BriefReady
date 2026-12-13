"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowRight, FolderPlus, MessagesSquare, Plus, Search } from "lucide-react";
import { ClarityRing } from "@/components/app/clarity-ring";
import { PROJECT_SEGMENTS } from "@/components/app/nav";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { ProjectMenu } from "@/components/app/project-menu";
import { Input, NativeSelect } from "@/components/ui/field";
import { Notice } from "@/components/ui/status";
import { EmptyState, PageSkeleton } from "@/components/ui/states";
import { relTime, workflowStage } from "@/lib/format";
import { PROJECT_TYPE_LABEL } from "@/lib/samples";
import type { Project } from "@/lib/schemas";
import { effectiveStatus, scoreScope } from "@/lib/scoring";
import { useStore } from "@/lib/store";

type Sort = "updated" | "clarity" | "name" | "open";

function stats(p: Project) {
  const c = { confirmed: 0, unclear: 0, missing: 0 };
  for (const f of p.analysis?.findings ?? []) {
    const s = effectiveStatus(f);
    if (s !== "suggested") c[s]++;
  }
  const score = scoreScope(p.analysis?.findings ?? []);
  return { ...c, score: score.overall, level: score.overallLevel, open: p.questions.filter((q) => q.status !== "resolved").length };
}

export function ProjectsScreen() {
  const { ready, projects } = useStore();
  const params = useSearchParams();
  const router = useRouter();
  const next = params.get("next");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<Sort>("updated");

  const rows = useMemo(() => {
    const list = projects
      .filter((p) => !q.trim() || p.name.toLowerCase().includes(q.toLowerCase()) || p.request.original.toLowerCase().includes(q.toLowerCase()))
      .map((p) => ({ p, s: stats(p) }));
    list.sort((a, b) =>
      sort === "name" ? a.p.name.localeCompare(b.p.name) : sort === "clarity" ? b.s.score - a.s.score : sort === "open" ? b.s.open - a.s.open : b.p.updatedAt.localeCompare(a.p.updatedAt),
    );
    return list;
  }, [projects, q, sort]);

  if (!ready) return <PageSkeleton />;
  const target = (id: string) => `/app/p/${id}${next ? `/${next}` : ""}`;

  return (
    <PageBody>
      <PageHeader eyebrow="Workspace" title="Projects" description="Every client request you have analysed. Projects are saved in this browser." actions={<Button asChild variant="accent"><Link href="/app/new"><Plus /> New analysis</Link></Button>} />
      {next !== null && PROJECT_SEGMENTS[next] !== undefined ? (
        <Notice tone="info" title={`Choose a project to open ${PROJECT_SEGMENTS[next]}`} className="mt-6">
          {projects.length ? "Select a project below." : "You don't have any projects yet. Analyse a request first."}
        </Notice>
      ) : null}

      {projects.length === 0 ? (
        <EmptyState className="mt-6" icon={FolderPlus} title="No projects yet" description="Analyse a client request to create your first project." action={<Button asChild><Link href="/app/new">Analyse a request</Link></Button>} />
      ) : (
        <div className="fx-card mt-6 overflow-hidden rounded-2xl border border-line bg-white shadow-card">
          <div className="flex flex-col gap-3 border-b border-line px-5 py-3.5 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search projects and requests" className="h-9 pl-9" aria-label="Search projects" />
            </div>
            <NativeSelect value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="h-9 w-full sm:w-52" aria-label="Sort projects">
              <option value="updated">Recently updated</option>
              <option value="clarity">Highest clarity</option>
              <option value="open">Most open questions</option>
              <option value="name">Name A–Z</option>
            </NativeSelect>
          </div>
          <div className="hidden grid-cols-[minmax(0,2.4fr)_120px_minmax(0,1.4fr)_110px_120px_44px] gap-4 border-b border-line bg-paper px-5 py-2.5 lg:grid">
            {["Project", "Clarity", "Findings", "Open", "Updated", ""].map((h) => <span key={h} className="t-eyebrow text-[10px] text-faint">{h}</span>)}
          </div>
          <ul className="divide-y divide-line">
            {rows.map(({ p, s }) => (
              <li key={p.id} className="group relative grid items-center gap-3 px-5 py-4 transition-colors hover:bg-paper lg:grid-cols-[minmax(0,2.4fr)_120px_minmax(0,1.4fr)_110px_120px_44px] lg:gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Link href={target(p.id)} className="truncate text-[15px] font-semibold after:absolute after:inset-0 group-hover:underline">{p.name}</Link>
                    {p.isSample ? <span className="rounded bg-violet/15 px-1.5 py-px font-mono text-[10px] uppercase text-violet-ink">Sample</span> : null}
                    <span title={workflowStage(p).next} className="rounded-full border border-line px-2 py-px font-mono text-[10px] uppercase tracking-wide text-ink-2">{workflowStage(p).stage}</span>
                  </div>
                  <p className="mt-0.5 truncate text-[13px] text-muted"><span className="text-ink-2">{PROJECT_TYPE_LABEL[p.projectType]}</span> · “{p.request.original}”</p>
                </div>
                <div className="flex items-center gap-2.5">
                  <ClarityRing score={s.score} level={s.level} size={38} />
                  <span className="text-[12px] capitalize text-muted lg:hidden">clarity</span>
                </div>
                <div className="flex items-center gap-1">
                  {[{ n: s.confirmed, c: "bg-confirmed", l: "confirmed" }, { n: s.unclear, c: "bg-unclear", l: "unclear" }, { n: s.missing, c: "bg-missing", l: "missing" }].map((x) => (
                    <span key={x.l} className="flex items-center gap-1.5 pr-3 font-mono text-[12.5px]" title={`${x.n} ${x.l}`}>
                      <span className={`size-2 rounded-full ${x.c}`} />{x.n}
                    </span>
                  ))}
                  <div className="ml-1 hidden h-1.5 flex-1 overflow-hidden rounded-full bg-cream-2 xl:flex">
                    {(() => { const t = s.confirmed + s.unclear + s.missing || 1; return (<><span className="bg-confirmed" style={{ width: `${(s.confirmed / t) * 100}%` }} /><span className="bg-unclear" style={{ width: `${(s.unclear / t) * 100}%` }} /><span className="bg-missing" style={{ width: `${(s.missing / t) * 100}%` }} /></>); })()}
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 text-[13px] text-ink-2"><MessagesSquare className="size-3.5 text-faint" /> {s.open}</span>
                <span className="text-[13px] text-muted">{relTime(p.updatedAt)}</span>
                <div className="relative z-10 flex justify-end gap-1">
                  <ProjectMenu project={p} />
                  <Button variant="ghost" size="icon-sm" aria-label={`Open ${p.name}`} onClick={() => router.push(target(p.id))} className="lg:hidden"><ArrowRight /></Button>
                </div>
              </li>
            ))}
            {rows.length === 0 ? <li className="px-5 py-10 text-center text-[13.5px] text-muted">No projects match “{q}”.</li> : null}
          </ul>
        </div>
      )}

    </PageBody>
  );
}
