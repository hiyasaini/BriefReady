"use client";
import { ArrowRight, AtSign, EyeOff, Phone, ShieldCheck } from "lucide-react";
import { useMemo, useState } from "react";
import { Switch } from "@/components/ui/switch";
import { Label, Textarea } from "@/components/ui/field";
import { cn } from "@/lib/cn";
import { detectSensitive, maskText, redactForDisplay } from "@/lib/privacy";

const EXAMPLE = "Hi, I'm Rhea from Rhea's Shop. Email me at rhea.orders@shop.in or call +91 98765 43210 to discuss the new site. Budget is around 40,000 and we'd like it live by March.";

/** Runs the real Privacy Mask code in the browser on text you type. Nothing is sent anywhere. */
export function PrivacyPlayground() {
  const [text, setText] = useState(EXAMPLE);
  const [on, setOn] = useState(true);
  const found = useMemo(() => detectSensitive(text), [text]);
  const result = useMemo(() => maskText(text, on), [text, on]);

  const originalParts = useMemo(() => {
    const out: Array<{ t: string; kind?: "email" | "phone" }> = [];
    let i = 0;
    for (const f of found) {
      if (f.start > i) out.push({ t: text.slice(i, f.start) });
      out.push({ t: text.slice(f.start, f.end), kind: f.kind });
      i = f.end;
    }
    if (i < text.length) out.push({ t: text.slice(i) });
    return out;
  }, [found, text]);

  const maskedParts = result.masked.split(/(\[(?:EMAIL|PHONE)_\d+\])/g);

  return (
    <div className="fx-card overflow-hidden rounded-2xl border border-line bg-white shadow-card">
      <div className="flex flex-col gap-3 border-b border-line px-6 py-5 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="t-h3 flex items-center gap-2"><EyeOff className="size-4 text-violet-ink" /> Privacy Mask playground</h2>
          <p className="t-caption mt-1">Type or paste anything. This runs the same masking code the server uses, here in your browser. Nothing is sent or saved.</p>
        </div>
        <div className="flex items-center gap-2.5 rounded-full border border-line bg-paper px-3 py-1.5">
          <Switch id="pg-mask" checked={on} onCheckedChange={setOn} />
          <Label htmlFor="pg-mask" className="text-[13px]">Privacy Mask {on ? "on" : "off"}</Label>
        </div>
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="border-b border-line p-6 lg:border-b-0 lg:border-r">
          <Label htmlFor="pg-text" className="t-eyebrow text-muted">Original text · what you paste</Label>
          <Textarea id="pg-text" value={text} onChange={(e) => setText(e.target.value)} rows={6} className="mt-2 text-[14.5px] leading-relaxed" maxLength={6000} />
          <div className="mt-3 rounded-lg bg-paper px-4 py-3 text-[14px] leading-relaxed" aria-label="Original text with detected details highlighted">
            {originalParts.map((p, i) =>
              p.kind ? <mark key={i} className="rounded bg-violet/15 px-0.5 text-violet-ink">{p.t}</mark> : <span key={i}>{p.t}</span>,
            )}
          </div>
        </div>

        <div className="surface-dark relative p-6">
          <div className="t-eyebrow flex items-center gap-1.5 text-white/45">
            <ArrowRight className="size-3.5" /> {on ? "Sent to Gemini · masked" : "Sent to Gemini · unmasked"}
          </div>
          <p className="mt-3 whitespace-pre-wrap break-words font-mono text-[13.5px] leading-[1.8] text-white/85" aria-live="polite">
            {maskedParts.map((p, i) =>
              /^\[(EMAIL|PHONE)_\d+\]$/.test(p) ? <span key={i} className="rounded bg-lime/90 px-1 text-charcoal">{p}</span> : <span key={i}>{p}</span>,
            )}
          </p>
          {!on && found.length ? <p className="mt-4 rounded-lg border border-coral/40 bg-coral/10 px-3 py-2 text-[12.5px] text-coral">With the mask off, these {found.length} {found.length === 1 ? "detail" : "details"} would be sent as written.</p> : null}
        </div>
      </div>

      <div className="grid gap-px border-t border-line bg-line md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div className="bg-white p-6">
          <div className="t-eyebrow text-muted">Detected · {found.length}</div>
          {found.length ? (
            <ul className="mt-3 space-y-2">
              {found.map((f, i) => {
                const token = on ? result.items.find((m) => m.start === f.start)?.token : null;
                return (
                  <li key={i} className="flex items-center gap-3 text-[13.5px]">
                    <span className="grid size-7 place-items-center rounded-md bg-violet/15 text-violet-ink">{f.kind === "email" ? <AtSign className="size-3.5" /> : <Phone className="size-3.5" />}</span>
                    <span className="font-mono text-[12.5px]">{redactForDisplay(text.slice(f.start, f.end), f.kind)}</span>
                    <ArrowRight className="size-3.5 text-faint" />
                    <span className={cn("font-mono text-[12.5px]", token ? "text-confirmed-ink" : "text-coral-ink")}>{token ?? "sent as is"}</span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-3 text-[13.5px] text-muted">No email addresses or phone numbers found.</p>
          )}
        </div>
        <div className="bg-white p-6">
          <div className="t-eyebrow text-muted">What the mask does, and does not do</div>
          <ul className="mt-3 space-y-2 text-[13px] leading-relaxed text-ink-2">
            <li className="flex gap-2"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-confirmed-ink" /> <span>Replaces email addresses and phone numbers (10–15 digits) with placeholders before the text leaves the server.</span></li>
            <li className="flex gap-2"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-confirmed-ink" /> <span>Keeps your original text unchanged in this browser, so evidence highlights still point at the real words.</span></li>
            <li className="flex gap-2"><EyeOff className="mt-0.5 size-4 shrink-0 text-unclear-ink" /> <span>Does <b>not</b> detect names, street addresses, prices or company names. It is masking, not anonymisation.</span></li>
          </ul>
        </div>
      </div>
    </div>
  );
}
