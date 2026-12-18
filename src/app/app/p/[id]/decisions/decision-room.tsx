"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { KanbanSquare, CheckCheck, ClipboardCopy, Copy, MailQuestion, MessageSquareReply, MoreHorizontal, Pencil, Plus, Send, Sparkles, Trash2, Undo2 } from "lucide-react";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { toast } from "sonner";
import { AnswerComposer } from "@/components/app/answer-composer";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { useCurrentProject } from "@/components/app/project-gate";
import { QuestionDialog } from "@/components/app/question-dialog";
import { Button } from "@/components/ui/button";
import { Card, SectionLabel } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { DimensionTag, PriorityTag } from "@/components/ui/status";
import { EmptyState } from "@/components/ui/states";
import { useCopy } from "@/hooks/use-copy";
import { cn } from "@/lib/cn";
import { fmtDate } from "@/lib/format";
import { composeClientMessage, generateQuestions, sortQuestions } from "@/lib/questions";
import { DIMENSION_META } from "@/lib/checklist";
import { DIMENSIONS, type Dimension, type Question, type QuestionStatus } from "@/lib/schemas";
import { addGeneratedQuestions, deleteQuestion, editQuestion, markQuestionsSent, reopenQuestion } from "@/lib/store";

const COLUMNS: Array<{ key: QuestionStatus; title: string; hint: string; dot: string }> = [
  { key: "awaiting", title: "Awaiting response", hint: "Sent, or ready to send, to the client", dot: "bg-unclear" },
  { key: "answered", title: "Answer received", hint: "Review the reply and apply it", dot: "bg-violet" },
  { key: "resolved", title: "Resolved", hint: "Decided and reflected in the brief", dot: "bg-confirmed" },
];

