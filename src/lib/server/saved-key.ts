import "server-only";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/**
 * A Gemini key saved once per computer by `npm run set-key`, in the user's home folder
 * (~/.briefready/gemini-key), outside the project, so it is never committed or uploaded.
 * GEMINI_API_KEY in the environment always wins. BRIEFREADY_KEY_FILE=off turns this off (tests).
 */
export function keyFilePath(): string | null {
  const v = process.env.BRIEFREADY_KEY_FILE?.trim();
  if (v === "off") return null;
  return v || path.join(os.homedir(), ".briefready", "gemini-key");
}

let cache: { at: number; key: string } | null = null;

export function savedGeminiKey(): string {
  const file = keyFilePath();
  if (!file) return "";
  if (cache && Date.now() - cache.at < 30_000) return cache.key;
  let key = "";
  try {
    key = fs.readFileSync(file, "utf8").trim();
  } catch {
    /* no saved key on this computer */
  }
  cache = { at: Date.now(), key };
  return key;
}
