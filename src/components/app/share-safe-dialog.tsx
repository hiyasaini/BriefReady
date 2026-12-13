"use client";
import { ClipboardCopy, Download, EyeOff } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/field";
import { useCopy } from "@/hooks/use-copy";
import { cn } from "@/lib/cn";
import { SHARE_KIND_LABEL, detectForSharing, redactForSharing } from "@/lib/privacy";

/**
 * Prepare a redacted copy of the brief (and optionally the original request) for sharing.
 * Nothing stored is changed: the original request and brief stay exactly as they are.
 */
export function ShareSafeDialog({ open, onOpenChange, briefMarkdown, request, fileBase }: { open: boolean; onOpenChange: (o: boolean) => void; briefMarkdown: string; request: string; fileBase: string }) {
  const copy = useCopy();
  const [includeRequest, setIncludeRequest] = useState(false);
  const [terms, setTerms] = useState("");
  const [off, setOff] = useState<Set<string>>(new Set());

  const source = includeRequest ? `${briefMarkdown}\n\n---\n\n## Original client request\n\n${request}` : briefMarkdown;
  const customTerms = useMemo(() => terms.split(",").map((t) => t.trim()).filter(Boolean), [terms]);
  const items = useMemo(() => detectForSharing(source, customTerms), [source, customTerms]);
  const key = (i: { start: number; end: number }) => `${i.start}:${i.end}`;
  const selected = items.filter((i) => !off.has(key(i)));
  const redacted = useMemo(() => redactForSharing(source, selected), [source, selected]);

  function download() {
    const blob = new Blob([redacted], { type: "text/markdown" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${fileBase}-brief-redacted.md`;
    a.click();
    URL.revokeObjectURL(a.href);
    toast.success("Redacted copy downloaded", { description: "Your saved brief and the original request are unchanged." });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Share safely" description="Make a redacted copy to share or export. Your saved brief and the original request are not changed." className="max-w-4xl">
        <div className="grid gap-5 p-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <div className="space-y-4">
            <label className="flex items-center gap-2 text-[13.5px]">
              <input type="checkbox" checked={includeRequest} onChange={(e) => setIncludeRequest(e.target.checked)} className="size-4 accent-[#a94f48]" />
              Include the original client request
            </label>
            <div className="space-y-1.5">
              <Label htmlFor="share-terms">Also redact (names, company, address…)</Label>
              <Input id="share-terms" value={terms} onChange={(e) => setTerms(e.target.value)} placeholder="e.g. Rhea Sharma, Sharma Bakery" />
              <p className="text-[12px] text-muted">Separate with commas. Names are not detected automatically, so add any you want hidden.</p>
            </div>
            <div>
              <div className="t-eyebrow text-muted">Detected · {items.length}</div>
              {items.length ? (
                <ul className="mt-2 max-h-56 space-y-1 overflow-y-auto">
                  {items.map((i) => (
                    <li key={key(i)}>
                      <label className="flex items-center gap-2.5 rounded-md px-2 py-1.5 text-[13px] hover:bg-black/[0.03]">
                        <input type="checkbox" checked={!off.has(key(i))} onChange={(e) => setOff((s) => { const n = new Set(s); if (e.target.checked) n.delete(key(i)); else n.add(key(i)); return n; })} className="size-4 accent-[#a94f48]" />
                        <span className="w-28 shrink-0 text-[11.5px] text-muted">{SHARE_KIND_LABEL[i.kind]}</span>
                        <span className="truncate font-mono text-[12px]">{i.text}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-[13px] text-muted">Nothing detected. Emails, phone numbers, likely addresses and ID numbers are checked; add any other terms above.</p>
              )}
              <p className="mt-2 text-[11.5px] leading-relaxed text-faint">Detection uses patterns and can miss things or flag too much. Read the preview before sharing. This is redaction of a copy, not anonymisation.</p>
            </div>
          </div>
          <div className="flex min-w-0 flex-col">
            <div className="t-eyebrow flex items-center gap-1.5 text-muted"><EyeOff className="size-3.5" /> Preview of the redacted copy</div>
            <pre aria-label="Redacted preview" className="mt-2 max-h-[420px] flex-1 overflow-y-auto whitespace-pre-wrap rounded-lg border border-line bg-paper p-4 font-mono text-[12px] leading-relaxed text-ink-2">
              {redacted.split(/(\[REDACTED [A-Z ]+\])/g).map((part, n) =>
                /^\[REDACTED/.test(part) ? <mark key={n} className={cn("rounded bg-charcoal px-1 text-white")}>{part}</mark> : <span key={n}>{part}</span>,
              )}
            </pre>
            <div className="mt-3 flex flex-wrap justify-end gap-2">
              <Button variant="outline" onClick={() => copy(redacted, "Redacted copy copied")}><ClipboardCopy /> Copy redacted</Button>
              <Button onClick={download}><Download /> Download .md</Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
