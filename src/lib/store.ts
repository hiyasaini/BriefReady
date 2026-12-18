"use client";

import { useSyncExternalStore } from "react";
import { generateBriefDoc } from "./brief";
import { evidenceStillValid } from "./quote-guard";
import { generateQuestions } from "./questions";
import type { Analysis, ClientAnswer, Evidence, Finding, HistoryEntry, Project, ProjectType, Question, VagueFlag, DriftCheck } from "./schemas";
import { uid } from "./uid";

/**
 * PROJECT STORE
 * -------------
 * Local development (localhost, no accounts): projects are saved in this browser's localStorage only.
 * With accounts on: the same store is scoped to the signed-in user (its own local cache key)
 * and mirrored to the cloud database by lib/cloud/sync.ts. The local cache means a refresh
 * or a dropped connection never silently loses work.
 */

const KEY = "briefready.projects.v1";
let scope: string | null = null;
const keyFor = () => (scope ? `${KEY}.u.${scope}` : KEY);
type State = { ready: boolean; projects: Project[]; error: string | null };

let state: State = { ready: false, projects: [], error: null };
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

function load() {
  if (typeof window === "undefined" || state.ready) return;
  try {
    const raw = window.localStorage.getItem(keyFor());
    const projects: Project[] = raw ? JSON.parse(raw) : [];
    // Integrity check: evidence that no longer matches its source is marked unverified.
    for (const p of projects) {
      p.decisions ??= [];
      for (const f of p.analysis?.findings ?? []) {
        const bad = f.evidence.filter((e) => !evidenceValid(p, e));
        if (bad.length) {
          f.evidence = f.evidence.filter((e) => evidenceValid(p, e));
          if (!f.evidence.length && (f.status === "confirmed" || f.status === "unclear")) f.verification = "unverified";
        }
      }
    }
    state = { ready: true, projects, error: null };
  } catch {
    state = { ready: true, projects: [], error: "Saved data could not be read in this browser." };
  }
}

function evidenceValid(p: Project, e: Evidence): boolean {
  if (e.source === "request") return evidenceStillValid(p.request.original, e);
  const a = p.answers.find((x) => x.id === e.answerId);
  return a ? evidenceStillValid(a.text, e) : false;
}

function persist() {
  try {
    window.localStorage.setItem(keyFor(), JSON.stringify(state.projects));
    state = { ...state, error: null };
  } catch {
    state = { ...state, error: "Changes could not be saved: this browser's storage is full or blocked." };
  }
}

function setProjects(projects: Project[]) {
  state = { ...state, projects };
  persist();
  emit();
}

/** Switch the store to a user's own projects (null = local demo projects). */
export function setStorageScope(userId: string | null) {
  if (typeof window === "undefined" || (scope === userId && state.ready)) return;
  scope = userId;
  state = { ready: false, projects: [], error: null };
  load();
  emit();
}

export function getProjects(): Project[] {
  load();
  return state.projects;
}

