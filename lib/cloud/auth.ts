"use client";
/**
 * Accounts (Supabase Auth). When the server has no Supabase settings, BriefReady runs in
 * LOCAL DEVELOPMENT (localhost only): no sign-in, projects stay in this browser, and the UI says so.
 * On any other host without Supabase settings the app is locked ("unconfigured").
 * Nothing here pretends to be signed in when it is not.
 */
import type { Session, SupabaseClient, User } from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";
import { getServerStatus } from "./config";

export type AuthState =
  | { mode: "loading" }
  /** local development: no accounts, on the developer's own computer only */
  | { mode: "demo" }
  /** a deployed site without Supabase settings: nothing works until the owner sets it up */
  | { mode: "unconfigured" }
  | { mode: "cloud"; status: "loading" | "signed_out" }
  | { mode: "cloud"; status: "signed_in"; user: User; session: Session };

let state: AuthState = { mode: "loading" };
let client: SupabaseClient | null = null;
let started = false;
const listeners = new Set<() => void>();
const set = (s: AuthState) => { state = s; listeners.forEach((l) => l()); };

async function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  let st;
  try {
    st = await getServerStatus();
  } catch {
    started = false;
    set({ mode: "unconfigured" });
    return;
  }
  if (!st.accounts) return set(st.localDev ? { mode: "demo" } : { mode: "unconfigured" });
  set({ mode: "cloud", status: "loading" });
  const { createClient } = await import("@supabase/supabase-js");
  client = createClient(st.accounts.url, st.accounts.anonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: "briefready.auth" } });
  const { data } = await client.auth.getSession();
  set(data.session ? { mode: "cloud", status: "signed_in", user: data.session.user, session: data.session } : { mode: "cloud", status: "signed_out" });
  client.auth.onAuthStateChange((_event, session) => {
    set(session ? { mode: "cloud", status: "signed_in", user: session.user, session } : { mode: "cloud", status: "signed_out" });
  });
}

const SERVER_AUTH = { mode: "loading" } as AuthState; // one object: React requires a stable server snapshot

export function useAuth(): AuthState {
  return useSyncExternalStore(
    (l) => { void start(); listeners.add(l); return () => listeners.delete(l); },
    () => state,
    () => SERVER_AUTH,
  );
}

export async function supabase(): Promise<SupabaseClient | null> {
  await start();
  for (let i = 0; i < 100 && state.mode === "loading"; i++) await new Promise((r) => setTimeout(r, 30));
  return client;
}

/** Authorization header for AI routes when signed in; empty in local development. */
export async function authHeader(): Promise<Record<string, string>> {
  const c = await supabase();
  if (!c) return {};
  const { data } = await c.auth.getSession();
  return data.session ? { Authorization: `Bearer ${data.session.access_token}` } : {};
}

function friendly(message: string | undefined): string {
  const m = (message ?? "").toLowerCase();
  if (m.includes("invalid login") || m.includes("invalid_grant")) return "That email and password don't match an account.";
  if (m.includes("already registered") || m.includes("already exists")) return "An account with this email already exists. Sign in instead.";
  if (m.includes("password") && m.includes("characters")) return "Use a password of at least 8 characters.";
  if (m.includes("rate")) return "Too many attempts. Wait a minute and try again.";
  if (m.includes("fetch") || m.includes("network")) return "Couldn't reach the sign-in service. Check your connection and try again.";
  return message || "Something went wrong. Please try again.";
}

type Result = { ok: true; needsConfirmation?: boolean } | { ok: false; error: string };

export async function signUp(email: string, password: string): Promise<Result> {
  const c = await supabase();
  if (!c) return { ok: false, error: "Accounts are not configured on this server." };
  const { data, error } = await c.auth.signUp({ email, password, options: { emailRedirectTo: `${location.origin}/app` } });
  if (error) return { ok: false, error: friendly(error.message) };
  return { ok: true, needsConfirmation: !data.session };
}

export async function signIn(email: string, password: string): Promise<Result> {
  const c = await supabase();
  if (!c) return { ok: false, error: "Accounts are not configured on this server." };
  const { error } = await c.auth.signInWithPassword({ email, password });
  return error ? { ok: false, error: friendly(error.message) } : { ok: true };
}

/** Sends the browser to Google, then back to `next`. Supabase must have the Google provider enabled. */
export async function signInWithGoogle(next: string): Promise<Result> {
  const c = await supabase();
  if (!c) return { ok: false, error: "Accounts are not configured on this server." };
  const { error } = await c.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${location.origin}${next.startsWith("/app") ? next : "/app"}` } });
  if (!error) return { ok: true };
  if (/provider is not enabled|unsupported provider/i.test(error.message)) return { ok: false, error: "Google sign-in is not switched on for this site yet. Use email and password." };
  return { ok: false, error: friendly(error.message) };
}

export async function signOut(): Promise<Result> {
  const c = await supabase();
  if (!c) return { ok: true };
  const { error } = await c.auth.signOut();
  return error ? { ok: false, error: friendly(error.message) } : { ok: true };
}

export async function sendPasswordReset(email: string): Promise<Result> {
  const c = await supabase();
  if (!c) return { ok: false, error: "Accounts are not configured on this server." };
  const { error } = await c.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/auth/reset` });
  return error ? { ok: false, error: friendly(error.message) } : { ok: true };
}

export async function updatePassword(password: string): Promise<Result> {
  // the shared demo account must keep its published password, or other judges would be locked out
  const st = await getServerStatus().catch(() => null);
  const { data: who } = (await (await supabase())?.auth.getUser()) ?? { data: { user: null } };
  if (st?.accounts?.demoAccount && who?.user?.email?.toLowerCase() === st.accounts.demoAccount.email.toLowerCase()) {
    return { ok: false, error: "The demo account's password can't be changed, so everyone can keep using it. Create your own account instead." };
  }
  const c = await supabase();
  if (!c) return { ok: false, error: "Accounts are not configured on this server." };
  const { error } = await c.auth.updateUser({ password });
  return error ? { ok: false, error: friendly(error.message) } : { ok: true };
}
