"use client";
import { useSyncExternalStore } from "react";

/**
 * A tiny browser-only store kept in localStorage (one key), readable with a React hook.
 * Used for the accuracy benchmark and user-testing sessions, which belong to this browser, not to a project.
 */
export function createLocalStore<T>(key: string, initial: T) {
  let state: T = initial;
  let loaded = false;
  const listeners = new Set<() => void>();
  const load = () => {
    if (loaded || typeof window === "undefined") return;
    loaded = true;
    try {
      const raw = localStorage.getItem(key);
      if (raw) state = { ...initial, ...JSON.parse(raw) };
    } catch { /* unreadable: start fresh */ }
  };
  return {
    get(): T { load(); return state; },
    set(fn: (s: T) => T) {
      load();
      state = fn(state);
      try { localStorage.setItem(key, JSON.stringify(state)); } catch { /* storage full or blocked: keep in memory */ }
      listeners.forEach((l) => l());
    },
    use(): T {
      return useSyncExternalStore(
        (l) => { listeners.add(l); return () => listeners.delete(l); },
        () => { load(); return state; },
        () => initial,
      );
    },
  };
}

/** Saves text as a file the user downloads. */
export function downloadText(filename: string, text: string, type = "application/json") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
