import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "brk-"));
const file = path.join(tmp, "gemini-key");

async function load() {
  vi.resetModules();
  return import("@/lib/server/gemini");
}

describe("key saved with npm run set-key", () => {
  afterEach(() => { vi.unstubAllEnvs(); fs.rmSync(file, { force: true }); });

  it("is used when GEMINI_API_KEY is not set", async () => {
    fs.writeFileSync(file, "saved-key-123\n");
    vi.stubEnv("BRIEFREADY_KEY_FILE", file);
    vi.stubEnv("GEMINI_API_KEY", "");
    const g = await load();
    expect(g.geminiConfig().apiKey).toBe("saved-key-123");
    expect(g.isGeminiConfigured()).toBe(true);
  });

  it("never overrides GEMINI_API_KEY", async () => {
    fs.writeFileSync(file, "saved-key-123\n");
    vi.stubEnv("BRIEFREADY_KEY_FILE", file);
    vi.stubEnv("GEMINI_API_KEY", "env-key");
    expect((await load()).geminiConfig().apiKey).toBe("env-key");
  });

  it("is ignored when missing or turned off", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("BRIEFREADY_KEY_FILE", file);
    expect((await load()).isGeminiConfigured()).toBe(false);
    fs.writeFileSync(file, "saved-key-123\n");
    vi.stubEnv("BRIEFREADY_KEY_FILE", "off");
    expect((await load()).isGeminiConfigured()).toBe(false);
  });
});
