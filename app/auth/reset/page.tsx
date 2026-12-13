"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { AuthForm, PasswordField } from "@/components/auth/auth-form";
import { updatePassword, useAuth } from "@/lib/cloud/auth";

/** Opened from the reset email: Supabase signs the user in from the link, then they set a new password. */
export default function ResetPage() {
  const router = useRouter();
  const auth = useAuth();
  const [password, setPassword] = useState("");
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const signedIn = auth.mode === "cloud" && auth.status === "signed_in";
  return (
    <AuthShell title="Choose a new password" subtitle="Use at least 8 characters.">
      {!signedIn ? (
        <div className="rounded-xl border border-line bg-paper p-5 text-[13.5px] text-ink-2">
          This page works from the link in your reset email. The link may have expired. <Link href="/auth/forgot" className="font-medium text-coral-ink hover:underline">Send a new link</Link>.
        </div>
      ) : (
        <AuthForm busy={busy} submit="Save new password" busyLabel="Saving…" error={error} onSubmit={async () => {
          setTouched(true);
          if (password.length < 8) return;
          setBusy(true); setError(null);
          const r = await updatePassword(password);
          setBusy(false);
          if (!r.ok) return setError(r.error);
          router.replace("/app");
        }}>
          <PasswordField value={password} onChange={setPassword} error={touched && password.length < 8 ? "Use at least 8 characters." : null} label="New password" autoComplete="new-password" hint="At least 8 characters." showStrength />
        </AuthForm>
      )}
    </AuthShell>
  );
}
