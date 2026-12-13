"use client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useActiveProject } from "@/lib/store";
import { ClarityWorld } from "./clarity-world";
import { Reveal } from "./reveal";
import { useWebGL } from "./world/hero-world";
import { PORTALS } from "./world/portals";

/**
 * The five stages. When WebGL is unavailable the hero has no 3D portals, so this section
 * shows the CSS Clarity World instead, keeping the portal interaction available everywhere.
 */
export function HowStages() {
  const webgl = useWebGL();
  const project = useActiveProject();
  if (webgl === false) return <ClarityWorld />;
  return (
    <ol className="relative grid gap-3 md:grid-cols-5">
      <div aria-hidden className="absolute left-[10%] right-[10%] top-[34px] hidden h-px bg-[linear-gradient(90deg,transparent,rgba(217,143,118,0.5)_10%,rgba(217,143,118,0.5)_90%,transparent)] md:block" />
      {PORTALS.map((p, i) => {
        const href = p.seg === null ? "/app/new" : project ? `/app/p/${project.id}/${p.seg}` : `/app/projects?next=${p.seg}`;
        return (
          <Reveal as="li" delay={i * 0.06} key={p.n} className="relative">
            <Link href={href} className="fx-card fx-dark group flex h-full flex-col rounded-2xl border border-white/10 bg-white/[0.04] p-6 transition-colors hover:border-coral/50 hover:bg-white/[0.07] focus-visible:outline-2 focus-visible:outline-coral">
              <div className="flex items-center justify-between">
                <span className="relative z-10 grid size-[44px] place-items-center rounded-xl bg-terracotta text-white shadow-[0_0_0_6px_var(--color-charcoal)]"><p.Icon className="size-[18px]" /></span>
                <span className="font-mono text-[12px] text-white/35">{p.n}</span>
              </div>
              <h3 className="mt-6 font-display text-[22px] font-semibold text-white">{p.stage}</h3>
              <div className="mt-1 font-mono text-[11px] uppercase tracking-wider text-coral">{p.feature}</div>
              <p className="mt-3 flex-1 text-[14px] leading-relaxed text-white/60">{p.purpose}</p>
              <span className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-medium text-white/80 group-hover:text-white">Open <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" /></span>
            </Link>
          </Reveal>
        );
      })}
    </ol>
  );
}
