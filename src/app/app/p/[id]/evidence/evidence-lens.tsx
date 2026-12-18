"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Ban, FileQuestion, FileSearch, MessageSquarePlus, MessagesSquare, Pencil, Plus, RotateCcw, Search, ShieldAlert, X } from "lucide-react";
import { toast } from "sonner";
import { EvidenceConnector } from "@/components/app/evidence-connector";
import { EvidenceText, type Mark } from "@/components/app/evidence-text";
import { PageHeader } from "@/components/app/page-header";
import { FindingEditDialog } from "@/components/app/finding-edit-dialog";
import { useCurrentProject } from "@/components/app/project-gate";
import { Button } from "@/components/ui/button";
import { SectionLabel } from "@/components/ui/card";
import { Input, NativeSelect } from "@/components/ui/field";
import { DimensionTag, PriorityTag, STATUS_META, StatusBadge, VerificationBadge, ManualTag, StatusExplain } from "@/components/ui/status";
import { EmptyState } from "@/components/ui/states";
import { DIMENSION_META } from "@/lib/checklist";
import { cn } from "@/lib/cn";
import { fmtDate } from "@/lib/format";
import { DIMENSIONS, type Dimension, type Finding } from "@/lib/schemas";
import { effectiveStatus } from "@/lib/scoring";
import { addQuestion, rejectFinding, restoreFinding } from "@/lib/store";
import { ConfirmDialog } from "@/components/ui/dialog";

type StatusFilter = "all" | "confirmed" | "unclear" | "missing" | "suggested" | "unverified";
const FILTERS: Array<{ key: StatusFilter; label: string }> = [
  { key: "all", label: "All" },
  { key: "confirmed", label: "Confirmed" },
  { key: "unclear", label: "Unclear" },
  { key: "missing", label: "Missing" },
  { key: "suggested", label: "Suggested" },
  { key: "unverified", label: "Unverified" },
];
const ORDER = { confirmed: 0, unclear: 1, missing: 2, suggested: 3 } as const;

