"use client";
import { FileText, GitCompareArrows, History as HistoryIcon, MessageSquareReply, Pencil, Play, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { useCurrentProject } from "@/components/app/project-gate";
import { Card, CardHeader } from "@/components/ui/card";
import { fmtDate } from "@/lib/format";
import type { HistoryEntry } from "@/lib/schemas";

const ICON: Partial<Record<HistoryEntry["kind"], typeof Play>> = {
  project_created: Plus,
  analysis_run: Play,
  finding_edited: Pencil,
  vague_corrected: Pencil,
  question_added: Plus,
  question_edited: Pencil,
  question_deleted: Trash2,
  answer_recorded: MessageSquareReply,
  answer_applied: ShieldCheck,
  question_resolved: ShieldCheck,
  brief_generated: FileText,
  brief_saved: FileText,
  drift_checked: GitCompareArrows,
};

export default function HistoryPage() {
  const { project } = useCurrentProject();
  const entries = [...project.history].reverse();
  return (
    <PageBody>
      <PageHeader icon={HistoryIcon} eyebrow="History" title="What changed, and where evidence came from" description="Every analysis, correction, client answer and brief change is recorded here, in this browser." />
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <Card>
          <CardHeader title="Change history" description={`${entries.length} ${entries.length === 1 ? "event" : "events"}`} />
          <ol className="px-5 py-4">
            {entries.map((e, i) => {
              const Icon = ICON[e.kind] ?? HistoryIcon;
              return (
                <li key={e.id} className="relative flex gap-3 pb-5 last:pb-0">
                  {i < entries.length - 1 ? <span aria-hidden className="absolute left-[13px] top-7 h-[calc(100%-20px)] w-px bg-line" /> : null}
                  <span className="relative z-10 grid size-7 shrink-0 place-items-center rounded-full border border-line bg-white"><Icon className="size-3.5 text-ink-2" /></span>
                  <div className="min-w-0 pt-0.5">
                    <p className="text-[13.5px] leading-snug text-ink">{e.message}</p>
                    <time dateTime={e.at} className="font-mono text-[11px] text-faint">{fmtDate(e.at, true)}</time>
                  </div>
                </li>
              );
            })}
          </ol>
        </Card>
        <div className="space-y-4">
          <Card>
            <CardHeader title="Original request" description={`Submitted ${fmtDate(project.createdAt, true)} · never edited`} />
            <p className="whitespace-pre-wrap px-5 py-4 text-[14px] leading-relaxed">{project.request.original}</p>
          </Card>
          <Card>
            <CardHeader title="Client replies" description="Kept separately from the original request" />
            {project.answers.length === 0 ? (
              <p className="px-5 py-4 text-[13.5px] text-muted">No replies recorded yet.</p>
            ) : (
              <ul className="divide-y divide-line">
                {project.answers.map((a) => {
                  const q = project.questions.find((x) => x.id === a.questionId);
                  return (
                    <li key={a.id} className="px-5 py-3.5">
                      <div className="text-[12px] text-muted">{q?.text ?? "Deleted question"}</div>
                      <p className="mt-1 whitespace-pre-wrap text-[13.5px]">{a.text}</p>
                      <div className="mt-1 font-mono text-[11px] text-faint">{fmtDate(a.createdAt, true)} · {a.review.appliedAt ? "applied to findings" : `review: ${a.review.state}`}</div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </PageBody>
  );
}
