"use client";
import { Check, Copy, KeyRound, Loader2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { signIn } from "@/lib/cloud/auth";
import { getServerStatus } from "@/lib/cloud/config";

type Demo = { email: string; password: string };

function useDemoAccount(): Demo | null {
  const [demo, setDemo] = useState<Demo | null>(null);
  useEffect(() => {
    getServerStatus().then((s) => setDemo(s.accounts?.demoAccount ?? null), () => setDemo(null));
  }, []);
  return demo;
}

function CopyValue({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center justify-between gap-2 rounded-md bg-white px-2.5 py-1.5">
      <span className="min-w-0"><span className="block text-[10.5px] uppercase tracking-wide text-faint">{label}</span><span className="block break-all font-mono text-[13px] text-ink" data-testid={`demo-${label.toLowerCase()}`}>{value}</span></span>
      <button type="button" aria-label={`Copy demo ${label.toLowerCase()}`} onClick={() => { void navigator.clipboard?.writeText(value).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }); }} className="grid size-7 shrink-0 place-items-center rounded-md text-muted hover:bg-paper hover:text-ink">
        {copied ? <Check className="size-3.5 text-confirmed-ink" /> : <Copy className="size-3.5" />}
      </button>
    </div>
  );
}

/** Shared demo login for judges, shown on purpose. Appears only when the server sets DEMO_ACCOUNT_EMAIL and DEMO_ACCOUNT_PASSWORD. */
export function DemoAccountCard({ onSignedIn }: { onSignedIn: () => void }) {
  const demo = useDemoAccount();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!demo) return null;
  return (
    <section aria-label="Demo account" className="mb-6 rounded-xl border border-dashed border-line-2 bg-paper/80 p-4">
      <div className="flex items-center gap-2.5">
        <span className="grid size-8 place-items-center rounded-lg bg-violet/15 text-violet-ink"><KeyRound className="size-4" /></span>
        <div>
          <div className="text-[14px] font-semibold text-ink">Demo account</div>
          <div className="text-[12px] text-muted">For judges and first-time visitors</div>
        </div>
      </div>
      <div className="mt-3 grid gap-1.5">
        <CopyValue label="Email" value={demo.email} />
        <CopyValue label="Password" value={demo.password} />
      </div>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          const r = await signIn(demo.email, demo.password);
          setBusy(false);
          if (!r.ok) return setError(r.error);
          onSignedIn();
        }}
        className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-ink px-4 text-[14px] font-medium text-white transition-colors hover:bg-charcoal-3 disabled:opacity-60"
      >
        {busy ? <><Loader2 className="size-4 animate-spin" /> Signing in…</> : "Sign in with the demo account"}
      </button>
      {error ? <p role="alert" className="mt-2 text-[13px] text-missing-ink">{error}</p> : null}
      <p className="mt-2 text-[11.5px] leading-snug text-faint">Shared by everyone who uses it, so others may see these projects. Create your own account for private work.</p>
    </section>
  );
}

/** A pointer from the sign-up page to the demo account. */
export function DemoAccountHint() {
  const demo = useDemoAccount();
  if (!demo) return null;
  return (
    <p className="mb-5 rounded-lg border border-line bg-paper/70 px-3 py-2 text-[13px] text-ink-2">
      Just looking around? <Link href="/auth/sign-in" className="font-medium text-coral-ink hover:underline">Use the demo account</Link>, no sign-up needed.
    </p>
  );
}
