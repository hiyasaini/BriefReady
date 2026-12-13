import { cn } from "@/lib/cn";

/** BriefReady mark: a brief (rounded rectangle) with a verified highlight line. */
export function LogoMark({ className, inverse = false }: { className?: string; inverse?: boolean }) {
  return (
    <svg viewBox="0 0 28 28" className={cn("size-7", className)} aria-hidden>
      <rect x="1" y="1" width="26" height="26" rx="7" fill={inverse ? "#FAF4EA" : "#321D27"} />
      <rect x="7" y="8" width="11" height="2.4" rx="1.2" fill={inverse ? "#321D27" : "#FAF4EA"} opacity="0.55" />
      <rect x="7" y="12.8" width="14" height="2.4" rx="1.2" fill="#D98F76" />
      <rect x="7" y="17.6" width="8" height="2.4" rx="1.2" fill={inverse ? "#321D27" : "#FAF4EA"} opacity="0.55" />
      <circle cx="21" cy="19" r="2.2" fill="#EBD6BD" />
    </svg>
  );
}

export function Logo({ inverse = false, className }: { inverse?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark inverse={inverse} />
      <span className={cn("font-display text-[17px] font-semibold tracking-tight", inverse ? "text-white" : "text-ink")}>BriefReady</span>
    </span>
  );
}
