"use client";
import * as Menu from "@radix-ui/react-dropdown-menu";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { Check, ChevronsUpDown, FolderKanban, PanelLeftClose, PanelLeftOpen, Plus, Sparkles } from "lucide-react";
import { motion } from "motion/react";
import { Tip } from "@/components/ui/tooltip";
import { cn } from "@/lib/cn";
import { PROJECT_TYPE_LABEL } from "@/lib/samples";
import { setSidebarCollapsed, useActiveProject, usePrefs, useStore } from "@/lib/store";
import { Logo, LogoMark } from "./logo";
import { NAV_GROUPS, resolveHref, type NavItem } from "./nav";

function isActive(pathname: string, item: NavItem): boolean {
  if (item.href) return item.href === "/app" ? pathname === "/app" : pathname.startsWith(item.href);
  const m = pathname.match(/^\/app\/p\/[^/]+(?:\/([^/]+))?/);
  if (!m) return false;
  return (m[1] ?? "") === item.seg;
}

function ProjectSwitcher({ collapsed }: { collapsed: boolean }) {
  const { projects } = useStore();
  const active = useActiveProject();
  const pathname = usePathname();
  const seg = pathname.match(/^\/app\/p\/[^/]+\/([^/]+)/)?.[1] ?? "";

  if (!projects.length) {
    if (collapsed) return null;
    return (
      <Link href="/app/new" className="mx-3 flex items-center gap-2.5 rounded-lg border border-dashed border-white/15 px-3 py-2.5 text-[12.5px] text-white/55 transition-colors hover:border-white/30 hover:text-white">
        <Plus className="size-4" /> Analyse your first request
      </Link>
    );
  }
  const trigger = (
    <button
      className={cn(
        "group flex w-full items-center gap-2.5 rounded-lg border border-white/[0.08] bg-white/[0.04] text-left transition-colors hover:bg-white/[0.07]",
        collapsed ? "size-10 justify-center" : "px-2.5 py-2",
      )}
      aria-label="Switch project"
    >
      <span className="grid size-7 shrink-0 place-items-center rounded-md bg-coral/90 font-display text-[13px] font-semibold text-charcoal">
        {active?.name.slice(0, 1).toUpperCase() ?? "?"}
      </span>
      {!collapsed ? (
        <>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-medium text-white">{active?.name}</span>
            <span className="block truncate font-mono text-[10.5px] uppercase tracking-wide text-white/40">{active ? PROJECT_TYPE_LABEL[active.projectType] : ""}</span>
          </span>
          <ChevronsUpDown className="size-4 text-white/40 group-hover:text-white/70" />
        </>
      ) : null}
    </button>
  );
  return (
    <div className={collapsed ? "flex justify-center" : "px-3"}>
      <Menu.Root>
        <Menu.Trigger asChild>{trigger}</Menu.Trigger>
        <Menu.Portal>
          <Menu.Content side={collapsed ? "right" : "bottom"} align="start" sideOffset={6} className="z-[70] w-64 rounded-xl border border-line bg-white p-1.5 shadow-pop data-[state=open]:animate-fade-in">
            <div className="t-eyebrow px-2 pb-1.5 pt-1 text-faint">Switch project</div>
            {projects.slice(0, 8).map((p) => (
              <Menu.Item key={p.id} asChild>
                <Link href={`/app/p/${p.id}${seg ? `/${seg}` : ""}`} className="flex items-center gap-2.5 rounded-md px-2 py-2 text-[13px] outline-none data-[highlighted]:bg-black/[0.05]">
                  <span className="grid size-6 place-items-center rounded bg-cream-2 font-display text-[11px] font-semibold">{p.name.slice(0, 1).toUpperCase()}</span>
                  <span className="min-w-0 flex-1 truncate">{p.name}</span>
                  {p.id === active?.id ? <Check className="size-4 text-confirmed-ink" /> : null}
                </Link>
              </Menu.Item>
            ))}
            <Menu.Separator className="my-1 h-px bg-line" />
            <Menu.Item asChild>
              <Link href="/app/projects" className="flex items-center gap-2.5 rounded-md px-2 py-2 text-[13px] outline-none data-[highlighted]:bg-black/[0.05]"><FolderKanban className="size-4 text-muted" /> All projects</Link>
            </Menu.Item>
            <Menu.Item asChild>
              <Link href="/app/new" className="flex items-center gap-2.5 rounded-md px-2 py-2 text-[13px] outline-none data-[highlighted]:bg-black/[0.05]"><Plus className="size-4 text-muted" /> New analysis</Link>
            </Menu.Item>
          </Menu.Content>
        </Menu.Portal>
      </Menu.Root>
    </div>
  );
}

