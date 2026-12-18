"use client";
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/cn";

/**
 * Scroll storytelling in five scenes, tied to what the product really does:
 * 1 Uncertainty: scattered fragments of a vague request
 * 2 Analysis: fragments connect
 * 3 Evidence: the quoted phrases light up
 * 4 Scope: fragments organise into the six dimensions
 * 5 Clarity: they form one crystalline structure
 */
const SCENES = [
  { k: "01", t: "Uncertainty", d: "A client message arrives in pieces: “modern”, “soon”, “all the features”. Nothing is decided yet." },
  { k: "02", t: "Analysis", d: "BriefReady reads the whole message and connects the pieces that belong together." },
  { k: "03", t: "Evidence", d: "Every finding is tied to the client's exact words. Quote Guard rejects anything that isn't really there." },
  { k: "04", t: "Scope", d: "The findings organise into six dimensions: functionality, design, content, timeline, responsibilities and technical." },
  { k: "05", t: "Clarity", d: "Gaps become questions, answers become evidence, and the scope becomes one clear, agreed structure." },
];

const DIMS = ["Functionality", "Design", "Content", "Timeline", "Responsibilities", "Technical"];
const WORDS = ["modern", "soon", "professional", "all the features", "website", "launch", "pages?", "content?", "budget?", "who approves?", "hosting?", "ASAP"];
const N = 30;
const W = 640, H = 520, CX = 320, CY = 255;

type Frag = { pts: string; s1: [number, number, number]; s3: boolean; s4: [number, number]; s5: [number, number, number]; dim: number };

function rng(seed: number) {
  let x = seed;
  return () => ((x = (x * 16807) % 2147483647) - 1) / 2147483646;
}

function buildFragments(): Frag[] {
  const r = rng(7);
  // final crystal: two rings of facets around the centre
  return Array.from({ length: N }, (_, i) => {
    const size = 10 + r() * 14;
    const a = r() * Math.PI * 2;
    const pts = [0, 1, 2].map((k) => { const aa = a + (k * 2 * Math.PI) / 3 + r() * 0.6; return `${(Math.cos(aa) * size).toFixed(1)},${(Math.sin(aa) * size).toFixed(1)}`; }).join(" ");
    const dim = i % 6;
    const da = -Math.PI / 2 + (dim * Math.PI * 2) / 6;
    const slot = Math.floor(i / 6);
    const ring = i < 18 ? 0 : 1;
    const ca = (i / N) * Math.PI * 2 * (ring ? 1 : 1.5);
    const cr = ring ? 52 + (i % 3) * 14 : 22 + (i % 4) * 9;
    return {
      pts,
      s1: [40 + r() * (W - 80), 40 + r() * (H - 80), r() * 360],
      s3: i % 5 === 0,
      s4: [CX + Math.cos(da) * 175 + (slot - 2) * 14, CY + Math.sin(da) * 150 + ((slot % 2) - 0.5) * 18],
      s5: [CX + Math.cos(ca) * cr * 0.75, CY + Math.sin(ca) * cr * 1.25, (ca * 180) / Math.PI],
      dim,
    };
  });
}

function Fragment({ f, p, i }: { f: Frag; p: MotionValue<number>; i: number }) {
  // scene stops: 0 → .25 → .5 → .75 → 1
  const x = useTransform(p, [0, 0.25, 0.5, 0.75, 1], [f.s1[0], f.s1[0] * 0.75 + CX * 0.25, f.s1[0] * 0.7 + CX * 0.3, f.s4[0], f.s5[0]]);
  const y = useTransform(p, [0, 0.25, 0.5, 0.75, 1], [f.s1[1], f.s1[1] * 0.75 + CY * 0.25, f.s1[1] * 0.7 + CY * 0.3, f.s4[1], f.s5[1]]);
  const rot = useTransform(p, [0, 0.75, 1], [f.s1[2], f.s1[2] * 0.3, f.s5[2]]);
  const glow = useTransform(p, [0.3, 0.42, 0.62, 0.72], [0, 1, 1, 0]);
  const opacity = useTransform(p, [0, 0.9, 1], [0.55, 0.85, 1]);
  const transform = useTransform([x, y, rot], ([a, b, c]) => `translate(${a}px, ${b}px) rotate(${c}deg)`);
  return (
    <motion.g style={{ transform, opacity }}>
      <polygon points={f.pts} fill={i % 3 === 0 ? "rgba(217,143,118,0.55)" : i % 3 === 1 ? "rgba(235,214,189,0.35)" : "rgba(199,140,134,0.45)"} stroke="rgba(255,243,230,0.6)" strokeWidth="0.8" />
      {f.s3 ? <motion.polygon points={f.pts} fill="#ffb07a" style={{ opacity: glow }} /> : null}
    </motion.g>
  );
}

