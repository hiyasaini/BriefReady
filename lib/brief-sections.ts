/**
 * Section-level operations on a brief (Tiptap JSON). A section = a level-2 heading and
 * everything up to the next level-2 heading. Used to regenerate, add or remove one section
 * without touching the user's edits elsewhere.
 */
type Node = { type?: string; attrs?: Record<string, unknown>; text?: string; content?: Node[] };

export interface BriefSection {
  title: string;
  key: string;
  start: number; // index of the heading in doc.content
  end: number; // exclusive
}

const textOf = (n: Node): string => (n.text ?? "") + (n.content ?? []).map(textOf).join("");

/** "4. Design Direction" → "design direction" so renumbered sections still match. */
export const sectionKey = (title: string) => title.replace(/^\s*\d+\.\s*/, "").trim().toLowerCase();

export function listSections(doc: unknown): BriefSection[] {
  const content = ((doc as Node)?.content ?? []) as Node[];
  const out: BriefSection[] = [];
  content.forEach((n, i) => {
    if (n.type === "heading" && (n.attrs?.level ?? 2) === 2) {
      const title = textOf(n).trim();
      out.push({ title, key: sectionKey(title), start: i, end: content.length });
      if (out.length > 1) out[out.length - 2].end = i;
    }
  });
  return out;
}

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

/** Replace one section's body with the same section from a freshly generated doc. Returns null if the fresh doc has no such section. */
export function regenerateSection(current: unknown, fresh: unknown, key: string): unknown | null {
  const cur = clone(current as Node);
  const curSec = listSections(cur).find((s) => s.key === key);
  const freshSec = listSections(fresh).find((s) => s.key === key);
  if (!curSec || !freshSec) return null;
  const freshBody = clone(((fresh as Node).content ?? []).slice(freshSec.start + 1, freshSec.end));
  cur.content!.splice(curSec.start + 1, curSec.end - curSec.start - 1, ...freshBody);
  return cur;
}

export function removeSection(current: unknown, key: string): unknown {
  const cur = clone(current as Node);
  const sec = listSections(cur).find((s) => s.key === key);
  if (!sec) return cur;
  cur.content!.splice(sec.start, sec.end - sec.start);
  return cur;
}

/** Add a new empty section, before the Approval section when there is one. */
export function addSection(current: unknown, title: string): unknown {
  const cur = clone(current as Node);
  cur.content ??= [];
  const approval = listSections(cur).find((s) => s.key === "approval");
  const nodes: Node[] = [
    { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: title.trim() || "New section" }] },
    { type: "paragraph", content: [{ type: "text", text: "Write this section…" }] },
  ];
  cur.content.splice(approval ? approval.start : cur.content.length, 0, ...nodes);
  return cur;
}
