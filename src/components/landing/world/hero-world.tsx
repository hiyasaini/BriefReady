"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight, ChevronLeft, ChevronRight, Sparkles, X } from "lucide-react";
import { useActiveProject } from "@/lib/store";
import { cn } from "@/lib/cn";
import { PORTALS, type Portal } from "./portals";

const ClarityScene = dynamic(() => import("./scene"), { ssr: false, loading: () => null });
const INTRO_KEY = "briefready.intro.seen";

/** WebGL availability, decided once in the browser. null = not known yet. */
export function useWebGL(): boolean | null {
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => {
    try {
      const c = document.createElement("canvas");
      setOk(Boolean(c.getContext("webgl2") || c.getContext("webgl")));
    } catch {
      setOk(false);
    }
  }, []);
  return ok;
}

class SceneBoundary extends Component<{ onFail: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFail();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function useMedia(q: string) {
  const [m, setM] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const on = () => setM(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [q]);
  return m;
}

function hrefFor(p: Portal, projectId: string | undefined) {
  return p.seg === null ? "/app/new" : projectId ? `/app/p/${projectId}/${p.seg}` : `/app/projects?next=${p.seg}`;
}

/**
 * The landing hero: the WebGL Clarity World behind the editorial headline.
 * Falls back to `fallback` (a CSS illustration) when WebGL is unavailable or the scene fails.
 */
export function HeroWorld({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const webgl = useWebGL();
  const reduce = Boolean(useReducedMotion());
  const mobile = useMedia("(max-width: 767px)");
  const project = useActiveProject();
  const [failed, setFailed] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [crystalOpen, setCrystalOpen] = useState(false);
  const [skip, setSkip] = useState(false);
  const [introRunning, setIntroRunning] = useState(false);
  const [visible, setVisible] = useState(true);
  const [hovered, setHovered] = useState<number | null>(null);
  const labels = useRef<Array<HTMLElement | null>>([]);
  const root = useRef<HTMLDivElement>(null);
  const use3d = webgl === true && !failed;

  const [sceneReady, setSceneReady] = useState(false);
  useEffect(() => {
    let seen = false;
    try { seen = sessionStorage.getItem(INTRO_KEY) === "1"; } catch { /* ignore */ }
    if (seen || reduce) setSkip(true);
  }, [reduce]);
  // the intro plays once the 3D scene is actually on screen; Skip is offered for exactly that time
  useEffect(() => {
    if (!sceneReady || skip) return;
    setIntroRunning(true);
    const t = setTimeout(() => { setIntroRunning(false); try { sessionStorage.setItem(INTRO_KEY, "1"); } catch { /* ignore */ } }, 3400);
    return () => clearTimeout(t);
  }, [sceneReady, skip]);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.02 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const select = useCallback((i: number | null) => { setSelected(i); if (i !== null) setCrystalOpen(false); }, []);
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") { setSelected(null); setCrystalOpen(false); return; }
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const tag = (e.target as HTMLElement).tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    e.preventDefault();
    const cur = selected ?? -1;
    select(e.key === "ArrowRight" ? (cur + 1) % PORTALS.length : (cur + PORTALS.length - 1) % PORTALS.length);
  };

  const skipIntro = () => {
    setSkip(true);
    setIntroRunning(false);
    try { sessionStorage.setItem(INTRO_KEY, "1"); } catch { /* ignore */ }
  };

  const p = selected !== null ? PORTALS[selected] : null;

  return (
    <div ref={root} onKeyDown={onKey} className="relative flex flex-col md:block">
      {use3d ? (
        <div className={cn("pointer-events-auto absolute inset-0 overflow-hidden", mobile && "relative h-[62svh]")} data-testid="clarity-world-3d">
          {/* the scene spans the whole hero; a soft shade behind the headline keeps the text easy to read */}
          <SceneBoundary onFail={() => setFailed(true)}>
            <div className="absolute inset-0">
            <ClarityScene selected={selected} setSelected={select} crystalOpen={crystalOpen} setCrystalOpen={setCrystalOpen} skip={skip} reduce={reduce} mobile={mobile} visible={visible} onFail={() => setFailed(true)} onReady={() => setSceneReady(true)} hovered={hovered} setHovered={setHovered} labels={labels} />
            </div>
          </SceneBoundary>
          <div aria-hidden className="pointer-events-none absolute inset-y-0 left-0 hidden w-[55%] bg-gradient-to-r from-[#2b1820]/75 via-[#2b1820]/35 to-transparent md:block" />
          {/* stage labels: real buttons, positioned under the 3D stages by the scene */}
          {PORTALS.map((x, i) => (
            <button
              key={x.n}
              ref={(el) => { labels.current[i] = el; }}
              type="button"
              onClick={() => select(i)}
              onFocus={() => setHovered(i)}
              onBlur={() => setHovered(null)}
              onMouseEnter={() => setHovered(i)}
              onMouseLeave={() => setHovered(null)}
              aria-pressed={selected === i}
              aria-label={`Stage ${x.n}: ${x.stage}, ${x.feature}`}
              style={{ opacity: 0, pointerEvents: "none", transform: "translate(-50%, -50%)" }}
              className={cn(
                "absolute left-0 top-0 flex flex-col items-center whitespace-nowrap rounded-lg px-2.5 py-1 text-center outline-none transition-[background-color,color] duration-200 focus-visible:ring-2 focus-visible:ring-coral",
                selected === i ? "bg-terracotta text-white" : hovered === i ? "bg-white/20 text-white" : "bg-black/30 text-white/85 backdrop-blur-sm",
              )}
            >
              <span className="font-mono text-[10px] tracking-[0.14em] opacity-70">{x.n}</span>
              <span className={cn("font-display font-semibold", mobile ? "text-[12px]" : "text-[14px]")}>{x.stage}</span>
              {hovered === i && !mobile ? <span className="mt-0.5 max-w-[190px] whitespace-normal text-[11px] font-normal leading-snug text-white/85">{x.purpose}</span> : null}
            </button>
          ))}
        </div>
      ) : null}

      <div className={cn("container-app relative grid items-center gap-10 py-14 lg:min-h-[calc(100svh-4rem)] lg:py-16", use3d ? "pointer-events-none lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]" : "lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]", use3d && mobile && "order-first")}>
        <motion.div
          className={cn("relative max-w-3xl", use3d && "pointer-events-auto")}
          initial={reduce ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
        >
          {children}
        </motion.div>
        {use3d ? (
          <div className="hidden lg:block" aria-hidden />
        ) : webgl === null ? (
          <div className="hidden h-[520px] lg:block" />
        ) : (
          <div className="relative">{fallback}</div>
        )}
      </div>

      {use3d ? (
        <>
          {/* accessible list of the same five stages (and the lens) for keyboard and screen readers */}
          <nav aria-label="Clarity World stages" className="sr-only focus-within:not-sr-only focus-within:absolute focus-within:bottom-4 focus-within:left-1/2 focus-within:z-30 focus-within:-translate-x-1/2 focus-within:flex focus-within:gap-1.5 focus-within:rounded-xl focus-within:bg-charcoal/90 focus-within:p-2">
            <button type="button" onClick={() => { setCrystalOpen(true); setSelected(null); }} className="rounded-md px-2 py-1 text-[12px] text-white">The Clarity Lens</button>
            {PORTALS.map((x, i) => (
              <button key={x.n} type="button" onClick={() => select(i)} aria-pressed={selected === i} className="rounded-md px-2 py-1 text-[12px] text-white">{x.n} {x.stage}</button>
            ))}
          </nav>

          {mobile ? (
            <div role="tablist" aria-label="Five stages" className="mx-4 mt-3 grid grid-cols-5 gap-1.5">
              {PORTALS.map((x, i) => (
                <button key={x.n} role="tab" aria-selected={selected === i} onClick={() => select(i)} className={cn("flex flex-col items-center gap-1 rounded-t-[22px] rounded-b-lg border px-1 py-2.5 text-[10.5px] transition-colors", selected === i ? "border-coral/70 bg-terracotta/40 text-white" : "border-white/15 bg-white/[0.05] text-white/70")}>
                  <x.Icon className="size-4" />
                  <span className="font-medium">{x.stage}</span>
                </button>
              ))}
            </div>
          ) : null}

          {introRunning && !reduce ? (
            <button type="button" onClick={skipIntro} className="absolute right-5 top-5 z-30 rounded-full border border-white/20 bg-black/30 px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-wider text-white/80 backdrop-blur hover:text-white">
              Skip intro
            </button>
          ) : null}

          {!p && !crystalOpen && !mobile ? (
            <p className="pointer-events-none absolute bottom-5 right-6 z-20 font-mono text-[11px] text-white/45">Click the lens or a stage · ← → to move between stages</p>
          ) : null}

          <AnimatePresence>
            {p || crystalOpen ? (
              <motion.div
                key={p ? p.n : "crystal"}
                initial={reduce ? false : mobile ? { opacity: 0, y: 16 } : { opacity: 0, x: 28 }}
                animate={{ opacity: 1, x: 0, y: 0 }}
                exit={reduce ? { opacity: 0 } : mobile ? { opacity: 0, y: 10 } : { opacity: 0, x: 20 }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                role="region"
                aria-label="Selected stage"
                aria-live="polite"
                className={cn("fx-card fx-dark z-30 rounded-2xl", mobile ? "relative mx-4 mb-8 mt-3" : "absolute right-5 top-5 w-[min(340px,calc(100%-2.5rem))]", " border border-white/12 bg-[#2a1720]/80 p-5 text-white shadow-[0_30px_80px_-20px_rgba(0,0,0,0.6)] backdrop-blur-md")}
              >
                <button type="button" onClick={() => { setSelected(null); setCrystalOpen(false); }} aria-label="Close" className="absolute right-3 top-3 grid size-8 place-items-center rounded-full text-white/60 hover:bg-white/10 hover:text-white"><X className="size-4" /></button>
                {p ? (
                  <>
                    <div className="flex items-center gap-3">
                      <span className="grid size-10 place-items-center rounded-xl bg-terracotta"><p.Icon className="size-5" /></span>
                      <div>
                        <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-coral">Stage {p.n} · {p.stage}</div>
                        <h3 className="font-display text-[19px] font-semibold">{p.feature}</h3>
                      </div>
                    </div>
                    <p className="mt-3 text-[14px] leading-relaxed text-white/85">{p.purpose}</p>
                    <ul className="mt-3 space-y-1.5">
                      {p.does.map((d) => <li key={d} className="flex gap-2 text-[12.5px] leading-snug text-white/65"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-coral" />{d}</li>)}
                    </ul>
                    <div className="mt-4 flex items-center justify-between gap-2">
                      <Link href={hrefFor(p, project?.id)} className="inline-flex h-9 items-center gap-2 rounded-lg bg-terracotta px-3.5 text-[13px] font-medium text-white hover:bg-terracotta-2">Enter {p.feature} <ArrowRight className="size-4" /></Link>
                      <div className="flex gap-1">
                        <button type="button" aria-label="Previous stage" onClick={() => select((selected! + PORTALS.length - 1) % PORTALS.length)} className="grid size-9 place-items-center rounded-lg border border-white/15 text-white/70 hover:text-white"><ChevronLeft className="size-4" /></button>
                        <button type="button" aria-label="Next stage" onClick={() => select((selected! + 1) % PORTALS.length)} className="grid size-9 place-items-center rounded-lg border border-white/15 text-white/70 hover:text-white"><ChevronRight className="size-4" /></button>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-center gap-3">
                      <span className="grid size-10 place-items-center rounded-xl bg-terracotta"><Sparkles className="size-5" /></span>
                      <div>
                        <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-coral">The Clarity Lens</div>
                        <h3 className="font-display text-[19px] font-semibold">The Clarity Engine</h3>
                      </div>
                    </div>
                    <p className="mt-3 text-[14px] leading-relaxed text-white/85">Every project passes through it. A vague client message goes in; a scope you can trust comes out.</p>
                    <ol className="mt-3 space-y-1.5 text-[12.5px] leading-snug text-white/70">
                      <li><b className="text-white">The AI drafts:</b> Gemini sorts every point into Confirmed, Unclear or Missing.</li>
                      <li><b className="text-white">Our code verifies:</b> Quote Guard checks every quote word for word against the message.</li>
                      <li><b className="text-white">You decide:</b> nothing becomes scope, or changes, without your approval.</li>
                    </ol>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <a href="#how" className="inline-flex h-9 items-center gap-2 rounded-lg bg-terracotta px-3.5 text-[13px] font-medium text-white hover:bg-terracotta-2">See it step by step <ArrowRight className="size-4" /></a>
                      <button type="button" onClick={() => select(0)} className="inline-flex h-9 items-center rounded-lg border border-white/15 px-3.5 text-[13px] text-white/80 hover:text-white">Tour the stages</button>
                    </div>
                  </>
                )}
              </motion.div>
            ) : null}
          </AnimatePresence>
        </>
      ) : null}
    </div>
  );
}