export function AppSidebar({ onNavigate, mobile = false }: { onNavigate?: () => void; mobile?: boolean }) {
  const pathname = usePathname();
  const active = useActiveProject();
  const { sidebarCollapsed } = usePrefs();
  const collapsed = !mobile && sidebarCollapsed;
  const openQs = active?.questions.filter((q) => q.status === "awaiting").length ?? 0;
  const answered = active?.questions.filter((q) => q.status === "answered").length ?? 0;

  return (
    <nav aria-label="Main" className="flex h-full flex-col bg-charcoal text-white">
      <div className={cn("flex h-14 shrink-0 items-center", collapsed ? "justify-center" : "justify-between px-4")}>
        <Link href="/" className="rounded-md" aria-label="BriefReady home">
          {collapsed ? <LogoMark inverse className="size-8" /> : <Logo inverse />}
        </Link>
        {!collapsed && !mobile ? (
          <Tip label="Collapse sidebar (Ctrl+B)" side="right">
            <button onClick={() => setSidebarCollapsed(true)} className="grid size-7 place-items-center rounded-md text-white/40 hover:bg-white/10 hover:text-white" aria-label="Collapse sidebar">
              <PanelLeftClose className="size-4" />
            </button>
          </Tip>
        ) : null}
      </div>
      {collapsed && !mobile ? (
        <div className="flex justify-center pb-1">
          <Tip label="Expand sidebar (Ctrl+B)" side="right">
            <button onClick={() => setSidebarCollapsed(false)} className="grid size-10 place-items-center rounded-lg border border-white/10 text-white/70 hover:bg-white/10 hover:text-white" aria-label="Expand sidebar">
              <PanelLeftOpen className="size-[18px]" />
            </button>
          </Tip>
        </div>
      ) : null}

      <div className="pb-2 pt-1"><ProjectSwitcher collapsed={collapsed} /></div>

      <div className={cn("scrollbar-thin flex-1 overflow-y-auto pb-4", collapsed ? "px-2" : "px-3")}>
        {NAV_GROUPS.map((g) => (
          <div key={g.label} className="mt-4">
            {collapsed ? <div className="mx-auto mb-2 h-px w-6 bg-white/10" /> : <div className="t-eyebrow mb-1.5 px-2.5 text-[10px] text-white/30">{g.label}</div>}
            <ul className="space-y-0.5">
              {g.items.map((item) => {
                const on = isActive(pathname, item);
                const href = resolveHref(item, active?.id);
                const badge = item.seg === "decisions" && openQs ? openQs : item.seg === "answers" && answered ? answered : null;
                const link = (
                  <Link
                    href={href}
                    onClick={onNavigate}
                    aria-current={on ? "page" : undefined}
                    className={cn(
                      "group relative flex items-center rounded-lg text-[13.5px] transition-colors duration-150",
                      collapsed ? "size-10 justify-center" : "h-9 gap-2.5 px-2.5",
                      on ? "text-white" : "text-white/55 hover:bg-white/[0.05] hover:text-white",
                    )}
                  >
                    {on ? <motion.span layoutId={mobile ? "nav-active-m" : "nav-active"} className="absolute inset-0 rounded-lg bg-white/[0.09] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]" transition={{ type: "spring", stiffness: 500, damping: 40 }} /> : null}
                    {on ? <span className="absolute left-0 top-2 h-5 w-[3px] rounded-r bg-coral" /> : null}
                    <item.Icon className={cn("relative size-[17px] shrink-0", on ? "text-coral" : "text-white/40 group-hover:text-white/75")} />
                    {!collapsed ? <span className="relative truncate">{item.label}</span> : <span className="sr-only">{item.label}</span>}
                    {badge && !collapsed ? <span className="relative ml-auto rounded-md bg-coral px-1.5 font-mono text-[10.5px] font-medium text-charcoal">{badge}</span> : null}
                    {badge && collapsed ? <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-coral" /> : null}
                    <PendingSpinner collapsed={collapsed} />
                  </Link>
                );
                return (
                  <li key={item.label}>
                    {collapsed ? (
                      <Tip side="right" label={<span><b className="font-semibold">{item.label}</b><br /><span className="text-white/65">{item.description}</span></span>}>
                        {link}
                      </Tip>
                    ) : (
                      link
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>

      <div className={cn("shrink-0 border-t border-white/[0.07] py-3", collapsed ? "flex flex-col items-center gap-1 px-2" : "px-3")}>
        {collapsed ? (
          <Tip label="Roadmap" side="right">
            <Link href="/app/roadmap" onClick={onNavigate} className="grid size-10 place-items-center rounded-lg text-white/45 hover:bg-white/10 hover:text-white" aria-label="Roadmap">
              <Sparkles className="size-4" />
            </Link>
          </Tip>
        ) : (
          <Link href="/app/roadmap" onClick={onNavigate} className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[12.5px] text-white/45 hover:bg-white/[0.05] hover:text-white">
            <Sparkles className="size-4" /> Roadmap
            <span className="ml-auto font-mono text-[10px] text-white/25">v1.0</span>
          </Link>
        )}
      </div>
    </nav>
  );
}

/** Shows immediately on click while the next page loads, so a second click is never needed. */
function PendingSpinner({ collapsed }: { collapsed: boolean }) {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return (
    <span
      role="status"
      aria-label="Loading"
      className={cn("relative size-3.5 shrink-0 animate-spin rounded-full border-2 border-white/25 border-t-coral", collapsed ? "absolute right-1 top-1 size-2.5" : "ml-auto")}
    />
  );
}
