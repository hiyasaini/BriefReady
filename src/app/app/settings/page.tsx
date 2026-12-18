"use client";
import { Download, KeyRound, Lock, ShieldCheck, Trash2 } from "lucide-react";
import { PrivacyPlayground } from "@/components/app/privacy-playground";
import { useState } from "react";
import { toast } from "sonner";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/status";
import { useAiStatus } from "@/hooks/use-ai-status";
import { useAuth } from "@/lib/cloud/auth";
import { clearAllData, exportProjectJson, useStore } from "@/lib/store";

export default function SettingsPage() {
  const ai = useAiStatus();
  const auth = useAuth();
  const cloud = auth.mode === "cloud";
  const where = cloud ? "your account" : "this browser";
  const { projects } = useStore();
  const [confirm, setConfirm] = useState(false);

  function exportAll() {
    const blob = new Blob([`[${projects.map(exportProjectJson).join(",\n")}]`], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "briefready-projects.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <PageBody>
      <PageHeader icon={ShieldCheck} eyebrow="Data & Privacy" title="Data & privacy" description="What BriefReady stores, what it sends to the AI, and how to remove it." />
      <div className="mt-6">
        <PrivacyPlayground />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="AI connection" description="Analysis runs on Google Gemini through BriefReady's server." />
          <div className="space-y-3 px-5 py-4 text-[13.5px] leading-relaxed text-ink-2">
            {ai.state === "ready" ? (
              ai.aiConfigured ? (
                <>
                  <Notice tone="success" title="Connected">Model: <span className="font-mono">{ai.model}</span>, chosen from the models your key can use. If Gemini is busy, BriefReady retries, tries backup models, and as a last resort makes a clearly labelled rule-based draft. The API key is stored on the server and is never sent to the browser.</Notice>
                  {ai.modelWarning ? <div className="mt-3"><Notice tone="warning" title="Model setting ignored">{ai.modelWarning}</Notice></div> : null}
                </>
              ) : (
                <Notice tone="warning" title="Not configured">
                  Analysis is disabled until the server has a Gemini API key. BriefReady will not show placeholder results.
                </Notice>
              )
            ) : ai.state === "error" ? (
              <Notice tone="danger">Could not check the AI status.</Notice>
            ) : (
              <p>Checking…</p>
            )}
            <div className="rounded-md border border-line bg-paper p-3.5">
              <div className="flex items-center gap-2 font-medium text-ink"><KeyRound className="size-4" /> Setup</div>
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-[13px]">
                <li>Create a key at Google AI Studio.</li>
                <li>On your computer: run <code className="font-mono">npm run set-key</code> once and paste the key. It is saved in your user folder, outside the project, and used by every copy of BriefReady there. On Vercel: Project → Settings → Environment Variables → <code className="font-mono">GEMINI_API_KEY</code>.</li>
                <li>Optional: set <code className="font-mono">GEMINI_MODEL</code> (by default the best available Flash model is chosen automatically).</li>
                <li>Restart or redeploy.</li>
              </ol>
            </div>
          </div>
        </Card>
        <Card>
          <CardHeader title="Where your data lives" />
          <ul className="space-y-3 px-5 py-4 text-[13.5px] leading-relaxed text-ink-2">
            <li className="flex gap-2.5"><Lock className="mt-0.5 size-4 shrink-0 text-confirmed-ink" /> {cloud ? (
              <span>Projects, findings, answers and briefs are saved to <b>your account</b> (a Postgres database with row-level security, so only you can read them) and cached in this browser. The top bar shows whether the latest change has been saved.</span>
            ) : (
              <span>Projects, findings, answers and briefs are saved in <b>this browser&apos;s local storage</b> (local development on your own computer). They are not uploaded to a BriefReady database and are not synced to other devices.</span>
            )}</li>
            <li className="flex gap-2.5"><Lock className="mt-0.5 size-4 shrink-0 text-confirmed-ink" /> <span>When you run an analysis or review an answer, that text is sent to Google Gemini. With Privacy Mask on, emails and phone numbers are replaced with placeholders first.</span></li>
            <li className="flex gap-2.5"><Lock className="mt-0.5 size-4 shrink-0 text-confirmed-ink" /> <span>Uploaded files: PDFs and photos are read <b>in your browser</b>, including scans, which are read with on-device OCR; the file itself is not uploaded. Word and text files are sent to the server only to extract their text, which is returned to you and not stored. Only the text you then analyse is sent to Gemini.</span></li>
            <li className="flex gap-2.5"><Lock className="mt-0.5 size-4 shrink-0 text-confirmed-ink" /> <span>The server does not log request text. Google&apos;s own data policies apply to text sent to Gemini.</span></li>
          </ul>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader title="Your projects" description={`${projects.length} ${projects.length === 1 ? "project" : "projects"} stored in ${where}`} />
          <div className="flex flex-wrap gap-2 px-5 py-4">
            <Button variant="outline" onClick={exportAll} disabled={!projects.length}><Download /> Export all as JSON</Button>
            <Button variant="danger" onClick={() => setConfirm(true)} disabled={!projects.length}><Trash2 /> Delete all projects</Button>
          </div>
        </Card>
      </div>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Delete all projects?"
        description={`Every project, finding, answer and brief in ${where} will be removed. Export first if you want a copy. This cannot be undone.`}
        confirmLabel="Delete everything"
        onConfirm={() => {
          clearAllData();
          toast.success(cloud ? "All projects removed. Deleting them from your account…" : "All projects deleted from this browser");
        }}
      />
    </PageBody>
  );
}
