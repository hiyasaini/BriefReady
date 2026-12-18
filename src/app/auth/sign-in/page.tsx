"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { DemoAccountCard } from "@/components/auth/demo-account";
import { GoogleButton } from "@/components/auth/google-button";
import { AuthForm, EmailField, PasswordField, validEmail } from "@/components/auth/auth-form";
import { signIn, useAuth } from "@/lib/cloud/auth";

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
  useEffect(() => { if (auth.mode === "cloud" && auth.status === "signed_in") router.replace(next); }, [auth, router, next]);
  const emailErr = touched && !validEmail(email) ? "Enter a valid email address." : null;
  const pwErr = touched && !password ? "Enter your password." : null;
  return (
    <AuthShell tab="sign-in" title="Welcome back" subtitle="Sign in to continue to Your Studio." footer={<>New to BriefReady? <Link href="/auth/sign-up" className="font-medium text-coral-ink hover:underline">Create an account</Link></>}>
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
    </AuthShell>
  );
}

export default function Page() {
  return <Suspense><SignIn /></Suspense>;
}