function useNarrow() {
  const [n, setN] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023px)");
    const on = () => setN(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return n;
}

export function ScrollStory() {
  const narrow = useNarrow();
  const prefersReduced = useReducedMotion();
  // decide after hydration, so server and client render the same markup first
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const reduce = mounted && (Boolean(prefersReduced) || narrow);
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const frags = useMemo(buildFragments, []);
  const [scene, setScene] = useState(0);
  useMotionValueEvent(scrollYProgress, "change", (v) => setScene(Math.min(4, Math.max(0, Math.round(v * 4)))));
  /** Scroll to the point in the section where stage i is shown; the visual follows the scroll. */
  const goTo = (i: number) => {
    const el = ref.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const travel = el.offsetHeight - window.innerHeight;
    window.scrollTo({ top: top + (travel * i) / 4 + (i === 0 ? 0 : 2), behavior: prefersReduced ? "auto" : "smooth" });
  };
  const lines = useTransform(scrollYProgress, [0.12, 0.25, 0.62, 0.72], [0, 1, 1, 0]);
  const words = useTransform(scrollYProgress, [0, 0.12, 0.22], [1, 1, 0]);
  const dimLabels = useTransform(scrollYProgress, [0.62, 0.72, 0.85, 0.92], [0, 1, 1, 0]);
  const finalGlow = useTransform(scrollYProgress, [0.85, 1], [0, 1]);
  // backdrop: scattered and dim at "Uncertainty", gathering into one warm focus at "Clarity"
  const scatter = useTransform(scrollYProgress, [0, 0.35, 0.6], [1, 0.55, 0]);
  const focus = useTransform(scrollYProgress, [0.15, 0.6, 1], [0.15, 0.6, 1]);
  const focusScale = useTransform(scrollYProgress, [0, 1], [0.7, 1.15]);
  const floor = useTransform(scrollYProgress, [0, 0.5, 1], [0.3, 0.6, 0.85]);
  const rings = useTransform(scrollYProgress, [0.5, 0.75, 1], [0, 0.55, 0.9]);

  if (reduce) {
    return (
      <ol className="grid gap-3 md:grid-cols-5">
        {SCENES.map((s) => (
          <li key={s.k} className="fx-card fx-dark rounded-2xl border border-white/10 bg-white/[0.04] p-5">
            <div className="font-mono text-[11px] text-coral">{s.k}</div>
            <h3 className="mt-1 font-display text-[19px] font-semibold text-white">{s.t}</h3>
            <p className="mt-2 text-[13.5px] leading-relaxed text-white/60">{s.d}</p>
          </li>
        ))}
      </ol>
    );
  }

  return (
    <div ref={ref} className="relative h-[320vh]">
      <div className="sticky top-16 isolate grid h-[calc(100svh-4rem)] items-center gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
        <div aria-hidden className="pointer-events-none absolute inset-y-0 left-1/2 -z-10 w-screen -translate-x-1/2 overflow-hidden">
          {/* scattered glows: the vague request */}
          <motion.div style={{ opacity: scatter }} className="absolute inset-0">
            <div className="absolute left-[52%] top-[12%] size-[34vmin] rounded-full bg-[radial-gradient(circle,rgba(168,112,140,0.32),transparent_68%)] blur-2xl" />
            <div className="absolute left-[78%] top-[46%] size-[28vmin] rounded-full bg-[radial-gradient(circle,rgba(150,98,120,0.28),transparent_68%)] blur-2xl" />
            <div className="absolute left-[58%] top-[64%] size-[30vmin] rounded-full bg-[radial-gradient(circle,rgba(170,104,110,0.26),transparent_68%)] blur-2xl" />
          </motion.div>
          {/* one warm focus: the agreed scope */}
          <motion.div style={{ opacity: focus, scale: focusScale }} className="absolute left-[69%] top-1/2 size-[70vmin] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(242,150,108,0.34),rgba(217,143,118,0.12)_42%,transparent_70%)] blur-xl" />
          {/* rings that form around the structure */}
          <motion.svg style={{ opacity: rings }} viewBox="-100 -100 200 200" className="ss-rings absolute left-[69%] top-1/2 size-[64vmin] -translate-x-1/2 -translate-y-1/2">
            <circle r="96" fill="none" stroke="rgba(242,162,126,0.28)" strokeWidth="0.4" strokeDasharray="2 5" />
            <circle r="74" fill="none" stroke="rgba(242,162,126,0.22)" strokeWidth="0.35" />
            <circle r="52" fill="none" stroke="rgba(242,162,126,0.18)" strokeWidth="0.3" strokeDasharray="1 3" />
          </motion.svg>
          {/* grid floor, clearer as the scope takes shape */}
          <motion.div style={{ opacity: floor }} className="absolute inset-x-[-30%] bottom-[-12%] h-[60%] [perspective:520px] [perspective-origin:50%_0%] [mask-image:linear-gradient(to_top,black_15%,transparent_90%)]">
            <div className="ss-grid absolute inset-0 origin-top [transform:rotateX(62deg)]" />
          </motion.div>
        </div>
        <ol className="space-y-2" aria-label="Story stages">
          {SCENES.map((s, i) => (
            <li key={s.k}>
              <button
                type="button"
                onClick={() => goTo(i)}
                aria-current={i === scene ? "step" : undefined}
                aria-label={`Show stage ${s.k}: ${s.t}`}
                className={cn(
                  "fx-card fx-dark group w-full rounded-xl border px-5 py-4 text-left outline-none transition-all duration-500 focus-visible:ring-2 focus-visible:ring-coral",
                  i === scene ? "border-coral/50 bg-white/[0.06] shadow-[0_18px_40px_-24px_rgba(217,143,118,0.6)]" : "border-transparent opacity-45 hover:border-white/10 hover:bg-white/[0.03] hover:opacity-80",
                )}
              >
                <div className="flex items-baseline gap-3">
                  <span className="font-mono text-[11px] text-coral">{s.k}</span>
                  <h3 className="font-display text-[20px] font-semibold text-white">{s.t}</h3>
                  {i !== scene ? <span className="ml-auto font-mono text-[10px] uppercase tracking-[0.14em] text-white/0 transition-colors group-hover:text-white/50">View →</span> : null}
                </div>
                <p className={cn("overflow-hidden text-[14px] leading-relaxed text-white/65 transition-all duration-500", i === scene ? "mt-2 max-h-40" : "max-h-0")}>{s.d}</p>
              </button>
            </li>
          ))}
        </ol>
        <svg viewBox={`0 0 ${W} ${H}`} className="hidden h-auto max-h-[72svh] w-full lg:block" aria-hidden>
          <motion.g style={{ opacity: lines }} stroke="rgba(217,143,118,0.35)" strokeWidth="0.8">
            {frags.slice(0, 24).map((f, i) => {
              const g = frags[(i * 7 + 3) % N];
              return <line key={i} x1={f.s1[0] * 0.7 + CX * 0.3} y1={f.s1[1] * 0.7 + CY * 0.3} x2={g.s1[0] * 0.7 + CX * 0.3} y2={g.s1[1] * 0.7 + CY * 0.3} />;
            })}
          </motion.g>
          <motion.circle cx={CX} cy={CY} r={120} fill="url(#ss-glow)" style={{ opacity: finalGlow }} />
          <defs>
            <radialGradient id="ss-glow"><stop offset="0" stopColor="#ffb07a" stopOpacity="0.45" /><stop offset="1" stopColor="#ffb07a" stopOpacity="0" /></radialGradient>
          </defs>
          {frags.map((f, i) => <Fragment key={i} f={f} p={scrollYProgress} i={i} />)}
          <motion.g style={{ opacity: words }} fontFamily="IBM Plex Mono, monospace" fontSize="12" fill="rgba(255,255,255,0.75)">
            {WORDS.map((w, i) => { const fx = frags[i * 2].s1[0]; const right = fx > W - 160; return <text key={w} x={right ? fx - 14 : fx + 14} y={frags[i * 2].s1[1] - 12} textAnchor={right ? "end" : "start"}>“{w}”</text>; })}
          </motion.g>
          <motion.g style={{ opacity: dimLabels }} fontFamily="Inter, sans-serif" fontSize="13" fontWeight="600" fill="#ebd6bd" textAnchor="middle">
            {DIMS.map((d, i) => { const a = -Math.PI / 2 + (i * Math.PI * 2) / 6; return <text key={d} x={CX + Math.cos(a) * 175} y={CY + Math.sin(a) * 150 + 44}>{d}</text>; })}
          </motion.g>
        </svg>
      </div>
    </div>
  );
}
