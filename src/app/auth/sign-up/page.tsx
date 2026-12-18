"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { MailCheck } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { DemoAccountHint } from "@/components/auth/demo-account";
import { GoogleButton } from "@/components/auth/google-button";
import { AuthForm, EmailField, PasswordField, validEmail } from "@/components/auth/auth-form";
import { signUp, useAuth } from "@/lib/cloud/auth";

export default function SignUpPage() {
  const router = useRouter();
  const auth = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checkEmail, setCheckEmail] = useState(false);
  useEffect(() => { if (auth.mode === "cloud" && auth.status === "signed_in") router.replace("/app"); }, [auth, router]);
  const emailErr = touched && !validEmail(email) ? "Enter a valid email address." : null;
  const pwErr = touched && password.length < 8 ? "Use at least 8 characters." : null;
  return (
    <AuthShell tab="sign-up" title="Create your studio" subtitle="Your projects are saved to your account and private to you." footer={<>Already have an account? <Link href="/auth/sign-in" className="font-medium text-coral-ink hover:underline">Sign in</Link></>}>
      {checkEmail ? (
        <div role="status" className="rounded-xl border border-confirmed/30 bg-confirmed-bg/60 p-5">
          <div className="flex items-center gap-2 font-semibold"><MailCheck className="size-5 text-confirmed-ink" /> Check your email</div>
          <p className="mt-2 text-[13.5px] text-ink-2">We sent a confirmation link to <b>{email}</b>. Open it to finish creating your account, then sign in.</p>
        </div>
      ) : (
        <>
        <DemoAccountHint />
        <GoogleButton next="/app" />
        <AuthForm busy={busy} submit="Create account" busyLabel="Creating your studio…" error={error} onSubmit={async () => {
          setTouched(true);
          if (!validEmail(email) || password.length < 8) return;
          setBusy(true); setError(null);
          const r = await signUp(email.trim(), password);
          setBusy(false);
          if (!r.ok) return setError(r.error);
          if (r.needsConfirmation) setCheckEmail(true);
          else router.replace("/app");
        }}>
          <EmailField value={email} onChange={setEmail} error={emailErr} />
          <PasswordField value={password} onChange={setPassword} error={pwErr} label="Password" autoComplete="new-password" hint="At least 8 characters. Longer is stronger." showStrength />
        </AuthForm>
        </>
      )}
    </AuthShell>
  );
}
