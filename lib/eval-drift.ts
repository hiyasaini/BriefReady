import type { DriftCheck, DriftKind, DriftRequest, ProjectType } from "./schemas";

/**
 * SCOPE DRIFT BENCHMARK
 * A labelled set of follow-up client messages, each checked against an agreed scope. For every point the
 * message makes, the label gives its exact words, its kind (new / change / answers / in_scope / unclear)
 * and, where it affects one, the scope item it refers to. Scoring runs in code; nothing is estimated.
 */
export type DriftExpected = { quote: string; kind: DriftKind; scopeId?: string | null };
export type DriftCase = { id: string; projectType: ProjectType; language: string; scope: DriftRequest["scope"]; message: string; expected: DriftExpected[] };
export type DriftDataset = { version: number; labelledBy: string; guide: Record<string, string>; cases: DriftCase[] };

export const BEYOND: DriftKind[] = ["new", "change"];
export const KINDS: DriftKind[] = ["new", "change", "answers", "in_scope", "unclear"];

export type DriftCaseResult = {
  id: string;
  language: string;
  ok: boolean;
  error?: string;
  /** one row per labelled point: what the check said about it (null = not reported) */
  points: Array<{ quote: string; expected: DriftKind; got: DriftKind | null; scopeId: string | null; gotScopeId: string | null }>;
  /** reported points that match no labelled point */
  extra: Array<{ quote: string; kind: DriftKind }>;
  quotes: { proposed: number; verified: number; rejected: number; notInMessage: number };
};

export type DriftSummary = {
  engine: "ai" | "rules";
  model: string;
  runAt: string;
  datasetVersion: number;
  labelledBy: string;
  cases: number;
  failed: number;
  points: { labelled: number; found: number; kindCorrect: number };
  /** the question that matters most: is this extra work? (new or change) */
  beyond: { precision: number | null; recall: number | null; flagged: number; labelled: number; correct: number };
  perKind: Record<DriftKind, { precision: number | null; recall: number | null; labelled: number }>;
  links: { correct: number; total: number };
  extra: number;
  quotes: { proposed: number; verified: number; rejected: number; notInMessage: number };
  hinglish: { kindCorrect: number; labelled: number };
  results: DriftCaseResult[];
};

const overlap = (a: [number, number], b: [number, number]) => a[0] < b[1] && b[0] < a[1];

export function scoreDriftCase(c: DriftCase, check: DriftCheck): DriftCaseResult {
  const spans = c.expected.map((e) => {
    const i = c.message.indexOf(e.quote);
    return [i, i + e.quote.length] as [number, number];
  });
  const used = new Set<number>();
  const points: DriftCaseResult["points"] = c.expected.map((e, k) => {
    // prefer a reported point of the same kind when several overlap the labelled words
    const cands = check.items.map((it, j) => ({ it, j })).filter(({ it, j }) => !used.has(j) && overlap(spans[k], [it.evidence.start, it.evidence.end]));
    const best = cands.find(({ it }) => it.kind === e.kind) ?? cands[0];
    if (best) used.add(best.j);
    return { quote: e.quote, expected: e.kind, got: best?.it.kind ?? null, scopeId: e.scopeId ?? null, gotScopeId: best?.it.related?.id ?? null };
  });
  const extra = check.items.filter((_, j) => !used.has(j)).map((it) => ({ quote: it.evidence.quote, kind: it.kind }));
  const notInMessage = check.items.filter((it) => c.message.slice(it.evidence.start, it.evidence.end) !== it.evidence.quote && !c.message.includes(it.evidence.quote)).length;
  return { id: c.id, language: c.language, ok: true, points, extra, quotes: { ...check.guard, notInMessage } };
}

export function failedDriftCase(c: DriftCase, error: string): DriftCaseResult {
  return { id: c.id, language: c.language, ok: false, error, points: [], extra: [], quotes: { proposed: 0, verified: 0, rejected: 0, notInMessage: 0 } };
}

