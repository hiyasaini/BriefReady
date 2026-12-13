"use client";
import { useMemo, useRef } from "react";
import { cn } from "@/lib/cn";
import { detectSensitive } from "@/lib/privacy";
import { detectVagueTerms } from "@/lib/vague-terms";

/**
 * Textarea with a live, rule-based pre-scan rendered underneath it
 * (mirror technique): vague terms get an amber underline, emails and phone
 * numbers a violet tint. The text itself is never changed.
 */
export function RequestEditor({
  value,
  onChange,
  maskEnabled,
  invalid,
  describedBy,
}: {
  value: string;
  onChange: (v: string) => void;
  maskEnabled: boolean;
  invalid?: boolean;
  describedBy?: string;
}) {
  const mirror = useRef<HTMLDivElement>(null);
  const parts = useMemo(() => {
    const marks = [
      ...detectVagueTerms(value).map((h) => ({ start: h.start, end: h.end, kind: "vague" as const })),
      ...detectSensitive(value).map((h) => ({ start: h.start, end: h.end, kind: "pii" as const })),
    ].sort((a, b) => a.start - b.start);
    const out: Array<{ text: string; kind?: "vague" | "pii" }> = [];
    let cur = 0;
    for (const m of marks) {
      if (m.start < cur) continue;
      out.push({ text: value.slice(cur, m.start) });
      out.push({ text: value.slice(m.start, m.end), kind: m.kind });
      cur = m.end;
    }
    out.push({ text: value.slice(cur) + "\n" });
    return out;
  }, [value]);

  const shared = "px-5 py-4 font-sans text-[16px] leading-[1.75] whitespace-pre-wrap break-words";
  return (
    <div className={cn("relative rounded-xl border bg-white transition-[border-color,box-shadow] focus-within:border-violet focus-within:ring-[3px] focus-within:ring-violet/15", invalid ? "border-missing" : "border-line-2")}>
      <div ref={mirror} aria-hidden className={cn(shared, "pointer-events-none absolute inset-0 overflow-hidden text-transparent")}>
        {parts.map((p, i) =>
          p.kind ? (
            <mark key={i} className={cn("rounded-[3px] text-transparent", p.kind === "vague" ? "bg-unclear/20 shadow-[inset_0_-2px_0_var(--color-unclear)]" : maskEnabled ? "bg-violet/20 shadow-[inset_0_-2px_0_var(--color-violet)]" : "bg-missing/15 shadow-[inset_0_-2px_0_var(--color-missing)]")}>
              {p.text}
            </mark>
          ) : (
            <span key={i}>{p.text}</span>
          ),
        )}
      </div>
      <textarea
        id="client-request"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onScroll={(e) => {
          if (mirror.current) mirror.current.scrollTop = e.currentTarget.scrollTop;
        }}
        placeholder={"Paste the client's message exactly as you received it.\n\nFor example: “Hi! I need a website for my bakery, something modern. Can we launch before Diwali?”"}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        spellCheck={false}
        className={cn(shared, "relative block min-h-[340px] w-full resize-y bg-transparent text-ink caret-violet-ink placeholder:text-faint focus:outline-none lg:min-h-[420px]")}
      />
    </div>
  );
}
