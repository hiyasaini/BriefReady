/**
 * Professional PDF export of a saved brief (Tiptap JSON) using pdf-lib.
 * Runs in the browser or in Node. Standard PDF fonts are used, so text is limited to the
 * Windows-1252 character set: anything outside it is replaced, never silently dropped.
 */
import { PDFDocument, PDFFont, PDFPage, StandardFonts, rgb } from "pdf-lib";

type Mark = { type: string };
type Node = { type?: string; attrs?: Record<string, unknown>; text?: string; marks?: Mark[]; content?: Node[] };

const BURGUNDY = rgb(0x32 / 255, 0x1d / 255, 0x27 / 255);
const TERRACOTTA = rgb(0xa9 / 255, 0x4f / 255, 0x48 / 255);
const INK = rgb(0x29 / 255, 0x1d / 255, 0x20 / 255);
const MUTED = rgb(0x79 / 255, 0x6d / 255, 0x6a / 255);
const LINE = rgb(0xe9 / 255, 0xde / 255, 0xd5 / 255);
const SAND = rgb(0xeb / 255, 0xd6 / 255, 0xbd / 255);

const A4 = { w: 595.28, h: 841.89 };
const M = { left: 60, right: 60, top: 70, bottom: 64 };
const WIDTH = A4.w - M.left - M.right;

// Characters WinAnsi can encode (pdf-lib throws on anything else).
const WINANSI_EXTRA = "€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ";
export function toWinAnsi(s: string): string {
  return Array.from(s.normalize("NFC"))
    .map((ch) => {
      const c = ch.codePointAt(0)!;
      if (ch === "\t") return "  ";
      if ((c >= 0x20 && c <= 0x7e) || (c >= 0xa0 && c <= 0xff) || WINANSI_EXTRA.includes(ch)) return ch;
      if (ch === "₹") return "Rs.";
      if (ch === "→") return "->";
      if (ch === "←") return "<-";
      if (ch === "✓" || ch === "✔") return "[x]";
      if (ch === "☐") return "[ ]";
      if (ch === " " || ch === " " || ch === " ") return " ";
      return "?";
    })
    .join("");
}

type Fonts = { regular: PDFFont; bold: PDFFont; italic: PDFFont; boldItalic: PDFFont; mono: PDFFont };
type Run = { text: string; font: PDFFont; size: number; color: ReturnType<typeof rgb> };

class Writer {
  doc: PDFDocument;
  page!: PDFPage;
  y = 0;
  fonts: Fonts;
  constructor(doc: PDFDocument, fonts: Fonts) {
    this.doc = doc;
    this.fonts = fonts;
    this.newPage();
  }
  newPage() {
    this.page = this.doc.addPage([A4.w, A4.h]);
    this.y = A4.h - M.top;
  }
  ensure(h: number) {
    if (this.y - h < M.bottom) this.newPage();
  }
  space(h: number) {
    this.y -= h;
  }
  /** Lay out mixed-style runs with word wrap. Returns nothing; advances y. */
  paragraph(runs: Run[], opts: { indent?: number; lineGap?: number; firstLinePrefix?: Run } = {}) {
    const indent = opts.indent ?? 0;
    const maxW = WIDTH - indent;
    const size = Math.max(...runs.map((r) => r.size), opts.firstLinePrefix?.size ?? 0, 10);
    const lineH = size * (opts.lineGap ?? 1.45);
    // tokens: words with their run style, keeping spaces
    const tokens: Run[] = [];
    for (const r of runs) {
      const parts = toWinAnsi(r.text).split(/(\s+)/);
      for (const p of parts) if (p) tokens.push({ ...r, text: /^\s+$/.test(p) ? " " : p });
    }
    let line: Run[] = [];
    let lineW = 0;
    let first = true;
    const flush = () => {
      this.ensure(lineH);
      let x = M.left + indent;
      if (first && opts.firstLinePrefix) {
        const pr = opts.firstLinePrefix;
        this.page.drawText(toWinAnsi(pr.text), { x: x - 14, y: this.y - size, size: pr.size, font: pr.font, color: pr.color });
      }
      while (line.length && line[line.length - 1].text === " ") line.pop();
      for (const t of line) {
        this.page.drawText(t.text, { x, y: this.y - size, size: t.size, font: t.font, color: t.color });
        x += t.font.widthOfTextAtSize(t.text, t.size);
      }
      this.y -= lineH;
      line = [];
      lineW = 0;
      first = false;
    };
    for (const t of tokens) {
      if (t.text === " " && line.length === 0) continue;
      let w = t.font.widthOfTextAtSize(t.text, t.size);
      if (lineW + w > maxW && line.length) flush();
      // a single word longer than the line: hard-break it
      while (w > maxW) {
        let cut = t.text.length;
        while (cut > 1 && t.font.widthOfTextAtSize(t.text.slice(0, cut), t.size) > maxW) cut--;
        line.push({ ...t, text: t.text.slice(0, cut) });
        flush();
        t.text = t.text.slice(cut);
        w = t.font.widthOfTextAtSize(t.text, t.size);
      }
      if (t.text === " " && line.length === 0) continue;
      line.push(t);
      lineW += w;
    }
    if (line.length || first) flush();
  }
}

function runsOf(node: Node, f: Fonts, size: number, color = INK, base: { bold?: boolean; italic?: boolean } = {}): Run[] {
  const out: Run[] = [];
  const walk = (n: Node) => {
    if (n.type === "text" && n.text) {
      const marks = new Set((n.marks ?? []).map((m) => m.type));
      const bold = base.bold || marks.has("bold");
      const italic = base.italic || marks.has("italic");
      const code = marks.has("code");
      const font = code ? f.mono : bold && italic ? f.boldItalic : bold ? f.bold : italic ? f.italic : f.regular;
      out.push({ text: n.text, font, size: code ? size - 1 : size, color: marks.has("highlight") ? TERRACOTTA : color });
    } else if (n.type === "hardBreak") {
      out.push({ text: " ", font: f.regular, size, color });
    }
    (n.content ?? []).forEach(walk);
  };
  walk(node);
  return out;
}

