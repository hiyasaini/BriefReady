"use client";
import { Check, CircleDashed, ClipboardCopy, HelpCircle } from "lucide-react";
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import { useEffect, useRef, useState } from "react";

/**
 * THE CLARITY ENGINE
 * A vague, fragmented request enters a glass prism (CSS 3D) and is separated,
 * like light, into three verified streams: Confirmed, Unclear and Missing,
 * which then settle into a structured project scope.
 * Pure DOM/SVG/CSS 3D: no WebGL, so there is nothing to fall back from.
 * Illustrative only: uses the public sample request, not user data.
 */

const W = 660;
const H = 640;

const FRAGMENTS = [
  { t: "“I need a modern website…”", x: 0, y: 118, r: -3, d: 0 },
  { t: "…for my business", x: 34, y: 188, r: 2, d: 0.6 },
  { t: "ASAP!!", x: 6, y: 254, r: -5, d: 1.2 },
  { t: "make it professional…", x: 22, y: 318, r: 3, d: 0.3 },
  { t: "launch it soon?", x: 52, y: 386, r: -2, d: 0.9 },
];
// Right edge of each fragment chip (monospace 12.5px ≈ 7.5px per character + padding).
const FRAG_ANCHORS = FRAGMENTS.map((f) => [f.x + f.t.length * 7.5 + 26, f.y + 17]);
const PRISM = { x: 292, y: 262 };

const FINDINGS = [
  { t: "Business website", s: "Confirmed", y: 118, c: "#5F9E7C", bg: "bg-confirmed-bg", ink: "text-confirmed-ink", I: Check },
  { t: "Modern", s: "Unclear", y: 186, c: "#D6A24E", bg: "bg-unclear-bg", ink: "text-unclear-ink", I: HelpCircle },
  { t: "Launch date", s: "Unclear", y: 254, c: "#D6A24E", bg: "bg-unclear-bg", ink: "text-unclear-ink", I: HelpCircle },
  { t: "Number of pages", s: "Missing", y: 322, c: "#A94F48", bg: "bg-missing-bg", ink: "text-missing-ink", I: CircleDashed },
];
const CARD_X = 416;
const CARD_W = 240;

