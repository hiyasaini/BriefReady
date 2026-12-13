"use client";
import Link from "next/link";
import { useState } from "react";
import { MailCheck } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { AuthForm, EmailField, validEmail } from "@/components/auth/auth-form";
import { sendPasswordReset } from "@/lib/cloud/auth";

export default function ForgotPage() {
  const [email, setEmail] = useState("");
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  return (
    <AuthShell title="Reset your password" subtitle="We'll email you a link to choose a new one." footer={<Link href="/auth/sign-in" className="font-medium text-coral-ink hover:underline">Back to sign in</Link>}>
      {sent ? (
        <div role="status" className="rounded-xl border border-confirmed/30 bg-confirmed-bg/60 p-5">
          <div className="flex items-center gap-2 font-semibold"><MailCheck className="size-5 text-confirmed-ink" /> Check your email</div>
          <p className="mt-2 text-[13.5px] text-ink-2">If an account exists for <b>{email}</b>, a reset link is on its way. It opens a page where you choose a new password.</p>
        </div>
      ) : (
        <AuthForm busy={busy} submit="Send reset link" busyLabel="Sending…" error={error} onSubmit={async () => {
          setTouched(true);
          if (!validEmail(email)) return;
          setBusy(true); setError(null);
          const r = await sendPasswordReset(email.trim());
          setBusy(false);
          if (!r.ok) return setError(r.error);
          setSent(true);
        }}>
          <EmailField value={email} onChange={setEmail} error={touched && !validEmail(email) ? "Enter a valid email address." : null} />
        </AuthForm>
      )}
    </AuthShell>
  );
}
