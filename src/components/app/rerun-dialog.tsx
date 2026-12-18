"use client";
import { RotateCcw } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/status";
import { ErrorState } from "@/components/ui/states";
import { runAnalysis } from "@/lib/api-client";
import type { ApiError, Project } from "@/lib/schemas";
import { setAnalysis } from "@/lib/store";
import { AnalysisProgress, type StageKey, type StageState } from "./analysis-progress";

const init: Record<StageKey, StageState> = { reading: "pending", extracting: "pending", vague: "pending", validating: "pending", preparing: "pending" };

export function RerunDialog({ project, label = "Re-run analysis", variant = "outline" }: { project: Project; label?: string; variant?: "outline" | "accent" }) {
  const [open, setOpen] = useState(false);
  const [running, setRunning] = useState(false);
  const [states, setStates] = useState(init);
  const [details, setDetails] = useState<Partial<Record<StageKey, string>>>({});
  const [error, setError] = useState<ApiError | null>(null);
  const hasWork = project.questions.length > 0 || project.answers.length > 0 || project.brief?.editedByUser;

  async function go() {
    setRunning(true);
    setError(null);
    setStates({ ...init, reading: "active" });
    const r = await runAnalysis({ text: project.request.original, projectType: project.projectType, maskEnabled: project.request.maskEnabled }, (u) => {
      if (u.stage === "reading") setStates((s) => ({ ...s, reading: "done", extracting: "active" }));
      if (u.stage === "busy") setDetails((d) => ({ ...d, extracting: `Gemini is busy · retrying (${u.attempt})…` }));
      if (u.stage === "fallback") setDetails((d) => ({ ...d, extracting: "Gemini unavailable" }));
      if (u.stage === "vague") {
        setStates((s) => ({ ...s, extracting: "done", vague: "done", validating: "active" }));
        setDetails((d) => ({ ...d, vague: `${u.flags} vague ${u.flags === 1 ? "term" : "terms"} flagged` }));
      }
      if (u.stage === "validating") {
        setStates((s) => ({ ...s, validating: "done", preparing: "active" }));
        setDetails((d) => ({ ...d, validating: `${u.verified} of ${u.proposed} quotes verified` }));
      }
    });
    setRunning(false);
    if (!r.ok) {
      setStates((s) => {
        const k = (Object.keys(s) as StageKey[]).find((x) => s[x] === "active") ?? "extracting";
        return { ...s, [k]: "error" };
      });
      setError(r.error);
      return;
    }
    // A re-run is for getting a better (AI) analysis. If Gemini is still unavailable, keep what the project has.
    if (r.data.engine === "rules") {
      setStates((s) => ({ ...s, extracting: "error" }));
      setError({ code: "provider_error", message: `${r.data.engineNote ?? "Gemini is unavailable."} Your current analysis was kept unchanged.`, retryable: true });
      return;
    }
    setAnalysis(project.id, r.data);
    setStates((s) => ({ ...s, preparing: "done" }));
    toast.success("Analysis updated");
    setOpen(false);
    setStates(init);
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !running && setOpen(o)}>
      <Button variant={variant} onClick={() => setOpen(true)}>
        <RotateCcw /> {label}
      </Button>
      <DialogContent title="Re-run analysis" description="Analyse the original request again with the AI.">
        <div className="space-y-4 p-5">
          {states.reading === "pending" ? (
            <>
              {hasWork ? (
                <Notice tone="warning" title="This replaces your current work">
                  Re-running replaces the findings, questions, recorded answers and the brief for this project. The original request is kept. Export the brief first if you want to keep it.
                </Notice>
              ) : (
                <p className="text-sm text-ink-2">The findings and draft brief will be replaced with a fresh analysis of the same request.</p>
              )}
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                <Button onClick={go}>Re-run now</Button>
              </div>
            </>
          ) : (
            <>
              <AnalysisProgress states={states} details={details} />
              {error ? <ErrorState title="Analysis failed" message={error.message} onRetry={error.retryable ? go : undefined} /> : null}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
