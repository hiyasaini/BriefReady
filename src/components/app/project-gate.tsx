"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { createContext, useContext, useEffect } from "react";
import { Cpu, FolderX } from "lucide-react";
import { RerunDialog } from "@/components/app/rerun-dialog";
import { PageBody } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { EmptyState, PageSkeleton } from "@/components/ui/states";
import type { Analysis, Project } from "@/lib/schemas";
import { setActiveProject, useProject } from "@/lib/store";

type Ctx = { project: Project; analysis: Analysis };
const ProjectContext = createContext<Ctx | null>(null);

export function useCurrentProject(): Ctx {
  const c = useContext(ProjectContext);
  if (!c) throw new Error("useCurrentProject must be used inside ProjectGate");
  return c;
}

export function ProjectGate({ children }: { children: React.ReactNode }) {
  const { id } = useParams<{ id: string }>();
  const { ready, project } = useProject(id);
  useEffect(() => {
    if (project) setActiveProject(project.id);
  }, [project]);
  if (!ready) return <PageSkeleton />;
  if (!project || !project.analysis) {
    return (
      <PageBody>
        <EmptyState
          icon={FolderX}
          as="h1"
          title="Project not found"
          description="This project does not exist in this browser. Projects are saved locally, so they are only available on the device and browser where they were created."
          action={
            <>
              <Button asChild variant="outline"><Link href="/app">Back to dashboard</Link></Button>
              <Button asChild><Link href="/app/new">New analysis</Link></Button>
            </>
          }
        />
      </PageBody>
    );
  }
  return (
    <ProjectContext.Provider value={{ project, analysis: project.analysis }}>
      {project.analysis.engine === "rules" ? <RulesDraftBanner project={project} note={project.analysis.engineNote} /> : null}
      {children}
    </ProjectContext.Provider>
  );
}

/** Shown on every page of a project whose analysis is a rule-based draft, so it is never mistaken for AI output. */
function RulesDraftBanner({ project, note }: { project: Project; note?: string }) {
  return (
    <div className="container-app pt-6">
      <div role="note" aria-label="Rule-based draft" className="flex flex-col gap-3 rounded-xl border border-unclear/40 bg-unclear-bg px-4 py-3.5 sm:flex-row sm:items-center">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white text-unclear-ink shadow-card"><Cpu className="size-4" /></span>
        <div className="min-w-0 flex-1 text-[13.5px] leading-relaxed text-ink-2">
          <b className="text-ink">Rule-based draft, not an AI analysis.</b> Gemini was unavailable{note ? ` (${note.replace(/\.$/, "")})` : ""}, so BriefReady&apos;s built-in rules found exact quotes, vague words and the standard checklist gaps. Meaning was not interpreted. Re-run with AI when Gemini is back.
        </div>
        <RerunDialog project={project} label="Re-run with AI" variant="accent" />
      </div>
    </div>
  );
}