function renderBlocks(w: Writer, nodes: Node[], f: Fonts, indent = 0) {
  for (const n of nodes) {
    switch (n.type) {
      case "heading": {
        const level = Number(n.attrs?.level ?? 2);
        if (level === 1) continue; // the document title is drawn in the header block
        const size = level === 2 ? 14.5 : 12;
        w.space(level === 2 ? 14 : 8);
        const headingText = runsOf(n, f, size).map((r) => r.text).join("");
        // keep a heading with its first lines; keep the whole sign-off block on one page
        w.ensure(/approval|sign[- ]?off/i.test(headingText) ? 150 : size * 3.2);
        if (level === 2) {
          w.page.drawLine({ start: { x: M.left, y: w.y + 6 }, end: { x: A4.w - M.right, y: w.y + 6 }, thickness: 0.6, color: LINE });
          w.space(4);
        }
        w.paragraph(runsOf(n, f, size, level === 2 ? BURGUNDY : INK, { bold: true }), { indent });
        w.space(2);
        break;
      }
      case "paragraph": {
        const runs = runsOf(n, f, 10.5);
        if (!runs.length) { w.space(6); break; }
        w.paragraph(runs, { indent });
        w.space(4);
        break;
      }
      case "bulletList":
      case "orderedList":
      case "taskList": {
        (n.content ?? []).forEach((item, i) => {
          const marker = n.type === "orderedList" ? `${Number(n.attrs?.start ?? 1) + i}.` : n.type === "taskList" ? (item.attrs?.checked ? "[x]" : "[ ]") : "•";
          const [firstBlock, ...rest] = item.content ?? [];
          if (firstBlock) {
            w.paragraph(runsOf(firstBlock, f, 10.5), { indent: indent + 16, firstLinePrefix: { text: marker, font: f.regular, size: 10.5, color: TERRACOTTA } });
            w.space(2);
          }
          if (rest.length) renderBlocks(w, rest, f, indent + 16);
        });
        w.space(4);
        break;
      }
      case "blockquote": {
        const top = w.y;
        renderBlocks(w, n.content ?? [], f, indent + 14);
        w.page.drawLine({ start: { x: M.left + indent + 4, y: Math.min(top, A4.h - M.top) }, end: { x: M.left + indent + 4, y: w.y + 6 }, thickness: 2, color: SAND });
        break;
      }
      case "horizontalRule": {
        w.space(6);
        w.ensure(10);
        w.page.drawLine({ start: { x: M.left, y: w.y }, end: { x: A4.w - M.right, y: w.y }, thickness: 0.6, color: LINE });
        w.space(10);
        break;
      }
      default:
        if (n.content) renderBlocks(w, n.content, f, indent);
    }
  }
}

export async function briefToPdf(doc: unknown, meta: { projectName: string; generatedAt?: Date; clarity?: string }): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`${meta.projectName} — Project brief`);
  pdf.setAuthor("BriefReady");
  pdf.setCreator("BriefReady");
  pdf.setProducer("BriefReady (pdf-lib)");
  const f: Fonts = {
    regular: await pdf.embedFont(StandardFonts.Helvetica),
    bold: await pdf.embedFont(StandardFonts.HelveticaBold),
    italic: await pdf.embedFont(StandardFonts.HelveticaOblique),
    boldItalic: await pdf.embedFont(StandardFonts.HelveticaBoldOblique),
    mono: await pdf.embedFont(StandardFonts.Courier),
  };
  const w = new Writer(pdf, f);
  const content = ((doc as Node)?.content ?? []) as Node[];
  const titleNode = content.find((n) => n.type === "heading" && Number(n.attrs?.level) === 1);
  const title = titleNode ? runsOf(titleNode, f, 22).map((r) => r.text).join("") : `${meta.projectName} — Project Brief`;

  // Header block on page 1
  w.page.drawRectangle({ x: 0, y: A4.h - 8, width: A4.w, height: 8, color: TERRACOTTA });
  w.y = A4.h - 56;
  w.paragraph([{ text: "BRIEFREADY  ·  PROJECT BRIEF", font: f.bold, size: 8.5, color: TERRACOTTA }]);
  w.space(6);
  w.paragraph([{ text: title, font: f.bold, size: 22, color: BURGUNDY }], { lineGap: 1.2 });
  const date = (meta.generatedAt ?? new Date()).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  w.paragraph([{ text: `Prepared ${date}${meta.clarity ? `  ·  Scope clarity ${meta.clarity}` : ""}`, font: f.regular, size: 9.5, color: MUTED }]);
  w.space(6);

  renderBlocks(w, content.filter((n) => n !== titleNode), f);

  // Footer on every page
  const pages = pdf.getPages();
  pages.forEach((p, i) => {
    p.drawLine({ start: { x: M.left, y: 44 }, end: { x: A4.w - M.right, y: 44 }, thickness: 0.5, color: LINE });
    p.drawText(toWinAnsi(`${meta.projectName} · Built from confirmed facts. Items marked To be confirmed are not agreed.`).slice(0, 110), { x: M.left, y: 30, size: 7.5, font: f.regular, color: MUTED });
    const label = `Page ${i + 1} of ${pages.length}`;
    p.drawText(label, { x: A4.w - M.right - f.regular.widthOfTextAtSize(label, 7.5), y: 30, size: 7.5, font: f.regular, color: MUTED });
  });
  return pdf.save();
}
