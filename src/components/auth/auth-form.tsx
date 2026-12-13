"use client";
import { ArrowRight, Eye, EyeOff, Loader2, Lock, Mail, TriangleAlert } from "lucide-react";
import { useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label } from "@/components/ui/field";
import { cn } from "@/lib/cn";

const iconCls = "pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint transition-colors group-focus-within/f:text-coral-ink";

export function EmailField({ value, onChange, error }: { value: string; onChange: (v: string) => void; error?: string | null }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor="email">Email</Label>
      <div className="group/f relative">
        <Mail aria-hidden className={iconCls} />
        <Input id="email" type="email" inputMode="email" autoComplete="email" placeholder="you@studio.com" required value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={Boolean(error)} aria-describedby="email-err" className="h-11 pl-9 focus:border-coral focus:ring-coral/20" />
      </div>
      <FieldError id="email-err">{error}</FieldError>
    </div>
  );
}

/** A rough guide only: longer passwords with a mix of character types score higher. */
function strength(pw: string) {
  if (!pw) return null;
  let s = 0;
  if (pw.length >= 8) s++;
  if (pw.length >= 12) s++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  if (pw.length < 8) s = Math.min(s, 1);
  const level = s <= 1 ? 1 : s === 2 ? 2 : s === 3 ? 3 : 4;
  return { level, label: ["", "Weak", "Fair", "Good", "Strong"][level] };
}

export function PasswordField({ value, onChange, error, label = "Password", autoComplete = "current-password", hint, showStrength = false }: { value: string; onChange: (v: string) => void; error?: string | null; label?: string; autoComplete?: string; hint?: string; showStrength?: boolean }) {
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => setCaps(e.getModifierState?.("CapsLock") ?? false);
  const st = showStrength ? strength(value) : null;
  return (
    <div className="space-y-1.5">
      <Label htmlFor="password">{label}</Label>
      <div className="group/f relative">
        <Lock aria-hidden className={iconCls} />
        <Input id="password" type={show ? "text" : "password"} autoComplete={autoComplete} placeholder="••••••••" required value={value} onChange={(e) => onChange(e.target.value)} onKeyDown={onKey} onKeyUp={onKey} onBlur={() => setCaps(false)} aria-invalid={Boolean(error)} aria-describedby="password-err password-help" className="h-11 pl-9 pr-11 focus:border-coral focus:ring-coral/20" />
        <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"} aria-pressed={show} className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-muted transition-colors hover:bg-cream-2 hover:text-ink">
          {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
      <div id="password-help" aria-live="polite" className="space-y-1.5">
        {caps ? <p className="flex items-center gap-1.5 text-[12px] font-medium text-unclear-ink"><TriangleAlert className="size-3.5" /> Caps Lock is on</p> : null}
        {st ? (
          <div className="flex items-center gap-2.5">
            <div aria-hidden className="grid flex-1 grid-cols-4 gap-1">
              {[1, 2, 3, 4].map((n) => (
                <span key={n} className={cn("h-1 rounded-full transition-colors duration-300", n <= st.level ? (st.level === 1 ? "bg-missing" : st.level === 2 ? "bg-unclear" : "bg-confirmed") : "bg-cream-2")} />
              ))}
            </div>
            <span className="w-24 text-right text-[11.5px] text-muted">Strength: <b className="font-medium text-ink-2">{st.label}</b></span>
          </div>
        ) : null}
        {hint && !error ? <p className="text-[12px] text-muted">{hint}</p> : null}
      </div>
      <FieldError id="password-err">{error}</FieldError>
    </div>
  );
}

export function AuthForm({ onSubmit, busy, submit, busyLabel, error, children }: { onSubmit: () => void; busy: boolean; submit: string; busyLabel?: string; error: string | null; children: ReactNode }) {
  return (
    <form noValidate className="space-y-4" onSubmit={(e: FormEvent) => { e.preventDefault(); if (!busy) onSubmit(); }}>
      {children}
      {error ? <p role="alert" className="flex items-start gap-2 rounded-lg border border-missing/30 bg-missing-bg px-3 py-2.5 text-[13px] text-missing-ink"><TriangleAlert className="mt-px size-4 shrink-0" />{error}</p> : null}
      <Button type="submit" variant="accent" size="lg" className="group h-11 w-full shadow-[0_10px_24px_-12px_rgba(169,79,72,0.8)] transition-all hover:-translate-y-0.5" disabled={busy} aria-busy={busy}>
        {busy ? <><Loader2 className="size-4 animate-spin" /> {busyLabel ?? "Please wait…"}</> : <>{submit} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" /></>}
      </Button>
    </form>
  );
}

export const validEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim());
