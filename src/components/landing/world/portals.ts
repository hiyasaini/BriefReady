import { ClipboardPaste, FileSearch, FileText, MessagesSquare, Radar, type LucideIcon } from "lucide-react";

export type Portal = { n: string; stage: string; feature: string; Icon: LucideIcon; seg: string | null; purpose: string; does: string[] };

export const PORTALS: Portal[] = [
  { n: "01", stage: "Understand", feature: "Request Analyzer", Icon: ClipboardPaste, seg: null, purpose: "Read the client's message exactly as it arrived.", does: ["Paste text or upload PDF, Word or text", "AI sorts every point into Confirmed, Unclear or Missing", "Privacy Mask hides emails and phones first"] },
  { n: "02", stage: "Investigate", feature: "Evidence Lens", Icon: FileSearch, seg: "evidence", purpose: "See the exact words behind every finding.", does: ["Click a finding to highlight its source", "Quote Guard rejects quotes that aren't in the message", "Vague words like “modern” are flagged"] },
  { n: "03", stage: "Define", feature: "Scope X-Ray", Icon: Radar, seg: "xray", purpose: "Know how complete the scope is, dimension by dimension.", does: ["Six dimensions scored by a visible formula", "Cost Risk Flags show what to settle before quoting", "Every gap links back to its evidence"] },
  { n: "04", stage: "Create", feature: "Brief Editor", Icon: FileText, seg: "brief", purpose: "Turn confirmed facts into a brief the client can sign.", does: ["Agreed scope, open items and suggestions kept apart", "Edit, regenerate or add sections", "Export PDF, Markdown, JSON or a redacted copy"] },
  { n: "05", stage: "Confirm", feature: "Decision Room", Icon: MessagesSquare, seg: "decisions", purpose: "Ask the right questions and approve each answer.", does: ["Questions grouped by dimension and priority", "Compare current and proposed scope side by side", "Approve or reject: nothing changes without you"] },
];

