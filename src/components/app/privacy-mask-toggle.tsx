"use client";
import { EyeOff, ShieldCheck } from "lucide-react";
import { useMemo } from "react";
import { Switch } from "@/components/ui/switch";
import { detectSensitive, redactForDisplay } from "@/lib/privacy";

export function PrivacyMaskToggle({ text, enabled, onChange }: { text: string; enabled: boolean; onChange: (v: boolean) => void }) {
  const found = useMemo(() => detectSensitive(text), [text]);
  return (
    <div className="rounded-lg border border-line bg-paper p-3.5">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-md border border-line bg-white">
          {enabled ? <ShieldCheck className="size-4 text-confirmed-ink" /> : <EyeOff className="size-4 text-muted" />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="privacy-mask" className="text-[14px] font-medium">
              Privacy Mask
            </label>
            <Switch id="privacy-mask" checked={enabled} onCheckedChange={onChange} aria-describedby="privacy-mask-desc" />
          </div>
          <p id="privacy-mask-desc" className="mt-0.5 text-[12.5px] leading-relaxed text-muted">
            Replaces email addresses and phone numbers with placeholders like <code className="font-mono text-[11.5px]">[EMAIL_1]</code> before the text
            is sent to the AI. Your original text is kept unchanged in this browser.
          </p>
          {found.length > 0 ? (
            <div className="mt-2.5 flex flex-wrap gap-1.5" aria-label="Detected sensitive details">
              {found.map((f, i) => (
                <span key={i} className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[11.5px] ${enabled ? "border-confirmed/30 bg-confirmed-bg text-confirmed-ink" : "border-unclear/40 bg-unclear-bg text-unclear-ink"}`}>
                  {f.kind === "email" ? "Email" : "Phone"} · {redactForDisplay(text.slice(f.start, f.end), f.kind)} {enabled ? "→ masked" : "→ will be sent"}
                </span>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-[12px] text-faint">No email addresses or phone numbers detected.</p>
          )}
        </div>
      </div>
    </div>
  );
}
