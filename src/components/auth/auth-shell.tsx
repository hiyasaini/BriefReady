"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, Check, EyeOff, HardDrive, Lock, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/app/logo";
import { LensArt } from "@/components/auth/lens-art";
import { cn } from "@/lib/cn";
import { useAuth } from "@/lib/cloud/auth";

/** The two auth modes reachable from the tabs. Forgot and reset pages show no tabs. */
type Tab = "sign-in" | "sign-up";

export function AuthShell({ title, subtitle, children, footer, tab }: { title: string; subtitle: string; children: ReactNode; footer?: ReactNode; tab?: Tab }) {
  const auth = useAuth();
  const art = useRef<HTMLDivElement>(null);
  const loading = auth.mode === "loading" || (auth.mode === "cloud" && auth.status === "loading");
  const cloud = auth.mode === "cloud";

  return (
    <div className="grid min-h-dvh bg-cream lg:grid-cols-[1.08fr_1fr]">
      {/* the story: what BriefReady does, told by the lens */}
      <aside
        className="surface-dark relative hidden overflow-hidden lg:flex lg:flex-col lg:justify-between lg:p-10 xl:p-12"
        onPointerMove={(e) => {
          const el = art.current;
          if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
          const r = e.currentTarget.getBoundingClientRect();
          const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
          el.style.transform = `perspective(1000px) rotateY(${(x * 10).toFixed(2)}deg) rotateX(${(-y * 8).toFixed(2)}deg)`;
        }}
        onPointerLeave={() => { if (art.current) art.current.style.transform = ""; }}
      >
        <div aria-hidden className="studio-floor opacity-70" />
        <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 size-[460px] rounded-full bg-coral/20 blur-[100px]" />
        <div aria-hidden className="pointer-events-none absolute -bottom-32 -left-24 size-[380px] rounded-full bg-terracotta/25 blur-[100px]" />

        <Link href="/" className="relative w-fit rounded-md outline-none focus-visible:ring-2 focus-visible:ring-coral" aria-label="BriefReady home"><Logo inverse /></Link>

        <div className="relative flex flex-1 items-center justify-center py-6">
          <div ref={art} className="w-full max-w-[560px] transition-transform duration-500 ease-out">
            <LensArt className="h-auto w-full drop-shadow-[0_30px_60px_rgba(0,0,0,0.35)]" />
          </div>
        </div>

        <div className="relative">
          <h2 className="max-w-md font-display text-[28px] font-semibold leading-tight text-white">Clarity before commitment.</h2>
          <p className="mt-2 max-w-md text-[14.5px] text-white/60">Vague words go in. A scope you can trust comes out, with every finding traced to the client&apos;s own words.</p>
          <ul className="mt-6 grid gap-2.5 xl:grid-cols-3">
            {[
              { I: ShieldCheck, t: "Every quote checked word for word" },
              { I: EyeOff, t: "Emails and phones masked before the AI" },
              { I: Lock, t: cloud ? "Projects private to your account" : "Demo projects stay in this browser" },
            ].map(({ I, t }) => (
              <li key={t} data-tilt-max={8} className="fx-card fx-dark flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.05] px-3.5 py-3 text-[12.5px] leading-snug text-white/80 backdrop-blur-sm">
                <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-terracotta/30 text-coral"><I className="size-3.5" /></span>
                {t}
              </li>
            ))}
          </ul>
        </div>
      </aside>

      {/* the form */}
      <main className="auth-canvas relative flex flex-col px-5 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-1.5 rounded-md text-[13px] text-muted outline-none transition-colors hover:text-ink focus-visible:ring-2 focus-visible:ring-coral"><ArrowLeft className="size-3.5" /> Back to home</Link>
          <Link href="/" className="lg:hidden" aria-label="BriefReady home"><Logo /></Link>
        </div>

        {/* a small version of the story on narrow screens */}
        <div aria-hidden className="surface-dark mx-auto mt-6 w-full max-w-[440px] overflow-hidden rounded-2xl px-6 py-3 lg:hidden">
          <LensArt className="h-auto w-full" />
        </div>

        <div className="flex flex-1 flex-col justify-center py-8">
          <div data-tilt="off" className="fx-card mx-auto w-full max-w-[440px] rounded-[22px] border border-line bg-white/90 p-6 shadow-[0_1px_2px_rgba(50,29,39,0.05),0_30px_70px_-34px_rgba(50,29,39,0.4)] backdrop-blur-sm sm:p-8">
            {tab && !loading && cloud ? (
              <nav aria-label="Account" className="mb-7 grid grid-cols-2 gap-1 rounded-xl bg-cream-2/70 p-1">
                {([["sign-in", "Sign in", "/auth/sign-in"], ["sign-up", "Create account", "/auth/sign-up"]] as const).map(([k, l, href]) => (
                  <Link
                    key={k}
                    href={href}
                    aria-current={tab === k ? "page" : undefined}
                    className={cn("rounded-lg py-2 text-center text-[13.5px] font-medium outline-none transition-all focus-visible:ring-2 focus-visible:ring-coral", tab === k ? "bg-white text-ink shadow-[0_1px_3px_rgba(50,29,39,0.12)]" : "text-muted hover:bg-white/60 hover:text-ink")}
                  >
                    {l}
                  </Link>
                ))}
              </nav>
            ) : null}

            {/* without accounts there is nothing to sign in to, so the page says so instead of "Welcome back" */}
            <h1 className="t-h1">{auth.mode === "demo" ? "Local development" : auth.mode === "unconfigured" ? "Sign-in is not set up yet" : title}</h1>
            <p className="mt-2 text-[14.5px] text-muted">{auth.mode === "demo" ? "This copy runs on your own computer without accounts." : auth.mode === "unconfigured" ? "This site has no account service connected, so nobody can sign in." : subtitle}</p>

            <div className="mt-7">
              {loading ? (
                <div className="space-y-4" aria-busy="true" aria-label="Loading">
                  {[0, 1].map((i) => <div key={i} className="h-[62px] animate-pulse rounded-lg bg-black/[0.04]" />)}
                  <div className="h-11 animate-pulse rounded-lg bg-black/[0.06]" />
                </div>
              ) : auth.mode === "demo" ? (
                <DemoCard />
              ) : auth.mode === "unconfigured" ? (
                <SetupMissing />
              ) : (
                children
              )}
            </div>

            {footer && cloud && !loading ? <div className="mt-6 border-t border-line pt-5 text-center text-[13.5px] text-muted">{footer}</div> : null}
          </div>

          {cloud && !loading ? (
            <p className="mx-auto mt-5 flex max-w-[440px] items-center justify-center gap-1.5 text-center text-[12px] text-muted"><Lock className="size-3" /> Passwords are handled by Supabase Auth. BriefReady never stores them.</p>
          ) : null}
        </div>
      </main>
    </div>
  );
}