export function DecisionRoom() {
  const { project, analysis } = useCurrentProject();
  const params = useSearchParams();
  const highlight = params.get("q");
  const copy = useCopy();
  const [editing, setEditing] = useState<Question | null | undefined>(undefined);
  const [answering, setAnswering] = useState<Question | null>(null);
  const [deleting, setDeleting] = useState<Question | null>(null);
  const [dim, setDim] = useState<Dimension | "all">("all");
  const decisions = [...(project.decisions ?? [])].reverse();
  const pending = useMemo(() => generateQuestions(project).length, [project]);
  const message = composeClientMessage(project, project.questions);
  const awaiting = project.questions.filter((q) => q.status === "awaiting");

  useEffect(() => {
    if (!highlight) return;
    document.getElementById(`q-${highlight}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [highlight]);

  const findingTitle = (id: string | null) => (id ? analysis.findings.find((f) => f.id === id)?.title : undefined);
  const latestAnswer = (qid: string) => [...project.answers].reverse().find((a) => a.questionId === qid);

  return (
    <PageBody wide>
      <PageHeader
        icon={KanbanSquare}
        eyebrow="Resolution Space · Decision Room"
        title="Get answers before you commit"
        description="Turn unclear and missing items into questions, send them to the client, then record their replies. Each reply becomes new evidence and updates the brief and Scope X-Ray."
        actions={
          <>
            <Button variant="outline" onClick={() => setEditing(null)}><Plus /> Add question</Button>
            <Button
              variant="accent"
              disabled={pending === 0}
              onClick={() => {
                const n = addGeneratedQuestions(project.id);
                toast.success(`${n} ${n === 1 ? "question" : "questions"} generated`);
              }}
            >
              <Sparkles /> {pending ? `Generate ${pending} question${pending === 1 ? "" : "s"}` : "All items have questions"}
            </Button>
          </>
        }
      />

      <div role="tablist" aria-label="Filter by scope dimension" className="mt-6 flex flex-wrap gap-1.5">
        {(["all", ...DIMENSIONS] as const).map((d) => {
          const n = project.questions.filter((q) => d === "all" || q.dimension === d).length;
          return (
            <button key={d} role="tab" aria-selected={dim === d} onClick={() => setDim(d)} className={cn("rounded-full border px-3 py-1.5 text-[12.5px] font-medium transition-colors", dim === d ? "border-charcoal bg-charcoal text-white" : "border-line bg-white text-ink-2 hover:border-line-2")}>
              {d === "all" ? "All dimensions" : DIMENSION_META[d].label} <span className="ml-1 font-mono text-[11px] opacity-70">{n}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-4 grid gap-6 2xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="grid gap-4 md:grid-cols-3">
          {COLUMNS.map((col) => {
            const list = sortQuestions(project.questions.filter((q) => q.status === col.key && (dim === "all" || q.dimension === dim)));
            return (
              <section key={col.key} aria-labelledby={`col-${col.key}`} className="fx-card flex min-w-0 flex-col rounded-2xl border border-line bg-[linear-gradient(180deg,var(--color-paper),rgba(255,255,255,0.4))]">
                <div className="flex items-center justify-between px-4 pb-2 pt-3.5">
                  <h2 id={`col-${col.key}`} className="flex items-center gap-2 text-[14px] font-semibold">
                    <span className={cn("size-2 rounded-full", col.dot)} /> {col.title}
                  </h2>
                  <span className="font-mono text-[12px] text-muted">{list.length}</span>
                </div>
                <p className="px-4 pb-3 text-[12px] text-muted">{col.hint}</p>
                <div className="flex-1 space-y-2.5 px-2.5 pb-3">
                  {list.length === 0 ? (
                    <div className="rounded-md border border-dashed border-line-2 px-3 py-6 text-center text-[12.5px] text-faint">
                      {col.key === "awaiting" && project.questions.length === 0 ? "No questions yet. Generate them from the unclear and missing findings." : "Nothing here."}
                    </div>
                  ) : (
                    list.map((q) => {
                      const ans = latestAnswer(q.id);
                      const ft = findingTitle(q.findingId);
                      const f = q.findingId ? analysis.findings.find((x) => x.id === q.findingId) : undefined;
                      const src = f?.evidence.find((e) => e.source === "request");
                      return (
                        <article id={`q-${q.id}`} key={q.id} className={cn("fx-card relative overflow-hidden rounded-xl border bg-white p-4 pl-5 shadow-card transition-all hover:-translate-y-0.5 hover:shadow-pop", highlight === q.id ? "border-violet ring-2 ring-violet/25" : "border-line")}>
                          <span aria-hidden className={cn("absolute inset-y-0 left-0 w-1", q.priority === "high" ? "bg-coral" : q.priority === "medium" ? "bg-unclear" : "bg-line-2")} />
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-[13.5px] font-medium leading-snug">{q.text}</p>
                            <Menu.Root>
                              <Menu.Trigger asChild>
                                <Button variant="ghost" size="icon-sm" aria-label="Question actions"><MoreHorizontal /></Button>
                              </Menu.Trigger>
                              <Menu.Portal>
                                <Menu.Content align="end" sideOffset={4} className="z-50 min-w-44 rounded-lg border border-line bg-white p-1 shadow-pop data-[state=open]:animate-fade-in">
                                  {[
                                    { label: "Copy question", Icon: Copy, on: () => copy(q.text, "Question copied") },
                                    ...(!q.sentAt && q.status === "awaiting" ? [{ label: "Mark as sent", Icon: Send, on: () => { markQuestionsSent(project.id, [q.id]); toast.success("Marked as sent", { description: "Recorded by you. BriefReady did not send anything." }); } }] : []),
                                    { label: "Edit", Icon: Pencil, on: () => setEditing(q) },
                                    ...(q.status !== "resolved" ? [{ label: "Mark resolved", Icon: CheckCheck, on: () => { editQuestion(project.id, q.id, { status: "resolved" }); toast.success("Question resolved"); } }] : [{ label: "Reopen", Icon: Undo2, on: () => { reopenQuestion(project.id, q.id); toast("Question reopened"); } }]),
                                    { label: "Delete", Icon: Trash2, on: () => setDeleting(q), danger: true },
                                  ].map((it) => (
                                    <Menu.Item key={it.label} onSelect={it.on} className={cn("flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-[13px] outline-none data-[highlighted]:bg-black/[0.05] [&_svg]:size-4", "danger" in it && it.danger ? "text-missing-ink" : "text-ink")}>
                                      <it.Icon /> {it.label}
                                    </Menu.Item>
                                  ))}
                                </Menu.Content>
                              </Menu.Portal>
                            </Menu.Root>
                          </div>
                          {ft ? (
                            <Link href={`/app/p/${project.id}/evidence?finding=${q.findingId}`} className="mt-1.5 block truncate text-[12px] text-violet-ink hover:underline">↳ {ft}</Link>
                          ) : null}
                          {f ? <p className="mt-1.5 line-clamp-2 text-[12px] leading-relaxed text-muted"><span className="font-medium text-ink-2">Why it matters:</span> {f.explanation}</p> : null}
                          {src ? <p className="mt-1 truncate font-mono text-[11px] text-faint" title={src.quote}>Source: “{src.quote}”</p> : f ? <p className="mt-1 font-mono text-[11px] text-faint">Source: not mentioned in the request</p> : null}
                          <div className="mt-2.5 flex flex-wrap items-center gap-2">
                            <DimensionTag d={q.dimension} />
                            <PriorityTag p={q.priority} />
                            {q.sentAt ? <span className="inline-flex items-center gap-1 rounded-full bg-black/[0.05] px-2 py-0.5 text-[10.5px] text-ink-2"><Send className="size-3" /> Sent {fmtDate(q.sentAt)}</span> : <span className="font-mono text-[10.5px] text-faint">{fmtDate(q.createdAt)}</span>}
                          </div>
                          {ans ? (
                            <div className="mt-3 rounded-md bg-suggested-bg/50 px-3 py-2">
                              <div className="font-mono text-[10.5px] uppercase tracking-wide text-violet-ink">Client reply{ans.review.appliedAt ? " · applied" : ans.review.state !== "pending" ? ` · ${ans.review.state}` : ""}</div>
                              <p className="mt-0.5 line-clamp-3 text-[12.5px] text-ink-2">{ans.text}</p>
                            </div>
                          ) : null}
                          {q.status !== "resolved" ? (
                            <Button variant={q.status === "answered" ? "primary" : "outline"} size="sm" className="mt-3 w-full" onClick={() => setAnswering(q)}>
                              <MessageSquareReply /> {q.status === "answered" ? "Review answer" : "Record answer"}
                            </Button>
                          ) : null}
                        </article>
                      );
                    })
                  )}
                </div>
              </section>
            );
          })}
        </div>

        <aside className="grid content-start gap-4 lg:grid-cols-2 2xl:grid-cols-1">
          <Card>
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <div>
                <h2 className="text-[15px] font-semibold">Message to the client</h2>
                <p className="text-[12.5px] text-muted">{awaiting.length} awaiting {awaiting.length === 1 ? "question" : "questions"}, high priority first</p>
              </div>
              <MailQuestion className="size-5 text-muted" />
            </div>
            {message ? (
              <div className="p-5">
                <pre className="max-h-[420px] overflow-y-auto whitespace-pre-wrap rounded-md border border-line bg-paper p-4 font-sans text-[13.5px] leading-relaxed text-ink">{message}</pre>
                <div className="mt-3 flex gap-2">
                  <Button className="flex-1" onClick={() => copy(message, "Client message copied")}><ClipboardCopy /> Copy message</Button>
                  <Button variant="outline" onClick={() => copy(sortQuestions(awaiting).map((q, i) => `${i + 1}. ${q.text}`).join("\n"), "All questions copied")}>Copy questions</Button>
                </div>
                {awaiting.some((q) => !q.sentAt) ? (
                  <Button variant="ghost" size="sm" className="mt-2 w-full" onClick={() => { markQuestionsSent(project.id, awaiting.map((q) => q.id)); toast.success("Awaiting questions marked as sent", { description: "Recorded by you. BriefReady did not send anything." }); }}>
                    <Send /> I&apos;ve sent these: mark {awaiting.filter((q) => !q.sentAt).length} as sent
                  </Button>
                ) : null}
                <p className="mt-3 text-[12px] text-muted">BriefReady does not send messages. Paste this into WhatsApp, email or the platform you use with the client.</p>
              </div>
            ) : (
              <div className="p-5">
                <EmptyState icon={MailQuestion} title="No open questions" description={project.questions.length ? "Every question has a reply or is resolved." : "Generate questions to draft a client-ready message."} className="py-8" />
              </div>
            )}
          </Card>
          <Card className="overflow-hidden">
            <div className="border-b border-line px-5 py-4">
              <h2 className="text-[15px] font-semibold">Decision history</h2>
              <p className="text-[12.5px] text-muted">Every proposed change you approved or rejected</p>
            </div>
            {decisions.length ? (
              <ol className="max-h-[360px] divide-y divide-line overflow-y-auto">
                {decisions.map((d) => (
                  <li key={d.id} className="px-5 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[13.5px] font-medium">{d.title}</span>
                      <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium", d.outcome === "approved" ? "bg-confirmed-bg text-confirmed-ink" : "bg-missing-bg text-missing-ink")}>{d.outcome === "approved" ? "Approved" : "Rejected"}</span>
                    </div>
                    <p className="mt-1 font-mono text-[11.5px] text-muted">
                      {d.before.status ?? "—"} → {d.outcome === "approved" ? d.proposed.status : `${d.before.status ?? "—"} (unchanged)`}
                      {d.proposed.value ? ` · “${d.proposed.value}”` : ""}
                    </p>
                    <p className="mt-0.5 text-[11px] text-faint">{fmtDate(d.at)}</p>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="px-5 py-6 text-[13px] text-muted">No decisions yet. Review a client reply to approve or reject its change.</p>
            )}
          </Card>
          <Card className="p-5">
            <SectionLabel>How the answer loop works</SectionLabel>
            <ol className="mt-3 space-y-2 text-[13px] leading-relaxed text-ink-2">
              <li>1. Send the questions to your client.</li>
              <li>2. Record each reply on its question.</li>
              <li>3. The AI checks if the reply really answers it, and the Quote Guard verifies its words.</li>
              <li>4. You compare the current scope with the proposed change, then approve it, keep it unclear, or reject it.</li>
              <li>5. The brief and Scope X-Ray update, and History records the change.</li>
            </ol>
          </Card>
        </aside>
      </div>

      <QuestionDialog projectId={project.id} question={editing ?? null} findings={analysis.findings} open={editing !== undefined} onOpenChange={(o) => !o && setEditing(undefined)} />
      <AnswerComposer project={project} question={answering} open={answering !== null} onOpenChange={(o) => !o && setAnswering(null)} />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete this question?"
        description="The question and any recorded reply will be removed. Findings already updated from a reply stay as they are."
        confirmLabel="Delete question"
        onConfirm={() => {
          if (deleting) deleteQuestion(project.id, deleting.id);
          toast.success("Question deleted");
        }}
      />
    </PageBody>
  );
}
