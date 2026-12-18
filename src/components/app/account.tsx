"use client";
import * as Menu from "@radix-ui/react-dropdown-menu";
import * as Popover from "@radix-ui/react-popover";
import { Cloud, CloudOff, HardDrive, Loader2, LogOut, RefreshCw } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { toast } from "sonner";
import { PageSkeleton } from "@/components/ui/states";
import { cn } from "@/lib/cn";
import { signOut, useAuth } from "@/lib/cloud/auth";
import { flushNow, startSync, stopSync, useSyncState } from "@/lib/cloud/sync";
import { relTime } from "@/lib/format";
import { setStorageScope } from "@/lib/store";

/**
 * Protects the workspace. Local development (localhost, no accounts): open, local projects. A deployed site without accounts: locked.
 * Accounts on: signed-out visitors are sent to sign in; signed-in users get their own projects, synced.
 */
export function AccountGate({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const router = useRouter();
  const path = usePathname();
  const uid = auth.mode === "cloud" && auth.status === "signed_in" ? auth.user.id : null;

  useEffect(() => {
    if (auth.mode === "demo") setStorageScope(null);
    if (auth.mode === "cloud" && auth.status === "signed_out") {
      stopSync();
      router.replace(`/auth/sign-in?next=${encodeURIComponent(path)}`);
    }
  }, [auth, router, path]);

  useEffect(() => {
    if (!uid) return;
    setStorageScope(uid);
    void startSync(uid);
  }, [uid]);

  if (auth.mode === "demo" || uid) return <>{children}</>;
  if (auth.mode === "unconfigured") {
    return (
      <div className="container-app py-16">
        <div className="mx-auto max-w-lg rounded-2xl border border-line bg-white p-8 text-center shadow-card">
          <h1 className="t-h2">Sign-in is not set up on this site yet</h1>
          <p className="mt-3 text-[14px] leading-relaxed text-ink-2">BriefReady keeps every person&apos;s projects private behind an account, and this site has no account service connected. Nothing can be saved or analysed until it is.</p>
          <p className="mt-3 text-[12.5px] text-muted">For the site owner: set SUPABASE_URL and SUPABASE_ANON_KEY, run supabase/schema.sql and redeploy (see the README).</p>
        </div>
      </div>
    );
  }
  return (
    <div className="container-app py-10" aria-busy="true">
      <p className="sr-only">{auth.mode === "cloud" && auth.status === "signed_out" ? "Redirecting to sign in…" : "Checking your session…"}</p>
      <PageSkeleton />
    </div>
  );
}

export function AccountControls() {
  const auth = useAuth();
  const sync = useSyncState();
  const router = useRouter();
  if (auth.mode === "loading") return null;

  if (auth.mode === "demo") {
    return (
      <Popover.Root>
        <Popover.Trigger asChild>
          <button type="button" className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-2.5 py-1 text-[12px] font-medium text-ink-2 hover:border-line-2">
            <HardDrive className="size-3.5 text-muted" /> <span className="hidden sm:inline">Local development</span>
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content align="end" sideOffset={6} className="z-50 w-80 rounded-xl border border-line bg-white p-4 text-[13px] leading-relaxed shadow-pop">
            <div className="font-semibold">Local development mode</div>
            <p className="mt-1 text-ink-2">This copy runs on your own computer without accounts, so there is no sign-in and projects are saved only in this browser. A deployed site always requires sign-in.</p>
            <p className="mt-2 text-muted">To turn on accounts and cloud storage, set SUPABASE_URL and SUPABASE_ANON_KEY on the server and run supabase/schema.sql. See the README.</p>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    );
  }

  if (auth.mode !== "cloud" || auth.status !== "signed_in") return null;
  const email = auth.user.email ?? "Signed in";
  const status =
    sync.state === "saving" ? { Icon: Loader2, text: "Saving…", cls: "text-muted", spin: true }
    : sync.state === "loading" ? { Icon: Loader2, text: "Loading projects…", cls: "text-muted", spin: true }
    : sync.state === "error" ? { Icon: CloudOff, text: "Not synced", cls: "text-missing-ink", spin: false }
    : { Icon: Cloud, text: sync.at ? `Saved ${relTime(sync.at)}` : "Saved", cls: "text-confirmed-ink", spin: false };

  return (
    <div className="flex items-center gap-2">
      <span title={sync.message} className={cn("hidden items-center gap-1.5 text-[12px] font-medium md:inline-flex", status.cls)} role="status" aria-live="polite">
        <status.Icon className={cn("size-3.5", status.spin && "animate-spin")} /> {status.text}
        {sync.state === "error" ? <button type="button" onClick={() => void flushNow()} className="ml-1 inline-flex items-center gap-1 underline"><RefreshCw className="size-3" /> Retry</button> : null}
      </span>
      <Menu.Root>
        <Menu.Trigger asChild>
          <button type="button" aria-label={`Account: ${email}`} className="grid size-8 place-items-center rounded-full bg-terracotta font-display text-[13px] font-semibold uppercase text-white outline-none focus-visible:ring-2 focus-visible:ring-coral">
            {email[0]}
          </button>
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Content align="end" sideOffset={6} className="z-50 min-w-56 rounded-lg border border-line bg-white p-1 shadow-pop">
            <div className="px-2.5 py-2 text-[12px] text-muted">Signed in as<div className="truncate text-[13px] font-medium text-ink">{email}</div></div>
            <Menu.Separator className="my-1 h-px bg-line" />
            <Menu.Item
              className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] outline-none data-[highlighted]:bg-black/[0.05]"
              onSelect={async () => {
                const saved = await flushNow();
                if (!saved && !confirm("Some changes are not saved to the cloud yet. They stay on this device. Sign out anyway?")) return;
                const r = await signOut();
                if (!r.ok) return void toast.error("Sign out failed", { description: r.error });
                stopSync();
                setStorageScope(null);
                toast.success("Signed out");
                router.replace("/auth/sign-in");
              }}
            >
              <LogOut className="size-4 text-muted" /> Sign out
            </Menu.Item>
          </Menu.Content>
        </Menu.Portal>
      </Menu.Root>
    </div>
  );
}
