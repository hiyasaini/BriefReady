"use client";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { FieldError, Label, NativeSelect, Textarea } from "@/components/ui/field";
import { DIMENSION_META } from "@/lib/checklist";
import { DIMENSIONS, PRIORITIES, type Dimension, type Finding, type Priority, type Question } from "@/lib/schemas";
import { addQuestion, editQuestion } from "@/lib/store";

export function QuestionDialog({ projectId, question, findings, open, onOpenChange }: { projectId: string; question: Question | null; findings: Finding[]; open: boolean; onOpenChange: (o: boolean) => void }) {
  const [text, setText] = useState("");
  const [priority, setPriority] = useState<Priority>("medium");
  const [dimension, setDimension] = useState<Dimension>("functionality");
  const [findingId, setFindingId] = useState<string>("");
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (!open) return;
    setText(question?.text ?? "");
    setPriority(question?.priority ?? "medium");
    setDimension(question?.dimension ?? "functionality");
    setFindingId(question?.findingId ?? "");
    setTouched(false);
  }, [open, question]);

  const invalid = text.trim().length < 5;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={question ? "Edit question" : "Add a question"} description="Questions are sent to the client outside BriefReady, then their answers are recorded here.">
        <form
          className="space-y-4 p-5"
          onSubmit={(e) => {
            e.preventDefault();
            setTouched(true);
            if (invalid) return;
            if (question) {
              editQuestion(projectId, question.id, { text: text.trim(), priority, dimension });
              toast.success("Question updated");
            } else {
              const f = findings.find((x) => x.id === findingId);
              addQuestion(projectId, { text: text.trim(), priority, dimension: f?.dimension ?? dimension, findingId: findingId || null });
              toast.success("Question added");
            }
            onOpenChange(false);
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="q-text">Question</Label>
            <Textarea id="q-text" value={text} onChange={(e) => setText(e.target.value)} maxLength={400} className="min-h-24" aria-invalid={touched && invalid} placeholder="e.g. Which payment provider would you like to use?" />
            <FieldError>{touched && invalid ? "Write the question (at least 5 characters)." : null}</FieldError>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="q-pri">Priority</Label>
              <NativeSelect id="q-pri" value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
                {PRIORITIES.map((p) => <option key={p} value={p}>{p[0].toUpperCase() + p.slice(1)}</option>)}
              </NativeSelect>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="q-dim">Scope dimension</Label>
              <NativeSelect id="q-dim" value={dimension} onChange={(e) => setDimension(e.target.value as Dimension)}>
                {DIMENSIONS.map((d) => <option key={d} value={d}>{DIMENSION_META[d].label}</option>)}
              </NativeSelect>
            </div>
          </div>
          {!question ? (
            <div className="space-y-1.5">
              <Label htmlFor="q-find">Related finding (optional)</Label>
              <NativeSelect id="q-find" value={findingId} onChange={(e) => setFindingId(e.target.value)}>
                <option value="">None</option>
                {findings.filter((f) => f.status !== "suggested").map((f) => <option key={f.id} value={f.id}>{f.title}</option>)}
              </NativeSelect>
            </div>
          ) : null}
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit">{question ? "Save" : "Add question"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
