"use client";
import { Bot, CheckCircle2, Loader2, ShieldCheck, UserCheck } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { SectionLabel } from "@/components/ui/card";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { FieldError, Input, Label, Textarea } from "@/components/ui/field";
import { Notice, StatusBadge } from "@/components/ui/status";
import { useAiStatus } from "@/hooks/use-ai-status";
import { reviewAnswerApi } from "@/lib/api-client";
import type { Project, Question } from "@/lib/schemas";
import { applyAnswer, recordAnswer, rejectAnswer, setAnswerReview } from "@/lib/store";
import { EvidenceText } from "./evidence-text";

const VERDICT = {
  clear: { label: "Clear answer", cls: "bg-confirmed-bg text-confirmed-ink" },
  ambiguous: { label: "Still ambiguous", cls: "bg-unclear-bg text-unclear-ink" },
  unrelated: { label: "Does not answer the question", cls: "bg-missing-bg text-missing-ink" },
  manual: { label: "Your review", cls: "bg-black/[0.06] text-ink-2" },
  pending: { label: "Not reviewed yet", cls: "bg-black/[0.06] text-ink-2" },
} as const;

export function AnswerComposer({ project, question, open, onOpenChange }: { project: Project; question: Question | null; open: boolean; onOpenChange: (o: boolean) => void }) {
  const ai = useAiStatus();
  const existing = useMemo(() => (question ? [...project.answers].reverse().find((a) => a.questionId === question.id && !a.review.appliedAt && !a.review.rejectedAt) : undefined), [project.answers, question]);
  const finding = question?.findingId ? project.analysis?.findings.find((f) => f.id === question.findingId) : undefined;
  const [text, setText] = useState("");
  const [touched, setTouched] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [value, setValue] = useState("");
  const [resolve, setResolve] = useState(true);

  useEffect(() => {
    if (!open) return;
    setText(existing?.text ?? "");
    setValue(existing?.review.resolvedValue ?? "");
    setReviewError(null);
    setTouched(false);
    setResolve(true);
  }, [open, existing?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!question) return null;
  const aiReady = ai.state === "ready" && ai.aiConfigured;

  async function save() {
    setTouched(true);
    if (!text.trim() || !question) return;
    const aid = existing && existing.text === text ? existing.id : recordAnswer(project.id, question.id, text.trim());
    if (!aiReady) {
      setAnswerReview(project.id, aid, { state: "manual", explanation: "AI review is not available. Decide yourself whether this answers the question." });
      return;
    }
    setReviewing(true);
    setReviewError(null);
    const r = await reviewAnswerApi({ question: question.text, findingTitle: finding?.title ?? "", answer: text.trim(), maskEnabled: project.request.maskEnabled });
    setReviewing(false);
    if (!r.ok) {
      setReviewError(r.error.message);
      setAnswerReview(project.id, aid, { state: "manual", explanation: `AI review failed: ${r.error.message} You can review it yourself.` });
      return;
    }
    const rv = r.data;
    setValue(rv.resolvedValue ?? "");
    setAnswerReview(project.id, aid, { state: rv.verdict, explanation: rv.explanation, evidence: rv.evidence ? { ...rv.evidence, answerId: aid } : null, proposedStatus: rv.proposedStatus, resolvedValue: rv.resolvedValue });
  }

  const review = existing?.review;
  const hasReview = review && review.state !== "pending";

  function apply(status: "confirmed" | "unclear") {
    if (!existing) return;
    applyAnswer(project.id, existing.id, { status, resolvedValue: value.trim() || null, resolveQuestion: status === "confirmed" ? resolve : false });
    toast.success(status === "confirmed" ? "Finding confirmed from the client's answer" : "Answer saved. Finding stays unclear");
    onOpenChange(false);
  }

  function reject() {
    if (!existing) return;
    rejectAnswer(project.id, existing.id, value.trim() || null);
    toast("Proposed change rejected", { description: "The scope is unchanged. The reply stays on record and the question is open again." });
    onOpenChange(false);
  }

  const proposedStatus: "confirmed" | "unclear" = review?.proposedStatus ?? (review?.state === "clear" ? "confirmed" : "unclear");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Record the client's answer" description={question.text} className="max-w-2xl">
        <div className="space-y-5 p-5">
          {finding ? (
            <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted">
              Related finding: <span className="font-medium text-ink">{finding.title}</span> <StatusBadge status={finding.status} size="sm" />
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="answer-text">Client&apos;s reply</Label>
            <Textarea id="answer-text" value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste the client's reply exactly as they wrote it" className="min-h-28" maxLength={3000} aria-invalid={touched && !text.trim()} />
            <FieldError>{touched && !text.trim() ? "Paste the client's reply first." : null}</FieldError>
            <p className="text-[12px] text-muted">Stored separately from the original request. {aiReady ? "The AI checks whether it actually answers the question; you make the final decision." : "AI review is unavailable, so you will review it yourself."}</p>
          </div>

          {!hasReview || (existing && existing.text !== text) ? (
            <div className="flex justify-end">
              <Button onClick={save} disabled={reviewing}>
                {reviewing ? <Loader2 className="animate-spin" /> : aiReady ? <Bot /> : <UserCheck />}
                {reviewing ? "Reviewing answer…" : aiReady ? "Save and review answer" : "Save answer"}
              </Button>
            </div>
          ) : null}

          {reviewError ? <Notice tone="warning" title="AI review failed">{reviewError} The answer is saved; review it yourself below.</Notice> : null}

          {hasReview && existing && existing.text === text ? (
            <div className="space-y-4 rounded-lg border border-line bg-paper p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <SectionLabel>Review</SectionLabel>
                <span className={`rounded-full px-2.5 py-1 text-[12px] font-medium ${VERDICT[review!.state].cls}`}>{VERDICT[review!.state].label}</span>
              </div>
              <p className="text-[13.5px] leading-relaxed text-ink-2">{review!.explanation}</p>
              {review!.evidence ? (
                <div>
                  <div className="mb-1.5 flex items-center gap-1.5 text-[12px] font-medium text-confirmed-ink"><ShieldCheck className="size-3.5" /> Supporting words verified in the reply</div>
                  <div className="rounded-md border border-line bg-white px-3 py-2">
                    <EvidenceText text={existing.text} marks={[{ id: "a", start: review!.evidence.start, end: review!.evidence.end, tone: "confirmed", label: "Evidence" }]} activeIds={[]} className="text-[14px]" />
                  </div>
                </div>
              ) : null}
              <div className="space-y-1.5">
                <Label htmlFor="resolved">What did the client decide?</Label>
                <Input id="resolved" value={value} onChange={(e) => setValue(e.target.value)} placeholder="e.g. Launch on 15 March 2027" maxLength={300} />
              </div>
              {review!.state === "ambiguous" || review!.state === "unrelated" ? (
                <Notice tone="warning">This answer is not clear enough to confirm automatically. Keep it unclear and ask a follow-up, or confirm it yourself if you are sure.</Notice>
              ) : null}
              <div aria-label="Proposed scope change" className="grid gap-2 sm:grid-cols-[1fr_auto_1fr] sm:items-stretch">
                <div className="rounded-md border border-line bg-white px-3 py-2.5">
                  <div className="t-eyebrow text-muted">Current scope</div>
                  {finding ? (
                    <>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2"><StatusBadge status={finding.status} size="sm" /></div>
                      <p className="mt-1.5 text-[13px] text-ink-2">{finding.resolvedValue ?? finding.title}</p>
                    </>
                  ) : (
                    <p className="mt-1.5 text-[13px] text-muted">Not linked to a finding.</p>
                  )}
                </div>
                <span aria-hidden className="hidden self-center font-mono text-faint sm:block">→</span>
                <div className="rounded-md border border-dashed border-line-2 bg-white px-3 py-2.5">
                  <div className="t-eyebrow text-muted">Proposed (not applied yet)</div>
                  <div className="mt-1.5"><StatusBadge status={proposedStatus} size="sm" /></div>
                  <p className="mt-1.5 text-[13px] text-ink">{value.trim() || <span className="text-muted">No decided value entered</span>}</p>
                </div>
              </div>
              <label className="flex items-center gap-2 text-[13px]">
                <input type="checkbox" checked={resolve} onChange={(e) => setResolve(e.target.checked)} className="size-4 accent-[#2f6a4c]" />
                Mark the question resolved when confirming
              </label>
              {/* kept in view while the dialog scrolls, so the decision buttons are never hidden below the fold */}
              <div className="sticky -bottom-px z-10 -mx-4 -mb-4 flex flex-wrap justify-end gap-2 rounded-b-lg border-t border-line bg-paper/95 px-4 py-3 backdrop-blur-sm">
                <Button variant="ghost" className="mr-auto text-missing-ink" onClick={reject}>Reject change</Button>
                <Button variant="outline" onClick={() => apply("unclear")}>Keep as unclear</Button>
                <Button onClick={() => apply("confirmed")} variant={review!.state === "clear" ? "primary" : "outline"}>
                  <CheckCircle2 /> {review!.state === "clear" ? "Confirm finding" : "Confirm anyway"}
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
