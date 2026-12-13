"use client";
import * as Dialog from "@radix-ui/react-dialog";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { AppSidebar } from "@/components/app/app-sidebar";
import { AccountGate } from "@/components/app/account";
import { AppTopbar } from "@/components/app/app-topbar";
import { TestingPill } from "@/components/app/testing-pill";
import { Notice } from "@/components/ui/status";
import { cn } from "@/lib/cn";
import { setSidebarCollapsed, usePrefs, useStore } from "@/lib/store";

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const { error } = useStore();
  const { sidebarCollapsed } = usePrefs();
  useEffect(() => setOpen(false), [pathname]);
  // Ctrl+B / Cmd+B toggles the sidebar (ignored while typing in the brief editor, where it means bold)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "b" || e.shiftKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest("input, textarea, [contenteditable='true']")) return;
      e.preventDefault();
      setSidebarCollapsed(!sidebarCollapsed);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sidebarCollapsed]);

  return (
    <AccountGate>
    <div className="flex min-h-dvh">
      <a href="#main" className="sr-only z-50 rounded bg-white px-3 py-2 focus:not-sr-only focus:fixed focus:left-3 focus:top-3">Skip to content</a>
      <aside className={cn("no-print sticky top-0 hidden h-dvh shrink-0 transition-[width] duration-200 ease-[var(--ease-out-soft)] lg:block", sidebarCollapsed ? "w-[68px]" : "w-[264px]")}>
        <AppSidebar />
      </aside>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-charcoal/45 backdrop-blur-[2px] data-[state=open]:animate-fade-in lg:hidden" />
          <Dialog.Content className="fixed inset-y-0 left-0 z-50 w-[288px] max-w-[86vw] shadow-pop data-[state=open]:animate-fade-in lg:hidden">
            <Dialog.Title className="sr-only">Navigation</Dialog.Title>
            <Dialog.Description className="sr-only">Workspace and project navigation</Dialog.Description>
            <AppSidebar mobile onNavigate={() => setOpen(false)} />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <div className="app-canvas flex min-w-0 flex-1 flex-col">
        <AppTopbar onMenu={() => setOpen(true)} />
        {error ? (
          <div className="container-app pt-4">
            <Notice tone="danger" title="Storage problem">{error}</Notice>
          </div>
        ) : null}
        <main id="main" className="min-w-0 flex-1">{children}</main>
        <TestingPill />
      </div>
    </div>
    </AccountGate>
  );
}
