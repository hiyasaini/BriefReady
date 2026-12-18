"use client";
/** Runtime status from the server: whether AI and accounts are configured. Fetched once per page load. */
export type ServerStatus = { aiConfigured: boolean; model: string; modelWarning: string | null; accounts: { url: string; anonKey: string; google?: boolean; demoAccount?: { email: string; password: string } | null } | null; localDev: boolean };

let pending: Promise<ServerStatus> | null = null;

export function getServerStatus(): Promise<ServerStatus> {
  pending ??= fetch("/api/status", { cache: "no-store" })
    .then((r) => r.json())
    .then((j) => ({ aiConfigured: Boolean(j?.data?.aiConfigured), model: String(j?.data?.model ?? ""), modelWarning: j?.data?.modelWarning ? String(j.data.modelWarning) : null, accounts: j?.data?.accounts ?? null, localDev: Boolean(j?.data?.localDev) }))
    .catch((e) => {
      pending = null; // allow a retry on the next call
      throw e;
    });
  return pending;
}
