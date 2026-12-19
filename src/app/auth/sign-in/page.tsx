"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { DemoAccountCard } from "@/components/auth/demo-account";
import { GoogleButton } from "@/components/auth/google-button";
import { AuthForm, EmailField, PasswordField, validEmail } from "@/components/auth/auth-form";
import { signIn, signOut, useAuth } from "@/lib/cloud/auth";

function SignIn() {
  const router = useRouter();
  const params = useSearchParams();
  const auth = useAuth();
  const next = params.get("next")?.startsWith("/app") ? params.get("next")! : "/app";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const emailErr = touched && !validEmail(email) ? "Enter a valid email address." : null;
  const pwErr = touched && !password ? "Enter your password." : null;
  return (
    <AuthShell tab="sign-in" title="Welcome back" subtitle="Sign in to continue to Your Studio." footer={<>New to BriefReady? <Link href="/auth/sign-up" className="font-medium text-coral-ink hover:underline">Create an account</Link></>}>
      {auth.mode === "cloud" && auth.status === "signed_in" ? (
        // already signed in in this browser: say so and let them continue or switch, instead of skipping this page
        <section aria-label="Already signed in" className="rounded-xl border border-line bg-paper/80 p-5">
          <p className="text-[14px] text-ink-2">You&apos;re signed in as <b className="break-all text-ink">{auth.user.email}</b>.</p>
          <div className="mt-4 grid gap-2">
            <button type="button" onClick={() => router.replace(next)} className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-ink px-4 text-[14px] font-medium text-white transition-colors hover:bg-charcoal-3">Continue to Your Studio</button>
            <button type="button" disabled={busy} onClick={async () => {
              setBusy(true); setError(null);
              const r = await signOut();
              setBusy(false);
              if (!r.ok) setError(r.error);
            }} className="inline-flex h-11 w-full items-center justify-center rounded-lg border border-line-2 bg-white px-4 text-[14px] font-medium text-ink transition-colors hover:bg-cream-2 disabled:opacity-60">{busy ? "Signing out…" : "Use a different account"}</button>
          </div>
          {error ? <p role="alert" className="mt-3 text-[13px] text-missing-ink">{error}</p> : null}
        </section>
      ) : (<>
      <DemoAccountCard onSignedIn={() => router.replace(next)} />
      <GoogleButton next={next} />
      <AuthForm busy={busy} submit="Sign in" busyLabel="Signing in…" error={error} onSubmit={async () => {
        setTouched(true);
        if (!validEmail(email) || !password) return;
        setBusy(true); setError(null);
        const r = await signIn(email.trim(), password);
        setBusy(false);
        if (!r.ok) return setError(r.error);
        router.replace(next);
      }}>
        <EmailField value={email} onChange={setEmail} error={emailErr} />
        <PasswordField value={password} onChange={setPassword} error={pwErr} />
        <div className="-mt-1 text-right"><Link href="/auth/forgot" className="text-[13px] font-medium text-coral-ink hover:underline">Forgot your password?</Link></div>
      </AuthForm>
      </>)}
    </AuthShell>
  );
}

export default function Page() {
  return <Suspense><SignIn /></Suspense>;
}
