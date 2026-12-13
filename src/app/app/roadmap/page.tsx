import { Inbox, Languages, Layers, Users } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { Card } from "@/components/ui/card";

export const metadata = { title: "Roadmap" };

const ITEMS = [
  { Icon: Languages, title: "Hinglish and regional languages", text: "Analyse mixed-language messages, which are common in real client chats." },
  { Icon: Inbox, title: "Import requests", text: "Bring requests in from Gmail, WhatsApp exports, Fiverr and Upwork." },
  { Icon: Users, title: "Team workspaces", text: "Invite teammates to one studio and approve briefs together. Today each account sees only its own projects." },
  { Icon: Layers, title: "More project types", text: "Checklists for video, marketing and content projects." },
];

export default function RoadmapPage() {
  return (
    <PageBody>
      <PageHeader eyebrow="Roadmap" title="What comes next" description="These features are not available yet. They are listed so you know what is coming, not to suggest they work today." />
      <div className="mt-6 grid gap-3 md:grid-cols-2">
        {ITEMS.map((i) => (
          <Card key={i.title} className="flex gap-4 p-5">
            <span className="grid size-10 shrink-0 place-items-center rounded-md border border-line bg-paper"><i.Icon className="size-5 text-ink-2" /></span>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-[15px] font-semibold">{i.title}</h2>
                <span className="rounded-full border border-line px-2 py-px font-mono text-[10.5px] uppercase text-muted">Not yet available</span>
              </div>
              <p className="mt-1 text-[13.5px] leading-relaxed text-ink-2">{i.text}</p>
            </div>
          </Card>
        ))}
      </div>
    </PageBody>
  );
}
