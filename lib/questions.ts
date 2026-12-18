import { CHECKLIST_BY_KEY } from "./checklist";
import { effectiveStatus } from "./scoring";
import type { Finding, Priority, Project, Question } from "./schemas";
import { uid } from "./uid";

const PRIORITY_ORDER: Record<Priority, number> = { high: 0, medium: 1, low: 2 };

export function sortQuestions(qs: Question[]): Question[] {
  return [...qs].sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] || a.createdAt.localeCompare(b.createdAt));
}

function questionFor(f: Finding, project: Project): string {
  if (f.clarificationQuestion) return f.clarificationQuestion;
  if (f.checklistKey) return CHECKLIST_BY_KEY[f.checklistKey].question(project.projectType);
  return `Could you clarify: ${f.title.toLowerCase()}?`;
}

/** Creates questions for every unclear or missing finding that does not have one yet. */
export function generateQuestions(project: Project): Question[] {
  const findings = project.analysis?.findings ?? [];
  const existing = new Set(project.questions.map((q) => q.findingId).filter(Boolean));
  const now = new Date().toISOString();
  return findings
    .filter((f) => f.status !== "suggested" && ["unclear", "missing"].includes(effectiveStatus(f)) && !existing.has(f.id))
    .sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority])
    .map((f) => ({
      id: uid(),
      text: questionFor(f, project),
      findingId: f.id,
      dimension: f.dimension,
      priority: f.priority,
      status: "awaiting" as const,
      createdAt: now,
      origin: "generated" as const,
    }));
}

/** A polite, concise, client-ready message containing the open questions. */
export function composeClientMessage(project: Project, questions: Question[]): string {
  const open = sortQuestions(questions.filter((q) => q.status === "awaiting"));
  if (open.length === 0) return "";
  const lines = [
    "Hi,",
    "",
    `Thank you for sharing the details of ${project.name}. Before I start, I'd like to confirm a few points so we agree on exactly what will be delivered:`,
    "",
    ...open.map((q, i) => `${i + 1}. ${q.text}`),
    "",
    "Once I have your answers, I'll send a short written brief for your approval before any work begins.",
    "",
    "Thank you!",
  ];
  return lines.join("\n");
}
