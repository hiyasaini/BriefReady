import type { MaskedItem } from "./schemas";

/**
 * PRIVACY MASK
 * ------------
 * Replaces email addresses and phone numbers with placeholder tokens such as
 * [EMAIL_1] before text is sent to the AI. The original text is never changed;
 * we keep a segment map so offsets found in the masked text can be mapped back
 * to the original for highlighting.
 */

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
// Candidate phone runs; we then require 10–15 digits so years, prices and counts are not masked.
const PHONE_RE = /(?:\+\d{1,3}[\s.-]?)?(?:\(\d{2,5}\)[\s.-]?)?\d[\d\s.-]{7,}\d/g;

interface Segment {
  mStart: number;
  mEnd: number;
  oStart: number;
  oEnd: number;
  token: boolean;
}

export interface MaskResult {
  masked: string;
  items: MaskedItem[];
  segments: Segment[];
}

export function detectSensitive(text: string): Array<{ kind: "email" | "phone"; start: number; end: number }> {
  const found: Array<{ kind: "email" | "phone"; start: number; end: number }> = [];
  for (const m of text.matchAll(EMAIL_RE)) {
    found.push({ kind: "email", start: m.index!, end: m.index! + m[0].length });
  }
  for (const m of text.matchAll(PHONE_RE)) {
    const digits = m[0].replace(/\D/g, "").length;
    if (digits < 10 || digits > 15) continue;
    const start = m.index!;
    const end = start + m[0].length;
    if (found.some((f) => start < f.end && end > f.start)) continue; // inside an email
    found.push({ kind: "phone", start, end });
  }
  return found.sort((a, b) => a.start - b.start);
}

export function maskText(text: string, enabled = true): MaskResult {
  if (!enabled) {
    return { masked: text, items: [], segments: [{ mStart: 0, mEnd: text.length, oStart: 0, oEnd: text.length, token: false }] };
  }
  const hits = detectSensitive(text);
  const counters = { email: 0, phone: 0 };
  const items: MaskedItem[] = [];
  const segments: Segment[] = [];
  let masked = "";
  let cursor = 0;
  for (const h of hits) {
    if (h.start > cursor) {
      const chunk = text.slice(cursor, h.start);
      segments.push({ mStart: masked.length, mEnd: masked.length + chunk.length, oStart: cursor, oEnd: h.start, token: false });
      masked += chunk;
    }
    counters[h.kind] += 1;
    const token = `[${h.kind.toUpperCase()}_${counters[h.kind]}]`;
    segments.push({ mStart: masked.length, mEnd: masked.length + token.length, oStart: h.start, oEnd: h.end, token: true });
    masked += token;
    items.push({ kind: h.kind, token, start: h.start, end: h.end });
    cursor = h.end;
  }
  if (cursor < text.length) {
    const chunk = text.slice(cursor);
    segments.push({ mStart: masked.length, mEnd: masked.length + chunk.length, oStart: cursor, oEnd: text.length, token: false });
    masked += chunk;
  }
  return { masked, items, segments };
}

/** Map a [start, end) span in the masked text back to the original text. */
export function mapSpanToOriginal(segments: Segment[], start: number, end: number): { start: number; end: number } {
  const mapPoint = (pos: number, isEnd: boolean): number => {
    for (const s of segments) {
      const inside = isEnd ? pos > s.mStart && pos <= s.mEnd : pos >= s.mStart && pos < s.mEnd;
      if (!inside) continue;
      if (s.token) return isEnd ? s.oEnd : s.oStart;
      return s.oStart + (pos - s.mStart);
    }
    return isEnd ? (segments.at(-1)?.oEnd ?? pos) : pos;
  };
  return { start: mapPoint(start, false), end: mapPoint(end, true) };
}

/** Shows a value with most characters hidden, for the "what was masked" list. */
export function redactForDisplay(value: string, kind: "email" | "phone"): string {
  if (kind === "email") {
    const [user, domain] = value.split("@");
    return `${user.slice(0, 1)}${"•".repeat(Math.max(2, user.length - 1))}@${domain}`;
  }
  const digits = value.replace(/\D/g, "");
  return `${"•".repeat(Math.max(4, digits.length - 3))}${digits.slice(-3)}`;
}

/* ------------------------------------------------------------------ */
/*  Share-safe redaction (before sharing or exporting)                 */
/* ------------------------------------------------------------------ */

export type ShareKind = "email" | "phone" | "address" | "id_number" | "custom";

export interface ShareItem {
  kind: ShareKind;
  start: number;
  end: number;
  text: string;
}

export const SHARE_KIND_LABEL: Record<ShareKind, string> = {
  email: "Email",
  phone: "Phone",
  address: "Possible address",
  id_number: "ID number",
  custom: "Your term",
};

// Heuristics, not guarantees: shown to the user as "possible" and always reviewable.
const ADDRESS_RE = /\b\d{1,5}[A-Za-z]?,?\s+(?:[A-Z][\w'.-]*\s+){0,4}(?:Road|Rd\.?|Street|St\.?|Lane|Ln\.?|Avenue|Ave\.?|Nagar|Marg|Sector|Colony|Block|Phase|Enclave|Layout)\b[^\n.;]{0,60}/g;
const PIN_RE = /\b(?:PIN|Pin|Pincode|pincode|postcode|ZIP|zip)?:?\s?\d{6}\b/g;
const ID_RES: RegExp[] = [
  /\b[A-Z]{5}\d{4}[A-Z]\b/g, // PAN
  /\b\d{4}\s\d{4}\s\d{4}\b/g, // Aadhaar-style 12 digits in groups
  /\b\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]\b/g, // GSTIN
];

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Everything that might be private in `text`: emails and phones (as the mask), plus possible addresses, ID numbers and the user's own terms. */
export function detectForSharing(text: string, customTerms: string[] = []): ShareItem[] {
  const out: ShareItem[] = detectSensitive(text).map((d) => ({ ...d, text: text.slice(d.start, d.end) }));
  const push = (kind: ShareKind, start: number, end: number) => {
    if (out.some((o) => start < o.end && end > o.start)) return;
    out.push({ kind, start, end, text: text.slice(start, end) });
  };
  for (const re of ID_RES) for (const m of text.matchAll(re)) push("id_number", m.index!, m.index! + m[0].length);
  for (const m of text.matchAll(ADDRESS_RE)) push("address", m.index!, m.index! + m[0].trimEnd().length);
  for (const m of text.matchAll(PIN_RE)) {
    const digits = m[0].replace(/\D/g, "");
    if (digits.length === 6) push("address", m.index! + m[0].indexOf(digits), m.index! + m[0].indexOf(digits) + 6);
  }
  for (const term of customTerms.map((t) => t.trim()).filter((t) => t.length >= 2)) {
    for (const m of text.matchAll(new RegExp(escapeRe(term), "gi"))) push("custom", m.index!, m.index! + m[0].length);
  }
  return out.sort((a, b) => a.start - b.start);
}

/** Replace the selected items with [REDACTED] labels. The input string itself is never modified. */
export function redactForSharing(text: string, items: ShareItem[]): string {
  let out = "";
  let cursor = 0;
  for (const it of [...items].sort((a, b) => a.start - b.start)) {
    if (it.start < cursor) continue;
    out += text.slice(cursor, it.start) + `[REDACTED ${SHARE_KIND_LABEL[it.kind].replace("Possible ", "").toUpperCase()}]`;
    cursor = it.end;
  }
  return out + text.slice(cursor);
}
