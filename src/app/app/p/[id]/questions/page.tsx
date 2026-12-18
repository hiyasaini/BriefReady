"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ClipboardCopy, Copy, KanbanSquare, MailQuestion, MessageSquareReply, Pencil, Plus, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { AnswerComposer } from "@/components/app/answer-composer";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { useCurrentProject } from "@/components/app/project-gate";
import { QuestionDialog } from "@/components/app/question-dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DimensionTag, PriorityTag } from "@/components/ui/status";
import { EmptyState } from "@/components/ui/states";
import { useCopy } from "@/hooks/use-copy";
import { cn } from "@/lib/cn";
import { composeClientMessage, generateQuestions, sortQuestions } from "@/lib/questions";
import type { Question, QuestionStatus } from "@/lib/schemas";
import { addGeneratedQuestions } from "@/lib/store";

const FILTERS: Array<{ key: "all" | QuestionStatus; label: string }> = [
  { key: "all", label: "All" },
  { key: "awaiting", label: "Awaiting" },
  { key: "answered", label: "Answered" },
  { key: "resolved", label: "Resolved" },
];
const STATUS_STYLE: Record<QuestionStatus, string> = {
  awaiting: "bg-unclear-bg text-unclear-ink",
  answered: "bg-violet/15 text-violet-ink",
  resolved: "bg-confirmed-bg text-confirmed-ink",
};
const EDGE = { high: "bg-coral", medium: "bg-unclear", low: "bg-line-2" } as const;

