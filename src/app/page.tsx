import Link from "next/link";
import { ArrowRight, Check, CircleDashed, FileSearch, FileText, HelpCircle, Lock, MessagesSquare, Radar, ShieldCheck, TextSearch, X } from "lucide-react";
import { Logo } from "@/components/app/logo";
import { HowStages } from "@/components/landing/how-stages";
import { ExampleXRay } from "@/components/landing/example-xray";
import { ScrollStory } from "@/components/landing/scroll-story";
import { HeroWorld } from "@/components/landing/world/hero-world";
import { ClarityEngine } from "@/components/landing/clarity-engine";
import { Reveal } from "@/components/landing/reveal";
import { Button } from "@/components/ui/button";


const VAGUE_TO_CLEAR = [
  ["Make it modern.", "Could you share two or three websites whose style you like?"],
  ["Add all necessary features.", "Which features must the site have on launch day?"],
  ["Make it user-friendly.", "Who will use it, and what must they be able to do in one visit?"],
  ["Finish as soon as possible.", "What date do you need it live, and is that date fixed?"],
];

function MiniRadar() {
  // Illustrative shape only (six dimensions). Real scores are calculated per project.
  const pts = [38, 33, 4, 25, 4, 4].map((v, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 6;
    const r = 8 + (v / 100) * 62;
    return `${70 + r * Math.cos(a)},${74 + r * Math.sin(a)}`;
  });
  const ring = (r: number) =>
    Array.from({ length: 6 }, (_, i) => {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / 6;
      return `${70 + r * Math.cos(a)},${74 + r * Math.sin(a)}`;
    }).join(" ");
  return (
    <svg viewBox="0 0 140 148" className="h-36 w-36" aria-hidden>
      {[24, 46, 70].map((r) => <polygon key={r} points={ring(r)} fill="none" stroke="rgba(255,255,255,0.12)" />)}
      <polygon points={pts.join(" ")} fill="rgba(199,140,134,0.32)" stroke="#C78C86" strokeWidth="1.5" />
      {pts.map((p) => { const [x, y] = p.split(","); return <circle key={p} cx={x} cy={y} r="2.5" fill="#EBD6BD" />; })}
    </svg>
  );
}

