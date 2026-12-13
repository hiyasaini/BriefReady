"use client";
import Link from "next/link";
import { AccountControls } from "./account";
import { usePathname } from "next/navigation";
import { ChevronRight, Menu, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tip } from "@/components/ui/tooltip";
import { useAiStatus } from "@/hooks/use-ai-status";
import { cn } from "@/lib/cn";
import { useStore } from "@/lib/store";
import { PROJECT_SEGMENTS } from "./nav";

function AiIndicator() {
  const s = useAiStatus();
  if (s.state === "loading") return null;
  const ok = s.state === "ready" && s.aiConfigured;
  const label = s.state === "error" ? "Status unavailable" : ok ? "AI connected" : "AI not configured";
  return (
    <Tip label={ok ? `Analysis runs on ${s.state === "ready" ? s.model : "Gemini"}. Your API key stays on the server.` : "Add GEMINI_API_KEY on the server to enable analysis. See Data & Privacy."}>
      <Link href="/app/settings" aria-label={label} className="inline-flex h-8 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-line bg-white px-3 text-[12px] font-medium text-ink-2 hover:border-line-2">
        <span className="relative flex size-2">
          {ok ? <span className="absolute inline-flex size-full animate-ping rounded-full bg-confirmed opacity-40" /> : null}
          <span className={cn("relative inline-flex size-2 rounded-full", ok ? "bg-confirmed" : "bg-unclear")} />
        </span>
        <span className="hidden sm:inline">{label}</span>
      </Link>
    </Tip>
  );
}

const STATIC: Record<string, string> = { "/app/new": "New Analysis", "/app/projects": "Projects", "/app/settings": "Data & Privacy", "/app/accuracy": "Accuracy", "/app/testing": "User testing", "/app/roadmap": "Roadmap" };

export function AppTopbar({ onMenu }: { onMenu: () => void }) {
  const pathname = usePathname();
  const { projects } = useStore();
  const crumbs: Array<{ label: string; href?: string }> = [{ label: "Your Studio", href: "/app" }];
  const m = pathname.match(/^\/app\/p\/([^/]+)(?:\/([^/]+))?/);
  if (m) {
    const p = projects.find((x) => x.id === m[1]);
    crumbs.push({ label: "Projects", href: "/app/projects" });
    crumbs.push({ label: p?.name ?? "Project", href: `/app/p/${m[1]}` });
    crumbs.push({ label: PROJECT_SEGMENTS[m[2] ?? ""] ?? "Project" });
  } else if (STATIC[pathname]) crumbs.push({ label: STATIC[pathname] });
  else if (pathname === "/app") crumbs[0] = { label: "Your Studio" };

  return (
    <header className="no-print sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-cream/80 px-4 backdrop-blur-xl md:px-6">
      <Button variant="ghost" size="icon" className="lg:hidden" onClick={onMenu} aria-label="Open navigation">
        <Menu />
      </Button>
      <ol className="flex min-w-0 items-center gap-1.5 text-[13.5px]" aria-label="Breadcrumb">
        {crumbs.map((c, i) => (
          <li key={i} className={cn("flex min-w-0 items-center gap-1.5", i > 0 && i < crumbs.length - 1 && "hidden md:flex")}>
            {i > 0 ? <ChevronRight aria-hidden className="size-3.5 shrink-0 text-faint" /> : null}
            {c.href && i < crumbs.length - 1 ? (
              <Link href={c.href} className="truncate text-muted transition-colors hover:text-ink">{c.label}</Link>
            ) : (
              <span className="truncate font-medium text-ink" aria-current={i === crumbs.length - 1 ? "page" : undefined}>{c.label}</span>
            )}
          </li>
        ))}
      </ol>
      <div className="ml-auto flex items-center gap-2">
        <AiIndicator />
        <AccountControls />
        {pathname !== "/app/new" && pathname !== "/app" && pathname !== "/app/projects" ? (
          <Button asChild size="sm" variant="primary" className="hidden md:inline-flex">
            <Link href="/app/new"><Plus /> New analysis</Link>
          </Button>
        ) : null}
      </div>
    </header>
  );
}
