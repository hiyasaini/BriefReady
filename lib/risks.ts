/**
 * Cost Risk Flags: deterministic rules over the analysed findings and the client's own words.
 * They point out what must be settled before quoting. They never estimate money:
 * BriefReady has no pricing information, so it does not invent a price or a cost.
 */
import type { ChecklistKey, Finding, Project } from "./schemas";
import { effectiveStatus } from "./scoring";
import { detectVagueTerms } from "./vague-terms";

export type RiskSeverity = "high" | "medium" | "low";

export interface RiskEvidence {
  quote: string;
  start: number;
  end: number;
  findingId: string | null;
}

export interface CostRisk {
  id: string;
  title: string;
  severity: RiskSeverity;
  why: string;
  impact: string;
  action: string;
  /** Exact words from the original request; empty when the request is silent (that silence is the risk). */
  evidence: RiskEvidence[];
  findings: Finding[];
  /** Questions that would clear the risk, taken from the related findings. */
  questions: string[];
  cleared: boolean;
}

const INTEGRATION_WORDS = /\b(payments?|checkout|pay online|upi|razorpay|stripe|paypal|log ?in|sign ?up|accounts?|booking|appointments?|integrat\w*|api|crm|erp|shipping|inventory|notifications?|maps?|chat|whatsapp)\b/gi;

function byKey(findings: Finding[], keys: ChecklistKey[]) {
  return findings.filter((f) => f.checklistKey && keys.includes(f.checklistKey) && f.status !== "suggested");
}

function quotesFrom(findings: Finding[]): RiskEvidence[] {
  return findings.flatMap((f) => f.evidence.filter((e) => e.source === "request").map((e) => ({ quote: e.quote, start: e.start, end: e.end, findingId: f.id })));
}

/** One chip per stretch of text: exact duplicates and quotes inside a longer quote are dropped. */
function dedupe(ev: RiskEvidence[]) {
  const sorted = [...ev].sort((a, b) => b.end - b.start - (a.end - a.start));
  const kept: RiskEvidence[] = [];
  for (const e of sorted) if (!kept.some((k) => e.start >= k.start && e.end <= k.end)) kept.push(e);
  return kept.sort((a, b) => a.start - b.start);
}

export function computeRisks(project: Project): CostRisk[] {
  const analysis = project.analysis;
  if (!analysis) return [];
  const text = project.request.original;
  const findings = analysis.findings;
  const dismissed = analysis.vagueFlags.filter((v) => v.state !== "flagged");
  const hits = detectVagueTerms(text).filter((h) => !dismissed.some((d) => h.start < d.end && h.end > d.start));
  const hitsFor = (ids: string[]) => hits.filter((h) => ids.includes(h.ruleId)).map((h) => ({ quote: h.phrase, start: h.start, end: h.end, findingId: null }));
  const open = (fs: Finding[]) => fs.some((f) => effectiveStatus(f) !== "confirmed");
  const qs = (fs: Finding[]) => fs.filter((f) => effectiveStatus(f) !== "confirmed" && f.clarificationQuestion).map((f) => f.clarificationQuestion!);

  const risks: CostRisk[] = [];
  const add = (r: Omit<CostRisk, "cleared" | "questions"> & { questions?: string[]; cleared?: boolean }) =>
    risks.push({ ...r, questions: Array.from(new Set(r.questions ?? qs(r.findings))), cleared: r.cleared ?? !open(r.findings), evidence: dedupe(r.evidence) });

  const deliver = byKey(findings, ["quantity", "features"]);
  add({
    id: "deliverables",
    title: "Deliverables are not fully defined",
    severity: "high",
    why: "The number of pages, screens or designs and the features they need are not fixed in the request.",
    impact: "You cannot size the work, so extra pages or features can be added after you quote without a clear basis to discuss them.",
    action: "Agree a written list of pages or designs and the features each must have before quoting.",
    evidence: quotesFrom(deliver),
    findings: deliver,
  });

  const openEnded = hitsFor(["everything", "complete", "etc"]);
  if (openEnded.length) {
    add({
      id: "open_ended",
      title: "Open-ended wording invites extra work",
      severity: "high",
      why: "Phrases like “all features” or “etc.” describe a scope with no edge.",
      impact: "Anything can later be argued to be included, which turns a fixed quote into unpaid work.",
      action: "Replace each open-ended phrase with a specific list, and add an Exclusions section to the brief.",
      evidence: openEnded,
      findings: [],
      questions: ["Could you list exactly which features you expect, so we agree what is included and what is not?"],
      cleared: false,
    });
  }

  const revisions = byKey(findings, ["revisions", "approval"]);
  add({
    id: "revisions",
    title: "Revision limits and approval are not agreed",
    severity: "medium",
    why: "The request does not say how many rounds of changes are included or who signs off.",
    impact: "Unlimited revisions are the most common source of effort that was never priced.",
    action: "State the number of revision rounds included and who gives final approval.",
    evidence: quotesFrom(revisions),
    findings: revisions,
  });

  const tech = byKey(findings, ["platform", "hosting"]);
  const mentions = [...text.matchAll(INTEGRATION_WORDS)].map((m) => ({ quote: m[0], start: m.index!, end: m.index! + m[0].length, findingId: null }));
  add({
    id: "integrations",
    title: mentions.length ? "Integrations are mentioned but not specified" : "Platform and integrations are not agreed",
    severity: mentions.length ? "high" : "medium",
    why: mentions.length
      ? "The client mentions services that must be connected, but not which provider, account or setup."
      : "The platform, hosting and any connected services are not stated.",
    impact: "Each integration (payments, login, booking, shipping) adds setup, testing and sometimes third-party fees and accounts.",
    action: "Confirm the platform, each service to connect, and who owns the accounts.",
    evidence: [...quotesFrom(tech), ...mentions],
    findings: tech,
  });

  const content = byKey(findings, ["content_provider", "content_assets", "brand_assets"]);
  add({
    id: "content",
    title: "Content responsibility is undefined",
    severity: "medium",
    why: "It is not clear who writes the text and supplies the images, logo and other assets.",
    impact: "If you end up writing copy or sourcing images, that is extra work, and missing content delays launch.",
    action: "Agree who provides each type of content and by when.",
    evidence: quotesFrom(content),
    findings: content,
  });

  const timeline = byKey(findings, ["deadline"]);
  const rush = hitsFor(["asap", "soon"]);
  add({
    id: "timeline",
    title: rush.length ? "Rush timeline without a date" : "Timeline is not confirmed",
    severity: rush.length ? "high" : "medium",
    why: rush.length ? "The client asks for speed but gives no date." : "No delivery date or milestones are agreed.",
    impact: "A vague deadline makes it impossible to plan the work or to price urgency fairly.",
    action: "Agree a launch date, whether it is fixed, and the milestones before it.",
    evidence: [...quotesFrom(timeline), ...rush],
    findings: timeline,
  });

  const support = byKey(findings, ["handover"]);
  add({
    id: "support",
    title: "Support after delivery is unclear",
    severity: "low",
    why: "Nothing says who maintains or updates the work after launch, or for how long.",
    impact: "Ongoing fixes and updates often get expected for free unless they are agreed up front.",
    action: "Agree what support is included after delivery, for how long, and how extra work is handled.",
    evidence: quotesFrom(support),
    findings: support,
  });

  const order: Record<RiskSeverity, number> = { high: 0, medium: 1, low: 2 };
  return risks.sort((a, b) => Number(a.cleared) - Number(b.cleared) || order[a.severity] - order[b.severity]);
}
