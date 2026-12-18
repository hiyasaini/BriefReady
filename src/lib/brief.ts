import { DIMENSION_META } from "./checklist";
import { effectiveStatus } from "./scoring";
import type { Dimension, Finding, Project } from "./schemas";

/**
 * BRIEF GENERATION
 * ----------------
 * Builds a Tiptap (ProseMirror) JSON document from the current findings.
 * Rules:
 *  - Only Confirmed findings with verified evidence are written as agreed scope.
 *  - Unclear findings (and unverified "confirmed" ones) are marked "To be confirmed".
 *  - Missing findings are listed as "Unresolved".
 *  - AI suggestions live in their own section, labelled as not agreed scope.
 */

type Mark = { type: "bold" } | { type: "italic" } | { type: "highlight" };
type TextNode = { type: "text"; text: string; marks?: Mark[] };
type Node = { type: string; attrs?: Record<string, unknown>; content?: Array<Node | TextNode> };

const t = (text: string, ...marks: Mark[]): TextNode => (marks.length ? { type: "text", text, marks } : { type: "text", text });
const p = (...content: TextNode[]): Node => ({ type: "paragraph", content: content.filter((c) => c.text.length > 0) });
const h = (level: number, text: string): Node => ({ type: "heading", attrs: { level }, content: [t(text)] });
const li = (...content: TextNode[]): Node => ({ type: "listItem", content: [p(...content)] });
const ul = (items: Node[]): Node => ({ type: "bulletList", content: items });
const task = (text: string): Node => ({ type: "taskItem", attrs: { checked: false }, content: [p(t(text))] });
const tasks = (items: Node[]): Node => ({ type: "taskList", content: items });
const B = { type: "bold" } as const;
const I = { type: "italic" } as const;

function sourceNote(f: Finding): TextNode[] {
  const ev = f.evidence[f.evidence.length - 1];
  if (!ev) return [];
  if (ev.source === "answer") return [t(" — confirmed in client reply", I)];
  return [t(` — “${ev.quote}”`, I)];
}

function line(f: Finding): Node {
  const s = effectiveStatus(f);
  const value = f.resolvedValue ? `: ${f.resolvedValue}` : "";
  if (s === "confirmed") return li(t(`${f.title}${value}`), ...sourceNote(f));
  if (s === "unclear") return li(t("To be confirmed: ", B), t(`${f.title}${value}`), ...sourceNote(f));
  return li(t("Unresolved: ", B), t(f.title), t(" — not specified in the request", I));
}

function dimensionSection(heading: string, dim: Dimension, findings: Finding[], exclude: Set<string>): Node[] {
  const items = findings.filter((f) => f.dimension === dim && f.status !== "suggested" && !exclude.has(f.id));
  const order = { confirmed: 0, unclear: 1, missing: 2, suggested: 3 } as const;
  items.sort((a, b) => order[effectiveStatus(a)] - order[effectiveStatus(b)]);
  return [h(2, heading), items.length ? ul(items.map(line)) : p(t(`Nothing about ${DIMENSION_META[dim].label.toLowerCase()} has been discussed yet.`, I))];
}

