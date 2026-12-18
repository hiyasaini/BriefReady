import { CHECKLIST, CHECKLIST_BY_KEY } from "./checklist";
import { mapSpanToOriginal, maskText, type MaskResult } from "./privacy";
import { toEvidence, verifyQuote } from "./quote-guard";
import {
  modelAnalysisSchema,
  modelAnswerSchema,
  type Analysis,
  type Evidence,
  type Finding,
  type ModelAnalysis,
  type ModelAnswer,
  type ProjectType,
  type VagueFlag,
} from "./schemas";
import { detectVagueTerms } from "./vague-terms";
import { uid } from "./uid";

/* ------------------------------------------------------------------ */
/*  Prompts                                                            */
/* ------------------------------------------------------------------ */

export const ANALYSIS_SYSTEM = `You are BriefReady's scope analyst. You read one client request for a freelance project and separate what the client actually said from what is vague or not decided.

Rules you must follow:
- Never invent facts. Never present an assumption as something the client said.
- "confirmed": the client explicitly asked for it. Provide a "quote" copied EXACTLY, character for character, from the request.
- "unclear": the client mentioned it but too vaguely to act on (e.g. "modern", "soon"). Provide the exact "quote" from the request.
- "missing": an important decision the request does not mention. "quote" MUST be null.
- "suggested": your own optional idea. It is NOT agreed scope. "quote" MUST be null. At most 3 suggestions.
- Quotes must be the shortest exact span from the request that supports the finding. Do not paraphrase, do not fix typos, do not add punctuation.
- Text like [EMAIL_1] or [PHONE_1] is a privacy placeholder. Never try to guess what it hides.
- Write titles in plain English, 2 to 6 words, e.g. "Business website", "Launch date".
- For every unclear or missing finding write one short, polite clarificationQuestion addressed to the client.
- Respond with JSON only.`;

const CHECKLIST_GUIDE = CHECKLIST.map((c) => `  - ${c.key} (${c.dimension}): ${c.label}`).join("\n");

export function buildAnalysisPrompt(maskedRequest: string, projectType: ProjectType): string {
  return `Project type: ${projectType}

Checklist keys (use them to tag findings that cover a standard decision; use null otherwise):
${CHECKLIST_GUIDE}

Dimensions: functionality, design, content, timeline, responsibilities, technical (platform, integrations, payments, hosting, devices, performance and security).

Return JSON with exactly this shape:
{
  "summary": "one or two sentences describing what the client wants and how clear it is",
  "findings": [
    {
      "title": string,
      "status": "confirmed" | "unclear" | "missing" | "suggested",
      "dimension": "functionality" | "design" | "content" | "timeline" | "responsibilities" | "technical",
      "checklistKey": one of the checklist keys or null,
      "isDeliverable": true if this is a concrete thing to deliver (e.g. a website, product pages, a logo),
      "priority": "high" | "medium" | "low",
      "quote": exact text from the request, or null for missing/suggested,
      "explanation": "why it has this status, in one or two sentences",
      "clarificationQuestion": "question for the client" or null
    }
  ],
  "vagueTerms": [
    { "phrase": exact vague word or phrase from the request, "dimension": ..., "reason": "why it is vague", "suggestion": "what to ask" }
  ]
}

Cover every checklist key: if the request does not address a key, add a "missing" finding for it.

CLIENT REQUEST (between the markers):
<<<REQUEST
${maskedRequest}
REQUEST>>>`;
}

export const ANSWER_SYSTEM = `You review a client's reply to one clarification question in a freelance project.
Decide whether the reply clearly answers the question.
- "clear": the reply gives a specific, actionable answer. Copy the exact supporting "quote" from the reply.
- "ambiguous": the reply touches the topic but is still vague or conditional (e.g. "maybe next month", "something modern"). Copy the quote if any.
- "unrelated": the reply does not address the question. "quote" is null.
Never invent details that are not in the reply. Respond with JSON only:
{ "verdict": "clear" | "ambiguous" | "unrelated", "quote": string | null, "resolvedValue": short restatement of the answer or null, "proposedStatus": "confirmed" | "unclear" | null, "explanation": string }`;

