import { defineConfig } from "@playwright/test";

/**
 * End-to-end tests run the real production server against a local, test-only
 * stand-in for the Gemini API (tests/e2e/mock-gemini.mjs), so the full stack,
 * including streaming, validation and the Quote Guard, is exercised without a key.
 */
const PORT = 3200;
export const CLOUD_PORT = 3201;
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  retries: 0,
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {},
  },
  webServer: [
    { command: "node tests/e2e/mock-gemini.mjs", port: 4011, env: { MOCK_GEMINI_PORT: "4011" }, reuseExistingServer: false },
    {
      command: `npx next start -p ${PORT}`,
      port: PORT,
      env: { GEMINI_API_KEY: "e2e-test-key", GEMINI_API_BASE: "http://127.0.0.1:4011" },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    // accounts mode: same build, Supabase settings pointed at a test-only stand-in
    { command: "node tests/e2e/mock-supabase.mjs", port: 4012, env: { MOCK_SUPABASE_PORT: "4012" }, reuseExistingServer: false },
    {
      command: `npx next start -p ${CLOUD_PORT}`,
      port: CLOUD_PORT,
      env: { GEMINI_API_KEY: "e2e-test-key", GEMINI_API_BASE: "http://127.0.0.1:4011", SUPABASE_URL: "http://127.0.0.1:4012", SUPABASE_ANON_KEY: "e2e-anon-key", GOOGLE_SIGN_IN: "on", DEMO_ACCOUNT_EMAIL: "demo@briefready.test", DEMO_ACCOUNT_PASSWORD: "demo-pass-2026" },
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
