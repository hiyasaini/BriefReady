"use client";
import { useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { DIMENSION_META } from "@/lib/checklist";
import type { DimensionScore } from "@/lib/scoring";
import { effectiveStatus } from "@/lib/scoring";
import type { Dimension, Finding } from "@/lib/schemas";

/**
 * The Clarity Observatory: six sculptures on a tilted stage, one per scope dimension, each a different form.
 * Every sculpture is built from parts that stand for the real findings:
 *   Confirmed = solid, lit part · Unclear = translucent part · Missing = dashed outline pulled out of place.
 * Depth (the extruded sides, pedestals, perspective) is styling only; shape and state come from the findings.
 */
type St = "confirmed" | "unclear" | "missing";
const W = 800, H = 505, CX = 400, CY = 228, RX = 300, RY = 170;

const rad = (d: number) => (d * Math.PI) / 180;
const pt = (cx: number, cy: number, r: number, deg: number): [number, number] => [cx + r * Math.cos(rad(deg)), cy + r * Math.sin(rad(deg))];
const P = (pts: Array<[number, number]>) => pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

function unitProps(st: St) {
  if (st === "missing") return { className: "u-missing", fill: "none", stroke: "#d98f76", strokeWidth: 1.2, strokeDasharray: "3 3", strokeOpacity: 0.85 } as const;
  return {
    className: `u-${st}`,
    fill: st === "confirmed" ? "url(#obs-g-confirmed)" : "url(#obs-g-unclear)",
    fillOpacity: st === "confirmed" ? 1 : 0.55,
    stroke: st === "confirmed" ? "rgba(214,255,232,0.75)" : "rgba(255,226,184,0.6)",
    strokeWidth: 0.8,
  } as const;
}
const GHOST = { className: "u-ghost", fill: "none", stroke: "rgba(255,255,255,0.22)", strokeDasharray: "3 4" } as const;

/** Share a fixed number of parts out among the findings, in order, so every sculpture reads as one whole object. */
function spread(units: St[], slots: number): Array<St | null> {
  if (!units.length) return Array(slots).fill(null);
  return Array.from({ length: slots }, (_, i) => units[Math.min(units.length - 1, Math.floor((i * units.length) / slots))]);
}

/* -- six forms (drawn around x,y, about 110 px across) -------------------- */
type FormProps = { x: number; y: number; units: St[]; spin?: boolean };

/** Functionality: a mechanism. Teeth around a gear ring. */
function Mechanism({ x, y, units }: FormProps) {
  const parts = spread(units, 10);
  const out: ReactNode[] = [
    <circle key="hub" cx={x} cy={y} r={30} fill="url(#obs-g-metal)" stroke="rgba(255,243,230,0.4)" />,
    <circle key="axle" cx={x} cy={y} r={8} fill="rgba(50,29,39,0.9)" stroke="rgba(255,243,230,0.5)" />,
  ];
  parts.forEach((st, k) => {
    const a = -90 + (k * 360) / parts.length, w = 22;
    const lift = st === "missing" ? 8 : 0;
    const pts: Array<[number, number]> = [pt(x, y, 30 + lift, a - w / 2), pt(x, y, 52 + lift, a - w / 3), pt(x, y, 52 + lift, a + w / 3), pt(x, y, 30 + lift, a + w / 2)];
    out.push(<polygon key={k} points={P(pts)} {...(st ? unitProps(st) : GHOST)} />);
  });
  return <>{out}</>;
}

/** Design: faceted glass. Triangular facets of a cut gem, seen from above. */
function FacetedGlass({ x, y, units }: FormProps) {
  const list = spread(units, 8);
  return (
    <>
      {list.map((st, k) => {
        const a0 = -90 + (k * 360) / list.length, a1 = -90 + ((k + 1) * 360) / list.length, mid = (a0 + a1) / 2;
        const [dx, dy] = st === "missing" ? pt(0, 0, 8, mid) : [0, 0];
        const pts: Array<[number, number]> = [[x + dx, y - 5 + dy], pt(x + dx, y + dy, 52, a0), pt(x + dx, y + dy, 52, a1)];
        return <polygon key={k} points={P(pts)} {...(st ? unitProps(st) : GHOST)} />;
      })}
      <polygon className="u-deco" points={P([pt(x, y - 4, 15, -90), pt(x, y - 4, 15, 30), pt(x, y - 4, 15, 150)])} fill="rgba(255,255,255,0.3)" />
    </>
  );
}

/** Content: layered floating sheets. */
function Sheets({ x, y, units: raw }: FormProps) {
  const units = spread(raw, 4).map((u) => u ?? "missing");
  const step = 10;
  return (
    <>
      {units.map((st, k) => {
        const off = (k - (units.length - 1) / 2) * step;
        const shift = st === "missing" ? 12 : 0;
        return <rect key={k} x={x - 28 + off + shift} y={y - 36 - off * 0.7} width={52} height={66} rx={5} transform={`translate(${x} ${y}) skewY(-8) translate(${-x} ${-y})`} {...unitProps(st)} />;
      })}
    </>
  );
}

/** Timeline: arc segments around a dial with a turning hand. */
function Dial({ x, y, units, spin }: FormProps) {
  const parts = spread(units, 12);
  const seg = (a0: number, a1: number, r0: number, r1: number) => {
    const [x0, y0] = pt(x, y, r1, a0), [x1, y1] = pt(x, y, r1, a1), [x2, y2] = pt(x, y, r0, a1), [x3, y3] = pt(x, y, r0, a0);
    return `M${x0} ${y0} A${r1} ${r1} 0 0 1 ${x1} ${y1} L${x2} ${y2} A${r0} ${r0} 0 0 0 ${x3} ${y3} Z`;
  };
  return (
    <>
      {parts.map((st, k) => {
        const a0 = -90 + (k * 360) / parts.length + 3, a1 = -90 + ((k + 1) * 360) / parts.length - 3;
        const lift = st === "missing" ? 7 : 0;
        return <path key={k} d={seg(a0, a1, 40 + lift, 52 + lift)} {...(st ? unitProps(st) : GHOST)} />;
      })}
      <circle cx={x} cy={y} r={31} fill="url(#obs-g-metal)" stroke="rgba(255,243,230,0.35)" />
      {Array.from({ length: 12 }, (_, i) => {
        const [a, b] = [pt(x, y, 25, i * 30), pt(x, y, 29, i * 30)];
        return <line key={i} className="u-deco" x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="rgba(255,243,230,0.4)" />;
      })}
      <line className={`u-deco${spin ? " animate-spin-dial" : ""}`} x1={x} y1={y} x2={x} y2={y - 22} stroke="#ebd6bd" strokeWidth="1.8" strokeLinecap="round" style={{ transformOrigin: `${x}px ${y}px` }} />
    </>
  );
}

/** Responsibilities: interconnected nodes. Missing nodes float free, unconnected. */
function Nodes({ x, y, units: raw }: FormProps) {
  const units = spread(raw, 6).map((u) => u ?? "missing");
  const pos = units.map((st, k) => pt(x, y, st === "missing" ? 52 : 40, -90 + (k * 360) / units.length));
  return (
    <>
      {units.map((st, k) => {
        if (st === "missing") return null;
        const next = units.findIndex((s, j) => j > k && s !== "missing");
        return (
          <g key={`l${k}`} className="u-deco" stroke="rgba(255,243,230,0.45)" strokeWidth="1.2">
            <line x1={x} y1={y} x2={pos[k][0]} y2={pos[k][1]} />
            {next > -1 ? <line x1={pos[k][0]} y1={pos[k][1]} x2={pos[next][0]} y2={pos[next][1]} /> : null}
          </g>
        );
      })}
      <circle cx={x} cy={y} r={7} fill="#ebd6bd" />
      {units.map((st, k) => <circle key={k} cx={pos[k][0]} cy={pos[k][1]} r={st === "missing" ? 7 : 9} {...unitProps(st)} />)}
    </>
  );
}

/** Technical: a crystalline grid of diamond cells. */
function Lattice({ x, y, units: raw }: FormProps) {
  const units = spread(raw, 9).map((u) => u ?? "missing");
  const cols = 3, s = 26;
  return (
    <>
      <polygon className="u-deco" points={P([[x, y - 54], [x + 54, y], [x, y + 54], [x - 54, y]])} fill="rgba(255,243,230,0.04)" stroke="rgba(255,243,230,0.18)" />
      {units.map((st, k) => {
        const r = Math.floor(k / cols), c = k % cols;
        // diamond grid rotated 45° so the cells tile the outer diamond
        const gx = (c - 1) * s * 0.72 - (r - 1) * s * 0.72, gy = (c - 1) * s * 0.72 + (r - 1) * s * 0.72;
        const cx = x + gx + (st === "missing" ? 7 : 0), cy = y + gy + (st === "missing" ? -6 : 0);
        const h = s / 2 - 1;
        return <polygon key={k} points={P([[cx, cy - h], [cx + h, cy], [cx, cy + h], [cx - h, cy]])} {...unitProps(st)} />;
      })}
    </>
  );
}

const FORMS = { functionality: Mechanism, design: FacetedGlass, content: Sheets, timeline: Dial, responsibilities: Nodes, technical: Lattice } as const;
const FORM_NAME: Record<Dimension, string> = {
  functionality: "a mechanism",
  design: "faceted glass",
  content: "layered sheets",
  timeline: "a dial",
  responsibilities: "connected nodes",
  technical: "a crystal lattice",
};

function counts(d: DimensionScore) {
  const parts = [d.confirmed ? `${d.confirmed} confirmed` : "", d.unclear ? `${d.unclear} unclear` : "", d.missing ? `${d.missing} missing` : ""].filter(Boolean);
  return parts.length ? parts.join(" · ") : "no findings";
}

/** The form drawn three times: two dark extruded layers underneath give it thickness, then the lit top face. */
function Extruded({ children, depth }: { children: ReactNode; depth: number }) {
  return (
    <>
      <g className="obs-side" transform={`translate(0 ${depth})`}>{children}</g>
      <g className="obs-side obs-side-2" transform={`translate(0 ${depth / 2})`}>{children}</g>
      <g filter="url(#obs-lift)">{children}</g>
    </>
  );
}

export function ScopeObservatory({ dimensions, findings, selected, onSelect, overall }: { dimensions: DimensionScore[]; findings: Finding[]; selected: Dimension; onSelect: (d: Dimension) => void; overall: number }) {
  const reduce = useReducedMotion();
  const order: St[] = ["confirmed", "unclear", "missing"];

  // six stations around a tilted elliptical stage: back ones higher and smaller, front ones lower and larger
  const stations = dimensions.map((d, i) => {
    const a = -150 + i * 60; // functionality at the back left, going clockwise
    const x = CX + RX * Math.cos(rad(a));
    const y = CY + RY * Math.sin(rad(a));
    const s = 0.84 + 0.16 * ((Math.sin(rad(a)) + 1) / 2);
    return { d, i, x, y, s };
  });
  const drawOrder = [...stations].sort((p, q) => p.y - q.y);

  // the core's ring shows the real overall score
  const coreR = 44, circ = 2 * Math.PI * coreR;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto h-auto w-full max-w-[720px]" role="group" aria-label="Clarity Observatory: six sculptures, one per scope dimension, each built from its findings">
      <defs>
        <linearGradient id="obs-g-confirmed" x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor="#a6e8c6" />
          <stop offset="1" stopColor="#3f9a70" />
        </linearGradient>
        <linearGradient id="obs-g-unclear" x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor="#f6cf8f" />
          <stop offset="1" stopColor="#a76b20" />
        </linearGradient>
        <radialGradient id="obs-g-metal" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#7a5560" />
          <stop offset="1" stopColor="#3a2430" />
        </radialGradient>
        <radialGradient id="obs-floor" cx="0.5" cy="0.45" r="0.55">
          <stop offset="0" stopColor="#d98f76" stopOpacity="0.16" />
          <stop offset="0.7" stopColor="#d98f76" stopOpacity="0.04" />
          <stop offset="1" stopColor="#d98f76" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="obs-ped-top" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6b4752" />
          <stop offset="1" stopColor="#4a2f3a" />
        </linearGradient>
        <linearGradient id="obs-ped-side" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2c1820" />
          <stop offset="1" stopColor="#1d0f15" />
        </linearGradient>
        <radialGradient id="obs-shadow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#000" stopOpacity="0.55" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="obs-core" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffb07a" stopOpacity="0.5" />
          <stop offset="1" stopColor="#d98f76" stopOpacity="0" />
        </radialGradient>
        <filter id="obs-lift" x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="1.5" stdDeviation="1.5" floodColor="#ffd9c4" floodOpacity="0.18" />
        </filter>
      </defs>

      {/* the stage: a tilted floor with an orbit, faint spokes to the core */}
      <ellipse cx={CX} cy={CY + 18} rx={RX + 70} ry={RY + 52} fill="url(#obs-floor)" />
      <ellipse cx={CX} cy={CY + 18} rx={RX} ry={RY} fill="none" stroke="rgba(255,243,230,0.10)" strokeDasharray="2 6" />
      <ellipse cx={CX} cy={CY + 18} rx={RX * 0.55} ry={RY * 0.55} fill="none" stroke="rgba(255,243,230,0.06)" />
      {stations.map(({ d, x, y, s }) => (
        <line key={d.dimension} x1={CX} y1={CY + 18} x2={x} y2={y + 46 * s} stroke={d.dimension === selected ? "rgba(217,143,118,0.6)" : "rgba(255,255,255,0.06)"} strokeWidth={d.dimension === selected ? 1.4 : 1} />
      ))}

      {/* back stations are drawn behind the core */}
      {drawOrder.filter((st) => st.y < CY).map(station)}

      {/* the core */}
      <g aria-hidden>
        <ellipse cx={CX} cy={CY + 52} rx={58} ry={14} fill="url(#obs-shadow)" />
        <circle cx={CX} cy={CY} r={84} fill="url(#obs-core)" />
        <circle cx={CX} cy={CY} r={coreR + 9} fill="rgba(42,24,32,0.95)" stroke="rgba(235,214,189,0.25)" />
        <circle cx={CX} cy={CY} r={coreR} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="5" />
        <circle cx={CX} cy={CY} r={coreR} fill="none" stroke="#d98f76" strokeWidth="5" strokeLinecap="round" strokeDasharray={`${(circ * Math.max(0, Math.min(100, overall))) / 100} ${circ}`} transform={`rotate(-90 ${CX} ${CY})`} style={{ transition: reduce ? "none" : "stroke-dasharray 600ms ease" }} />
        <text x={CX} y={CY + 7} textAnchor="middle" fill="#fff" fontFamily="Space Grotesk, sans-serif" fontSize="25" fontWeight="600">{overall}%</text>
        <text x={CX} y={CY + 23} textAnchor="middle" fill="rgba(255,255,255,0.5)" fontFamily="IBM Plex Mono, monospace" fontSize="8.5" letterSpacing="1.5">OVERALL</text>
      </g>

      {drawOrder.filter((st) => st.y >= CY).map(station)}
    </svg>
  );

  function station({ d, i, x, y, s }: { d: DimensionScore; i: number; x: number; y: number; s: number }) {
    const units = findings
      .filter((f) => f.dimension === d.dimension && f.status !== "suggested")
      .map((f) => effectiveStatus(f) as St)
      .sort((a, b) => order.indexOf(a) - order.indexOf(b));
    const active = d.dimension === selected;
    const Form = FORMS[d.dimension];
    const pedY = y + 46 * s; // pedestal top, under the sculpture
    return (
      <g
        key={d.dimension}
        role="button"
        tabIndex={0}
        aria-pressed={active}
        aria-label={`${DIMENSION_META[d.dimension].label}: ${d.score}% clear, ${d.confirmed} confirmed, ${d.unclear} unclear, ${d.missing} missing. Shown as ${FORM_NAME[d.dimension]}.`}
        onClick={() => onSelect(d.dimension)}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(d.dimension); } }}
        className="obs-station cursor-pointer outline-none"
        data-active={active}
      >
        <title>{`${DIMENSION_META[d.dimension].label}: ${counts(d)}`}</title>
        {/* hit area */}
        <rect x={x - 80 * s} y={y - 66 * s} width={160 * s} height={150 * s} fill="transparent" />
        {/* pedestal: side band, top face, rim */}
        <ellipse cx={x} cy={pedY + 9 * s} rx={58 * s} ry={14 * s} fill="url(#obs-ped-side)" />
        <rect x={x - 58 * s} y={pedY} width={116 * s} height={9 * s} fill="url(#obs-ped-side)" />
        <ellipse cx={x} cy={pedY} rx={58 * s} ry={14 * s} fill="url(#obs-ped-top)" />
        <ellipse className="obs-rim" cx={x} cy={pedY} rx={58 * s} ry={14 * s} fill="none" stroke={active ? "#f2a27e" : "rgba(255,243,230,0.18)"} strokeWidth={active ? 1.8 : 1} />
        {active ? <ellipse cx={x} cy={pedY} rx={70 * s} ry={20 * s} fill="none" stroke="#d98f76" strokeOpacity="0.35" strokeDasharray="3 5" /> : null}
        <ellipse cx={x} cy={pedY} rx={40 * s} ry={8 * s} fill="url(#obs-shadow)" />
        {/* the sculpture, extruded and floating above the pedestal */}
        <g className="obs-lift-g" style={{ transform: active ? "translateY(-7px)" : undefined, transition: reduce ? "none" : "transform 380ms cubic-bezier(0.22,1,0.36,1)" }}>
          <g className={reduce ? undefined : "obs-float"} style={{ animationDelay: `${-i * 0.9}s` }}>
            <g transform={`translate(${x} ${y - 6 * s}) scale(${s}) translate(${-x} ${-y})`}>
              <g key={active ? "on" : "off"} className={active && !reduce ? "animate-assemble" : undefined} style={{ transformOrigin: `${x}px ${y}px` }}>
                <Extruded depth={7}>
                  <Form x={x} y={y} units={units} spin={!reduce && active} />
                </Extruded>
              </g>
            </g>
          </g>
        </g>
        {/* label */}
        <text x={x} y={pedY + 40 * s} textAnchor="middle" fill={active ? "#f6d5c2" : "rgba(255,255,255,0.92)"} fontFamily="Inter, sans-serif" fontSize={13 * s + 0.5} fontWeight="600">
          {DIMENSION_META[d.dimension].label} <tspan fill={active ? "#f2a27e" : "rgba(255,255,255,0.6)"}>{d.score}%</tspan>
        </text>
        <text x={x} y={pedY + 40 * s + 15} textAnchor="middle" fill="rgba(255,255,255,0.45)" fontFamily="IBM Plex Mono, monospace" fontSize="9.5">{counts(d)}</text>
      </g>
    );
  }
}