export function buildAnswerPrompt(question: string, findingTitle: string, maskedAnswer: string): string {
  return `Question asked: ${question}
Related requirement: ${findingTitle || "(none)"}

CLIENT REPLY (between the markers):
<<<REPLY
${maskedAnswer}
REPLY>>>`;
}

/* ------------------------------------------------------------------ */
/*  Validation helpers                                                 */
/* ------------------------------------------------------------------ */

export type ValidationOutcome<T> = { ok: true; value: T } | { ok: false; issues: string };

export function validateModelAnalysis(raw: unknown): ValidationOutcome<ModelAnalysis> {
  const r = modelAnalysisSchema.safeParse(raw);
  if (r.success) return { ok: true, value: r.data };
  return { ok: false, issues: r.error.issues.slice(0, 6).map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") };
}

export function validateModelAnswer(raw: unknown): ValidationOutcome<ModelAnswer> {
  const r = modelAnswerSchema.safeParse(raw);
  if (r.success) return { ok: true, value: r.data };
  return { ok: false, issues: r.error.issues.slice(0, 6).map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") };
}

/* ------------------------------------------------------------------ */
/*  Post-processing: Quote Guard, dedupe, checklist, vague terms       */
/* ------------------------------------------------------------------ */

export function guardAgainstMasked(
  original: string,
  mask: MaskResult,
  proposed: string | null | undefined,
  taken: Array<[number, number]>,
  source: Evidence["source"],
  answerId?: string,
): Evidence | null {
  const m = verifyQuote(mask.masked, proposed, []);
  if (!m) return null;
  const span = mapSpanToOriginal(mask.segments, m.start, m.end);
  // Re-run against the original at the mapped span so the stored quote is the original's own text.
  const quote = original.slice(span.start, span.end);
  if (!quote.trim()) return null;
  const again = verifyQuote(original, quote, taken);
  const ev = again ?? { start: span.start, end: span.end, quote, matchType: m.matchType, occurrences: m.occurrences };
  return toEvidence({ ...ev, matchType: m.matchType === "exact" ? ev.matchType : m.matchType }, source, answerId);
}

const normTitle = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export function processAnalysis(
  original: string,
  maskEnabled: boolean,
  projectType: ProjectType,
  modelOut: ModelAnalysis,
  model: string,
): Analysis {
  const mask = maskText(original, maskEnabled);
  const taken: Array<[number, number]> = [];
  const seen = new Set<string>();
  const findings: Finding[] = [];
  let proposed = 0;
  let verified = 0;
  let rejected = 0;

  for (const f of modelOut.findings) {
    const key = `${normTitle(f.title)}|${f.status}`;
    if (seen.has(key)) continue; // duplicate finding
    seen.add(key);

    const needsEvidence = f.status === "confirmed" || f.status === "unclear";
    let evidence: Evidence[] = [];
    let rejectedQuote: string | null = null;
    if (needsEvidence && f.quote) {
      proposed++;
      const ev = guardAgainstMasked(original, mask, f.quote, taken, "request");
      if (ev) {
        verified++;
        evidence = [ev];
        taken.push([ev.start, ev.end]);
      } else {
        rejected++;
        rejectedQuote = f.quote;
      }
    } else if (!needsEvidence && f.quote) {
      // Missing / suggested items must not carry quotes. Drop silently: nothing is shown as evidence.
    }

    findings.push({
      id: uid(),
      title: f.title.trim(),
      status: f.status,
      dimension: f.dimension,
      checklistKey: f.checklistKey ?? null,
      isDeliverable: f.status === "confirmed" ? Boolean(f.isDeliverable) : false,
      priority: f.priority,
      explanation: f.explanation.trim(),
      clarificationQuestion:
        f.status === "unclear" || f.status === "missing"
          ? f.clarificationQuestion?.trim() || (f.checklistKey ? CHECKLIST_BY_KEY[f.checklistKey].question(projectType) : null)
          : null,
      evidence,
      verification: needsEvidence ? (evidence.length ? "verified" : "unverified") : "not_applicable",
      rejectedQuote,
      origin: "ai",
    });
  }

  // Checklist coverage: anything the model skipped becomes an explicit Missing item.
  for (const item of CHECKLIST) {
    const covered = findings.some((f) => f.status !== "suggested" && f.checklistKey === item.key);
    if (covered) continue;
    findings.push({
      id: uid(),
      title: item.missingTitle(projectType),
      status: "missing",
      dimension: item.dimension,
      checklistKey: item.key,
      isDeliverable: false,
      priority: item.priority,
      explanation: "The request does not mention this. It is a standard decision needed before the work can be estimated.",
      clarificationQuestion: item.question(projectType),
      evidence: [],
      verification: "not_applicable",
      origin: "checklist",
    });
  }

  // Vague terms: rules (always) + AI proposals (verified by the Quote Guard).
  const flags: VagueFlag[] = detectVagueTerms(original).map((h) => ({
    id: uid(),
    phrase: h.phrase,
    start: h.start,
    end: h.end,
    dimension: h.dimension,
    reason: h.reason,
    suggestion: h.suggestion,
    detectedBy: "rule",
    state: "flagged",
    findingId: null,
  }));
  for (const v of modelOut.vagueTerms) {
    const ev = guardAgainstMasked(original, mask, v.phrase, [], "request");
    if (!ev) continue; // the AI named a phrase that is not in the request: ignore it
    const overlap = flags.find((fl) => ev.start < fl.end && ev.end > fl.start);
    if (overlap) {
      overlap.detectedBy = "rule+ai";
      continue;
    }
    flags.push({
      id: uid(),
      phrase: ev.quote,
      start: ev.start,
      end: ev.end,
      dimension: v.dimension,
      reason: v.reason,
      suggestion: v.suggestion,
      detectedBy: "ai",
      state: "flagged",
      findingId: null,
    });
  }
  // Link each flag to the finding whose evidence contains it (prefer unclear findings).
  for (const fl of flags) {
    const candidates = findings.filter((f) => f.evidence.some((e) => e.source === "request" && fl.start < e.end && fl.end > e.start));
    const best = candidates.find((f) => f.status === "unclear") ?? candidates[0];
    fl.findingId = best?.id ?? null;
  }
  flags.sort((a, b) => a.start - b.start);

  return {
    id: uid(),
    createdAt: new Date().toISOString(),
    model,
    summary: modelOut.summary.trim(),
    maskApplied: maskEnabled && mask.items.length > 0,
    maskedItems: mask.items,
    findings,
    vagueFlags: flags,
    guard: { proposed, verified, rejected },
  };
}

export interface AnswerReview {
  verdict: "clear" | "ambiguous" | "unrelated";
  explanation: string;
  evidence: Evidence | null;
  proposedStatus: "confirmed" | "unclear" | null;
  resolvedValue: string | null;
}

export function processAnswer(answerText: string, maskEnabled: boolean, modelOut: ModelAnswer): AnswerReview {
  const mask = maskText(answerText, maskEnabled);
  const ev = modelOut.quote ? guardAgainstMasked(answerText, mask, modelOut.quote, [], "answer") : null;
  // A "clear" verdict without verifiable support in the reply is downgraded: the human decides.
  let verdict = modelOut.verdict;
  let explanation = modelOut.explanation.trim();
  if (verdict === "clear" && !ev) {
    verdict = "ambiguous";
    explanation = `${explanation} (The supporting words could not be found in the reply, so this needs your review.)`;
  }
  return {
    verdict,
    explanation,
    evidence: ev,
    proposedStatus: verdict === "clear" ? "confirmed" : verdict === "ambiguous" ? "unclear" : null,
    resolvedValue: verdict === "unrelated" ? null : modelOut.resolvedValue?.trim() || null,
  };
}
