"use client";
import { useEffect } from "react";

/**
 * One listener for the whole page: the card under the pointer (.fx-card) tilts toward it and its light follows it.
 * Cards larger than ~760px only light up (no tilt), and nothing tilts with reduced motion or on touch.
 * Set data-tilt="off" on a card to keep it flat, or data-tilt-max to change the angle.
 */
export function CardFX() {
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let cur: HTMLElement | null = null;
    const reset = (el: HTMLElement) => {
      el.style.removeProperty("--rx");
      el.style.removeProperty("--ry");
      delete el.dataset.moving;
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const el = (e.target as Element | null)?.closest?.(".fx-card") as HTMLElement | null;
      if (el !== cur) { if (cur) reset(cur); cur = el; }
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      el.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
      el.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
      const big = Math.max(r.width, r.height);
      if (big > 640) el.dataset.fxLg = "true"; else delete el.dataset.fxLg;
      if (reduce.matches || big > 760 || el.dataset.tilt === "off") return;
      const max = Number(el.dataset.tiltMax ?? 4);
      const k = Math.min(1, 420 / big);
      el.style.setProperty("--rx", `${((0.5 - py) * max * 2 * k).toFixed(2)}deg`);
      el.style.setProperty("--ry", `${((px - 0.5) * max * 2 * k).toFixed(2)}deg`);
      el.dataset.moving = "true";
    };
    const out = (e: PointerEvent) => { if (!e.relatedTarget && cur) { reset(cur); cur = null; } };
    document.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerout", out);
    return () => { document.removeEventListener("pointermove", move); document.removeEventListener("pointerout", out); };
  }, []);
  return null;
}
