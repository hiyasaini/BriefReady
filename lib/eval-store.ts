"use client";
import baseDataset from "@/data/eval-requests.json";
import baseDrift from "@/data/eval-drift.json";
import type { DriftDataset, DriftSummary } from "./eval-drift";
import type { DriftKind } from "./schemas";
import type { EvalDataset, EvalRequest, EvalSummary, Label } from "./eval";
import { createLocalStore } from "./local-state";
import type { ChecklistKey } from "./schemas";

/**
 * The team's review of the test labels, and the latest benchmark run in this browser.
 * Edits are kept as overrides on top of src/data/eval-requests.json; "Export reviewed labels" writes the merged file,
 * which replaces src/data/eval-requests.json so the command-line runner uses the same labels.
 */
type EvalState = {
  overrides: Record<string, { labels: EvalRequest["labels"]; vague: string[] }>;
  checked: Record<string, boolean>;
  reviewers: string;
  lastRun: EvalSummary | null;
  /** Scope Drift labels: kind per labelled point, keyed "caseId#index" */
  driftOverrides?: Record<string, { kind: DriftKind; scopeId: string | null }>;
  driftChecked?: Record<string, boolean>;
  lastDriftRun?: DriftSummary | null;
};

export const evalStore = createLocalStore<EvalState>("briefready.eval.v1", { overrides: {}, checked: {}, reviewers: "", lastRun: null });
export const BASE = baseDataset as EvalDataset;
export const BASE_DRIFT = baseDrift as DriftDataset;

export function mergedDrift(s: EvalState): DriftDataset {
  const o = s.driftOverrides ?? {};
  const cases = BASE_DRIFT.cases.map((c) => ({ ...c, expected: c.expected.map((e, i) => (o[`${c.id}#${i}`] ? { ...e, ...o[`${c.id}#${i}`] } : e)) }));
  const checked = BASE_DRIFT.cases.filter((c) => s.driftChecked?.[c.id]).length;
  const labelledBy = s.reviewers.trim()
    ? checked === BASE_DRIFT.cases.length
      ? `Reviewed by ${s.reviewers.trim()} (all ${checked} follow-up messages checked)`
      : `DRAFT: ${checked}/${BASE_DRIFT.cases.length} follow-up messages checked by ${s.reviewers.trim()}`
    : BASE_DRIFT.labelledBy;
  return { ...BASE_DRIFT, labelledBy, cases };
}

export function setDriftLabel(caseId: string, index: number, kind: DriftKind, scopeId: string | null) {
  evalStore.set((s) => {
    const o = { ...(s.driftOverrides ?? {}) };
    const base = BASE_DRIFT.cases.find((c) => c.id === caseId)?.expected[index];
    const sid = kind === "new" || kind === "unclear" ? null : scopeId;
    if (base && base.kind === kind && (base.scopeId ?? null) === sid) delete o[`${caseId}#${index}`];
    else o[`${caseId}#${index}`] = { kind, scopeId: sid };
    return { ...s, driftOverrides: o };
  });
}

export function setDriftChecked(caseId: string, v: boolean) {
  evalStore.set((s) => ({ ...s, driftChecked: { ...(s.driftChecked ?? {}), [caseId]: v } }));
}

export function saveDriftRun(run: DriftSummary) {
  evalStore.set((s) => ({ ...s, lastDriftRun: run }));
}

export function mergedDataset(s: EvalState): EvalDataset {
  const requests = BASE.requests.map((r) => (s.overrides[r.id] ? { ...r, ...s.overrides[r.id] } : r));
  const checked = BASE.requests.filter((r) => s.checked[r.id]).length;
  const labelledBy = s.reviewers.trim()
    ? checked === BASE.requests.length
      ? `Reviewed by ${s.reviewers.trim()} (all ${checked} requests checked)`
      : `DRAFT: ${checked}/${BASE.requests.length} requests checked by ${s.reviewers.trim()}`
    : BASE.labelledBy;
  return { ...BASE, labelledBy, requests };
}

export function setLabel(id: string, key: ChecklistKey, value: Label) {
  evalStore.set((s) => {
    const r = BASE.requests.find((x) => x.id === id)!;
    const cur = s.overrides[id] ?? { labels: { ...r.labels }, vague: [...r.vague] };
    const labels = { ...cur.labels };
    if (value === "missing") delete labels[key];
    else labels[key] = value;
    return { ...s, overrides: { ...s.overrides, [id]: { ...cur, labels } } };
  });
}

export function setVague(id: string, vague: string[]) {
  evalStore.set((s) => {
    const r = BASE.requests.find((x) => x.id === id)!;
    const cur = s.overrides[id] ?? { labels: { ...r.labels }, vague: [...r.vague] };
    return { ...s, overrides: { ...s.overrides, [id]: { ...cur, vague } } };
  });
}

export function setChecked(id: string, v: boolean) {
  evalStore.set((s) => ({ ...s, checked: { ...s.checked, [id]: v } }));
}

export function setReviewers(v: string) {
  evalStore.set((s) => ({ ...s, reviewers: v }));
}

export function resetRequest(id: string) {
  evalStore.set((s) => {
    const o = { ...s.overrides };
    delete o[id];
    return { ...s, overrides: o };
  });
}

export function saveRun(run: EvalSummary) {
  evalStore.set((s) => ({ ...s, lastRun: run }));
}
