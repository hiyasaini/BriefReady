"use client";
import { useCallback, useEffect, useState } from "react";

/**
 * Draws an animated beam from the highlighted source phrase (left panel) to the
 * selected finding (centre panel), so the link between evidence and finding is
 * unmistakable. Desktop only; hidden when either end is off-screen.
 */
export function EvidenceConnector({ container, activeId, tone }: { container: React.RefObject<HTMLDivElement | null>; activeId: string | null; tone: "confirmed" | "unclear" }) {
  const [d, setD] = useState<{ path: string; x1: number; y1: number; x2: number; y2: number } | null>(null);

  const measure = useCallback(() => {
    const root = container.current;
    if (!root || !activeId || window.innerWidth < 1280) return setD(null);
    const marks = root.querySelectorAll<HTMLElement>('[data-source-panel] [data-active="true"]');
    const mark = marks[marks.length - 1];
    const item = root.querySelector<HTMLElement>(`[data-finding-id="${activeId}"]`);
    const leftPanel = root.querySelector<HTMLElement>("[data-source-panel]");
    if (!mark || !item || !leftPanel) return setD(null);
    const rr = root.getBoundingClientRect();
    const m = mark.getBoundingClientRect();
    const it = item.getBoundingClientRect();
    const lp = leftPanel.getBoundingClientRect();
    const visible = (r: DOMRect) => r.bottom > 64 && r.top < window.innerHeight;
    if (!visible(m) || !visible(it) || it.top < lp.top - 4) return setD(null);
    const x1 = m.right - rr.left + 2;
    const y1 = m.top + m.height / 2 - rr.top;
    const gx = lp.right - rr.left + 8;
    const x2 = it.left - rr.left - 2;
    const y2 = it.top + Math.min(26, it.height / 2) - rr.top;
    setD({ path: `M ${x1} ${y1} L ${gx - 24} ${y1} C ${gx + 4} ${y1}, ${gx - 4} ${y2}, ${x2} ${y2}`, x1, y1, x2, y2 });
  }, [container, activeId]);

  useEffect(() => {
    let raf = 0;
    const schedule = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    };
    schedule();
    const t = setTimeout(schedule, 420); // after smooth scroll settles
    window.addEventListener("resize", schedule);
    window.addEventListener("scroll", schedule, true);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("scroll", schedule, true);
    };
  }, [measure]);

  if (!d) return null;
  const color = tone === "confirmed" ? "#5F9E7C" : "#D6A24E";
  return (
    <svg aria-hidden className="pointer-events-none absolute inset-0 z-10 hidden h-full w-full overflow-visible xl:block">
      <path d={d.path} fill="none" stroke="#95504a" strokeOpacity="0.18" strokeWidth="6" strokeLinecap="round" />
      <path key={d.path} d={d.path} fill="none" stroke="#95504a" strokeWidth="1.6" strokeLinecap="round" className="evidence-beam" />
      <path d={d.path} fill="none" stroke={color} strokeWidth="2" strokeDasharray="2 22" strokeLinecap="round" className="animate-beam" />
      <circle cx={d.x1} cy={d.y1} r="3.5" fill="#95504a" />
      <circle cx={d.x2} cy={d.y2} r="4" fill="white" stroke="#95504a" strokeWidth="1.6" />
    </svg>
  );
}