export default function LandingPage() {
  return (
    <div className="bg-cream">
      <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-charcoal/85 backdrop-blur-xl">
        <nav aria-label="Main" className="container-app flex h-16 items-center justify-between">
          <Link href="/" aria-label="BriefReady home"><Logo inverse /></Link>
          <div className="hidden items-center gap-1 md:flex">
            {[["How it works", "#how"], ["Features", "#features"], ["Why BriefReady", "#why"], ["Privacy", "#privacy"]].map(([l, h]) => (
              <a key={h} href={h} className="rounded-md px-3 py-2 text-[14px] text-white/60 transition-colors hover:text-white">{l}</a>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <Link href="/auth/sign-in" className="hidden px-2 text-[13.5px] text-white/70 hover:text-white sm:inline">Sign in</Link>
            <Button asChild variant="ghost-dark" size="sm" className="hidden md:inline-flex"><Link href="/auth/sign-in?next=/app">Your Studio</Link></Button>
            <Button asChild variant="accent" size="sm"><Link href="/auth/sign-in?next=/app/new">Get started</Link></Button>
          </div>
        </nav>
      </header>

      <main>
        {/* HERO */}
        <section className="surface-dark relative overflow-hidden">
          <div aria-hidden className="grid-lines absolute inset-0 [mask-image:radial-gradient(ellipse_at_60%_30%,black_20%,transparent_72%)]" />
          <div aria-hidden className="pointer-events-none absolute -left-40 top-1/3 size-[520px] rounded-full bg-terracotta/25 blur-[120px]" />
          <HeroWorld fallback={<ClarityEngine />}>
              <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5">
                <span className="size-1.5 rounded-full bg-lime shadow-[0_0_12px_#EBD6BD]" />
                <span className="t-eyebrow text-white/65">BriefReady · AI project clarity</span>
              </div>
              <h1 className="t-display mt-7 text-white">
                Every great project begins with <span className="italic text-coral">clarity.</span>
              </h1>
              <p className="t-lede mt-7 max-w-xl text-white/65">
                Turn vague client requests into clear, evidence-backed project scopes. Discover what&apos;s missing, eliminate ambiguity and move forward with confidence.
              </p>
              <div className="mt-9 flex flex-wrap gap-3">
                <Button asChild variant="accent" size="lg" className="h-12 px-6 text-[14px] uppercase tracking-[0.08em]"><Link href="/auth/sign-in?next=/app">Enter the Clarity World <ArrowRight /></Link></Button>
                <Button asChild variant="ghost-dark" size="lg" className="h-12 border border-white/15 px-6 text-[14px] uppercase tracking-[0.08em]"><a href="#how">Explore how it works</a></Button>
              </div>
              <div className="mt-9 flex items-center gap-3 border-t border-white/10 pt-6">
                <ShieldCheck className="size-5 shrink-0 text-lime" />
                <p className="font-mono text-[12.5px] leading-relaxed text-white/55">The AI drafts. Our code verifies every quote. You decide.</p>
              </div>
          </HeroWorld>
        </section>

        {/* PROBLEM → TRANSFORMATION */}
        <section id="problem" className="scroll-mt-16 py-20 md:py-28">
          <div className="container-app grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:items-start">
            <Reveal className="lg:sticky lg:top-28">
              <div className="t-eyebrow text-muted">The problem</div>
              <h2 className="t-h2 mt-3 max-w-xl">Clients rarely say exactly what they mean.</h2>
              <p className="t-lede mt-5 max-w-lg text-ink-2">
                Requests arrive on WhatsApp and email full of words that sound clear but aren&apos;t. Start work on a guess and you risk rework, scope creep and an awkward conversation about money.
              </p>
            </Reveal>
            <div>
              <div className="mb-4 hidden grid-cols-[1fr_auto_1.3fr] items-center gap-4 px-1 md:grid">
                <span className="t-eyebrow text-muted">What the client wrote</span>
                <span />
                <span className="t-eyebrow text-coral-ink">What BriefReady asks instead</span>
              </div>
              <ul className="space-y-3">
                {VAGUE_TO_CLEAR.map(([vague, clear], i) => (
                  <Reveal as="li" delay={i * 0.06} key={vague} className="fx-card grid gap-2 rounded-2xl border border-line bg-white p-4 shadow-card md:grid-cols-[1fr_auto_1.3fr] md:items-center md:gap-4 md:p-5">
                    <span className="font-display text-[17px] font-medium text-ink-2 decoration-unclear decoration-wavy decoration-[1.5px] underline-offset-[6px] md:text-[19px] [text-decoration-line:underline]">“{vague}”</span>
                    <ArrowRight className="hidden size-4 text-faint md:block" />
                    <span className="text-[14.5px] leading-snug text-ink"><span className="mr-1.5 font-mono text-[11px] uppercase tracking-wider text-coral-ink md:hidden">Ask →</span>{clear}</span>
                  </Reveal>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* TRANSFORMATION: scroll story */}
        <section id="transformation" aria-labelledby="transformation-h" className="surface-dark scroll-mt-16 overflow-x-clip pt-20 md:pt-28">
          <div className="container-app">
            <Reveal>
              <div className="t-eyebrow text-white/45">The transformation</div>
              <h2 id="transformation-h" className="t-h2 mt-3 max-w-2xl text-white">From scattered fragments to one clear structure.</h2>
            </Reveal>
            <div className="mt-10 pb-20 md:pb-28">
              <ScrollStory />
            </div>
          </div>
        </section>

        {/* HOW: FIVE STAGES */}
        <section id="how" className="scroll-mt-16 surface-dark py-20 md:py-28">
          <div className="container-app">
            <Reveal className="grid gap-6 lg:grid-cols-[1fr_1.2fr] lg:items-end">
              <div>
                <div className="t-eyebrow text-white/45">How it works · Five stages</div>
                <h2 className="t-h2 mt-3 max-w-xl text-white">Five stages from confusion to clarity.</h2>
              </div>
              <p className="t-lede max-w-xl text-white/60 lg:justify-self-end">One source of truth: the client&apos;s own words. Nothing becomes scope until you can point to where it came from, and nothing changes until you approve it.</p>
            </Reveal>
            <div className="mt-12">
              <HowStages />
            </div>
          </div>
        </section>

        {/* FEATURES BENTO */}
        <section id="features" className="scroll-mt-16 py-20 md:py-28">
          <div className="container-app">
            <Reveal>
              <div className="t-eyebrow text-muted">Features</div>
              <h2 className="t-h2 mt-3 max-w-2xl">Every screen answers one question.</h2>
            </Reveal>
            <div className="mt-12 grid auto-rows-[minmax(220px,auto)] gap-4 md:grid-cols-6">
              <Reveal className="fx-card surface-dark relative overflow-hidden rounded-2xl p-8 md:col-span-4 md:row-span-2">
                <div aria-hidden className="grid-lines absolute inset-0 opacity-60" />
                <div className="relative">
                  <FileSearch className="size-6 text-coral" />
                  <h3 className="mt-5 text-[26px] font-semibold">Evidence Lens</h3>
                  <p className="mt-2 max-w-md text-[15px] leading-relaxed text-white/60">What did they actually say? Click any finding and BriefReady highlights the exact words that support it.</p>
                  <div className="mt-8 grid gap-3 lg:grid-cols-[1.2fr_1fr]">
                    <div className="fx-card fx-dark rounded-xl border border-white/10 bg-white/[0.04] p-5 text-[15px] leading-[1.9] text-white/85">
                      “I need a <span className="evidence-mark" data-tone="unclear">modern</span>{" "}
                      <span className="evidence-mark" data-active="true">website for my business</span>. Make it{" "}
                      <span className="evidence-mark" data-tone="unclear">look professional</span> and{" "}
                      <span className="evidence-mark" data-tone="unclear">launch it soon</span>.”
                    </div>
                    <div className="space-y-2">
                      {[
                        ["Business website", "Confirmed", "bg-confirmed-bg text-confirmed-ink", Check],
                        ["Launch date", "Unclear", "bg-unclear-bg text-unclear-ink", HelpCircle],
                        ["Number of pages", "Missing", "bg-missing-bg text-missing-ink", CircleDashed],
                      ].map(([t, s, c, I]) => {
                        const Icon = I as typeof Check;
                        return (
                          <div key={t as string} className="fx-card fx-dark flex items-center justify-between rounded-lg border border-white/10 bg-[#3b2430] px-3 py-2.5">
                            <span className="text-[13.5px] font-medium">{t as string}</span>
                            <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${c}`}><Icon className="size-3" />{s as string}</span>
                          </div>
                        );
                      })}
                      <div className="pt-1 font-mono text-[11px] text-confirmed">✓ Source verified · characters 9–39</div>
                    </div>
                  </div>
                </div>
              </Reveal>
              <Reveal delay={0.06} className="fx-card surface-dark relative overflow-hidden rounded-2xl p-7 md:col-span-2">
                <Radar className="size-5 text-lime" />
                <h3 className="mt-4 text-[19px] font-semibold">Scope X-Ray</h3>
                <p className="mt-1.5 text-[14px] leading-relaxed text-white/60">How clear is it? Functionality, design, content, timeline, responsibilities and technical, scored by a visible formula.</p>
                <div className="mt-2 flex justify-end"><MiniRadar /></div>
              </Reveal>
              <Reveal delay={0.12} className="fx-card rounded-2xl border border-line bg-white p-7 shadow-card md:col-span-2">
                <TextSearch className="size-5 text-unclear-ink" />
                <h3 className="mt-4 text-[19px] font-semibold">Vague-term flags</h3>
                <p className="mt-1.5 text-[14px] leading-relaxed text-ink-2">What is ambiguous? “Modern”, “ASAP” and “premium” are caught, each with a question to ask.</p>
                <div className="mt-5 flex flex-wrap gap-1.5">
                  {["modern", "ASAP", "premium", "user-friendly", "soon"].map((w) => (
                    <span key={w} className="rounded-md bg-unclear-bg px-2 py-1 font-mono text-[12px] text-unclear-ink">“{w}”</span>
                  ))}
                </div>
              </Reveal>
              {[
                { I: FileText, t: "Brief Editor", d: "A client-ready document where agreed scope, open items and AI ideas never mix.", c: "text-violet-ink" },
                { I: MessagesSquare, t: "Decision Room", d: "Prioritised questions, one ready-to-send message, and every answer tracked.", c: "text-coral-ink" },
                { I: Lock, t: "Privacy Mask", d: "Emails and phone numbers become placeholders before anything reaches the AI.", c: "text-confirmed-ink" },
              ].map((f, i) => (
                <Reveal key={f.t} delay={0.06 * i} className="fx-card rounded-2xl border border-line bg-white p-7 shadow-card md:col-span-2">
                  <f.I className={`size-5 ${f.c}`} />
                  <h3 className="mt-4 text-[19px] font-semibold">{f.t}</h3>
                  <p className="mt-1.5 text-[14px] leading-relaxed text-ink-2">{f.d}</p>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* EVIDENCE FIRST */}
        <section id="why" className="surface-dark scroll-mt-16 py-20 md:py-28">
          <div className="container-app grid items-center gap-12 lg:grid-cols-2">
            <Reveal>
              <div className="t-eyebrow text-white/45">Why BriefReady</div>
              <h2 className="t-h2 mt-3 text-white">AI that has to show its work.</h2>
              <p className="t-lede mt-5 max-w-xl text-white/60">
                General chatbots fill gaps with confident guesses. BriefReady&apos;s Quote Guard checks every quote the AI proposes against the client&apos;s message, in code. If the words aren&apos;t there, the claim is never shown as evidence.
              </p>
              <ul className="mt-7 space-y-3 text-[15px] text-white/80">
                {["Missing items never get a made-up quote", "AI suggestions stay out of the agreed scope", "Clarity scores come from a visible formula, not the AI", "Ambiguous client answers are never auto-confirmed"].map((t) => (
                  <li key={t} className="flex gap-3"><Check className="mt-0.5 size-4 shrink-0 text-lime" /> {t}</li>
                ))}
              </ul>
            </Reveal>
            <Reveal delay={0.1} className="fx-card fx-dark space-y-3 rounded-2xl border border-white/10 bg-white/[0.03] p-6 font-mono text-[13px]">
              <div className="text-white/40">Client message</div>
              <div className="rounded-lg bg-white/[0.05] p-4 text-white/85">“I need a modern website for my business. Make it look professional and launch it soon.”</div>
              <div className="fx-card fx-dark flex items-center justify-between gap-3 rounded-lg border border-confirmed/40 bg-confirmed/10 p-4">
                <span><span className="text-white/45">AI quote:</span> “website for my business”</span>
                <span className="inline-flex shrink-0 items-center gap-1 text-confirmed"><ShieldCheck className="size-4" /> verified</span>
              </div>
              <div className="fx-card fx-dark flex items-center justify-between gap-3 rounded-lg border border-missing/50 bg-missing/10 p-4">
                <span><span className="text-white/45">AI quote:</span> “a five-page website”</span>
                <span className="inline-flex shrink-0 items-center gap-1 text-[#e7a892]"><X className="size-4" /> rejected</span>
              </div>
              <div className="fx-card fx-dark flex items-center justify-between gap-3 rounded-lg border border-white/10 p-4">
                <span><span className="text-white/45">Number of pages:</span> not specified</span>
                <span className="inline-flex shrink-0 items-center gap-1 text-unclear"><CircleDashed className="size-4" /> missing</span>
              </div>
            </Reveal>
          </div>
        </section>

        {/* INTERACTIVE SCOPE X-RAY */}
        <section id="xray" aria-labelledby="xray-h" className="scroll-mt-16 py-20 md:py-28">
          <div className="container-app">
            <Reveal className="mb-10 max-w-2xl">
              <div className="t-eyebrow text-muted">Scope X-Ray · try it</div>
              <h2 id="xray-h" className="t-h2 mt-3">Six dimensions. One honest picture.</h2>
              <p className="t-lede mt-4 text-ink-2">Each sculpture is built from findings: solid parts are confirmed, faded parts unclear, and broken-off fragments missing. Click a dimension to see why.</p>
            </Reveal>
            <ExampleXRay />
          </div>
        </section>

        {/* BRIEF PREVIEW */}
        <section id="brief" className="section-glow relative isolate scroll-mt-16 overflow-x-clip py-20 md:py-28">
          <div className="container-app grid items-center gap-12 lg:grid-cols-[1fr_1.1fr]">
            <Reveal>
              <div className="t-eyebrow text-muted">The result</div>
              <h2 className="t-h2 mt-3 max-w-xl">A brief your client can actually agree to.</h2>
              <p className="t-lede mt-5 max-w-lg text-ink-2">
                Confirmed facts become the agreed scope. Everything still open is marked “To be confirmed”, with the questions ready to send. Edit it, copy it, or export it as Markdown, JSON or a PDF.
              </p>
            </Reveal>
            <Reveal delay={0.08} className="group/brief relative isolate">
              <div aria-hidden className="absolute -inset-2 -z-10 rotate-[-2deg] rounded-[28px] bg-gradient-to-br from-sand/80 to-coral/25 transition-transform duration-500 ease-out group-hover/brief:rotate-[-4deg] group-hover/brief:scale-[1.02] md:-inset-4" />
              <div aria-hidden className="absolute -inset-2 -z-20 rotate-[3deg] rounded-[28px] border border-dashed border-coral/30 transition-transform duration-500 ease-out group-hover/brief:rotate-[5deg] md:-inset-5" />
              <article data-tilt-max="6" className="fx-card rounded-2xl border border-line bg-paper p-8 shadow-pop">
                <div className="flex items-center justify-between border-b border-line pb-4">
                  <div>
                    <div className="font-mono text-[11px] uppercase tracking-wider text-muted">Project brief · sample</div>
                    <div className="mt-1 font-display text-[22px] font-semibold">Business Website</div>
                  </div>
                  <span className="rounded-full bg-unclear-bg px-2.5 py-1 text-[11.5px] font-medium text-unclear-ink">Draft · 3 open items</span>
                </div>
                <div className="mt-5 space-y-5 text-[14px]">
                  <div>
                    <div className="t-eyebrow text-muted">Confirmed deliverables</div>
                    <p className="mt-1.5 flex items-center gap-2 -mx-2 rounded-lg px-2 py-1 transition-colors duration-200 hover:bg-sand/45 hover:bg-confirmed-bg"><Check className="size-4 text-confirmed-ink" /> Business website <span className="font-mono text-[12px] text-muted">“website for my business”</span></p>
                  </div>
                  <div>
                    <div className="t-eyebrow text-muted">To be confirmed</div>
                    <p className="mt-1.5 -mx-2 rounded-lg px-2 py-1 transition-colors duration-200 hover:bg-sand/45 hover:bg-unclear-bg"><b>Visual style</b> <span className="font-mono text-[12px] text-muted">“modern”, “look professional”</span></p>
                    <p className="mt-0.5 -mx-2 rounded-lg px-2 py-1 transition-colors duration-200 hover:bg-sand/45 hover:bg-unclear-bg"><b>Launch date</b> <span className="font-mono text-[12px] text-muted">“launch it soon”</span></p>
                  </div>
                  <div>
                    <div className="t-eyebrow text-muted">Open questions</div>
                    <ol className="mt-1.5 list-decimal space-y-0.5 pl-5 text-ink-2 marker:text-coral-ink">
                      <li className="-mx-2 rounded-lg px-2 py-1 transition-colors duration-200 hover:bg-sand/45 pl-3 hover:text-ink">What date do you need the website to go live?</li>
                      <li className="-mx-2 rounded-lg px-2 py-1 transition-colors duration-200 hover:bg-sand/45 pl-3 hover:text-ink">Roughly how many pages do you expect?</li>
                      <li className="-mx-2 rounded-lg px-2 py-1 transition-colors duration-200 hover:bg-sand/45 pl-3 hover:text-ink">Will you provide the text and images?</li>
                    </ol>
                  </div>
                </div>
              </article>
            </Reveal>
          </div>
        </section>

        {/* PRIVACY */}
        <section id="privacy" className="scroll-mt-16 py-20 md:py-28">
          <div className="container-app">
            <Reveal>
              <div className="t-eyebrow text-muted">Privacy and trust</div>
              <h2 className="t-h2 mt-3 max-w-2xl">Your client&apos;s words stay yours.</h2>
            </Reveal>
            <div className="mt-12 grid gap-4 md:grid-cols-3">
              {[
                { I: Lock, t: "Privacy Mask", d: "Emails and phone numbers are replaced with placeholders before the text is sent to the AI, and you can see exactly what was masked." },
                { I: ShieldCheck, t: "Saved in your browser", d: "Projects, answers and briefs live in your browser's local storage. There's no BriefReady account or database holding them." },
                { I: HelpCircle, t: "Honest about limits", d: "If the AI is unavailable or its answer fails validation, BriefReady tells you. It never shows a made-up result." },
              ].map((x, i) => (
                <Reveal key={x.t} delay={i * 0.06} className="fx-card rounded-2xl border border-line bg-white p-7 shadow-card">
                  <x.I className="size-5 text-confirmed-ink" />
                  <h3 className="mt-4 text-[17px] font-semibold">{x.t}</h3>
                  <p className="mt-1.5 text-[14.5px] leading-relaxed text-ink-2">{x.d}</p>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section className="pb-20">
          <div className="container-app">
            <div className="fx-card surface-dark relative overflow-hidden rounded-3xl px-8 py-16 text-center md:py-24">
              <div aria-hidden className="grid-lines absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black_10%,transparent_70%)]" />
              <div className="relative">
                <h2 className="t-h2 mx-auto max-w-3xl text-white">Clarity before commitment.</h2>
                <p className="t-lede mx-auto mt-4 max-w-xl text-white/60">Paste your next client request and see what&apos;s confirmed, what&apos;s vague and what&apos;s missing.</p>
                <div className="mt-9 flex flex-wrap justify-center gap-3">
                  <Button asChild variant="accent" size="lg" className="h-12 px-6 uppercase tracking-[0.08em]"><Link href="/auth/sign-in?next=/app">Enter the Clarity World <ArrowRight /></Link></Button>
                  <Button asChild variant="ghost-dark" size="lg" className="h-12 border border-white/15 px-6"><Link href="/auth/sign-in?next=/app/new">Analyse a request</Link></Button>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="container-app flex flex-col gap-4 py-8 text-[13px] text-muted md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3"><Logo /><span>Clarity before commitment.</span></div>
          <div className="flex flex-wrap gap-5">
            <Link href="/auth/sign-in?next=/app" className="hover:text-ink">Your Studio</Link>
            <Link href="/app/roadmap" className="hover:text-ink">Roadmap</Link>
            <Link href="/app/settings" className="hover:text-ink">Data &amp; privacy</Link>
            <span>Built by Team MINDSMESH</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