export function EvidenceLens() {
  const { project, analysis } = useCurrentProject();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>((params.get("status") as StatusFilter) || "all");
  const [dim, setDim] = useState<Dimension | "all">("all");
  const [selectedId, setSelectedId] = useState<string | null>(params.get("finding"));
  const [editing, setEditing] = useState<Finding | null | undefined>(undefined);
  const [rejecting, setRejecting] = useState<Finding | null>(null);
  const [showRejected, setShowRejected] = useState(false);
  const detailRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  // Deep link from the Vague Terms page: select the flag's finding, or just highlight the phrase.
  const flagParam = params.get("flag");
  const flag = analysis.vagueFlags.find((f) => f.id === flagParam);
  useEffect(() => {
    if (flag?.findingId) setSelectedId(flag.findingId);
  }, [flag?.findingId]);

  const findings = useMemo(() => {
    const q = query.trim().toLowerCase();
    return analysis.findings
      .filter((f) => {
        if (status === "unverified") return f.verification === "unverified";
        if (status !== "all" && effectiveStatus(f) !== status) return false;
        return true;
      })
      .filter((f) => dim === "all" || f.dimension === dim)
      .filter((f) => !q || f.title.toLowerCase().includes(q) || f.explanation.toLowerCase().includes(q) || f.evidence.some((e) => e.quote.toLowerCase().includes(q)))
      .sort((a, b) => ORDER[effectiveStatus(a)] - ORDER[effectiveStatus(b)]);
  }, [analysis.findings, status, dim, query]);

  const selected = analysis.findings.find((f) => f.id === selectedId) ?? null;

  const marks: Mark[] = useMemo(() => {
    const m: Mark[] = [];
    for (const f of analysis.findings) {
      const s = effectiveStatus(f);
      for (const e of f.evidence) {
        if (e.source !== "request") continue;
        m.push({ id: f.id, start: e.start, end: e.end, tone: s === "confirmed" ? "confirmed" : "unclear", label: `${f.title} (${STATUS_META[s].label})` });
      }
    }
    for (const v of analysis.vagueFlags) {
      if (v.state !== "flagged") continue;
      m.push({ id: v.findingId ?? `flag:${v.id}`, start: v.start, end: v.end, tone: "vague", label: `Vague: “${v.phrase}”` });
    }
    return m;
  }, [analysis]);

  const activeIds = selected ? [selected.id] : flag ? [flag.findingId ?? `flag:${flag.id}`] : [];

  function select(id: string) {
    if (id.startsWith("flag:")) return;
    setSelectedId(id);
    const sp = new URLSearchParams(params.toString());
    sp.set("finding", id);
    sp.delete("flag");
    router.replace(`${pathname}?${sp.toString()}`, { scroll: false });
    if (window.matchMedia("(max-width: 1279px)").matches) setTimeout(() => detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }

  const question = selected ? project.questions.find((q) => q.findingId === selected.id) : undefined;
  const answerFor = (answerId?: string) => project.answers.find((a) => a.id === answerId);

  return (
    <div className="container-app py-6 md:py-8">
      <div className="mb-6 flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <PageHeader icon={FileSearch} eyebrow="Investigation Studio · Evidence Lens" title="Every finding, traced to the client's words" description="Select a finding to see the exact words behind it. Quotes are verified by the Quote Guard, never taken on trust." />
        <div className="flex shrink-0 flex-wrap items-center gap-3 whitespace-nowrap rounded-full border border-line bg-white px-4 py-2 text-[12px] text-muted">
          <span className="inline-flex items-center gap-1.5"><span className="evidence-mark" data-tone="confirmed">confirmed</span></span>
          <span className="inline-flex items-center gap-1.5"><span className="evidence-mark" data-tone="unclear">unclear</span></span>
          <span className="inline-flex items-center gap-1.5"><span className="evidence-mark" data-tone="vague">vague term</span></span>
          <span className="inline-flex items-center gap-1.5"><span className="evidence-mark" data-active="true">selected</span></span>
        </div>
      </div>

      <div ref={gridRef} className="relative grid gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.95fr)_minmax(0,1.05fr)]">
        <EvidenceConnector container={gridRef} activeId={selected && selected.evidence.some((e) => e.source === "request") ? selected.id : null} tone={selected && effectiveStatus(selected) === "confirmed" ? "confirmed" : "unclear"} />
        {/* LEFT: original request */}
        <section data-source-panel aria-labelledby="src-h" className="fx-card rounded-xl border border-line bg-white shadow-card xl:sticky xl:top-20 xl:max-h-[calc(100dvh-7rem)] xl:overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 id="src-h" className="text-[14px] font-semibold">Original client request</h2>
            <span className="font-mono text-[11px] text-faint">{project.request.original.length} chars · unedited</span>
          </div>
          <div className="scrollbar-thin overflow-y-auto px-5 py-4 xl:max-h-[calc(100dvh-11rem)]">
            <EvidenceText text={project.request.original} marks={marks} activeIds={activeIds} onSelect={select} className="text-[17px] leading-[1.9]" />
            {flag && !flag.findingId ? (
              <p className="mt-4 rounded-md bg-unclear-bg px-3 py-2 text-[12.5px] text-unclear-ink">Showing the vague phrase “{flag.phrase}”. It is not attached to a specific finding.</p>
            ) : null}
          </div>
        </section>

        {/* CENTER: findings */}
        <section aria-labelledby="find-h" className="fx-card rounded-xl border border-line bg-white shadow-card">
          <div className="space-y-3 border-b border-line px-4 py-3">
            <div className="flex items-center justify-between">
              <h2 id="find-h" className="text-[14px] font-semibold">
                Findings <span className="font-mono text-[12px] font-normal text-faint">{findings.length}/{analysis.findings.length}</span>
              </h2>
              <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>
                <Plus /> Add
              </Button>
            </div>
            <div className="relative">
              <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
              <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search findings and quotes" className="h-9 pl-9" aria-label="Search findings" />
            </div>
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by status">
              {FILTERS.map((f) => (
                <button
                  key={f.key}
                  onClick={() => setStatus(f.key)}
                  aria-pressed={status === f.key}
                  className={cn("rounded-full border px-2.5 py-1 text-[12px] font-medium transition-colors", status === f.key ? "border-charcoal bg-charcoal text-white" : "border-line bg-white text-ink-2 hover:border-line-2")}
                >
                  {f.label}
                </button>
              ))}
              <NativeSelect value={dim} onChange={(e) => setDim(e.target.value as Dimension | "all")} className="ml-auto h-8 w-auto text-[12.5px]" aria-label="Filter by dimension">
                <option value="all">All dimensions</option>
                {DIMENSIONS.map((d) => <option key={d} value={d}>{DIMENSION_META[d].label}</option>)}
              </NativeSelect>
            </div>
          </div>
          {findings.length === 0 ? (
            <div className="p-4"><EmptyState icon={FileQuestion} title="No findings match" description="Try a different filter or search term." /></div>
          ) : (
            <ul className="scrollbar-thin divide-y divide-line xl:max-h-[calc(100dvh-16rem)] xl:overflow-y-auto">
              {findings.map((f) => {
                const s = effectiveStatus(f);
                const ev = f.evidence[f.evidence.length - 1];
                return (
                  <li key={f.id}>
                    <button
                      data-finding-id={f.id}
                      onClick={() => select(f.id)}
                      aria-current={selectedId === f.id ? "true" : undefined}
                      className={cn("relative w-full py-3.5 pl-5 pr-4 text-left transition-colors hover:bg-paper", selectedId === f.id && "bg-violet/10 hover:bg-violet/15")}
                    >
                      <span
                        aria-hidden
                        className={cn(
                          "absolute inset-y-3 left-2 w-[3px] rounded-full",
                          s === "confirmed" && "bg-confirmed",
                          s === "unclear" && "bg-unclear",
                          s === "missing" && "border-l-[3px] border-dashed border-missing bg-transparent",
                          s === "suggested" && "bg-violet/40",
                          selectedId === f.id && "w-1 bg-violet-ink",
                        )}
                      />
                      <div className="flex items-start justify-between gap-3">
                        <span className="text-[14px] font-medium leading-snug">{f.title}</span>
                        <StatusBadge status={s} size="sm" />
                        {f.origin === "user" ? <ManualTag className="ml-1" /> : null}
                      </div>
                      <div className="mt-1.5 truncate font-mono text-[12px] text-muted">
                        {ev ? `“${ev.quote}”` : f.status === "missing" ? "Not specified in the request" : f.status === "suggested" ? "AI suggestion · not agreed scope" : "No verified quote"}
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <DimensionTag d={f.dimension} />
                        <PriorityTag p={f.priority} />
                        {f.verification === "unverified" ? <span className="font-mono text-[10.5px] font-medium uppercase text-missing-ink">Unverified</span> : null}
                        {ev?.source === "answer" ? <span className="font-mono text-[10.5px] font-medium uppercase text-confirmed-ink">From client reply</span> : null}
                        {f.userEdited ? <span className="font-mono text-[10.5px] uppercase text-faint">Edited</span> : null}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {analysis.rejectedFindings?.length ? (
            <div className="border-t border-line">
              <button onClick={() => setShowRejected((v) => !v)} aria-expanded={showRejected} className="w-full px-4 py-2.5 text-left text-[12.5px] text-muted hover:text-ink">
                {showRejected ? "Hide" : "Show"} {analysis.rejectedFindings.length} rejected {analysis.rejectedFindings.length === 1 ? "finding" : "findings"}
              </button>
              {showRejected ? (
                <ul className="divide-y divide-line">
                  {analysis.rejectedFindings.map((r) => (
                    <li key={r.id} className="flex items-center gap-2 px-4 py-2.5">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] text-muted line-through">{r.title}</span>
                        <span className="block text-[11px] text-faint">Rejected {fmtDate(r.rejectedAt)}{r.rejectReason ? ` · ${r.rejectReason}` : ""}</span>
                      </span>
                      <Button variant="ghost" size="sm" onClick={() => { restoreFinding(project.id, r.id); toast.success(`“${r.title}” restored`); }}><RotateCcw /> Restore</Button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </section>

        {/* RIGHT: detail */}
        <section ref={detailRef} aria-labelledby="det-h" className="fx-card rounded-xl border border-line bg-white shadow-card xl:sticky xl:top-20 xl:max-h-[calc(100dvh-7rem)] xl:overflow-y-auto">
          {!selected ? (
            <div className="p-4">
              <h2 id="det-h" className="sr-only">Finding details</h2>
              <EmptyState icon={FileQuestion} title="Select a finding" description="Choose a finding to see its exact source words highlighted in the original request." />
            </div>
          ) : (
            <div>
              <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusExplain status={effectiveStatus(selected)} reason={selected.explanation} verification={selected.verification} manual={selected.origin === "user"} />
                    {selected.origin === "user" ? <ManualTag /> : null}
                    <VerificationBadge v={selected.verification} source={selected.evidence.at(-1)?.source} />
                  </div>
                  <h2 id="det-h" className="mt-2.5 text-[19px] font-semibold leading-snug">{selected.title}</h2>
                </div>
                <Button variant="ghost" size="icon-sm" aria-label="Close details" onClick={() => setSelectedId(null)}>
                  <X />
                </Button>
              </div>

              <div className="space-y-5 px-5 py-4">
                <div>
                  <SectionLabel className="mb-2">Source evidence</SectionLabel>
                  {selected.evidence.length ? (
                    <div className="space-y-2">
                      {selected.evidence.map((e, i) => {
                        const ans = e.source === "answer" ? answerFor(e.answerId) : undefined;
                        return (
                          <figure key={i} className={cn("rounded-md border-l-[3px] px-3 py-2.5", e.source === "answer" ? "border-violet bg-suggested-bg/50" : "border-confirmed bg-confirmed-bg/60")}>
                            <blockquote className="font-mono text-[13px] leading-relaxed text-ink">“{e.quote}”</blockquote>
                            <figcaption className="mt-1.5 text-[11.5px] text-muted">
                              {e.source === "request" ? `Original request · characters ${e.start}–${e.end}` : `Client reply${ans ? ` · recorded ${fmtDate(ans.createdAt, true)}` : ""}`}
                              {e.matchType !== "exact" ? ` · matched ignoring ${e.matchType === "normalized" ? "spacing" : "letter case"}` : ""}
                              {e.occurrences > 1 ? ` · phrase appears ${e.occurrences}×` : ""}
                            </figcaption>
                          </figure>
                        );
                      })}
                    </div>
                  ) : selected.status === "missing" ? (
                    <p className="rounded-md border border-dashed border-line-2 bg-paper px-3 py-2.5 text-[13.5px] text-ink-2">This information was not specified in the client&apos;s request.</p>
                  ) : selected.status === "suggested" ? (
                    <p className="rounded-md border border-dashed border-violet/40 bg-suggested-bg/40 px-3 py-2.5 text-[13.5px] text-ink-2">An AI suggestion. It has no source in the request and is not agreed scope.</p>
                  ) : (
                    <div className="rounded-md border border-missing/30 bg-missing-bg/60 px-3 py-2.5 text-[13px] text-ink-2">
                      <div className="flex items-center gap-1.5 font-medium text-missing-ink"><ShieldAlert className="size-4" /> No verified evidence</div>
                      {selected.rejectedQuote ? (
                        <p className="mt-1">The AI quoted <span className="font-mono">“{selected.rejectedQuote}”</span>, but these words are not in the request. The quote was rejected by the Quote Guard.</p>
                      ) : (
                        <p className="mt-1">No supporting words were found. Treat this as an unverified explanation.</p>
                      )}
                    </div>
                  )}
                </div>

                <div>
                  <SectionLabel className="mb-1.5">{selected.verification === "verified" ? "Explanation" : "Unverified explanation"}</SectionLabel>
                  <p className="text-[14px] leading-relaxed text-ink-2">{selected.explanation}</p>
                  {selected.resolvedValue ? <p className="mt-2 text-[14px]"><span className="font-medium">Client&apos;s answer:</span> {selected.resolvedValue}</p> : null}
                </div>

                <dl className="grid grid-cols-2 gap-3 text-[13px]">
                  <div><dt className="text-muted">Scope dimension</dt><dd className="mt-1"><DimensionTag d={selected.dimension} /></dd></div>
                  <div><dt className="text-muted">Priority</dt><dd className="mt-1"><PriorityTag p={selected.priority} /></dd></div>
                  <div><dt className="text-muted">Source</dt><dd className="mt-1 text-ink-2">{selected.origin === "ai" ? "AI analysis" : selected.origin === "checklist" ? "Scope checklist" : "Added by you"}{selected.userEdited ? " · edited" : ""}</dd></div>
                  <div><dt className="text-muted">Deliverable</dt><dd className="mt-1 text-ink-2">{selected.isDeliverable ? "Yes" : "No"}</dd></div>
                </dl>

                {selected.clarificationQuestion && effectiveStatus(selected) !== "confirmed" ? (
                  <div>
                    <SectionLabel className="mb-1.5">Clarification question</SectionLabel>
                    <p className="rounded-md bg-paper px-3 py-2.5 text-[14px] leading-relaxed">{selected.clarificationQuestion}</p>
                  </div>
                ) : null}

                <div className="flex flex-wrap gap-2 border-t border-line pt-4">
                  <Button variant="outline" size="sm" onClick={() => setEditing(selected)}>
                    <Pencil /> Edit or correct
                  </Button>
                  <Button variant="ghost" size="sm" className="text-missing-ink" onClick={() => setRejecting(selected)}>
                    <Ban /> Reject
                  </Button>
                  {question ? (
                    <Button asChild variant="subtle" size="sm">
                      <Link href={`/app/p/${project.id}/decisions?q=${question.id}`}><MessagesSquare /> In Decision Room</Link>
                    </Button>
                  ) : selected.status !== "suggested" && effectiveStatus(selected) !== "confirmed" ? (
                    <Button
                      size="sm"
                      onClick={() => {
                        addQuestion(project.id, {
                          text: selected.clarificationQuestion ?? `Could you clarify: ${selected.title.toLowerCase()}?`,
                          dimension: selected.dimension,
                          priority: selected.priority,
                          findingId: selected.id,
                        });
                        toast.success("Added to Decision Room");
                      }}
                    >
                      <MessageSquarePlus /> Add to Decision Room
                    </Button>
                  ) : null}
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={rejecting !== null}
        onOpenChange={(o) => !o && setRejecting(null)}
        title="Reject this finding?"
        description="Use this when the finding is wrong or does not apply to this project. It leaves the scope, the brief and the scores, and stays listed under “rejected” so you can restore it."
        confirmLabel="Reject finding"
        onConfirm={() => {
          if (!rejecting) return;
          rejectFinding(project.id, rejecting.id, null);
          setSelectedId(null);
          toast.success(`“${rejecting.title}” rejected`, { description: "You can restore it from the bottom of the findings list." });
        }}
      />
      <FindingEditDialog projectId={project.id} finding={editing ?? null} open={editing !== undefined} onOpenChange={(o) => !o && setEditing(undefined)} />
    </div>
  );
}
