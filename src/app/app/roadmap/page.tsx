import { CheckCircle2, Inbox, Languages, Layers, Link2, ShieldCheck, Users } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { Card } from "@/components/ui/card";

export const metadata = { title: "Roadmap" };

type Item = { Icon: typeof Inbox; title: string; text: string };

const NEXT: Item[] = [
  { Icon: ShieldCheck, title: "Automatic name masking", text: "Emails and phone numbers are already masked before Gemini sees a request. Next: client and company names, with a preview where you choose what is hidden." },
  { Icon: Link2, title: "Client answer link", text: "Send the client one link where they answer the open questions and approve the brief. Their answers come back as quoted evidence, like the Answer Loop today." },
  { Icon: Inbox, title: "Import WhatsApp and email threads", text: "Bring in a WhatsApp chat export or an email thread, keep the client's words exactly, and analyse only the client's messages." },
];
const LATER: Item[] = [
  { Icon: Languages, title: "More Indian languages", text: "Hinglish works today in Roman and Devanagari script. Next: reading Hindi-script scans with OCR, and vague-word rules for more languages." },
  { Icon: Users, title: "Team workspaces", text: "Invite teammates to one studio and approve briefs together. Today each account sees only its own projects." },
  { Icon: Layers, title: "More project types", text: "Checklists for video, marketing and content projects." },
];
const DONE: string[] = [
  "Read scanned PDFs and photos with on-device OCR (Round 3)",
  "Hinglish vague-word rules, measured before and after (Round 3)",
  "Scope Drift Detector with a labelled benchmark (Rounds 2 and 3)",
];

function Group({ label, items }: { label: string; items: Item[] }) {
  return (
    <section className="mt-6" aria-label={label}>
      <h2 className="t-eyebrow text-muted">{label}</h2>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        {items.map((i) => (
          <Card key={i.title} className="flex gap-4 p-5">
            <span className="grid size-10 shrink-0 place-items-center rounded-md border border-line bg-paper"><i.Icon className="size-5 text-ink-2" /></span>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-[15px] font-semibold">{i.title}</h3>
                <span className="rounded-full border border-line px-2 py-px font-mono text-[10.5px] uppercase text-muted">Not yet available</span>
              </div>
              <p className="mt-1 text-[13.5px] leading-relaxed text-ink-2">{i.text}</p>
            </div>
          </Card>
        ))}
      </div>
    </section>
  );
}

export default function RoadmapPage() {
  return (
    <PageBody>
      <PageHeader eyebrow="Roadmap" title="What comes next" description="The features below are not available yet. They are listed so you know what is coming, not to suggest they work today." />
      <Group label="Next" items={NEXT} />
      <Group label="Later" items={LATER} />
      <section className="mt-8" aria-label="Recently delivered">
        <h2 className="t-eyebrow text-muted">Recently delivered</h2>
        <ul className="mt-3 space-y-1.5 text-[13.5px] text-ink-2">
          {DONE.map((d) => <li key={d} className="flex items-center gap-2"><CheckCircle2 className="size-4 text-confirmed" aria-hidden /> {d}</li>)}
        </ul>
      </section>
    </PageBody>
  );
}
