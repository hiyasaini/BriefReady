import "server-only";

/**
 * Accounts are optional. They turn on when SUPABASE_URL and SUPABASE_ANON_KEY are set.
 * The anon key is a public key by design (row-level security protects the data);
 * it is served to the browser through /api/status. No service-role key is ever used.
 */
/** Google sign-in: on only when GOOGLE_SIGN_IN=on, after the Google provider is enabled in Supabase. */
export function googleSignInEnabled(): boolean {
  return cloudConfig().enabled && (process.env.GOOGLE_SIGN_IN ?? "").trim().toLowerCase() === "on";
}

/** The shared demo account for judges. Shown on the sign-in page on purpose, so never use a real person's account. */
export function demoAccount(): { email: string; password: string } | null {
  const email = process.env.DEMO_ACCOUNT_EMAIL?.trim() ?? "";
  const password = process.env.DEMO_ACCOUNT_PASSWORD ?? "";
  return email && password ? { email, password } : null;
}

/**
 * Without Supabase settings there are no accounts. That is allowed only on the developer's own computer
 * (localhost), as a labelled local development mode. On any other host the app refuses to work and says
 * sign-in is not set up, so a deployed site can never run without accounts.
 */
export function isLocalHost(req: Request): boolean {
  // only the Host header: the platform routes on it, so a visitor cannot pretend to be on localhost
  const host = (req.headers.get("host") ?? "").trim().toLowerCase();
  const name = host.startsWith("[") ? host.slice(0, host.indexOf("]") + 1) : host.split(":")[0];
  return name === "localhost" || name === "127.0.0.1" || name === "[::1]" || name.endsWith(".localhost");
}

export function cloudConfig(): { enabled: boolean; url: string; anonKey: string } {
  // the project address only: Supabase also shows it with /rest/v1 or /auth/v1 on the end
  const url = (process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim().replace(/\/+$/, "").replace(/\/(rest|auth)\/v1$/, "");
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
  if (!cfg.enabled) {
    if (isLocalHost(req)) return { ok: true, userId: null }; // local development on the developer's own computer
    return { ok: false, status: 503, message: "Sign-in is not set up on this site yet, so BriefReady cannot be used. The site owner needs to add the Supabase settings." };
  }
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
