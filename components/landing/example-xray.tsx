"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";
import { ScopeObservatory } from "@/components/app/scope-observatory";
import { DIMENSION_META } from "@/lib/checklist";
import { cn } from "@/lib/cn";
import { effectiveStatus, scoreScope } from "@/lib/scoring";
import type { Dimension, Finding, FindingStatus } from "@/lib/schemas";

/** A labelled example (not live AI output): the business-website sample, scored by the real scoring code. */
const EXAMPLE: Array<[Dimension, string, FindingStatus, string | null]> = [
  ["functionality", "Business website", "confirmed", "website for my business"],
  ["functionality", "Number of pages", "missing", null],
  ["functionality", "Features at launch", "missing", null],
  ["design", "Visual style", "unclear", "modern"],
  ["design", "Professional look", "unclear", "look professional"],
  ["design", "Logo, colours and fonts", "missing", null],
  ["content", "Who provides text and images", "missing", null],
  ["content", "Content and assets available", "missing", null],
  ["timeline", "Launch date", "unclear", "launch it soon"],
  ["timeline", "Number of revision rounds", "missing", null],
  ["responsibilities", "Who approves the work", "missing", null],
  ["responsibilities", "Maintenance after launch", "missing", null],
  ["technical", "Platform and integrations", "missing", null],
  ["technical", "Hosting and domain", "missing", null],
];

const FINDINGS = EXAMPLE.map(([dimension, title, status, quote], i) => ({
  id: `ex${i}`, dimension, title, status, verification: quote ? "verified" : "not_applicable",
  evidence: quote ? [{ source: "request", quote, start: 0, end: 0 }] : [], explanation: "", priority: "medium", origin: "ai",
})) as unknown as Finding[];

const STATUS_STYLE: Record<string, string> = {
  confirmed: "bg-confirmed-bg text-confirmed-ink",
  unclear: "bg-unclear-bg text-unclear-ink",
  missing: "bg-missing-bg text-missing-ink",
};

export function ExampleXRay() {
  const score = useMemo(() => scoreScope(FINDINGS), []);
  const [sel, setSel] = useState<Dimension>("design");
  const items = FINDINGS.filter((f) => f.dimension === sel);
  const d = score.dimensions.find((x) => x.dimension === sel)!;
  return (
    <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
      <div data-tilt="off" className="fx-card surface-dark rounded-3xl p-4 md:p-6">
        <ScopeObservatory dimensions={score.dimensions} findings={FINDINGS} selected={sel} onSelect={setSel} overall={score.overall} />
        <div className="mb-2 flex flex-wrap justify-center gap-4 font-mono text-[10.5px] text-white/55">
          <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-gradient-to-b from-[#a6e8c6] to-[#3f9a70]" /> Confirmed</span>
          <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-gradient-to-b from-[#f6cf8f]/70 to-[#a76b20]/70" /> Unclear</span>
          <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm border border-dashed border-coral" /> Missing</span>
        </div>
        <div role="tablist" aria-label="Example dimensions" className="mt-2 grid grid-cols-3 gap-1.5 md:grid-cols-6">
          {score.dimensions.map((x) => (
            <button key={x.dimension} role="tab" aria-selected={x.dimension === sel} onClick={() => setSel(x.dimension)} className={cn("rounded-lg px-2 py-2 text-[11.5px] font-medium transition-colors", x.dimension === sel ? "bg-white/15 text-white" : "text-white/55 hover:text-white")}>
              {DIMENSION_META[x.dimension].label}
            </button>
          ))}
        </div>
      </div>
      <div>
        <div className="t-eyebrow text-muted">Example · “I need a modern website for my business…”</div>
        <h3 className="mt-2 font-display text-[28px] font-semibold">{DIMENSION_META[sel].label} · {d.score}%</h3>
        <p className="mt-1 text-[14.5px] text-ink-2">{DIMENSION_META[sel].description}</p>
        <ul className="mt-5 space-y-2">
          {items.map((f) => {
            const st = effectiveStatus(f);
            return (
              <li key={f.id} className="fx-card flex items-center gap-3 rounded-xl border border-line bg-white px-4 py-3 shadow-card">
                <span className={cn("shrink-0 rounded-full px-2.5 py-0.5 text-[11.5px] font-medium capitalize", STATUS_STYLE[st])}>{st}</span>
                <span className="min-w-0 flex-1 text-[14px] font-medium">{f.title}</span>
                <span className="truncate font-mono text-[11.5px] text-muted">{f.evidence[0] ? `“${f.evidence[0].quote}”` : "not in the request"}</span>
              </li>
            );
          })}
        </ul>
        <p className="mt-4 text-[12.5px] text-muted">Example data, scored by the same rules the app uses: confirmed with a verified quote = 1 point, unclear = 0.5, missing = 0.</p>
        <Link href="/app/new?sample=business-website" className="mt-5 inline-flex items-center gap-2 text-[14px] font-medium text-coral-ink hover:underline">Analyse this request yourself <ArrowRight className="size-4" /></Link>
      </div>
    </div>
  );
}
