"use client";
import { Timer } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { testingStore } from "@/lib/testing-store";

export function fmtTime(sec: number) {
  const m = Math.floor(sec / 60);
  return `${m}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
}

export function useElapsed(startedAt: string | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!startedAt) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [startedAt]);
  return startedAt ? Math.max(0, (now - Date.parse(startedAt)) / 1000) : 0;
}

/** Shows on every workspace page while a user-testing session is running. */
export function TestingPill() {
  const st = testingStore.use();
  const pathname = usePathname();
  const active = st.sessions.find((s) => s.id === st.activeId) ?? null;
  const sec = useElapsed(active?.startedAt ?? null);
  if (!active || pathname === "/app/testing") return null;
  return (
    <Link href="/app/testing" data-testid="testing-pill" className="no-print fixed bottom-4 right-4 z-40 inline-flex items-center gap-2 rounded-full bg-charcoal px-4 py-2 text-[13px] font-medium text-white shadow-pop hover:bg-charcoal-3">
      <span className="size-2 animate-pulse rounded-full bg-terracotta" aria-hidden />
      <Timer className="size-4" aria-hidden />
      Testing with {active.tester} · <span className="font-mono tabular-nums">{fmtTime(sec)}</span>
    </Link>
  );
}
