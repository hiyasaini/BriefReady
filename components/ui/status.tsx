"use client";
import * as Popover from "@radix-ui/react-popover";
import { AlertTriangle, Check, CircleDashed, HelpCircle, Info, Lightbulb, PenLine, ShieldCheck, ShieldQuestion } from "lucide-react";
import { DIMENSION_META } from "@/lib/checklist";
import { cn } from "@/lib/cn";
import type { Dimension, FindingStatus, Priority, Verification } from "@/lib/schemas";

export const STATUS_META: Record<FindingStatus, { label: string; cls: string; dot: string; Icon: typeof Check }> = {
  confirmed: { label: "Confirmed", cls: "bg-confirmed-bg text-confirmed-ink", dot: "bg-confirmed", Icon: Check },
  unclear: { label: "Unclear", cls: "bg-unclear-bg text-unclear-ink", dot: "bg-unclear", Icon: HelpCircle },
  missing: { label: "Missing", cls: "bg-missing-bg text-missing-ink", dot: "bg-missing", Icon: CircleDashed },
  suggested: { label: "Suggested", cls: "bg-suggested-bg text-suggested-ink", dot: "bg-suggested", Icon: Lightbulb },
};

export function StatusBadge({ status, className, size = "md" }: { status: FindingStatus; className?: string; size?: "sm" | "md" }) {
  const m = STATUS_META[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full font-medium",
        size === "sm" ? "px-2 py-0.5 text-[11.5px]" : "px-2.5 py-1 text-[12px]",
        m.cls,
        className,
      )}
    >
      <m.Icon aria-hidden className={size === "sm" ? "size-3" : "size-3.5"} strokeWidth={2.4} />
      {m.label}
    </span>
  );
}

/** Plain-English meaning of each status, shown when a status is clicked. */
export const STATUS_MEANING: Record<FindingStatus, string> = {
  confirmed: "The client stated this clearly, and the quote was found word for word in their message.",
  unclear: "The client mentioned it, but the wording can mean different things. Ask before you rely on it.",
  missing: "The request does not mention this decision at all. It has to be agreed with the client.",
  suggested: "An idea from the AI, not something the client asked for. It is never counted as agreed scope.",
};

export function ManualTag({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full bg-manual-bg px-2 py-0.5 text-[11px] font-medium text-manual-ink", className)}>
      <PenLine aria-hidden className="size-3" /> Manually added
    </span>
  );
}

/** A status that explains itself: click to see what it means and why this finding has it. */
export function StatusExplain({ status, reason, verification, manual }: { status: FindingStatus; reason?: string; verification?: Verification; manual?: boolean }) {
  const m = STATUS_META[status];
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button type="button" aria-label={`${m.label}: what this means`} className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium outline-none transition-shadow hover:shadow-[0_0_0_3px_rgba(0,0,0,0.05)] focus-visible:ring-2 focus-visible:ring-violet", m.cls)}>
          <m.Icon aria-hidden className="size-3.5" strokeWidth={2.4} />
          {m.label}
          <Info aria-hidden className="size-3 opacity-60" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content side="bottom" align="start" sideOffset={6} className="z-50 w-80 rounded-xl border border-line bg-white p-4 text-[13px] leading-relaxed shadow-pop data-[state=open]:animate-in">
          <div className="flex items-center gap-2 font-semibold"><span className={cn("size-2 rounded-full", m.dot)} /> {m.label}</div>
          <p className="mt-1.5 text-ink-2">{STATUS_MEANING[status]}</p>
          {reason ? (
            <>
              <div className="t-eyebrow mt-3 text-muted">Why this finding</div>
              <p className="mt-1 text-ink-2">{reason}</p>
            </>
          ) : null}
          {verification === "unverified" ? <p className="mt-2 text-[12px] text-missing-ink">Its quote could not be found in the message, so it counts as half until you check it.</p> : null}
          {manual ? <p className="mt-2 text-[12px] text-manual-ink">You added this finding yourself.</p> : null}
          <Popover.Arrow className="fill-white" />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function VerificationBadge({ v, source }: { v: Verification; source?: "request" | "answer" }) {
  if (v === "not_applicable") return null;
  if (v === "verified")
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-confirmed/30 bg-white px-1.5 py-0.5 font-mono text-[10.5px] font-medium uppercase tracking-wide text-confirmed-ink">
        <ShieldCheck aria-hidden className="size-3" /> {source === "answer" ? "Verified in reply" : "Source verified"}
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-missing/30 bg-white px-1.5 py-0.5 font-mono text-[10.5px] font-medium uppercase tracking-wide text-missing-ink">
      <ShieldQuestion aria-hidden className="size-3" /> Unverified · review
    </span>
  );
}

export function DimensionTag({ d, className }: { d: Dimension; className?: string }) {
  return (
    <span className={cn("inline-flex items-center rounded-md border border-line bg-paper px-1.5 py-0.5 text-[11.5px] font-medium text-ink-2", className)}>
      {DIMENSION_META[d].label}
    </span>
  );
}

const PRI: Record<Priority, string> = { high: "text-missing-ink", medium: "text-unclear-ink", low: "text-muted" };
export function PriorityTag({ p }: { p: Priority }) {
  return (
    <span className={cn("inline-flex items-center gap-1 font-mono text-[11px] font-medium uppercase tracking-wide", PRI[p])}>
      <span aria-hidden className="flex gap-[2px]">
        {[0, 1, 2].map((i) => (
          <span key={i} className={cn("h-2.5 w-[3px] rounded-sm", i < (p === "high" ? 3 : p === "medium" ? 2 : 1) ? "bg-current" : "bg-current opacity-20")} />
        ))}
      </span>
      {p}
    </span>
  );
}

export function Notice({ tone = "info", title, children, className }: { tone?: "info" | "warning" | "danger" | "success"; title?: string; children: React.ReactNode; className?: string }) {
  const styles = {
    info: "border-violet/25 bg-suggested-bg/60 text-ink",
    warning: "border-unclear/40 bg-unclear-bg/70 text-ink",
    danger: "border-missing/30 bg-missing-bg/70 text-ink",
    success: "border-confirmed/30 bg-confirmed-bg/70 text-ink",
  }[tone];
  const Icon = tone === "success" ? ShieldCheck : AlertTriangle;
  return (
    <div role={tone === "danger" ? "alert" : "status"} className={cn("flex gap-3 rounded-lg border px-4 py-3 text-[13.5px] leading-relaxed", styles, className)}>
      <Icon aria-hidden className="mt-0.5 size-4 shrink-0 opacity-70" />
      <div>
        {title ? <div className="font-semibold">{title}</div> : null}
        <div className="text-ink-2">{children}</div>
      </div>
    </div>
  );
}
