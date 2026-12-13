"use client";
import { Check, X } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";

export type StageKey = "reading" | "extracting" | "vague" | "validating" | "preparing";
export type StageState = "pending" | "active" | "done" | "error";

export const STAGES: Array<{ key: StageKey; label: string; hint: string }> = [
  { key: "reading", label: "Reading client request", hint: "Applying the Privacy Mask on the server" },
  { key: "extracting", label: "Extracting requirements", hint: "Gemini is classifying what the client said" },
  { key: "vague", label: "Detecting vague language", hint: "Rule list plus AI suggestions" },
  { key: "validating", label: "Validating evidence quotes", hint: "Quote Guard checks every quote against your text" },
  { key: "preparing", label: "Preparing project brief", hint: "Building the draft from confirmed facts only" },
];

/** Compact vertical list (used in dialogs). */
export function AnalysisProgress({ states, details }: { states: Record<StageKey, StageState>; details: Partial<Record<StageKey, string>> }) {
  return (
    <ol className="space-y-1" aria-live="polite" aria-label="Analysis progress">
      {STAGES.map((s, i) => {
        const st = states[s.key];
        return (
          <li key={s.key} className={cn("flex items-start gap-3 rounded-lg px-3 py-2.5 transition-colors", st === "active" && "bg-violet/15")}>
            <StageDot state={st} n={i + 1} />
            <div className="min-w-0">
              <div className={cn("text-[14px] font-medium", st === "pending" ? "text-faint" : "text-ink")}>
                {s.label}
                <span className="sr-only">: {st}</span>
              </div>
              <div className="text-[12.5px] text-muted">{details[s.key] ?? s.hint}</div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function StageDot({ state, n, dark = false }: { state: StageState; n: number; dark?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "relative mt-0.5 grid size-7 shrink-0 place-items-center rounded-full border font-mono text-[11px] transition-colors duration-300",
        state === "done" && "border-confirmed bg-confirmed text-white",
        state === "active" && (dark ? "border-violet bg-charcoal text-white" : "border-violet bg-white text-violet-ink"),
        state === "pending" && (dark ? "border-white/15 bg-white/[0.03] text-white/35" : "border-line-2 bg-white text-faint"),
        state === "error" && "border-missing bg-missing text-white",
      )}
    >
      {state === "done" ? <Check className="size-3.5" strokeWidth={3} /> : state === "error" ? <X className="size-3.5" strokeWidth={3} /> : n}
      {state === "active" ? <span className="absolute inset-[-5px] animate-ping rounded-full border border-violet/50" /> : null}
    </span>
  );
}

/** Large pipeline visualisation shown while a real analysis runs. */
export function AnalysisPipeline({ states, details, text }: { states: Record<StageKey, StageState>; details: Partial<Record<StageKey, string>>; text: string }) {
  const reduce = useReducedMotion();
  const done = STAGES.filter((s) => states[s.key] === "done").length;
  const activeIdx = STAGES.findIndex((s) => states[s.key] === "active" || states[s.key] === "error");
  const progress = Math.min(1, (done + (activeIdx >= 0 ? 0.5 : 0)) / STAGES.length);
  const active = STAGES[activeIdx] ?? STAGES[STAGES.length - 1];
  const failed = STAGES.some((s) => states[s.key] === "error");

  return (
    <div className="fx-card surface-dark relative overflow-hidden rounded-2xl p-6 md:p-8" aria-live="polite" aria-label="Analysis progress">
      <div aria-hidden className="grid-lines absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_at_top,black,transparent_75%)]" />
      <div className="relative">
        <div className="flex items-center justify-between">
          <span className="t-eyebrow text-white/45">{failed ? "Analysis stopped" : done === STAGES.length ? "Complete" : "Analysing"}</span>
          <span className="font-mono text-[12px] text-white/45">{done}/{STAGES.length} stages</span>
        </div>
        <h2 className="mt-3 text-[26px] font-semibold leading-tight text-white">{failed ? "Something went wrong" : active.label}</h2>
        <p className="mt-1.5 text-[14px] text-white/55">{details[active.key] ?? active.hint}</p>

        {/* track */}
        <div className="relative mt-9">
          <div className="absolute left-[14px] right-[14px] top-[13px] h-[2px] rounded-full bg-white/10" />
          <motion.div
            className={cn("absolute left-[14px] top-[13px] h-[2px] rounded-full", failed ? "bg-missing" : "bg-[linear-gradient(90deg,#C78C86,#D98F76,#EBD6BD)]")}
            initial={false}
            animate={{ width: `calc((100% - 28px) * ${progress})` }}
            transition={{ duration: reduce ? 0 : 0.6, ease: [0.2, 0.8, 0.2, 1] }}
          />
          <ol className="relative grid grid-cols-5 gap-2">
            {STAGES.map((s, i) => (
              <li key={s.key} className="flex flex-col items-start" aria-label={`${s.label}: ${states[s.key]}`}>
                <StageDot state={states[s.key]} n={i + 1} dark />
                <span className={cn("mt-3 hidden text-[12.5px] font-medium leading-snug md:block", states[s.key] === "pending" ? "text-white/35" : "text-white/90")}>{s.label}</span>
                <span className="mt-1 hidden font-mono text-[10.5px] leading-snug text-white/40 lg:block">{states[s.key] === "done" ? details[s.key] ?? "Done" : states[s.key] === "active" ? "In progress…" : ""}</span>
              </li>
            ))}
          </ol>
        </div>

        {/* request being read */}
        <div className="fx-card fx-dark relative mt-9 overflow-hidden rounded-xl border border-white/10 bg-white/[0.03] p-5">
          <div className="t-eyebrow mb-2 text-white/35">Client request</div>
          <p className="line-clamp-5 whitespace-pre-wrap text-[14.5px] leading-relaxed text-white/75">{text}</p>
          {!failed && !reduce && done < STAGES.length ? (
            <motion.div aria-hidden className="absolute inset-x-0 h-16 bg-gradient-to-b from-transparent via-violet/15 to-transparent" initial={{ top: "-20%" }} animate={{ top: "110%" }} transition={{ duration: 2.2, repeat: Infinity, ease: "linear" }} />
          ) : null}
        </div>
      </div>
    </div>
  );
}
