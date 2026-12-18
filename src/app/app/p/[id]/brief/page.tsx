"use client";
import { Check, Copy, Download, EyeOff, FileDown, FileText, ListTree, Plus, Printer, RefreshCw, Save, Trash2 } from "lucide-react";
import { ShareSafeDialog } from "@/components/app/share-safe-dialog";
import { addSection, listSections, regenerateSection, removeSection } from "@/lib/brief-sections";
import { generateBriefDoc } from "@/lib/brief";
import Link from "next/link";
import { ClarityRing } from "@/components/app/clarity-ring";
import { scoreScope } from "@/lib/scoring";
import { cn } from "@/lib/cn";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { BriefEditor } from "@/components/app/brief-editor";
import { useCurrentProject } from "@/components/app/project-gate";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/status";
import { useCopy } from "@/hooks/use-copy";
import { docToMarkdown } from "@/lib/brief";
import { relTime } from "@/lib/format";
import { regenerateBrief, saveBrief, exportProjectJson } from "@/lib/store";

function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

type Node = { type?: string; attrs?: { level?: number }; text?: string; content?: Node[] };
function outlineOf(doc: unknown): Array<{ level: number; text: string; index: number }> {
  const out: Array<{ level: number; text: string; index: number }> = [];
  const textOf = (n: Node): string => (n.text ?? "") + (n.content ?? []).map(textOf).join("");
  let i = 0;
  for (const n of ((doc as Node)?.content ?? [])) {
    if (n.type === "heading") {
      const level = n.attrs?.level ?? 2;
      if (level <= 3) out.push({ level, text: textOf(n).trim() || "Untitled section", index: i });
      i++;
    }
  }
  return out;
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "brief";

export default function BriefPage() {
  const { project, analysis } = useCurrentProject();
  const brief = project.brief!;
  const draft = useRef<unknown>(brief.doc);
  const [dirty, setDirty] = useState(false);
  const [confirmRegen, setConfirmRegen] = useState(false);
  const [, tick] = useState(0);
  const copy = useCopy();
  const [outline, setOutline] = useState(() => outlineOf(brief.doc));
  const [activeH, setActiveH] = useState(0);
  const docRef = useRef<HTMLDivElement>(null);
  const score = scoreScope(analysis.findings);
  const openQs = project.questions.filter((q) => q.status !== "resolved").length;
  const stale = brief.editedByUser && brief.basedOnRevision < project.revision;
  const version = brief.generatedAt;
  const [docState, setDocState] = useState<unknown>(brief.doc);
  const [localV, setLocalV] = useState(0);
  const [newTitle, setNewTitle] = useState("");
  const [removing, setRemoving] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);

  async function exportPdf() {
    setPdfBusy(true);
    try {
      const { briefToPdf } = await import("@/lib/pdf");
      const sc = scoreScope(analysis.findings);
      const bytes = await briefToPdf(brief.doc, { projectName: project.name, clarity: `${sc.overall}%` });
      if (bytes.length < 800) throw new Error("empty");
      const blob = new Blob([bytes as BlobPart], { type: "application/pdf" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${slug(project.name)}-brief.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      toast.success("PDF downloaded", { description: dirty ? "Built from the last saved version. Save to include your latest edits." : "Built from the saved brief." });
    } catch {
      toast.error("The PDF could not be created", { description: "Nothing was downloaded. Try again, or use Print to save a PDF from your browser.", action: { label: "Try again", onClick: () => void exportPdf() } });
    } finally {
      setPdfBusy(false);
    }
  }
  const sections = listSections(draft.current);
  const freshKeys = new Set(listSections(generateBriefDoc(project)).map((x) => x.key));

  const applyDoc = (next: unknown, message: string) => {
    draft.current = next;
    setDocState(next);
    setLocalV((v) => v + 1);
    setOutline(outlineOf(next));
    setDirty(true);
    toast.success(message, { description: "Not saved yet. Press Save to keep it." });
  };

  useEffect(() => {
    draft.current = brief.doc;
    setDocState(brief.doc);
    setOutline(outlineOf(brief.doc));
    setDirty(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);

  const save = useCallback(() => {
    saveBrief(project.id, draft.current);
    setDirty(false);
    toast.success("Brief saved", { description: "Saved in this browser." });
  }, [project.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        save();
      }
    };
    const onLeave = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("beforeunload", onLeave);
    const t = setInterval(() => tick((x) => x + 1), 30_000);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("beforeunload", onLeave);
      clearInterval(t);
    };
  }, [dirty, save]);

  // Outline follows the reader: the heading nearest the top of the screen (below the sticky toolbar) is highlighted.
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const hs = docRef.current?.querySelectorAll<HTMLElement>(".ProseMirror h1, .ProseMirror h2, .ProseMirror h3");
      if (!hs?.length) return;
      const line = 190; // just below the app bar and the editor toolbar
      let current = 0;
      hs.forEach((h, i) => { if (h.getBoundingClientRect().top <= line) current = i; });
      // at the very bottom, the last heading may never reach the line: highlight it anyway
      const se = document.scrollingElement;
      if (se && se.scrollTop + window.innerHeight >= se.scrollHeight - 4) current = hs.length - 1;
      setActiveH((prev) => (prev === current ? prev : current));
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    window.addEventListener("resize", onScroll);
    onScroll();
    return () => {
      window.removeEventListener("scroll", onScroll, { capture: true });
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [outline]);

  const md = () => docToMarkdown(draft.current);
  const jump = (index: number) => {
    const hs = docRef.current?.querySelectorAll(".ProseMirror h1, .ProseMirror h2, .ProseMirror h3");
    const el = hs?.[index] as HTMLElement | undefined;
    if (!el) return;
    setActiveH(index);
    el.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  };

  return (
    <div className="container-app py-6">
      <div className="no-print sticky top-14 z-20 -mx-4 mb-5 flex flex-col gap-3 border-b border-line bg-cream/90 px-4 py-3 backdrop-blur-md md:-mx-8 md:flex-row md:items-center md:justify-between md:px-8">
        <div className="min-w-0">
          <div className="t-eyebrow flex items-center gap-1.5 text-muted"><FileText className="size-3.5" /> Document Atelier · Brief Editor</div>
          <div className="mt-0.5 flex items-center gap-2">
            <h1 className="truncate text-[18px] font-semibold">{project.name}</h1>
            <span role="status" aria-live="polite" className={dirty ? "inline-flex items-center gap-1.5 rounded-full bg-unclear-bg px-2 py-0.5 text-[11.5px] font-medium text-unclear-ink" : "inline-flex items-center gap-1.5 rounded-full bg-confirmed-bg px-2 py-0.5 text-[11.5px] font-medium text-confirmed-ink"}>
              {dirty ? <span className="size-1.5 rounded-full bg-unclear" /> : <Check className="size-3" />}
              {dirty ? "Unsaved changes" : brief.savedAt ? `Saved ${relTime(brief.savedAt)}` : `Generated ${relTime(brief.generatedAt)}`}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => (brief.editedByUser || dirty ? setConfirmRegen(true) : (regenerateBrief(project.id), toast.success("Brief regenerated")))}>
            <RefreshCw /> Regenerate
          </Button>
          <Button variant="outline" size="sm" onClick={() => copy(md(), "Brief copied as Markdown")}>
            <Copy /> Copy
          </Button>
          <Button variant="outline" size="sm" onClick={() => download(`${slug(project.name)}-brief.md`, md(), "text/markdown")}>
            <FileDown /> .md
          </Button>
          <Button variant="outline" size="sm" onClick={exportPdf} disabled={pdfBusy} aria-label="Download PDF">
            <FileDown /> {pdfBusy ? "Building PDF…" : "PDF"}
          </Button>
          <Button variant="ghost" size="icon-sm" onClick={() => window.print()} aria-label="Print">
            <Printer />
          </Button>
          <Button variant="outline" size="sm" onClick={() => { download(`${slug(project.name)}-project.json`, exportProjectJson(project), "application/json"); toast.success("Project exported as JSON", { description: dirty ? "Unsaved brief edits are not included. Save first to include them." : undefined }); }} aria-label="Export project as JSON">
            <FileDown /> JSON
          </Button>
          <Button variant="outline" size="sm" onClick={() => setSharing(true)}>
            <EyeOff /> Share safely
          </Button>
          <Button size="sm" onClick={save} disabled={!dirty}>
            <Save /> Save
          </Button>
        </div>
      </div>

      {stale ? (
        <Notice tone="info" title="Findings have changed since you edited this brief" className="no-print mb-4">
          New answers or corrections are not in your edited version yet. Regenerate to rebuild the brief from the latest findings. Your current text will be replaced, so copy anything you want to keep first.
          <div className="mt-2"><Button size="sm" variant="outline" onClick={() => setConfirmRegen(true)}><RefreshCw /> Regenerate from latest findings</Button></div>
        </Notice>
      ) : (
        <p className="no-print mb-4 text-[12.5px] text-muted">
          Built from confirmed facts only. Unclear items are marked <b>To be confirmed</b>, missing ones <b>Unresolved</b>, and AI suggestions stay in their own section. {brief.editedByUser ? "You have edited this brief, so it will not change automatically." : "Until you edit it, the brief updates automatically as findings and answers change."}
        </p>
      )}

      <div className="grid gap-6 print:block xl:grid-cols-[190px_minmax(0,1fr)_260px] 2xl:grid-cols-[240px_minmax(0,1fr)_300px]">
        <nav aria-label="Document outline" className="no-print hidden xl:block">
          <div className="sticky top-36">
            <div className="t-eyebrow mb-3 flex items-center gap-1.5 text-muted"><ListTree className="size-3.5" /> Outline</div>
            <ol className="space-y-0.5 border-l border-line">
              {outline.map((h, i) => (
                <li key={`${h.index}-${h.text}`}>
                  <button
                    onClick={() => jump(h.index)}
                    aria-current={activeH === h.index ? "location" : undefined}
                    className={cn("-ml-px block w-full truncate border-l-2 py-1.5 text-left text-[13px] transition-colors", h.level === 3 ? "pl-6" : "pl-3.5", activeH === h.index ? "border-coral font-medium text-ink" : "border-transparent text-muted hover:text-ink")}
                  >
                    {h.level === 1 && i === 0 ? "Title" : h.text}
                  </button>
                </li>
              ))}
            </ol>
          </div>
        </nav>

        <div ref={docRef} className="min-w-0">
          <article className="mx-auto max-w-[860px] overflow-hidden rounded-xl border border-line bg-white shadow-[0_1px_2px_rgba(16,17,22,0.04),0_20px_50px_-24px_rgba(16,17,22,0.18)]">
            <div className="print-only hidden border-b border-line px-12 pb-5 pt-10">
              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
                <span>BriefReady · Project brief</span>
                <span>{new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</span>
              </div>
            </div>
            <BriefEditor
              doc={docState}
              version={`${version}:${localV}`}
              onChange={(json) => {
                draft.current = json;
                setOutline(outlineOf(json));
                setDirty(true);
              }}
            />
          </article>
          <p className="no-print mx-auto mt-3 flex max-w-[860px] items-center gap-1.5 text-[12px] text-faint"><Download className="size-3.5" /> Tip: press Ctrl+S (⌘S on Mac) to save. Use PDF to print or save a PDF from your browser.</p>
        </div>

        <aside className="no-print space-y-4 xl:sticky xl:top-36 xl:max-h-[calc(100dvh-10rem)] xl:overflow-y-auto">
          <div className="fx-card rounded-xl border border-line bg-white p-5 shadow-card">
            <div className="t-eyebrow text-muted">Brief status</div>
            <div className="mt-3 flex items-center gap-3">
              <ClarityRing score={score.overall} level={score.overallLevel} size={56} stroke={5} />
              <div>
                <div className="t-metric text-[26px]">{score.overall}%</div>
                <div className="text-[12px] text-muted">scope clarity</div>
              </div>
            </div>
            <dl className="mt-4 space-y-2 text-[13px]">
              <div className="flex justify-between"><dt className="text-muted">Confirmed facts</dt><dd className="font-mono text-confirmed-ink">{score.totals.confirmed}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">To be confirmed</dt><dd className="font-mono text-unclear-ink">{score.totals.unclear}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Unresolved</dt><dd className="font-mono text-missing-ink">{score.totals.missing}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Open questions</dt><dd className="font-mono">{openQs}</dd></div>
              <div className="flex justify-between border-t border-line pt-2"><dt className="text-muted">Mode</dt><dd className="font-medium">{brief.editedByUser ? "Edited by you" : "Auto-updating"}</dd></div>
            </dl>
            <div className="mt-4 grid gap-2">
              <Button asChild variant="outline" size="sm"><Link href={`/app/p/${project.id}/questions`}>Client questions</Link></Button>
              <Button asChild variant="ghost" size="sm"><Link href={`/app/p/${project.id}/xray`}>Scope X-Ray</Link></Button>
            </div>
          </div>
          <div className="fx-card rounded-xl border border-line bg-white shadow-card">
            <div className="border-b border-line px-5 py-3.5">
              <h2 className="text-[14px] font-semibold">Sections</h2>
              <p className="text-[12px] text-muted">Regenerate one from the latest findings, remove it, or add your own.</p>
            </div>
            <ul aria-label="Brief sections" className="divide-y divide-line">
              {sections.map((sec) => (
                <li key={`${sec.key}-${sec.start}`} className="flex items-center gap-1 py-1 pl-5 pr-2">
                  <span className="min-w-0 flex-1 truncate text-[12.5px]">{sec.title}</span>
                  {freshKeys.has(sec.key) ? (
                    <Button variant="ghost" size="icon-sm" aria-label={`Regenerate ${sec.title}`} onClick={() => { const next = regenerateSection(draft.current, generateBriefDoc(project), sec.key); if (next) applyDoc(next, `“${sec.title}” regenerated from the latest findings`); }}><RefreshCw /></Button>
                  ) : null}
                  <Button variant="ghost" size="icon-sm" aria-label={`Remove ${sec.title}`} onClick={() => setRemoving(sec.key)}><Trash2 /></Button>
                </li>
              ))}
            </ul>
            <form className="flex gap-2 border-t border-line p-3" onSubmit={(e) => { e.preventDefault(); if (!newTitle.trim()) return; applyDoc(addSection(draft.current, newTitle), `Section “${newTitle.trim()}” added`); setNewTitle(""); }}>
              <label htmlFor="new-section" className="sr-only">New section title</label>
              <input id="new-section" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="New section title" maxLength={80} className="h-8 min-w-0 flex-1 rounded-md border border-line bg-paper px-2.5 text-[13px] focus:border-violet focus:outline-none" />
              <Button type="submit" size="sm" variant="outline" disabled={!newTitle.trim()}><Plus /> Add</Button>
            </form>
          </div>
        </aside>
      </div>

      <ShareSafeDialog open={sharing} onOpenChange={setSharing} briefMarkdown={sharing ? md() : ""} request={project.request.original} fileBase={slug(project.name)} />
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title="Remove this section?"
        description="The section and its text are removed from the brief. Nothing is saved until you press Save, and standard sections can be regenerated later."
        confirmLabel="Remove section"
        onConfirm={() => { if (removing) { const title = sections.find((x) => x.key === removing)?.title ?? "Section"; applyDoc(removeSection(draft.current, removing), `“${title}” removed`); } }}
      />
      <ConfirmDialog
        open={confirmRegen}
        onOpenChange={setConfirmRegen}
        title="Regenerate the brief?"
        description="The brief will be rebuilt from the latest findings and client answers. Your manual edits will be replaced. This cannot be undone, so copy or download the current version first if you need it."
        confirmLabel="Regenerate"
        tone="primary"
        onConfirm={() => {
          regenerateBrief(project.id);
          toast.success("Brief regenerated");
        }}
      />
    </div>
  );
}
