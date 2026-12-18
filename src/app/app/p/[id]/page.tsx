"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowUpRight, ClipboardList, FileSearch, FileText, History, MessagesSquare, Radar, ShieldCheck, TextSearch, Trash2 } from "lucide-react";
import { ClarityRing } from "@/components/app/clarity-ring";
import { RenameProjectButton } from "@/components/app/rename-dialog";
import { EvidenceText, type Mark } from "@/components/app/evidence-text";
import { toast } from "sonner";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { useCurrentProject } from "@/components/app/project-gate";
import { RerunDialog } from "@/components/app/rerun-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, SectionLabel } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Notice, STATUS_META } from "@/components/ui/status";
import { cn } from "@/lib/cn";
import { fmtDate } from "@/lib/format";
import { redactForDisplay } from "@/lib/privacy";
import { PROJECT_TYPE_LABEL } from "@/lib/samples";
import type { FindingStatus } from "@/lib/schemas";
import { effectiveStatus, LEVEL_META, scoreScope } from "@/lib/scoring";
import { deleteProject } from "@/lib/store";

export default function OverviewPage() {
  const { project, analysis } = useCurrentProject();
  const router = useRouter();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const score = useMemo(() => scoreScope(analysis.findings), [analysis.findings]);
  const counts = useMemo(() => {
    const c: Record<FindingStatus, number> = { confirmed: 0, unclear: 0, missing: 0, suggested: 0 };
    for (const f of analysis.findings) c[effectiveStatus(f)]++;
    return c;
  }, [analysis.findings]);
  const flagged = analysis.vagueFlags.filter((v) => v.state === "flagged").length;
  const unverified = analysis.findings.filter((f) => f.verification === "unverified").length;
  const base = `/app/p/${project.id}`;
  const open = project.questions.filter((q) => q.status !== "resolved").length;

  const marks: Mark[] = [
    ...analysis.findings.flatMap((f) =>
      f.evidence.filter((e) => e.source === "request").map((e) => ({ id: f.id, start: e.start, end: e.end, tone: (effectiveStatus(f) === "confirmed" ? "confirmed" : "unclear") as Mark["tone"], label: f.title })),
    ),
    ...analysis.vagueFlags.filter((v) => v.state === "flagged").map((v) => ({ id: v.id, start: v.start, end: v.end, tone: "vague" as const, label: `Vague: ${v.phrase}` })),
  ];

  const tiles: Array<{ key: string; label: string; value: number; tone: string; href: string }> = [
    { key: "confirmed", label: "Confirmed", value: counts.confirmed, tone: "text-confirmed-ink", href: `${base}/evidence?status=confirmed` },
    { key: "unclear", label: "Unclear", value: counts.unclear, tone: "text-unclear-ink", href: `${base}/evidence?status=unclear` },
    { key: "missing", label: "Missing", value: counts.missing, tone: "text-missing-ink", href: `${base}/evidence?status=missing` },
    { key: "vague", label: "Vague terms", value: flagged, tone: "text-ink", href: `${base}/vague` },
  ];

  const next = [
    { href: `${base}/evidence`, Icon: FileSearch, title: "Review evidence", text: "Check each finding against the client's exact words." },
    { href: `${base}/vague`, Icon: TextSearch, title: "Investigate vague terms", text: `${flagged} ${flagged === 1 ? "phrase" : "phrases"} need a concrete meaning.` },
    { href: `${base}/xray`, Icon: Radar, title: "Open Scope X-Ray", text: `Overall clarity ${score.overall}%: ${LEVEL_META[score.overallLevel].label.toLowerCase()}.` },
    { href: `${base}/decisions`, Icon: MessagesSquare, title: "Ask the client", text: open ? `${open} open ${open === 1 ? "question" : "questions"} in the Decision Room.` : "Generate clarification questions." },
    { href: `${base}/brief`, Icon: FileText, title: "Edit the brief", text: "A draft built from confirmed facts only." },
  ];

  return (
    <PageBody>
      <PageHeader
        eyebrow={
          <span className="inline-flex items-center gap-2">
            {PROJECT_TYPE_LABEL[project.projectType]} · Analysed {fmtDate(analysis.createdAt, true)}
            {project.isSample ? <span className="rounded bg-violet/15 px-1.5 py-px text-violet-ink">Sample request</span> : null}
          </span>
        }
        icon={ClipboardList}
        title={project.name}
        description={analysis.summary}
        actions={
          <>
            <RenameProjectButton id={project.id} name={project.name} />
            <Button asChild variant="ghost"><Link href={`${base}/history`}><History /> History</Link></Button>
            <RerunDialog project={project} />
            <Button variant="ghost" size="icon" aria-label="Delete project" onClick={() => setConfirmDelete(true)}>
              <Trash2 />
            </Button>
          </>
        }
      />

      {unverified > 0 ? (
        <Notice tone="warning" title={`${unverified} ${unverified === 1 ? "finding" : "findings"} could not be verified`} className="mt-6">
          The AI proposed quotes for these that do not appear in the request. They are marked <b>Unverified</b> and are not treated as agreed scope. Review them in the{" "}
          <Link className="font-medium underline" href={`${base}/evidence?status=unverified`}>Evidence Lens</Link>.
        </Notice>
      ) : null}

      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        {tiles.map((t) => (
          <Link key={t.key} href={t.href} className="fx-card group rounded-xl border border-line bg-white p-5 shadow-card transition-all hover:-translate-y-0.5 hover:border-line-2">
            <div className="flex items-center justify-between">
              <span className="text-[13px] text-muted">{t.label}</span>
              {t.key !== "vague" ? <span className={cn("size-2 rounded-full", STATUS_META[t.key as FindingStatus].dot)} /> : <span className="size-2 rounded-full bg-unclear ring-2 ring-unclear-bg" />}
            </div>
            <div className={cn("t-metric mt-3 text-[40px]", t.tone)}>{t.value}</div>
            <div className="mt-2 flex items-center gap-1 text-[12px] text-faint group-hover:text-ink-2">
              View <ArrowUpRight className="size-3" />
            </div>
          </Link>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-6">
          <Card>
            <CardHeader title="Original client request" description="Stored exactly as submitted, with every verified quote highlighted." actions={<Button asChild variant="ghost" size="sm"><Link href={`${base}/evidence`}>Open in Evidence Lens <ArrowUpRight /></Link></Button>} />
            <div className="px-6 py-5">
              <EvidenceText text={project.request.original} marks={marks} activeIds={[]} className="text-[17px]" />
            </div>
          </Card>

          <Card>
            <CardHeader title="Next steps" description="Work through these to turn the request into an agreed brief." />
            <ul className="divide-y divide-line">
              {next.map((n) => (
                <li key={n.href}>
                  <Link href={n.href} className="flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-paper">
                    <span className="grid size-9 shrink-0 place-items-center rounded-md border border-line bg-paper"><n.Icon className="size-4 text-ink-2" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14px] font-medium">{n.title}</span>
                      <span className="block text-[13px] text-muted">{n.text}</span>
                    </span>
                    <ArrowUpRight className="size-4 text-faint" />
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="p-5">
            <SectionLabel>Scope clarity</SectionLabel>
            <div className="mt-3 flex items-center gap-4">
              <ClarityRing score={score.overall} level={score.overallLevel} size={72} stroke={6} />
              <div>
                <div className="t-metric text-[34px]">{score.overall}%</div>
                <div className="text-[13px] font-medium text-muted">{LEVEL_META[score.overallLevel].label}</div>
              </div>
            </div>
            <div className="mt-4 space-y-2">
              {score.dimensions.map((d) => (
                <div key={d.dimension} className="flex items-center gap-3 text-[13px]">
                  <span className="w-28 shrink-0 text-ink-2">{d.label}</span>
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-cream-2">
                    <span className="block h-full rounded-full bg-charcoal" style={{ width: `${d.score}%` }} />
                  </span>
                  <span className="w-9 text-right font-mono text-[12px] text-muted">{d.score}%</span>
                </div>
              ))}
            </div>
            <Button asChild variant="outline" size="sm" className="mt-4 w-full"><Link href={`${base}/xray`}>How this is calculated</Link></Button>
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2"><ShieldCheck className="size-4 text-confirmed-ink" /><h3 className="text-[15px] font-semibold">Quote Guard</h3></div>
            <p className="mt-2 text-[13.5px] leading-relaxed text-ink-2">
              {analysis.guard.verified} of {analysis.guard.proposed} AI quotes were found word for word in the request.
              {analysis.guard.rejected ? ` ${analysis.guard.rejected} were rejected and are shown as unverified.` : " None were rejected."}
            </p>
            <p className="mt-2 font-mono text-[11.5px] text-faint">Model: {analysis.model}</p>
          </Card>

          <Card className="p-5">
            <h3 className="text-[15px] font-semibold">Privacy Mask</h3>
            {project.request.maskEnabled ? (
              analysis.maskedItems.length ? (
                <>
                  <p className="mt-2 text-[13.5px] text-ink-2">These details were replaced before the text was sent to the AI:</p>
                  <ul className="mt-2 space-y-1">
                    {analysis.maskedItems.map((m) => (
                      <li key={m.token} className="flex justify-between gap-2 font-mono text-[12px]">
                        <span className="text-confirmed-ink">{m.token}</span>
                        <span className="text-muted">{redactForDisplay(project.request.original.slice(m.start, m.end), m.kind)}</span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="mt-2 text-[13.5px] text-ink-2">On. No email addresses or phone numbers were found, so nothing was masked.</p>
              )
            ) : (
              <p className="mt-2 text-[13.5px] text-ink-2">Off for this project. The request was sent to the AI as written.</p>
            )}
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete this project?"
        description={`“${project.name}” and its findings, questions, answers and brief will be removed from this browser. This cannot be undone.`}
        confirmLabel="Delete project"
        onConfirm={() => {
          deleteProject(project.id);
          toast.success("Project deleted");
          router.push("/app");
        }}
      />
    </PageBody>
  );
}
