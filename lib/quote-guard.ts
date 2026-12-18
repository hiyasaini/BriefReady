import type { Evidence, EvidenceSource, MatchType } from "./schemas";

/**
 * QUOTE GUARD
 * -----------
 * The model may *propose* a quote. This module decides, independently of the
 * model, whether that quote really exists in the source text, and where.
 *
 * Matching is attempted in three increasingly tolerant passes. Each pass only
 * forgives differences that cannot change meaning:
 *   1. exact            — byte-for-byte substring.
 *   2. normalized       — differences in whitespace runs and typographic quote
 *                         characters (“ ” ‘ ’ vs " ') only. Case must match.
 *   3. case_insensitive — as (2) but ignoring letter case, and ONLY accepted
 *                         when the phrase appears exactly once, so it can never
 *                         silently attach to the wrong place.
 *
 * Offsets returned always point into the ORIGINAL source string, and the
 * `quote` returned is always the source's own text at those offsets — never
 * the model's wording.
 */

export interface GuardMatch {
  start: number;
  end: number;
  quote: string;
  matchType: MatchType;
  occurrences: number;
}

const QUOTE_CHARS: Record<string, string> = {
  "“": '"',
  "”": '"',
  "„": '"',
  "‘": "'",
  "’": "'",
  "‚": "'",
  "«": '"',
  "»": '"',
};

/** Strip wrapping quote marks / ellipses the model sometimes adds. */
export function cleanProposedQuote(raw: string): string {
  let q = raw.trim();
  q = q.replace(/^[\s"'“”‘’«»`]+|[\s"'“”‘’«»`]+$/g, "");
  q = q.replace(/^(\.\.\.|…)\s*|\s*(\.\.\.|…)$/g, "");
  return q.trim();
}

/**
 * Builds a normalized copy of `text` plus a map from each normalized index to
 * the original index, so a match in the normalized text can be mapped back.
 */
function normalizeWithMap(text: string, lower: boolean): { norm: string; map: number[] } {
  let norm = "";
  const map: number[] = [];
  let prevSpace = false;
  for (let i = 0; i < text.length; i++) {
    let ch = text[i];
    if (/\s/.test(ch)) {
      if (prevSpace) continue;
      ch = " ";
      prevSpace = true;
    } else {
      prevSpace = false;
      ch = QUOTE_CHARS[ch] ?? ch;
      if (lower) ch = ch.toLowerCase();
    }
    norm += ch;
    map.push(i);
  }
  return { norm, map };
}

function normalizeNeedle(text: string, lower: boolean): string {
  return normalizeWithMap(text, lower).norm.trim();
}

function allIndexes(hay: string, needle: string): number[] {
  const out: number[] = [];
  if (!needle) return out;
  let i = hay.indexOf(needle);
  while (i !== -1) {
    out.push(i);
    i = hay.indexOf(needle, i + 1);
  }
  return out;
}

/** Picks which occurrence to use when a phrase appears more than once. */
function pickOccurrence(starts: number[], taken: Array<[number, number]>, len: number): number {
  const free = starts.find((s) => !taken.some(([a, b]) => s < b && s + len > a));
  return free ?? starts[0];
}

/**
 * Verify a proposed quote against the source.
 * @param taken spans already claimed by other findings (used to spread duplicate phrases).
 */
export function verifyQuote(
  source: string,
  proposed: string | null | undefined,
  taken: Array<[number, number]> = [],
): GuardMatch | null {
  if (!proposed) return null;
  const quote = cleanProposedQuote(proposed);
  // Very short quotes ("a", "it") are too weak to count as evidence.
  if (quote.replace(/\s/g, "").length < 2) return null;

  // Pass 1: exact
  const exact = allIndexes(source, quote);
  if (exact.length > 0) {
    const s = pickOccurrence(exact, taken, quote.length);
    return { start: s, end: s + quote.length, quote: source.slice(s, s + quote.length), matchType: "exact", occurrences: exact.length };
  }

  // Pass 2 and 3: normalized (case-sensitive, then case-insensitive)
  for (const lower of [false, true]) {
    const { norm, map } = normalizeWithMap(source, lower);
    const needle = normalizeNeedle(quote, lower);
    if (needle.length < 2) continue;
    const hits = allIndexes(norm, needle);
    if (hits.length === 0) continue;
    if (lower && hits.length !== 1) return null; // ambiguous case-insensitive match: reject
    const ns = pickOccurrence(hits, [], needle.length);
    const start = map[ns];
    const end = map[ns + needle.length - 1] + 1;
    return {
      start,
      end,
      quote: source.slice(start, end),
      matchType: lower ? "case_insensitive" : "normalized",
      occurrences: hits.length,
    };
  }
  return null;
}

export function toEvidence(m: GuardMatch, source: EvidenceSource, answerId?: string): Evidence {
  return { quote: m.quote, start: m.start, end: m.end, source, answerId, matchType: m.matchType, occurrences: m.occurrences };
}

/** Re-checks stored evidence against its source (used when loading saved data). */
export function evidenceStillValid(source: string, e: Evidence): boolean {
  return source.slice(e.start, e.end) === e.quote;
}
