import "server-only";

/**
 * Accounts are optional. They turn on when SUPABASE_URL and SUPABASE_ANON_KEY are set.
 * The anon key is a public key by design (row-level security protects the data);
 * it is served to the browser through /api/status. No service-role key is ever used.
 */
export function cloudConfig(): { enabled: boolean; url: string; anonKey: string } {
  const url = (process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim().replace(/\/$/, "");
  const anonKey = (process.env.SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();
  return { enabled: Boolean(url && anonKey), url, anonKey };
}

export type AuthCheck = { ok: true; userId: string | null } | { ok: false; status: number; message: string };

/**
 * When accounts are on, every AI route requires a valid session.
 * The access token is checked with Supabase Auth (GET /auth/v1/user); nothing is trusted from the client.
 */
export async function requireUser(req: Request): Promise<AuthCheck> {
  const cfg = cloudConfig();
  if (!cfg.enabled) return { ok: true, userId: null }; // local demo mode: no accounts on this server
  const token = req.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return { ok: false, status: 401, message: "Please sign in to use AI analysis." };
  try {
    const res = await fetch(`${cfg.url}/auth/v1/user`, { headers: { apikey: cfg.anonKey, Authorization: `Bearer ${token}` }, cache: "no-store", signal: AbortSignal.timeout(8000) });
    if (res.status === 401 || res.status === 403) return { ok: false, status: 401, message: "Your session has expired. Please sign in again." };
    if (!res.ok) return { ok: false, status: 503, message: "Sign-in could not be checked right now. Try again in a moment." };
    const user = (await res.json()) as { id?: string };
    if (!user?.id) return { ok: false, status: 401, message: "Please sign in to use AI analysis." };
    return { ok: true, userId: user.id };
  } catch {
    return { ok: false, status: 503, message: "Sign-in could not be checked right now. Try again in a moment." };
  }
}
