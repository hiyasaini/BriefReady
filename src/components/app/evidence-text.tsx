"use client";
import { useEffect, useMemo, useRef } from "react";
import { cn } from "@/lib/cn";

export interface Mark {
  id: string; // finding or flag id
  start: number;
  end: number;
  tone: "confirmed" | "unclear" | "vague";
  label: string;
}

/**
 * Renders source text with non-destructive highlights. Text is split at every
 * mark boundary; the original characters are always rendered unchanged.
 */
export function EvidenceText({ text, marks, activeIds, onSelect, className }: { text: string; marks: Mark[]; activeIds: string[]; onSelect?: (id: string) => void; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const segments = useMemo(() => {
    const valid = marks.filter((m) => m.start >= 0 && m.end <= text.length && m.end > m.start && text.slice(m.start, m.end).length > 0);
    const cuts = new Set<number>([0, text.length]);
    valid.forEach((m) => {
      cuts.add(m.start);
      cuts.add(m.end);
    });
    const points = [...cuts].sort((a, b) => a - b);
    const out: Array<{ start: number; end: number; covering: Mark[] }> = [];
    for (let i = 0; i < points.length - 1; i++) {
      const [s, e] = [points[i], points[i + 1]];
      if (s === e) continue;
      out.push({ start: s, end: e, covering: valid.filter((m) => m.start <= s && m.end >= e) });
    }
    return out;
  }, [text, marks]);

  useEffect(() => {
    if (!activeIds.length) return;
    const el = ref.current?.querySelector<HTMLElement>('[data-active="true"]');
    el?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
  }, [activeIds]);

  return (
    <div ref={ref} className={cn("whitespace-pre-wrap break-words text-[15.5px] leading-[1.85] text-ink", className)}>
      {segments.map((seg) => {
        const chunk = text.slice(seg.start, seg.end);
        if (!seg.covering.length) return <span key={seg.start}>{chunk}</span>;
        const active = seg.covering.find((m) => activeIds.includes(m.id));
        const primary = active ?? seg.covering.find((m) => m.tone !== "vague") ?? seg.covering[0];
        return (
          <mark
            key={seg.start}
            className={cn("evidence-mark bg-transparent text-inherit", onSelect && "cursor-pointer")}
            data-tone={primary.tone}
            data-active={active ? "true" : undefined}
            title={seg.covering.map((m) => m.label).join(" · ")}
            onClick={onSelect ? () => onSelect(primary.id) : undefined}
          >
            {chunk}
          </mark>
        );
      })}
    </div>
  );
}
