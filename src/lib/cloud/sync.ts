"use client";
/**
 * Mirrors the signed-in user's projects to the `projects` table (see supabase/schema.sql).
 * - Loads the user's rows once, merges them with the local cache (newer copy wins).
 * - Pushes changes (upsert / delete) shortly after they happen.
 * - Never reports "saved" unless the database confirmed the write; failures are retried.
 * Row-level security on the table means a user can only ever read or write their own rows.
 */
import { useSyncExternalStore } from "react";
import type { Project } from "../schemas";
import { getProjects, mergeFromCloud, subscribeStore } from "../store";
import { supabase } from "./auth";

export type SyncState = { state: "off" | "loading" | "saving" | "saved" | "error"; at?: string; message?: string; pending?: number };

let sync: SyncState = { state: "off" };
const listeners = new Set<() => void>();
const setSync = (s: SyncState) => { sync = s; listeners.forEach((l) => l()); };

let userId: string | null = null;
let known = new Map<string, string>(); // project id -> updatedAt confirmed on the server
let unsub: (() => void) | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let busy = false;
let retryMs = 3000;

export function useSyncState(): SyncState {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => sync, () => sync);
}

const toRow = (p: Project) => ({ id: p.id, user_id: userId, name: p.name, project_type: p.projectType, data: p, created_at: p.createdAt, updated_at: p.updatedAt });

function schedule(ms = 700) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => void flush(), ms);
}

async function flush() {
  if (!userId || busy) return;
  const c = await supabase();
  if (!c) return;
  const current = getProjects();
  const ids = new Set(current.map((p) => p.id));
  const upserts = current.filter((p) => known.get(p.id) !== p.updatedAt);
  const deletes = [...known.keys()].filter((id) => !ids.has(id));
  if (!upserts.length && !deletes.length) return;
  busy = true;
  setSync({ state: "saving", pending: upserts.length + deletes.length });
  try {
    if (upserts.length) {
      const { error } = await c.from("projects").upsert(upserts.map(toRow), { onConflict: "user_id,id" });
      if (error) throw error;
      upserts.forEach((p) => known.set(p.id, p.updatedAt));
    }
    if (deletes.length) {
      const { error } = await c.from("projects").delete().eq("user_id", userId).in("id", deletes);
      if (error) throw error;
      deletes.forEach((id) => known.delete(id));
    }
    retryMs = 3000;
    setSync({ state: "saved", at: new Date().toISOString() });
  } catch (e) {
    const offline = typeof navigator !== "undefined" && !navigator.onLine;
    setSync({ state: "error", message: offline ? "You're offline. Changes are kept on this device and will sync when you reconnect." : `Not saved to the cloud yet (${(e as Error)?.message ?? "error"}). Kept on this device; retrying.`, pending: upserts.length + deletes.length });
    schedule(retryMs);
    retryMs = Math.min(retryMs * 2, 60_000);
  } finally {
    busy = false;
  }
  // changes that arrived while saving
  if (getProjects().some((p) => known.get(p.id) !== p.updatedAt)) schedule(300);
}

export async function startSync(uid: string) {
  if (userId === uid) return;
  stopSync();
  userId = uid;
  known = new Map();
  setSync({ state: "loading" });
  const c = await supabase();
  if (!c) return;
  const { data, error } = await c.from("projects").select("id,data,updated_at").eq("user_id", uid);
  if (userId !== uid) return; // signed out meanwhile
  if (error) {
    setSync({ state: "error", message: "Couldn't load your projects from the cloud. Showing the copy saved on this device; retrying." });
    setTimeout(() => { if (userId === uid) { userId = null; void startSync(uid); } }, 5000);
    return;
  }
  const remote = (data ?? []).map((r) => r.data as Project).filter((p) => p && typeof p.id === "string");
  remote.forEach((p) => known.set(p.id, p.updatedAt));
  mergeFromCloud(remote);
  setSync({ state: "saved", at: new Date().toISOString() });
  unsub = subscribeStore(() => schedule());
  window.addEventListener("online", onOnline);
  schedule(50); // upload anything newer on this device
}

function onOnline() {
  schedule(100);
}

export function stopSync() {
  unsub?.();
  unsub = null;
  if (timer) clearTimeout(timer);
  timer = null;
  userId = null;
  known = new Map();
  if (typeof window !== "undefined") window.removeEventListener("online", onOnline);
  setSync({ state: "off" });
}

/** Flush pending changes now (e.g. before signing out). Resolves when the queue is empty or a save fails. */
export async function flushNow(): Promise<boolean> {
  if (timer) clearTimeout(timer);
  await flush();
  return sync.state !== "error";
}