export function summariseDrift(dataset: DriftDataset, results: DriftCaseResult[], engine: "ai" | "rules", model: string): DriftSummary {
  const ok = results.filter((r) => r.ok);
  const pts = ok.flatMap((r) => r.points.map((p) => ({ ...p, language: r.language })));
  const extras = ok.flatMap((r) => r.extra);
  const ratio = (a: number, b: number) => (b ? a / b : null);
  const isB = (k: DriftKind | null) => k != null && BEYOND.includes(k);
  const bLabelled = pts.filter((p) => isB(p.expected)).length;
  const bCorrect = pts.filter((p) => isB(p.expected) && isB(p.got)).length;
  const bFlagged = pts.filter((p) => isB(p.got)).length + extras.filter((x) => isB(x.kind)).length;
  const perKind = Object.fromEntries(KINDS.map((k) => {
    const tp = pts.filter((p) => p.expected === k && p.got === k).length;
    const predicted = pts.filter((p) => p.got === k).length + extras.filter((x) => x.kind === k).length;
    const labelled = pts.filter((p) => p.expected === k).length;
    return [k, { precision: ratio(tp, predicted), recall: ratio(tp, labelled), labelled }];
  })) as DriftSummary["perKind"];
  const linked = pts.filter((p) => p.scopeId && p.got === p.expected);
  const sum = (f: (r: DriftCaseResult) => number) => ok.reduce((s, r) => s + f(r), 0);
  const hi = pts.filter((p) => p.language === "hinglish");
  return {
    engine,
    model,
    runAt: new Date().toISOString(),
    datasetVersion: dataset.version,
    labelledBy: dataset.labelledBy,
    cases: results.length,
    failed: results.length - ok.length,
    points: { labelled: pts.length, found: pts.filter((p) => p.got).length, kindCorrect: pts.filter((p) => p.got === p.expected).length },
    beyond: { precision: ratio(bCorrect, bFlagged), recall: ratio(bCorrect, bLabelled), flagged: bFlagged, labelled: bLabelled, correct: bCorrect },
    perKind,
    links: { correct: linked.filter((p) => p.gotScopeId === p.scopeId).length, total: linked.length },
    extra: extras.length,
    quotes: { proposed: sum((r) => r.quotes.proposed), verified: sum((r) => r.quotes.verified), rejected: sum((r) => r.quotes.rejected), notInMessage: sum((r) => r.quotes.notInMessage) },
    hinglish: { kindCorrect: hi.filter((p) => p.got === p.expected).length, labelled: hi.length },
    results,
  };
}

/** Labels must quote the message exactly and point at scope items that exist. */
export function validateDriftDataset(d: DriftDataset): string[] {
  const problems: string[] = [];
  const ids = new Set<string>();
  for (const c of d.cases) {
    if (ids.has(c.id)) problems.push(`${c.id}: duplicate id`);
    ids.add(c.id);
    const scopeIds = new Set(c.scope.map((s) => s.id));
    for (const e of c.expected) {
      if (!c.message.includes(e.quote)) problems.push(`${c.id}: “${e.quote}” is not in the message`);
      if (e.scopeId && !scopeIds.has(e.scopeId)) problems.push(`${c.id}: unknown scope id ${e.scopeId}`);
      if ((e.kind === "change" || e.kind === "answers" || e.kind === "in_scope") && !e.scopeId) problems.push(`${c.id}: “${e.quote}” (${e.kind}) needs a scope id`);
      const s = c.scope.find((x) => x.id === e.scopeId);
      if (s && (e.kind === "change" || e.kind === "in_scope") && s.status !== "confirmed") problems.push(`${c.id}: ${e.kind} must point at a confirmed item`);
      if (s && e.kind === "answers" && s.status === "confirmed") problems.push(`${c.id}: answers must point at an open item`);
    }
  }
  return problems;
}
