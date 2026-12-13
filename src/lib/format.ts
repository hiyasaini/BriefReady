export function fmtDate(iso: string, withTime = false): string {
  const d = new Date(iso);
  return d.toLocaleString(undefined, withTime ? { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" } : { day: "numeric", month: "short", year: "numeric" });
}

export function relTime(iso: string): string {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)} d ago`;
  return fmtDate(iso);
}

export function plural(n: number, word: string, pluralWord = `${word}s`) {
  return `${n} ${n === 1 ? word : pluralWord}`;
}

/** Where a project is in the five-stage workflow, derived from its real state. */
export function workflowStage(p: { analysis: unknown; questions: Array<{ status: string }> }): { stage: string; next: string } {
  if (!p.analysis) return { stage: "Understand", next: "Run the analysis" };
  if (p.questions.length === 0) return { stage: "Investigate", next: "Check evidence, then ask questions" };
  const open = p.questions.filter((q) => q.status !== "resolved").length;
  if (open) return { stage: "Confirm", next: `${open} client decision${open === 1 ? "" : "s"} open` };
  return { stage: "Create", next: "Brief ready to agree" };
}
