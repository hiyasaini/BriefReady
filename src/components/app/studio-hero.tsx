"use client";
import { FileText, FolderOpen, MessagesSquare } from "lucide-react";
import { useRef } from "react";
import { Crystal } from "@/components/landing/crystal";

/**
 * The top of Your Studio: a dark atelier band with a perspective floor and a floating crystal
 * that leans toward the pointer. Decorative only; the heading and counts carry the meaning.
 */
export function StudioHero({ eyebrow, title, accent, stats }: { eyebrow: string; title: string; accent: string; stats: { projects: number; open: number; briefs: number } | null }) {
  const art = useRef<HTMLDivElement>(null);
  return (
    <section
      className="surface-dark relative isolate overflow-hidden rounded-[28px] px-6 py-8 md:px-10 md:py-10"
      onPointerMove={(e) => {
        const el = art.current;
        if (!el || e.pointerType === "touch" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const r = e.currentTarget.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = `perspective(900px) rotateY(${(x * 18).toFixed(2)}deg) rotateX(${(-y * 12).toFixed(2)}deg) translateX(${(x * 14).toFixed(1)}px)`;
      }}
      onPointerLeave={() => { if (art.current) art.current.style.transform = ""; }}
    >
      <div aria-hidden className="studio-floor" />
      <div aria-hidden className="pointer-events-none absolute -right-16 -top-24 size-[420px] rounded-full bg-coral/25 blur-[90px]" />
      <div aria-hidden className="pointer-events-none absolute -left-24 bottom-0 size-80 rounded-full bg-terracotta/20 blur-[90px]" />

      <div className="relative grid items-center gap-6 md:grid-cols-[minmax(0,1fr)_220px] lg:grid-cols-[minmax(0,1fr)_280px]">
        <div>
          <div className="t-eyebrow text-white/50">{eyebrow}</div>
          <h1 className="t-display mt-3 max-w-4xl !text-[clamp(2rem,1rem+2.3vw,3.4rem)] text-white">
            {title} <span className="text-coral">{accent}</span>
          </h1>
          {stats ? (
            <ul className="mt-5 flex flex-wrap gap-2" aria-label="Studio summary">
              {[
                { I: FolderOpen, n: stats.projects, l: stats.projects === 1 ? "project" : "projects" },
                { I: MessagesSquare, n: stats.open, l: stats.open === 1 ? "open client decision" : "open client decisions" },
                { I: FileText, n: stats.briefs, l: stats.briefs === 1 ? "brief" : "briefs" },
              ].map(({ I, n, l }) => (
                <li key={l} className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.06] px-3.5 py-1.5 text-[13px] text-white/80 backdrop-blur-sm transition-colors hover:border-coral/50 hover:bg-white/[0.1]">
                  <I className="size-3.5 text-coral" /> <b className="font-semibold text-white">{n}</b> {l}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        <div aria-hidden className="relative hidden h-[200px] md:block lg:h-[230px]">
          <div ref={art} className="absolute inset-0 transition-transform duration-500 ease-out [transform-style:preserve-3d]">
            <div className="studio-orbit absolute size-[190px] rounded-full border border-coral/40 [box-shadow:0_0_30px_rgba(217,143,118,0.35)]" style={{ left: "calc(50% - 95px)", top: "calc(62% - 95px)" }}>
              <span className="absolute -top-1 left-1/2 size-2 -translate-x-1/2 rounded-full bg-coral shadow-[0_0_12px_#d98f76]" />
            </div>
            <div className="absolute bottom-3 left-1/2 h-5 w-32 -translate-x-1/2 rounded-[50%] bg-black/50 blur-md" />
            <Crystal className="studio-crystal absolute left-1/2 top-0 h-[180px] -translate-x-1/2 drop-shadow-[0_20px_40px_rgba(217,143,118,0.45)] lg:h-[205px]" />
          </div>
        </div>
      </div>
    </section>
  );
}
