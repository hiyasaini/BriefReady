"use client";
import { Crystal } from "./crystal";
export { Crystal };
import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRight } from "lucide-react";
import { PORTALS, type Portal } from "./world/portals";
import { useActiveProject } from "@/lib/store";
import { cn } from "@/lib/cn";

const STEP = 360 / PORTALS.length;


export function ClarityWorld() {
  const reduce = useReducedMotion();
  const project = useActiveProject();
  const [active, setActive] = useState(0);
  const [hover, setHover] = useState<number | null>(null);
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);
  const [turn, setTurn] = useState(0); // accumulated rotation so the ring takes the short way round

  const select = useCallback((i: number) => {
    setActive((prev) => {
      let diff = (i - prev) % PORTALS.length;
      if (diff > PORTALS.length / 2) diff -= PORTALS.length;
      if (diff < -PORTALS.length / 2) diff += PORTALS.length;
      setTurn((t) => t - diff * STEP);
      return i;
    });
  }, []);

  const onKey = (e: React.KeyboardEvent, i: number) => {
    const next = e.key === "ArrowRight" ? (i + 1) % PORTALS.length : e.key === "ArrowLeft" ? (i + PORTALS.length - 1) % PORTALS.length : null;
    if (next === null) return;
    e.preventDefault();
    select(next);
    buttons.current[next]?.focus();
  };

  const p = PORTALS[active];
  const href = (x: Portal) => (x.seg === null ? "/app/new" : project ? `/app/p/${project.id}/${x.seg}` : `/app/projects?next=${x.seg}`);

  return (
    <div data-world className="grid items-center gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
      {/* orbit (desktop): every portal faces the viewer; depth comes from position, scale and light */}
      <div className="relative hidden h-[540px] lg:block">
        <div aria-hidden className="absolute inset-x-[4%] bottom-[70px] h-[150px] rounded-[50%] border border-white/10 bg-[radial-gradient(closest-side,rgba(217,143,118,0.22),transparent)]" />
        <div aria-hidden className="absolute inset-x-[18%] bottom-[98px] h-[94px] rounded-[50%] border border-dashed border-white/10" />
        {PORTALS.map((x, i) => {
          const theta = ((i * STEP + turn) * Math.PI) / 180;
          const depth = Math.cos(theta); // 1 = front, -1 = back
          const k = (depth + 1) / 2;
          const isActive = i === active;
          return (
            <div
              key={x.n}
              className="absolute left-1/2 top-[54%]"
              style={{
                transform: `translate(-50%, -50%) translate(${Math.sin(theta) * 300}px, ${depth * 46}px) scale(${0.62 + 0.38 * k})`,
                zIndex: Math.round(depth * 10) + 20,
                opacity: 0.38 + 0.62 * k,
                filter: `blur(${(1 - k) * 1.2}px)`,
                transition: reduce ? "none" : "transform 900ms cubic-bezier(0.22,1,0.36,1), opacity 900ms, filter 900ms",
              }}
            >
              <button
                ref={(el) => { buttons.current[i] = el; }}
                onClick={() => select(i)}
                onKeyDown={(e) => onKey(e, i)}
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
                aria-pressed={isActive}
                aria-label={`Portal ${x.n}: ${x.stage}, ${x.feature}`}
                className={cn(
                  "group relative flex h-[236px] w-[156px] flex-col items-center justify-end overflow-hidden rounded-t-[78px] rounded-b-[14px] border pb-5 text-center outline-none transition-[border-color,box-shadow,background-color,transform] duration-300 focus-visible:ring-2 focus-visible:ring-coral",
                  isActive
                    ? "border-coral/80 bg-[linear-gradient(180deg,rgba(217,143,118,0.32),rgba(169,79,72,0.22)_55%,rgba(50,29,39,0.9))] shadow-[0_0_60px_-10px_rgba(217,143,118,0.7)]"
                    : hover === i
                      ? "-translate-y-1.5 border-white/45 bg-[linear-gradient(180deg,rgba(235,214,189,0.18),rgba(50,29,39,0.9))]"
                      : "border-white/15 bg-[linear-gradient(180deg,rgba(235,214,189,0.08),rgba(50,29,39,0.88))]",
                )}
              >
                <span aria-hidden className="absolute inset-x-4 top-4 h-[120px] rounded-t-[64px] border border-white/10" />
                <x.Icon className={cn("relative mb-auto mt-14 size-7 transition-colors", isActive ? "text-sand" : "text-white/55")} />
                <span className="relative font-mono text-[11px] text-white/45">{x.n}</span>
                <span className={cn("relative mt-1 font-display text-[19px] font-semibold", isActive ? "text-white" : "text-white/75")}>{x.stage}</span>
                <span className="relative mt-0.5 px-2 text-[11.5px] text-white/50">{x.feature}</span>
              </button>
            </div>
          );
        })}
        {/* the crystal sits at the centre of the orbit, between the front and back portals */}
        <div className="pointer-events-none absolute left-1/2 top-[40%] z-20 -translate-x-1/2 -translate-y-1/2">
          <Crystal className={cn("h-[250px] w-[132px] drop-shadow-[0_30px_60px_rgba(169,79,72,0.55)]", !reduce && "animate-float")} />
        </div>
        <p className="absolute bottom-0 left-0 right-0 text-center font-mono text-[11px] text-white/40">Click a portal, or use ← → to turn the world</p>
      </div>

      {/* stage selector (mobile / tablet) */}
      <div role="tablist" aria-label="Five stages" className="grid grid-cols-5 gap-1.5 lg:hidden">
        {PORTALS.map((x, i) => (
          <button key={x.n} role="tab" aria-selected={i === active} onClick={() => select(i)} className={cn("flex flex-col items-center gap-1 rounded-t-[28px] rounded-b-lg border px-1 py-3 text-[11px] transition-colors", i === active ? "border-coral/70 bg-terracotta/30 text-white" : "border-white/15 bg-white/[0.04] text-white/60")}>
            <x.Icon className="size-4" />
            <span className="font-medium">{x.stage}</span>
          </button>
        ))}
      </div>

      {/* contextual panel */}
      <motion.div key={p.n} initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="fx-card fx-dark rounded-2xl border border-white/10 bg-white/[0.05] p-7 backdrop-blur-sm" role="region" aria-label="Selected stage" aria-live="polite">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-xl bg-terracotta text-white"><p.Icon className="size-5" /></span>
          <div>
            <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-coral">Portal {p.n} · {p.stage}</div>
            <h3 className="font-display text-[24px] font-semibold text-white">{p.feature}</h3>
          </div>
        </div>
        <p className="mt-5 text-[16px] leading-relaxed text-white/80">{p.purpose}</p>
        <ul className="mt-4 space-y-2">
          {p.does.map((d) => (
            <li key={d} className="flex gap-2.5 text-[14px] text-white/65"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-coral" />{d}</li>
          ))}
        </ul>
        <div className="mt-7 flex flex-wrap items-center gap-3">
          <Link href={href(p)} className="inline-flex h-11 items-center gap-2 rounded-lg bg-terracotta px-5 text-[14px] font-medium text-white transition-colors hover:bg-terracotta-2">
            Enter {p.feature} <ArrowRight className="size-4" />
          </Link>
          <div className="flex gap-1">
            {PORTALS.map((x, i) => (
              <button key={x.n} onClick={() => select(i)} aria-label={`Show ${x.stage}`} className={cn("h-1.5 rounded-full transition-all", i === active ? "w-6 bg-coral" : "w-1.5 bg-white/25 hover:bg-white/50")} />
            ))}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