export default function QuestionsPage() {
  const { project, analysis } = useCurrentProject();
  const copy = useCopy();
  const [filter, setFilter] = useState<"all" | QuestionStatus>("all");
  const [editing, setEditing] = useState<Question | null | undefined>(undefined);
  const [answering, setAnswering] = useState<Question | null>(null);
  const pending = useMemo(() => generateQuestions(project).length, [project]);
  const awaiting = project.questions.filter((q) => q.status === "awaiting");
  const message = composeClientMessage(project, project.questions);
  const list = sortQuestions(project.questions.filter((q) => filter === "all" || q.status === filter));
  const base = `/app/p/${project.id}`;
  const count = (k: QuestionStatus) => project.questions.filter((q) => q.status === k).length;

  return (
    <PageBody>
      <PageHeader
        icon={MailQuestion}
        eyebrow="Resolution Space · Client Questions"
        title="Questions that close the gaps"
        description="Generated from the unclear and missing findings, highest priority first. Edit them, copy a ready-to-send message, and record replies when they come back."
        actions={
          <>
            <Button variant="outline" onClick={() => setEditing(null)}><Plus /> Add question</Button>
            <Button variant="accent" disabled={pending === 0} onClick={() => { const n = addGeneratedQuestions(project.id); toast.success(`${n} ${n === 1 ? "question" : "questions"} generated`); }}>
              <Sparkles /> {pending ? `Generate ${pending} question${pending === 1 ? "" : "s"}` : "All items have questions"}
            </Button>
          </>
        }
      />

      <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="min-w-0">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div role="tablist" aria-label="Filter questions" className="inline-flex rounded-full border border-line bg-white p-1">
              {FILTERS.map((f) => (
                <button key={f.key} role="tab" aria-selected={filter === f.key} onClick={() => setFilter(f.key)} className={cn("rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors", filter === f.key ? "bg-charcoal text-white" : "text-muted hover:text-ink")}>
                  {f.label} <span className="ml-1 font-mono text-[11px] opacity-70">{f.key === "all" ? project.questions.length : count(f.key)}</span>
                </button>
              ))}
            </div>
            <Button asChild variant="ghost" size="sm"><Link href={`${base}/decisions`}><KanbanSquare /> Open Decision Room</Link></Button>
          </div>

          {project.questions.length === 0 ? (
            <EmptyState icon={MailQuestion} title="No questions yet" description={pending ? `${pending} unclear or missing ${pending === 1 ? "item" : "items"} can become client questions.` : "Every scored item is confirmed, so there is nothing to ask."} action={pending ? <Button variant="accent" onClick={() => { const n = addGeneratedQuestions(project.id); toast.success(`${n} ${n === 1 ? "question" : "questions"} generated`); }}><Sparkles /> Generate questions</Button> : undefined} />
          ) : list.length === 0 ? (
            <Card className="px-6 py-10 text-center text-[13.5px] text-muted">No {filter} questions.</Card>
          ) : (
            <ol className="space-y-2.5">
              {list.map((q, i) => {
                const f = q.findingId ? analysis.findings.find((x) => x.id === q.findingId) : undefined;
                return (
                  <li key={q.id} className="fx-card relative overflow-hidden rounded-xl border border-line bg-white shadow-card">
                    <span aria-hidden className={cn("absolute inset-y-0 left-0 w-1", EDGE[q.priority])} />
                    <div className="flex flex-col gap-3 py-4 pl-6 pr-4 md:flex-row md:items-center">
                      <span className="font-mono text-[12px] text-faint">{String(i + 1).padStart(2, "0")}</span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[15px] font-medium leading-snug">{q.text}</p>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium capitalize", STATUS_STYLE[q.status])}>{q.status}</span>
                          <PriorityTag p={q.priority} />
                          <DimensionTag d={q.dimension} />
                          {f ? <Link href={`${base}/evidence?finding=${f.id}`} className="truncate text-[12px] text-violet-ink hover:underline">↳ {f.title}</Link> : null}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <Button variant="ghost" size="icon-sm" aria-label="Copy question" onClick={() => copy(q.text, "Question copied")}><Copy /></Button>
                        <Button variant="ghost" size="icon-sm" aria-label="Edit question" onClick={() => setEditing(q)}><Pencil /></Button>
                        {q.status !== "resolved" ? (
                          <Button size="sm" variant={q.status === "answered" ? "primary" : "outline"} onClick={() => setAnswering(q)}>
                            <MessageSquareReply /> {q.status === "answered" ? "Review answer" : "Record answer"}
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        <aside>
          <div className="fx-card surface-dark overflow-hidden rounded-2xl xl:sticky xl:top-20">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <div>
                <h2 className="text-[15px] font-semibold text-white">Message to the client</h2>
                <p className="text-[12.5px] text-white/50">{awaiting.length} awaiting {awaiting.length === 1 ? "question" : "questions"}, high priority first</p>
              </div>
              <MailQuestion className="size-5 text-white/40" />
            </div>
            {message ? (
              <div className="p-5">
                <pre className="scrollbar-thin max-h-[440px] overflow-y-auto whitespace-pre-wrap rounded-xl border border-white/10 bg-white/[0.04] p-4 font-sans text-[13.5px] leading-relaxed text-white/85">{message}</pre>
                <div className="mt-3 flex gap-2">
                  <Button variant="accent" className="flex-1" onClick={() => copy(message, "Client message copied")}><ClipboardCopy /> Copy message</Button>
                  <Button variant="ghost-dark" onClick={() => copy(sortQuestions(awaiting).map((q, n) => `${n + 1}. ${q.text}`).join("\n"), "All questions copied")}>Copy list</Button>
                </div>
                <p className="mt-3 text-[12px] text-white/45">BriefReady does not send messages. Paste this into WhatsApp, email or wherever you talk to the client.</p>
              </div>
            ) : (
              <p className="px-5 py-8 text-[13.5px] text-white/55">{project.questions.length ? "No questions are awaiting a reply." : "Generate questions to draft a client-ready message."}</p>
            )}
          </div>
        </aside>
      </div>

      <QuestionDialog projectId={project.id} question={editing ?? null} findings={analysis.findings} open={editing !== undefined} onOpenChange={(o) => !o && setEditing(undefined)} />
      <AnswerComposer project={project} question={answering} open={answering !== null} onOpenChange={(o) => !o && setAnswering(null)} />
    </PageBody>
  );
}