export function generateBriefDoc(project: Project): Node {
  const a = project.analysis;
  const findings = a?.findings ?? [];
  const deliverables = findings.filter((f) => f.isDeliverable && effectiveStatus(f) === "confirmed");
  const deliverableIds = new Set(deliverables.map((f) => f.id));
  const suggestions = findings.filter((f) => f.status === "suggested");
  const openQuestions = project.questions.filter((q) => q.status !== "resolved");
  const unresolvedFindings = findings.filter((f) => {
    const s = effectiveStatus(f);
    return (s === "unclear" || s === "missing") && f.status !== "suggested";
  });

  const content: Node[] = [
    h(1, `${project.name} — Project Brief`),
    p(t("Status: ", B), t(unresolvedFindings.length ? `Draft. ${unresolvedFindings.length} ${unresolvedFindings.length === 1 ? "item" : "items"} still need the client's confirmation.` : "All tracked items are confirmed.")),

    h(2, "1. Project Overview"),
    p(t(a?.summary ?? "No analysis yet.")),
    p(t("Source: ", B), t("the original client request, kept unchanged in BriefReady's Evidence Lens.", I)),

    h(2, "2. Confirmed Deliverables"),
    deliverables.length
      ? ul(deliverables.map((f) => li(t(`${f.title}${f.resolvedValue ? `: ${f.resolvedValue}` : ""}`, B), ...sourceNote(f))))
      : p(t("No deliverables are confirmed yet.", I)),

    ...dimensionSection("3. Functional Requirements", "functionality", findings, deliverableIds),
    ...dimensionSection("4. Design Direction", "design", findings, deliverableIds),
    ...dimensionSection("5. Timeline", "timeline", findings, deliverableIds),
    ...dimensionSection("6. Content Requirements", "content", findings, deliverableIds),
    ...dimensionSection("7. Responsibilities", "responsibilities", findings, deliverableIds),
    ...dimensionSection("8. Technical Requirements", "technical", findings, deliverableIds),

    h(2, "9. Assumptions"),
    p(t("Nothing is assumed in this brief. Anything not confirmed by the client is listed as “To be confirmed” or “Unresolved”. Add any assumption you are making here, so the client can confirm or correct it.", I)),

    h(2, "10. Exclusions"),
    p(t("Not yet agreed. List anything that is out of scope (for example copywriting, ongoing maintenance or extra revision rounds) and confirm it with the client.", I)),

    h(2, "11. Definition of Done"),
    p(t("Draft acceptance checks. Agree these with the client before work starts.", I)),
    tasks([
      ...deliverables.map((f) => task(`${f.title} delivered as described in this brief`)),
      task("Every open question below has a recorded answer from the client"),
      task("Client has reviewed and approved this brief in writing"),
    ]),

    h(2, "12. Open Questions"),
    openQuestions.length
      ? { type: "orderedList", attrs: { start: 1 }, content: openQuestions.map((q) => li(t(q.text), t(` (${q.priority} priority)`, I))) }
      : unresolvedFindings.length
        ? { type: "orderedList", attrs: { start: 1 }, content: unresolvedFindings.map((f) => li(t(f.clarificationQuestion ?? `Clarify: ${f.title}`))) }
        : p(t("No open questions.", I)),
  ];

  if (suggestions.length) {
    content.push(
      h(2, "AI Suggestions — not agreed scope"),
      p(t("These are optional ideas from BriefReady. They are not part of the agreed work unless the client approves them.", I)),
      ul(suggestions.map((f) => li(t(f.title, B), t(` — ${f.explanation}`)))),
    );
  }
  content.push(
    h(2, "13. Approval"),
    p(t("Signing below confirms sections 2–11 as the agreed scope. Items marked “To be confirmed” or “Unresolved” are not agreed until they are updated and the brief is signed again.", I)),
    p(t("Client: ", B), t("____________________   "), t("Date: ", B), t("____________")),
    p(t("Freelancer / agency: ", B), t("____________________   "), t("Date: ", B), t("____________")),
  );
  return { type: "doc", content };
}

/** Plain-text / Markdown rendering of a Tiptap JSON doc, used for Copy and Export. */
export function docToMarkdown(doc: unknown): string {
  const out: string[] = [];
  const text = (n: Node | TextNode): string => {
    if (n.type === "text") {
      const tn = n as TextNode;
      const isBold = tn.marks?.some((m) => m.type === "bold");
      const isItalic = tn.marks?.some((m) => m.type === "italic");
      let s = tn.text;
      if (isBold) s = `**${s}**`;
      else if (isItalic) s = `_${s}_`;
      return s;
    }
    if (n.type === "hardBreak") return "\n";
    return ((n as Node).content ?? []).map(text).join("");
  };
  const walk = (n: Node, depth = 0) => {
    switch (n.type) {
      case "doc":
        (n.content ?? []).forEach((c) => walk(c as Node));
        break;
      case "heading":
        out.push(`${"#".repeat(Number(n.attrs?.level ?? 2))} ${text(n)}`, "");
        break;
      case "paragraph":
        out.push(text(n), "");
        break;
      case "bulletList":
      case "orderedList":
      case "taskList": {
        (n.content ?? []).forEach((c, i) => {
          const item = c as Node;
          const pad = "  ".repeat(depth);
          const bullet =
            n.type === "orderedList" ? `${i + Number(n.attrs?.start ?? 1)}.` : n.type === "taskList" ? (item.attrs?.checked ? "- [x]" : "- [ ]") : "-";
          const first = (item.content ?? [])[0] as Node | undefined;
          out.push(`${pad}${bullet} ${first ? text(first) : ""}`);
          (item.content ?? []).slice(1).forEach((sub) => walk(sub as Node, depth + 1));
        });
        out.push("");
        break;
      }
      case "blockquote":
        out.push(`> ${text(n)}`, "");
        break;
      case "horizontalRule":
        out.push("---", "");
        break;
      default:
        if (n.content) out.push(text(n), "");
    }
  };
  walk(doc as Node);
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n";
}
