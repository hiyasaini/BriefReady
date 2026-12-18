"use client";
import { useEffect, useState } from "react";
import { signInWithGoogle } from "@/lib/cloud/auth";
import { getServerStatus } from "@/lib/cloud/config";

/** “Continue with Google”, shown only when the server has Google sign-in switched on. */
export function GoogleButton({ next }: { next: string }) {
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    getServerStatus().then((s) => setEnabled(Boolean(s.accounts?.google)), () => setEnabled(false));
  }, []);
  if (!enabled) return null;
  return (
    <div className="mb-5">
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          const r = await signInWithGoogle(next);
          if (!r.ok) { setError(r.error); setBusy(false); } // on success the browser leaves for Google
        }}
        className="flex h-11 w-full items-center justify-center gap-2.5 rounded-lg border border-line-2 bg-white text-[14px] font-medium text-ink transition-colors hover:bg-paper disabled:opacity-60"
      >
        <svg viewBox="0 0 48 48" className="size-[18px]" aria-hidden><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
        {busy ? "Opening Google…" : "Continue with Google"}
      </button>
      {error ? <p role="alert" className="mt-2 text-[13px] text-missing-ink">{error}</p> : null}
      <div className="mt-5 flex items-center gap-3 text-[12px] text-muted"><span className="h-px flex-1 bg-line" /> or with email <span className="h-px flex-1 bg-line" /></div>
    </div>
  );
}