/** Merge projects loaded from the cloud with the local cache: the newer copy of each project wins. */
export function mergeFromCloud(remote: Project[]) {
  load();
  const byId = new Map(state.projects.map((p) => [p.id, p]));
  for (const r of remote) {
    const l = byId.get(r.id);
    if (!l || r.updatedAt > l.updatedAt) byId.set(r.id, { ...r, decisions: r.decisions ?? [] });
  }
  setProjects([...byId.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
}

export function subscribeStore(l: () => void) {
  return subscribe(l);
}

function subscribe(l: () => void) {
  load();
  listeners.add(l);
  return () => listeners.delete(l);
}

const serverSnapshot: State = { ready: false, projects: [], error: null };

export function useStore(): State {
  return useSyncExternalStore(
    subscribe,
    () => {
      load();
      return state;
    },
    () => serverSnapshot,
  );
}

export function useProject(id: string | undefined): { ready: boolean; project: Project | undefined } {
  const s = useStore();
  return { ready: s.ready, project: s.projects.find((p) => p.id === id) };
}

/* ------------------------------------------------------------------ */
/*  Mutations                                                          */
/* ------------------------------------------------------------------ */

const now = () => new Date().toISOString();
const entry = (kind: HistoryEntry["kind"], message: string): HistoryEntry => ({ id: uid(), at: now(), kind, message });

function update(id: string, fn: (p: Project) => Project) {
  setProjects(state.projects.map((p) => (p.id === id ? { ...fn(structuredClone(p)), updatedAt: now() } : p)));
}

/** After any finding change: bump revision and refresh the brief unless the user has edited it. */
function afterFindingsChange(p: Project): Project {
  p.revision += 1;
  if (p.brief && !p.brief.editedByUser) {
    p.brief = { ...p.brief, doc: generateBriefDoc(p), generatedAt: now(), basedOnRevision: p.revision };
  }
  return p;
}

export function createProject(input: { name: string; projectType: ProjectType; request: string; maskEnabled: boolean; isSample: boolean }): Project {
  const p: Project = {
    id: uid(),
    name: input.name.trim() || "Untitled project",
    projectType: input.projectType,
    createdAt: now(),
    updatedAt: now(),
    isSample: input.isSample,
    request: { original: input.request, maskEnabled: input.maskEnabled },
    analysis: null,
    revision: 0,
    brief: null,
    questions: [],
    answers: [],
    decisions: [],
    history: [entry("project_created", "Project created")],
  };
  setProjects([p, ...state.projects]);
  return p;
}

export function setAnalysis(id: string, analysis: Analysis) {
  update(id, (p) => {
    p.analysis = analysis;
    p.questions = [];
    p.answers = [];
    p.revision += 1;
    p.history.push(
      entry(
        "analysis_run",
        `Analysis completed: ${analysis.findings.length} findings, ${analysis.guard.verified}/${analysis.guard.proposed} quotes verified${analysis.maskApplied ? `, ${analysis.maskedItems.length} ${analysis.maskedItems.length === 1 ? "item" : "items"} masked` : ""}`,
      ),
    );
    p.brief = { doc: generateBriefDoc(p), generatedAt: now(), savedAt: null, editedByUser: false, basedOnRevision: p.revision };
    p.history.push(entry("brief_generated", "Brief generated from the analysis"));
    return p;
  });
}

/** Copy a project, including its analysis, questions, answers and brief. The copy gets new ids. */
export function duplicateProject(id: string): Project | null {
  const src = state.projects.find((p) => p.id === id);
  if (!src) return null;
  const copy = JSON.parse(JSON.stringify(src)) as Project;
  copy.id = uid();
  copy.name = `${src.name} (copy)`.slice(0, 80);
  copy.createdAt = now();
  copy.updatedAt = now();
  copy.history = [...copy.history, entry("project_created", `Duplicated from “${src.name}”`)];
  setProjects([copy, ...state.projects]);
  return copy;
}

export function deleteProject(id: string) {
  setProjects(state.projects.filter((p) => p.id !== id));
}

export function renameProject(id: string, name: string) {
  update(id, (p) => {
    const next = name.trim().slice(0, 80);
    if (!next || next === p.name) return p;
    p.history.push(entry("project_renamed", `Project renamed from “${p.name}” to “${next}”`));
    p.name = next;
    return p;
  });
}

export function updateFinding(id: string, findingId: string, patch: Partial<Pick<Finding, "title" | "status" | "dimension" | "priority" | "explanation" | "clarificationQuestion">>) {
  update(id, (p) => {
    const f = p.analysis?.findings.find((x) => x.id === findingId);
    if (!f) return p;
    const before = f.status;
    Object.assign(f, patch, { userEdited: true });
    if (f.status === "missing" || f.status === "suggested") {
      f.evidence = [];
      f.verification = "not_applicable";
      f.isDeliverable = false;
    } else if (f.verification === "not_applicable") {
      f.verification = f.evidence.length ? "verified" : "unverified";
    }
    p.history.push(entry("finding_edited", `“${f.title}” edited${before !== f.status ? ` (${before} → ${f.status})` : ""}`));
    return afterFindingsChange(p);
  });
}

export function addFinding(id: string, f: Pick<Finding, "title" | "status" | "dimension" | "priority" | "explanation">) {
  update(id, (p) => {
    if (!p.analysis) return p;
    p.analysis.findings.push({
      ...f,
      id: uid(),
      checklistKey: null,
      isDeliverable: false,
      clarificationQuestion: null,
      evidence: [],
      verification: f.status === "missing" || f.status === "suggested" ? "not_applicable" : "unverified",
      origin: "user",
      userEdited: true,
    });
    p.history.push(entry("finding_edited", `“${f.title}” added manually`));
    return afterFindingsChange(p);
  });
}

/** Take a finding out of the scope (wrong or not applicable). It is kept so it can be restored. */
export function rejectFinding(id: string, findingId: string, reason: string | null) {
  update(id, (p) => {
    const a = p.analysis;
    const f = a?.findings.find((x) => x.id === findingId);
    if (!a || !f) return p;
    a.findings = a.findings.filter((x) => x.id !== findingId);
    (a.rejectedFindings ??= []).push({ ...f, rejectedAt: now(), rejectReason: reason?.trim() || null });
    p.history.push(entry("finding_edited", `Finding “${f.title}” rejected${reason?.trim() ? `: ${reason.trim()}` : ""}`));
    return afterFindingsChange(p);
  });
}

export function restoreFinding(id: string, findingId: string) {
  update(id, (p) => {
    const a = p.analysis;
    const r = a?.rejectedFindings?.find((x) => x.id === findingId);
    if (!a || !r) return p;
    const { rejectedAt: _at, rejectReason: _why, ...f } = r;
    void _at;
    void _why;
    a.rejectedFindings = a.rejectedFindings!.filter((x) => x.id !== findingId);
    a.findings.push(f);
    p.history.push(entry("finding_edited", `Finding “${f.title}” restored`));
    return afterFindingsChange(p);
  });
}

export function setVagueState(id: string, flagId: string, state_: VagueFlag["state"]) {
  update(id, (p) => {
    const fl = p.analysis?.vagueFlags.find((x) => x.id === flagId);
    if (!fl) return p;
    fl.state = state_;
    p.history.push(entry("vague_corrected", `“${fl.phrase}” ${state_ === "dismissed" ? "marked as not vague" : state_ === "resolved" ? "marked resolved (clarified with the client)" : "flagged as vague again"}`));
    return p;
  });
}

export function addGeneratedQuestions(id: string): number {
  let added = 0;
  update(id, (p) => {
    const qs = generateQuestions(p);
    added = qs.length;
    p.questions.push(...qs);
    if (qs.length) p.history.push(entry("question_added", `${qs.length} clarification ${qs.length === 1 ? "question" : "questions"} generated`));
    return afterFindingsChange(p);
  });
  return added;
}

export function addQuestion(id: string, q: Pick<Question, "text" | "dimension" | "priority" | "findingId">) {
  update(id, (p) => {
    p.questions.push({ ...q, id: uid(), status: "awaiting", createdAt: now(), origin: "manual" });
    p.history.push(entry("question_added", `Question added: “${q.text.slice(0, 60)}”`));
    return afterFindingsChange(p);
  });
}

export function editQuestion(id: string, qid: string, patch: Partial<Pick<Question, "text" | "priority" | "dimension" | "status">>) {
  update(id, (p) => {
    const q = p.questions.find((x) => x.id === qid);
    if (!q) return p;
    Object.assign(q, patch);
    p.history.push(entry(patch.status === "resolved" ? "question_resolved" : "question_edited", patch.status === "resolved" ? `Question resolved: “${q.text.slice(0, 60)}”` : `Question edited: “${q.text.slice(0, 60)}”`));
    return afterFindingsChange(p);
  });
}

export function deleteQuestion(id: string, qid: string) {
  update(id, (p) => {
    const q = p.questions.find((x) => x.id === qid);
    p.questions = p.questions.filter((x) => x.id !== qid);
    p.answers = p.answers.filter((a) => a.questionId !== qid);
    if (q) p.history.push(entry("question_deleted", `Question deleted: “${q.text.slice(0, 60)}”`));
    return afterFindingsChange(p);
  });
}

export function recordAnswer(id: string, qid: string, text: string): string {
  const aid = uid();
  update(id, (p) => {
    const q = p.questions.find((x) => x.id === qid);
    if (!q) return p;
    p.answers = p.answers.filter((a) => a.questionId !== qid || a.review.appliedAt); // replace an unapplied draft
    p.answers.push({
      id: aid,
      questionId: qid,
      text,
      createdAt: now(),
      review: { state: "pending", explanation: "", evidence: null, proposedStatus: null, resolvedValue: null, appliedAt: null },
    });
    q.status = "answered";
    p.history.push(entry("answer_recorded", `Client answer recorded for “${q.text.slice(0, 60)}”`));
    return p;
  });
  return aid;
}

export function setAnswerReview(id: string, aid: string, review: Partial<ClientAnswer["review"]>) {
  update(id, (p) => {
    const a = p.answers.find((x) => x.id === aid);
    if (a) a.review = { ...a.review, ...review };
    return p;
  });
}

/**
 * The human applies a reviewed answer: the related finding takes the chosen
 * status and gains the client's words as new evidence (source: "answer").
 */
export function applyAnswer(id: string, aid: string, opts: { status: "confirmed" | "unclear"; resolvedValue: string | null; resolveQuestion: boolean }) {
  update(id, (p) => {
    const a = p.answers.find((x) => x.id === aid);
    if (!a) return p;
    const q = p.questions.find((x) => x.id === a.questionId);
    const f = q?.findingId ? p.analysis?.findings.find((x) => x.id === q.findingId) : undefined;
    const evidence: Evidence =
      a.review.evidence ?? { quote: a.text, start: 0, end: a.text.length, source: "answer", answerId: a.id, matchType: "exact", occurrences: 1 };
    evidence.answerId = a.id;
    const beforeStatus = f?.status;
    const beforeValue = f?.resolvedValue ?? null;
    if (f) {
      const before = f.status;
      f.status = opts.status;
      f.evidence = [...f.evidence.filter((e) => e.source === "request"), evidence];
      f.verification = "verified";
      f.resolvedValue = opts.resolvedValue;
      if (opts.status === "confirmed") f.isDeliverable = f.isDeliverable || false;
      p.history.push(entry("answer_applied", `“${f.title}” updated from client answer (${before} → ${opts.status})`));
    } else {
      p.history.push(entry("answer_applied", "Client answer applied"));
    }
    a.review.appliedAt = now();
    a.review.rejectedAt = null;
    (p.decisions ??= []).push({
      id: uid(),
      at: now(),
      answerId: a.id,
      questionId: a.questionId,
      findingId: f?.id ?? null,
      title: f?.title ?? q?.text ?? "Client answer",
      before: { status: f ? (beforeStatus ?? null) : null, value: beforeValue },
      proposed: { status: opts.status, value: opts.resolvedValue },
      outcome: "approved",
      note: null,
    });
    if (q && opts.resolveQuestion) {
      q.status = "resolved";
      p.history.push(entry("question_resolved", `Question resolved: “${q.text.slice(0, 60)}”`));
    }
    return afterFindingsChange(p);
  });
}

/** The freelancer rejects a proposed change: nothing in the scope changes, the reply stays on record. */
export function rejectAnswer(id: string, aid: string, note: string | null) {
  update(id, (p) => {
    const a = p.answers.find((x) => x.id === aid);
    if (!a || a.review.appliedAt) return p;
    const q = p.questions.find((x) => x.id === a.questionId);
    const f = q?.findingId ? p.analysis?.findings.find((x) => x.id === q.findingId) : undefined;
    a.review.rejectedAt = now();
    (p.decisions ??= []).push({
      id: uid(),
      at: now(),
      answerId: a.id,
      questionId: a.questionId,
      findingId: f?.id ?? null,
      title: f?.title ?? q?.text ?? "Client answer",
      before: { status: f?.status ?? null, value: f?.resolvedValue ?? null },
      proposed: { status: a.review.proposedStatus, value: a.review.resolvedValue },
      outcome: "rejected",
      note: note?.trim() || null,
    });
    if (q) q.status = "awaiting";
    p.history.push(entry("answer_rejected", `Proposed change rejected${f ? ` for “${f.title}”` : ""}; the scope is unchanged`));
    return p;
  });
}

export function markQuestionsSent(id: string, qids: string[]) {
  if (!qids.length) return;
  update(id, (p) => {
    const at = now();
    let n = 0;
    for (const q of p.questions) if (qids.includes(q.id) && !q.sentAt) { q.sentAt = at; n++; }
    if (n) p.history.push(entry("question_sent", `${n} ${n === 1 ? "question" : "questions"} marked as sent to the client`));
    return p;
  });
}

export function reopenQuestion(id: string, qid: string) {
  update(id, (p) => {
    const q = p.questions.find((x) => x.id === qid);
    if (!q || q.status !== "resolved") return p;
    q.status = p.answers.some((a) => a.questionId === qid && !a.review.appliedAt && !a.review.rejectedAt) ? "answered" : "awaiting";
    p.history.push(entry("question_reopened", `Question reopened: “${q.text.slice(0, 60)}”`));
    return p;
  });
}

/** Saves a Scope Drift check. It is a record only: the agreed scope is never changed by it. */
export function addDriftCheck(id: string, check: DriftCheck) {
  update(id, (p) => {
    p.driftChecks = [check, ...(p.driftChecks ?? [])].slice(0, 30);
    const n = check.items.filter((i) => i.kind === "new").length;
    const c = check.items.filter((i) => i.kind === "change").length;
    p.history.push(entry("drift_checked", `Scope Drift check${check.engine === "rules" ? " (rule-based)" : ""}: ${n} new, ${c} changed, ${check.items.length - n - c} other ${check.items.length - n - c === 1 ? "point" : "points"}`));
    return p;
  });
}

export function deleteDriftCheck(id: string, checkId: string) {
  update(id, (p) => {
    p.driftChecks = (p.driftChecks ?? []).filter((c) => c.id !== checkId);
    return p;
  });
}

export function saveBrief(id: string, doc: unknown) {
  update(id, (p) => {
    if (!p.brief) return p;
    p.brief = { ...p.brief, doc, savedAt: now(), editedByUser: true };
    p.history.push(entry("brief_saved", "Brief edited and saved"));
    return p;
  });
}

export function regenerateBrief(id: string) {
  update(id, (p) => {
    p.brief = { doc: generateBriefDoc(p), generatedAt: now(), savedAt: now(), editedByUser: false, basedOnRevision: p.revision };
    p.history.push(entry("brief_generated", "Brief regenerated from the latest findings and answers"));
    return p;
  });
}

/** For tests and the Settings screen. */
export function clearAllData() {
  setProjects([]);
}

export function exportProjectJson(p: Project): string {
  return JSON.stringify({ app: "BriefReady", version: 1, exportedAt: now(), project: p }, null, 2);
}

/* ------------------------------------------------------------------ */
/*  UI preferences: active project and sidebar state (this browser)    */
/* ------------------------------------------------------------------ */

const PREFS_KEY = "briefready.prefs.v1";
type Prefs = { activeProjectId: string | null; sidebarCollapsed: boolean };
let prefs: Prefs = { activeProjectId: null, sidebarCollapsed: false };
let prefsLoaded = false;
const prefListeners = new Set<() => void>();

function loadPrefs() {
  if (prefsLoaded || typeof window === "undefined") return;
  prefsLoaded = true;
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (raw) prefs = { ...prefs, ...JSON.parse(raw) };
  } catch {
    /* ignore */
  }
}

function setPrefs(patch: Partial<Prefs>) {
  prefs = { ...prefs, ...patch };
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    /* ignore */
  }
  prefListeners.forEach((l) => l());
}

const serverPrefs: Prefs = { activeProjectId: null, sidebarCollapsed: false };

export function usePrefs(): Prefs {
  return useSyncExternalStore(
    (l) => {
      loadPrefs();
      prefListeners.add(l);
      return () => prefListeners.delete(l);
    },
    () => {
      loadPrefs();
      return prefs;
    },
    () => serverPrefs,
  );
}

export function setActiveProject(id: string | null) {
  if (prefs.activeProjectId !== id) setPrefs({ activeProjectId: id });
}

export function setSidebarCollapsed(v: boolean) {
  setPrefs({ sidebarCollapsed: v });
}

/** The project the sidebar's feature links point at: the active one if it still exists, else the most recent. */
export function useActiveProject(): Project | undefined {
  const { projects } = useStore();
  const { activeProjectId } = usePrefs();
  return projects.find((p) => p.id === activeProjectId) ?? projects[0];
}
