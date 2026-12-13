"use client";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { FieldError, FieldHint, Input, Label, NativeSelect, Textarea } from "@/components/ui/field";
import { DIMENSION_META } from "@/lib/checklist";
import { DIMENSIONS, FINDING_STATUSES, PRIORITIES, type Dimension, type Finding, type FindingStatus, type Priority } from "@/lib/schemas";
import { addFinding, updateFinding } from "@/lib/store";
import { STATUS_META } from "@/components/ui/status";

export function FindingEditDialog({ projectId, finding, open, onOpenChange }: { projectId: string; finding: Finding | null; open: boolean; onOpenChange: (o: boolean) => void }) {
  const [title, setTitle] = useState("");
  const [status, setStatus] = useState<FindingStatus>("unclear");
  const [dimension, setDimension] = useState<Dimension>("functionality");
  const [priority, setPriority] = useState<Priority>("medium");
  const [explanation, setExplanation] = useState("");
  const [question, setQuestion] = useState("");
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(finding?.title ?? "");
    setStatus(finding?.status ?? "missing");
    setDimension(finding?.dimension ?? "functionality");
    setPriority(finding?.priority ?? "medium");
    setExplanation(finding?.explanation ?? "");
    setQuestion(finding?.clarificationQuestion ?? "");
    setTouched(false);
  }, [open, finding]);

  const confirmingWithoutEvidence = status === "confirmed" && !(finding?.evidence.length);

  function save() {
    setTouched(true);
    if (title.trim().length < 2) return;
    if (finding) {
      updateFinding(projectId, finding.id, {
        title: title.trim(),
        status,
        dimension,
        priority,
        explanation: explanation.trim(),
        clarificationQuestion: status === "unclear" || status === "missing" ? question.trim() || null : null,
      });
      toast.success("Finding updated");
    } else {
      addFinding(projectId, { title: title.trim(), status, dimension, priority, explanation: explanation.trim() || "Added manually." });
      toast.success("Finding added");
    }
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={finding ? "Edit finding" : "Add a finding"} description={finding ? "Correct the AI's classification. Your change is recorded in the project history." : "Add a requirement the AI missed."}>
        <form
          className="space-y-4 p-5"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="f-title">Title</Label>
            <Input id="f-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} aria-invalid={touched && title.trim().length < 2} />
            <FieldError>{touched && title.trim().length < 2 ? "Enter a short title." : null}</FieldError>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="f-status">Status</Label>
              <NativeSelect id="f-status" value={status} onChange={(e) => setStatus(e.target.value as FindingStatus)}>
                {FINDING_STATUSES.map((s) => <option key={s} value={s}>{STATUS_META[s].label}</option>)}
              </NativeSelect>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="f-dim">Scope dimension</Label>
              <NativeSelect id="f-dim" value={dimension} onChange={(e) => setDimension(e.target.value as Dimension)}>
                {DIMENSIONS.map((d) => <option key={d} value={d}>{DIMENSION_META[d].label}</option>)}
              </NativeSelect>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="f-pri">Priority</Label>
              <NativeSelect id="f-pri" value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
                {PRIORITIES.map((p) => <option key={p} value={p}>{p[0].toUpperCase() + p.slice(1)}</option>)}
              </NativeSelect>
            </div>
          </div>
          {confirmingWithoutEvidence ? (
            <FieldHint className="rounded-md bg-unclear-bg px-3 py-2 text-unclear-ink">
              This item has no verified quote, so it will be shown as <b>Unverified</b> and treated as &quot;To be confirmed&quot; until the client confirms it. Record their answer in the Decision Room to verify it.
            </FieldHint>
          ) : null}
          <div className="space-y-1.5">
            <Label htmlFor="f-exp">Explanation</Label>
            <Textarea id="f-exp" value={explanation} onChange={(e) => setExplanation(e.target.value)} maxLength={600} className="min-h-20" />
          </div>
          {status === "unclear" || status === "missing" ? (
            <div className="space-y-1.5">
              <Label htmlFor="f-q">Clarification question</Label>
              <Textarea id="f-q" value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={300} className="min-h-16" placeholder="What should the client be asked?" />
            </div>
          ) : null}
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit">{finding ? "Save changes" : "Add finding"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
