"use client";
import { createLocalStore } from "./local-state";

/**
 * User-testing sessions run in this browser (see the User testing page).
 * Everything is entered by the person running the session; nothing is generated or estimated.
 */
export type TestSession = {
  id: string;
  tester: string;
  work: string;
  consentToQuote: boolean;
  startedAt: string;
  endedAt: string | null;
  seconds: number | null;
  finished: boolean;
  neededHelp: boolean;
  rating: number | null;
  stuck: string;
  confusing: string;
  missing: string;
  quote: string;
  notes: string;
};

type TestingState = { sessions: TestSession[]; activeId: string | null };
export const testingStore = createLocalStore<TestingState>("briefready.testing.v1", { sessions: [], activeId: null });

const uid = () => Math.random().toString(36).slice(2, 12);

export function startSession(input: { tester: string; work: string; consentToQuote: boolean }): string {
  const id = uid();
  testingStore.set((s) => ({
    activeId: id,
    sessions: [{ id, ...input, startedAt: new Date().toISOString(), endedAt: null, seconds: null, finished: false, neededHelp: false, rating: null, stuck: "", confusing: "", missing: "", quote: "", notes: "" }, ...s.sessions],
  }));
  return id;
}

/** Stops the clock. The feedback is filled in afterwards with saveFeedback. */
export function endSession(id: string) {
  testingStore.set((s) => ({
    activeId: s.activeId === id ? null : s.activeId,
    sessions: s.sessions.map((x) => (x.id === id && !x.endedAt ? { ...x, endedAt: new Date().toISOString(), seconds: Math.round((Date.now() - Date.parse(x.startedAt)) / 1000) } : x)),
  }));
}

export function saveFeedback(id: string, patch: Partial<Pick<TestSession, "finished" | "neededHelp" | "rating" | "stuck" | "confusing" | "missing" | "quote" | "notes">>) {
  testingStore.set((s) => ({ ...s, sessions: s.sessions.map((x) => (x.id === id ? { ...x, ...patch } : x)) }));
}

export function deleteSession(id: string) {
  testingStore.set((s) => ({ activeId: s.activeId === id ? null : s.activeId, sessions: s.sessions.filter((x) => x.id !== id) }));
}

export function summariseSessions(sessions: TestSession[]) {
  const done = sessions.filter((s) => s.endedAt);
  const rated = done.filter((s) => s.rating != null);
  const timed = done.filter((s) => s.finished && s.seconds != null);
  return {
    sessions: done.length,
    finished: done.filter((s) => s.finished).length,
    withoutHelp: done.filter((s) => s.finished && !s.neededHelp).length,
    avgRating: rated.length ? rated.reduce((a, s) => a + (s.rating ?? 0), 0) / rated.length : null,
    avgSeconds: timed.length ? timed.reduce((a, s) => a + (s.seconds ?? 0), 0) / timed.length : null,
    quotable: done.filter((s) => s.consentToQuote && s.quote.trim()).length,
  };
}

const csvCell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
export function sessionsCsv(sessions: TestSession[]): string {
  const head = ["tester", "freelance work", "may quote", "started", "seconds", "finished", "needed help", "rating", "where stuck", "what confused", "what is missing", "their words", "observer notes"];
  const rows = sessions.map((s) => [s.tester, s.work, s.consentToQuote ? "yes" : "no", s.startedAt, s.seconds, s.finished ? "yes" : "no", s.neededHelp ? "yes" : "no", s.rating, s.stuck, s.confusing, s.missing, s.consentToQuote ? s.quote : "(no consent)", s.notes]);
  return [head, ...rows].map((r) => r.map(csvCell).join(",")).join("\n");
}
