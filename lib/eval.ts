import { effectiveStatus } from "./scoring";
import { CHECKLIST_KEYS, type Analysis, type ChecklistKey, type ProjectType } from "./schemas";

/**
 * ACCURACY EVALUATION
 * -------------------
 * Compares BriefReady's analysis of labelled test requests with the team's labels.
 * Pure functions: the eval runner (tests/eval) produces results, the Accuracy page shows them.
 */
export type Label = "confirmed" | "unclear" | "missing";
export type EvalRequest = { id: string; projectType: ProjectType; language: string; text: string; labels: Partial<Record<ChecklistKey, Exclude<Label, "missing">>>; vague: string[] };
export type EvalDataset = { version: number; labelledBy: string; requests: EvalRequest[] };

/** What BriefReady decided for each checklist decision: the strongest status among findings tagged with that key. */
export function predicted(analysis: Analysis): Record<ChecklistKey, Label> {
  const out = Object.fromEntries(CHECKLIST_KEYS.map((k) => [k, "missing"])) as Record<ChecklistKey, Label>;
  const rank: Record<Label, number> = { missing: 0, unclear: 1, confirmed: 2 };
  for (const f of analysis.findings) {
    if (!f.checklistKey) continue;
    const st = effectiveStatus(f);
    if (st !== "confirmed" && st !== "unclear" && st !== "missing") continue; // suggestions are not scope
    if (rank[st] > rank[out[f.checklistKey]]) out[f.checklistKey] = st;
  }
  return out;
}

export type RequestResult = {
  id: string;
  language: string;
  ok: boolean;
  error?: string;
  /** checklist decisions where BriefReady and the label disagree */
  mismatches: Array<{ key: ChecklistKey; expected: Label; got: Label }>;
  vagueFound: string[];
  vagueMissed: string[];
  quotes: { proposed: number; verified: number; rejected: number; shownNotInRequest: number };
};

const norm = (s: string) => s.toLowerCase().replace(/[“”"'.,!?]/g, "").replace(/\s+/g, " ").trim();

export function scoreRequest(req: EvalRequest, analysis: Analysis): RequestResult {
  const got = predicted(analysis);
  const mismatches: RequestResult["mismatches"] = [];
  for (const k of CHECKLIST_KEYS) {
    const expected: Label = req.labels[k] ?? "missing";
    if (got[k] !== expected) mismatches.push({ key: k, expected, got: got[k] });
  }
  // a labelled vague phrase counts as caught if a vague flag or an unclear finding's quote covers it
  const caught = [
    ...analysis.vagueFlags.map((v) => norm(v.phrase)),
    ...analysis.findings.filter((f) => effectiveStatus(f) === "unclear").flatMap((f) => f.evidence.map((e) => norm(e.quote))),
  ];
  const vagueFound: string[] = [];
  const vagueMissed: string[] = [];
  for (const v of req.vague) (caught.some((c) => c.includes(norm(v)) || (c.length > 2 && norm(v).includes(c))) ? vagueFound : vagueMissed).push(v);
  // every quote shown to the user must be an exact slice of the request
  const shownNotInRequest = analysis.findings.flatMap((f) => f.evidence).filter((e) => e.source === "request" && !req.text.includes(e.quote)).length;
  return { id: req.id, language: req.language, ok: true, mismatches, vagueFound, vagueMissed, quotes: { ...analysis.guard, shownNotInRequest } };
}

export type EvalSummary = {
  engine: "ai" | "rules";
  model: string;
  runAt: string;
  datasetVersion: number;
  labelledBy: string;
  requests: number;
  failed: number;
  /** exact agreement on Confirmed / Unclear / Missing for every checklist decision */
  agreement: { correct: number; total: number };
  /** the decision that matters most: does this need a question to the client (unclear or missing) or not (confirmed)? */
  needsQuestion: { correct: number; total: number; caught: number; shouldAsk: number; falseAlarms: number };
  perStatus: Record<Label, { precision: number | null; recall: number | null; labelled: number }>;
  vague: { found: number; total: number };
  quotes: { proposed: number; verified: number; rejected: number; shownNotInRequest: number };
  /** decision agreement on Hinglish requests, and vague phrases caught in them (optional in older result files) */
  hinglish: { correct: number; total: number; vagueFound?: number; vagueTotal?: number; requests?: number };
  results: RequestResult[];
};

export function summarise(dataset: EvalDataset, results: RequestResult[], engine: "ai" | "rules", model: string): EvalSummary {
  const ok = results.filter((r) => r.ok);
  const byId = new Map(dataset.requests.map((r) => [r.id, r]));
  let correct = 0, total = 0, nqCorrect = 0, caught = 0, shouldAsk = 0, falseAlarms = 0, hiC = 0, hiT = 0;
  const tp: Record<Label, number> = { confirmed: 0, unclear: 0, missing: 0 };
  const predCount: Record<Label, number> = { confirmed: 0, unclear: 0, missing: 0 };
  const labelCount: Record<Label, number> = { confirmed: 0, unclear: 0, missing: 0 };
  for (const r of ok) {
    const req = byId.get(r.id)!;
    const miss = new Map(r.mismatches.map((m) => [m.key, m.got]));
    for (const k of CHECKLIST_KEYS) {
      const exp: Label = req.labels[k] ?? "missing";
      const got: Label = miss.get(k) ?? exp;
      total++;
      labelCount[exp]++;
      predCount[got]++;
      if (got === exp) { correct++; tp[exp]++; }
      const ask = exp !== "confirmed", asked = got !== "confirmed";
      if (ask === asked) nqCorrect++;
      if (ask) { shouldAsk++; if (asked) caught++; }
      if (!ask && asked) falseAlarms++;
      if (req.language === "hinglish") { hiT++; if (got === exp) hiC++; }
    }
  }
  const ratio = (a: number, b: number) => (b ? a / b : null);
  const sum = (f: (r: RequestResult) => number) => ok.reduce((s, r) => s + f(r), 0);
  return {
    engine,
    model,
    runAt: new Date().toISOString(),
    datasetVersion: dataset.version,
    labelledBy: dataset.labelledBy,
    requests: results.length,
    failed: results.length - ok.length,
    agreement: { correct, total },
    needsQuestion: { correct: nqCorrect, total, caught, shouldAsk, falseAlarms },
    perStatus: Object.fromEntries((["confirmed", "unclear", "missing"] as Label[]).map((l) => [l, { precision: ratio(tp[l], predCount[l]), recall: ratio(tp[l], labelCount[l]), labelled: labelCount[l] }])) as EvalSummary["perStatus"],
    vague: { found: sum((r) => r.vagueFound.length), total: sum((r) => r.vagueFound.length + r.vagueMissed.length) },
    quotes: { proposed: sum((r) => r.quotes.proposed), verified: sum((r) => r.quotes.verified), rejected: sum((r) => r.quotes.rejected), shownNotInRequest: sum((r) => r.quotes.shownNotInRequest) },
    hinglish: {
      correct: hiC,
      total: hiT,
      requests: ok.filter((r) => byId.get(r.id)?.language === "hinglish").length,
      vagueFound: sum((r) => (byId.get(r.id)?.language === "hinglish" ? r.vagueFound.length : 0)),
      vagueTotal: sum((r) => (byId.get(r.id)?.language === "hinglish" ? r.vagueFound.length + r.vagueMissed.length : 0)),
    },
    results,
  };
}