function SetupMissing() {
  return (
    <div className="rounded-xl border border-missing/30 bg-missing-bg/60 p-4 text-[13.5px] leading-relaxed text-ink-2" role="status">
      <p>BriefReady needs accounts to keep each person&apos;s projects private, and this site has none connected yet.</p>
      <p className="mt-2 text-[12.5px] text-muted">For the site owner: set <code className="font-mono">SUPABASE_URL</code> and <code className="font-mono">SUPABASE_ANON_KEY</code>, run <code className="font-mono">supabase/schema.sql</code>, and redeploy. The README explains each step.</p>
    </div>
  );
}

function DemoCard() {
  // keep where the visitor was heading (for example "Analyse a request" → /app/new)
  const [next, setNext] = useState("/app");
  useEffect(() => {
    const n = new URLSearchParams(location.search).get("next");
    if (n?.startsWith("/app")) setNext(n);
  }, []);
  return (
    <div>
      <div className="flex items-start gap-3 rounded-xl border border-unclear/30 bg-unclear-bg/60 p-4">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white text-unclear-ink shadow-card"><HardDrive className="size-4" /></span>
        <div>
          <div className="font-semibold">Local development mode</div>
          <p className="mt-1 text-[13px] leading-relaxed text-ink-2">Accounts are not configured, so there is nothing to sign in to. This only works on your own computer (localhost); a deployed site always requires sign-in.</p>
        </div>
      </div>
      <ul className="mt-5 space-y-2.5 text-[13.5px] text-ink-2">
        {["Every feature works", "Projects are saved only in this browser", "For developing and testing only"].map((t) => (
          <li key={t} className="flex items-center gap-2.5"><span className="grid size-5 place-items-center rounded-full bg-confirmed-bg text-confirmed-ink"><Check className="size-3" /></span>{t}</li>
        ))}
      </ul>
      <Link href={next} className="group mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-terracotta px-4 text-[14.5px] font-medium text-white shadow-[0_10px_24px_-12px_rgba(169,79,72,0.8)] transition-all hover:-translate-y-0.5 hover:bg-terracotta-2">
        Continue on this computer <ArrowLeft className="size-4 rotate-180 transition-transform group-hover:translate-x-0.5" />
      </Link>
      <details className="group/d mt-5 rounded-lg border border-line bg-paper/70 px-4 py-3 text-[12.5px] text-muted open:bg-paper">
        <summary className="cursor-pointer list-none font-medium text-ink-2 marker:hidden hover:text-ink">How to turn accounts on <span className="text-faint group-open/d:hidden">+</span><span className="hidden text-faint group-open/d:inline">−</span></summary>
        <ol className="mt-2 list-decimal space-y-1 pl-4 leading-relaxed">
          <li>Create a Supabase project and run <code className="font-mono">supabase/schema.sql</code>.</li>
          <li>Set <code className="font-mono">SUPABASE_URL</code> and <code className="font-mono">SUPABASE_ANON_KEY</code> on the server.</li>
          <li>Restart. Sign-in and cloud sync turn on; see the README for details.</li>
        </ol>
      </details>
    </div>
  );
}
