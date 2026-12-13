import { cn } from "@/lib/cn";
import type { ClarityLevel } from "@/lib/scoring";

const COLOR: Record<ClarityLevel, string> = { high: "#5F9E7C", partial: "#D6A24E", low: "#A94F48", insufficient: "#C9B8AC" };

/** Small circular gauge for a real, computed clarity score. */
export function ClarityRing({ score, level, size = 44, stroke = 4, className, dark = false }: { score: number; level: ClarityLevel; size?: number; stroke?: number; className?: string; dark?: boolean }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className={cn("relative grid shrink-0 place-items-center", className)} style={{ width: size, height: size }} role="img" aria-label={`Clarity ${score}%`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={dark ? "rgba(255,255,255,0.1)" : "var(--color-cream-2)"} strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={COLOR[level]} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)} style={{ transition: "stroke-dashoffset 600ms cubic-bezier(.2,.8,.2,1)" }} />
      </svg>
      <span className={cn("absolute font-mono font-medium", size >= 64 ? "text-[15px]" : "text-[11px]", dark ? "text-white" : "text-ink")}>{score}</span>
    </div>
  );
}
