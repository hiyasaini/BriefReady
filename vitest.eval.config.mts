import { defineConfig } from "vitest/config";
import path from "path";

/** `npm run eval` (Gemini) and `npm run eval:rules` (built-in rules). Kept out of the normal test run. */
export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src"), "server-only": path.resolve(import.meta.dirname, "tests/stubs/server-only.ts") } },
  test: { environment: "node", include: ["tests/eval/**/*.eval.ts"], testTimeout: 30 * 60_000 },
});
