"use client";
import { useReducedMotion } from "motion/react";
import { useId } from "react";

/**
 * The Clarity Lens, drawn in SVG for the auth pages (no WebGL needed).
 * Same story as the landing scene: vague words on the left, the lens in the middle,
 * ordered scope layers on the right (confirmed green, unclear amber, missing as dashed outlines).
 * Illustration only. Under reduced motion it is static.
 */
const WORDS: Array<[string, number, number]> = [
  ["modern?", 18, 92],
  ["ASAP", 58, 150],
  ["all the features", 6, 212],
  ["budget?", 66, 272],
  ["who approves?", 14, 330],
];
type T = "c" | "u" | "m";
const LAYERS: T[][] = [
  ["c", "c", "u", "m"],
  ["c", "u", "u", "m"],
  ["u", "m", "m", "c"],
  ["c", "u", "m", "m"],
  ["c", "c", "u", "m"],
  ["m", "u", "c", "m"],
];
const LX = 252, LY = 210; // lens centre
const PX = 372, PY0 = 104, PGAP = 42; // scope layers

export function LensArt({ className }: { className?: string }) {
  const reduce = useReducedMotion();
  // unique per copy: a gradient id shared with a hidden copy would not render
  const uid = useId().replace(/:/g, "");
  const id = (n: string) => `la-${n}-${uid}`;
  // fragments: start near a word, pass through the lens, settle on a filled tile
  const filled = LAYERS.flatMap((row, l) => row.map((t, k) => ({ t, l, k }))).filter((x) => x.t !== "m");
  const frags = Array.from({ length: 14 }, (_, i) => {
    const w = WORDS[i % WORDS.length];
    const dest = filled[(i * 5) % filled.length];
    const sx = w[1] + 60 + ((i * 17) % 30), sy = w[2] - 6 + ((i * 11) % 14) - 7;
    const tx = PX + dest.k * 26 + 12 - dest.l * 4, ty = PY0 + dest.l * PGAP - 3;
    return { d: `M${sx} ${sy} Q ${(sx + LX) / 2} ${sy - 30} ${LX} ${LY} Q ${(LX + tx) / 2} ${LY - 50} ${tx} ${ty}`, t: dest.t, delay: -(i * 0.43) };
  });
  return (
    <svg viewBox="0 0 520 420" className={className} role="img" aria-label="Illustration: vague words from a client request pass through a lens and come out as an ordered scope">
      <defs>
        <radialGradient id={id("glass")} cx="0.4" cy="0.35" r="0.75">
          <stop offset="0" stopColor="#ffe4d2" stopOpacity="0.55" />
          <stop offset="0.55" stopColor="#f2a27e" stopOpacity="0.18" />
          <stop offset="1" stopColor="#a94f48" stopOpacity="0.08" />
        </radialGradient>
        <radialGradient id={id("glow")} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffb07a" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ffb07a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id("rim")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffd3bb" />
          <stop offset="0.5" stopColor="#d98f76" />
          <stop offset="1" stopColor="#8f4a42" />
        </linearGradient>
        <linearGradient id={id("plate")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#6b4552" stopOpacity="0.55" />
          <stop offset="1" stopColor="#4a2f3a" stopOpacity="0.35" />
        </linearGradient>
      </defs>

      {/* faint flow ribbon */}
      <path d={`M60 210 Q 150 170 ${LX} ${LY} Q 320 250 ${PX + 50} ${PY0 + 2.5 * PGAP}`} fill="none" stroke="#ffb98f" strokeOpacity="0.18" strokeWidth="6" strokeLinecap="round" />

      {/* vague words */}
      {WORDS.map(([w, x, y], i) => {
        const wd = w.length * 7.4 + 22;
        return (
          <g key={w} className={reduce ? undefined : "la-drift"} style={{ animationDelay: `${-i * 1.3}s` }}>
            <rect x={x} y={y - 13} width={wd} height={26} rx={13} fill="rgba(60,34,46,0.75)" stroke="rgba(255,214,190,0.45)" />
            <text x={x + wd / 2} y={y + 4.5} textAnchor="middle" fill="rgba(255,236,224,0.88)" fontFamily="IBM Plex Mono, monospace" fontSize="12">“{w}”</text>
          </g>
        );
      })}

      {/* the lens */}
      <circle cx={LX} cy={LY} r={110} fill={`url(#${id("glow")})`} />
      <circle cx={LX} cy={LY} r={64} fill={`url(#${id("glass")})`} />
      <circle cx={LX} cy={LY} r={66} fill="none" stroke={`url(#${id("rim")})`} strokeWidth="7" />
      {Array.from({ length: 24 }, (_, i) => {
        const a = (i / 24) * Math.PI * 2, r0 = 77, r1 = i % 6 === 0 ? 86 : 81;
        return <line key={i} x1={LX + Math.cos(a) * r0} y1={LY + Math.sin(a) * r0} x2={LX + Math.cos(a) * r1} y2={LY + Math.sin(a) * r1} stroke="#f2b49a" strokeOpacity={i % 6 === 0 ? 0.9 : 0.45} strokeWidth="1.4" />;
      })}
      <g className={reduce ? undefined : "la-spin"} style={{ transformOrigin: `${LX}px ${LY}px` }}>
        <ellipse cx={LX} cy={LY} rx={96} ry={30} fill="none" stroke="#ffc7a6" strokeOpacity="0.5" strokeDasharray="2 6" />
      </g>
      <g className={reduce ? undefined : "la-spin-rev"} style={{ transformOrigin: `${LX}px ${LY}px` }}>
        <ellipse cx={LX} cy={LY} rx={30} ry={100} fill="none" stroke="#d98f76" strokeOpacity="0.35" />
      </g>
      <circle cx={LX} cy={LY} r={9} fill="#ffe3cc" />
      <circle cx={LX - 22} cy={LY - 24} r={12} fill="#fff" fillOpacity="0.12" />

      {/* the agreed scope: six layers */}
      {LAYERS.map((row, l) => {
        const y = PY0 + l * PGAP, x = PX - l * 4;
        return (
          <g key={l} className={reduce ? undefined : "la-rise"} style={{ animationDelay: `${l * 0.12}s` }}>
            <path d={`M${x - 8} ${y + 8} L${x + 112} ${y + 8} L${x + 124} ${y - 4} L${x + 4} ${y - 4} Z`} fill={`url(#${id("plate")})`} stroke="#f2b49a" strokeOpacity="0.5" />
            {row.map((t, k) => {
              const tx = x + 4 + k * 26, ty = y - 9;
              if (t === "m") return <rect key={k} x={tx} y={ty} width={20} height={10} rx={2} fill="none" stroke="#e07a6c" strokeDasharray="2.5 2" strokeOpacity="0.9" />;
              return <rect key={k} x={tx} y={ty} width={20} height={10} rx={2} fill={t === "c" ? "#5cc28f" : "#e3a24c"} fillOpacity={t === "c" ? 0.95 : 0.7} />;
            })}
          </g>
        );
      })}
      <line x1={PX - 30} y1={PY0 - 8} x2={PX - 30} y2={PY0 + 5 * PGAP + 6} stroke="#f2b49a" strokeOpacity="0.4" />

      {/* fragments streaming through */}
      {!reduce
        ? frags.map((f, i) => (
            <rect key={i} x={-3} y={-2.5} width={6} height={5} rx={1} fill="#b88a92">
              <animateMotion dur="5.6s" repeatCount="indefinite" begin={`${f.delay}s`} path={f.d} rotate="auto" />
              <animate attributeName="fill" dur="5.6s" repeatCount="indefinite" begin={`${f.delay}s`} values={`#b88a92;#b88a92;#ffe0c4;${f.t === "c" ? "#5cc28f" : "#e3a24c"};${f.t === "c" ? "#5cc28f" : "#e3a24c"}`} keyTimes="0;0.45;0.5;0.62;1" />
              <animate attributeName="opacity" dur="5.6s" repeatCount="indefinite" begin={`${f.delay}s`} values="0;0.9;1;1;0" keyTimes="0;0.08;0.5;0.9;1" />
            </rect>
          ))
        : null}
    </svg>
  );
}