function useScale(ref: React.RefObject<HTMLDivElement | null>) {
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setScale(Math.min(1.15, e.contentRect.width / W)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return scale;
}

function Prism({ animate }: { animate: boolean }) {
  const s = 116; // face width
  const h = 148; // prism height
  const apothem = s / (2 * Math.tan(Math.PI / 3));
  const face =
    "absolute left-0 top-0 border border-white/30 bg-[linear-gradient(160deg,rgba(255,255,255,0.26),rgba(255,255,255,0.04)_45%,rgba(217,143,118,0.22))] shadow-[inset_0_0_24px_rgba(255,255,255,0.08)]";
  return (
    <div className="relative" style={{ width: s, height: h, perspective: 900 }}>
      <div aria-hidden className="absolute left-1/2 top-1/2 h-24 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[linear-gradient(180deg,#D98F76,#C78C86_55%,#EBD6BD)] opacity-70 blur-md" />
      <div
        className={animate ? "animate-spin-slow" : ""}
        style={{ width: s, height: h, transformStyle: "preserve-3d", transform: animate ? undefined : "rotateX(-14deg) rotateY(-28deg)" }}
      >
        {[0, 120, 240].map((deg, i) => (
          <div key={deg} className={face} style={{ width: s, height: h, transform: `rotateY(${deg}deg) translateZ(${apothem}px)`, opacity: i === 0 ? 1 : 0.85 }}>
            <div className="absolute inset-y-0 left-1/3 w-px bg-gradient-to-b from-transparent via-white/40 to-transparent" />
          </div>
        ))}
        {[-1, 1].map((dir) => {
          const th = s * 0.866; // triangle height
          return (
            <div
              key={dir}
              className="absolute left-0 border border-white/25 bg-white/[0.08]"
              style={{
                width: s,
                height: th,
                top: (h - th) / 2,
                clipPath: "polygon(50% 0%, 100% 100%, 0% 100%)",
                // Lay the triangle flat, centre its centroid on the prism axis, then move it to the top or bottom.
                transform: `translateY(${(dir * h) / 2}px) rotateX(90deg) translateY(${-th / 6}px)`,
              }}
            />
          );
        })}
      </div>
    </div>
  );
}

export function ClarityEngine() {
  const reduce = useReducedMotion() ?? false;
  const wrap = useRef<HTMLDivElement>(null);
  const scale = useScale(wrap);
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rx = useSpring(useTransform(my, [-0.5, 0.5], [5, -5]), { stiffness: 80, damping: 18 });
  const ry = useSpring(useTransform(mx, [-0.5, 0.5], [-7, 7]), { stiffness: 80, damping: 18 });

  const appear = (delay: number, y = 8) =>
    reduce ? {} : { initial: { opacity: 0, y }, animate: { opacity: 1, y: 0 }, transition: { delay, duration: 0.6, ease: [0.2, 0.8, 0.2, 1] as const } };
  const draw = (delay: number) =>
    reduce ? {} : { initial: { pathLength: 0, opacity: 0 }, animate: { pathLength: 1, opacity: 1 }, transition: { delay, duration: 0.9, ease: [0.65, 0, 0.35, 1] as const } };

  return (
    <div
      ref={wrap}
      className="relative w-full select-none"
      style={{ height: H * scale }}
      onPointerMove={(e) => {
        if (reduce) return;
        const r = e.currentTarget.getBoundingClientRect();
        mx.set((e.clientX - r.left) / r.width - 0.5);
        my.set((e.clientY - r.top) / r.height - 0.5);
      }}
      onPointerLeave={() => {
        mx.set(0);
        my.set(0);
      }}
      role="img"
      aria-label="The Clarity Engine: a vague client message passes through BriefReady and separates into a confirmed business website, unclear words like modern and launch date, and a missing page count, which become a clear project scope with questions ready to send."
    >
      <motion.div
        className="absolute left-1/2 top-0 origin-top"
        style={{ width: W, height: H, x: "-50%", scale, rotateX: rx, rotateY: ry, transformPerspective: 1400 }}
      >
        {/* glow behind prism */}
        <div aria-hidden className="absolute rounded-full blur-3xl" style={{ left: PRISM.x - 150, top: PRISM.y - 140, width: 300, height: 280, background: "radial-gradient(circle, rgba(217,143,118,0.5), rgba(169,79,72,0.28) 45%, transparent 70%)" }} />

        {/* connectors */}
        <svg aria-hidden className="absolute inset-0 overflow-visible" width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
          <defs>
            <linearGradient id="ce-in" x1="0" x2="1">
              <stop offset="0" stopColor="#fff" stopOpacity="0.05" />
              <stop offset="1" stopColor="#fff" stopOpacity="0.55" />
            </linearGradient>
            {FINDINGS.map((f, i) => (
              <linearGradient key={i} id={`ce-out-${i}`} x1="0" x2="1">
                <stop offset="0" stopColor="#fff" stopOpacity="0.7" />
                <stop offset="1" stopColor={f.c} stopOpacity="0.95" />
              </linearGradient>
            ))}
            <linearGradient id="ce-down" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#C78C86" stopOpacity="0.7" />
              <stop offset="1" stopColor="#EBD6BD" stopOpacity="0.8" />
            </linearGradient>
          </defs>
          {FRAG_ANCHORS.map(([x, y], i) => (
            <motion.path key={i} d={`M${x} ${y} C ${x + 50} ${y}, ${PRISM.x - 80} ${PRISM.y}, ${PRISM.x - 46} ${PRISM.y}`} stroke="url(#ce-in)" strokeWidth="1.1" fill="none" {...draw(0.5 + i * 0.08)} />
          ))}
          {FINDINGS.map((f, i) => (
            <g key={i}>
              <motion.path d={`M${PRISM.x + 48} ${PRISM.y} C ${PRISM.x + 96} ${PRISM.y}, ${CARD_X - 50} ${f.y + 18}, ${CARD_X} ${f.y + 18}`} stroke={`url(#ce-out-${i})`} strokeWidth="1.6" fill="none" {...draw(1.3 + i * 0.12)} />
              {!reduce ? (
                <path d={`M${PRISM.x + 48} ${PRISM.y} C ${PRISM.x + 96} ${PRISM.y}, ${CARD_X - 50} ${f.y + 18}, ${CARD_X} ${f.y + 18}`} stroke={f.c} strokeWidth="2" strokeDasharray="3 45" strokeLinecap="round" fill="none" className="animate-beam" opacity="0.9" />
              ) : null}
            </g>
          ))}
          <motion.path d={`M${CARD_X + 120} 360 C ${CARD_X + 120} 392, ${CARD_X + 56} 394, ${CARD_X + 56} 428`} stroke="url(#ce-down)" strokeWidth="1.6" fill="none" {...draw(2.1)} />
        </svg>

        {/* stage labels */}
        {[
          { t: "01 · Client request", x: 0, y: 72, d: 0.1 },
          { t: "02 · Evidence detected", x: CARD_X, y: 72, d: 1.2 },
        ].map((l) => (
          <motion.div key={l.t} {...appear(l.d)} className="absolute font-mono text-[10.5px] uppercase tracking-[0.18em] text-white/45" style={{ left: l.x, top: l.y }}>
            {l.t}
          </motion.div>
        ))}

        {/* 01 fragments */}
        {FRAGMENTS.map((f, i) => (
          <motion.div key={f.t} {...appear(0.15 + i * 0.07, 12)} className="absolute" style={{ left: f.x, top: f.y }}>
            <div className={reduce ? "" : "animate-float"} style={{ animationDelay: `${f.d}s` }}>
              <div
                className="rounded-md border border-white/12 bg-white/[0.06] px-3 py-2 font-mono text-[12.5px] text-white/80 shadow-[0_10px_30px_-12px_rgba(0,0,0,0.6)] backdrop-blur-sm"
                style={{ transform: `rotate(${f.r}deg)` }}
              >
                {f.t}
              </div>
            </div>
          </motion.div>
        ))}

        {/* prism */}
        <motion.div
          initial={reduce ? false : { opacity: 0, scale: 0.85 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.9, duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }}
          className="absolute"
          style={{ left: PRISM.x - 58, top: PRISM.y - 74 }}
        >
          <Prism animate={!reduce} />
          <div className="absolute -bottom-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/12 bg-charcoal/80 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-white/55">
            Quote Guard
          </div>
        </motion.div>

        {/* 02 findings */}
        {FINDINGS.map((f, i) => (
          <motion.div key={f.t} {...appear(1.45 + i * 0.12, 6)} className="absolute" style={{ left: CARD_X, top: f.y, width: CARD_W }}>
            <div className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#3b2430]/95 py-2 pl-3 pr-2 shadow-[0_14px_30px_-14px_rgba(0,0,0,0.8)]">
              <span className="truncate text-[13px] font-medium text-white">{f.t}</span>
              <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${f.bg} ${f.ink}`}>
                <f.I className="size-3" strokeWidth={2.6} />
                {f.s}
              </span>
            </div>
          </motion.div>
        ))}

        {/* 03 scope */}
        <motion.div {...appear(2.3, 12)} className="absolute" style={{ left: CARD_X - 120, top: 428, width: 364 }}>
          <div className="overflow-hidden rounded-xl border border-white/10 bg-cream text-ink shadow-[0_30px_60px_-24px_rgba(0,0,0,0.9)]">
            <div className="flex items-center justify-between border-b border-line bg-white px-4 py-2.5">
              <span className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-muted">03 · Clear project scope</span>
              <span className="size-2 rounded-full bg-lime ring-4 ring-lime/30" />
            </div>
            <div className="grid grid-cols-2 gap-3 px-4 py-3 text-[12px] leading-snug">
              <div>
                <div className="font-display text-[12.5px] font-semibold">Confirmed deliverables</div>
                <div className="mt-1 flex items-center gap-1.5 text-ink-2"><Check className="size-3.5 text-confirmed" strokeWidth={3} />Business website</div>
              </div>
              <div>
                <div className="font-display text-[12.5px] font-semibold">Unresolved decisions</div>
                <div className="mt-1 text-ink-2">Launch date · Visual style · Page count</div>
              </div>
            </div>
            <div className="flex items-center justify-between border-t border-line bg-white/60 px-4 py-2.5">
              <span className="text-[12px] text-ink-2"><b className="text-ink">3 questions</b> ready to send</span>
              <span className="inline-flex items-center gap-1 rounded-md bg-charcoal px-2 py-1 text-[11px] font-medium text-white"><ClipboardCopy className="size-3" />Copy message</span>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}
