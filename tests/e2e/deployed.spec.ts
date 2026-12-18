import { expect, test } from "@playwright/test";

// A deployed site (any host but localhost) without the Supabase settings must not open: no local mode, no AI.
// briefready.test is mapped to the local test server, so the app sees a non-local host.
test.use({ launchOptions: { ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}), args: ["--host-resolver-rules=MAP briefready.test 127.0.0.1"] } });
const SITE = "http://briefready.test:3200";

test("without accounts, a deployed site is locked and says why", async ({ page }) => {
  await page.goto(`${SITE}/app`);
  await expect(page.getByRole("heading", { name: "Sign-in is not set up on this site yet" })).toBeVisible();
  await expect(page.getByText("Local development")).toHaveCount(0);
  await page.goto(`${SITE}/auth/sign-in`);
  await expect(page.getByRole("heading", { name: "Sign-in is not set up yet" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Continue on this computer/ })).toHaveCount(0);
  const r = await page.evaluate(async () => {
    const res = await fetch("/api/analyze", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: "We need a website for our bakery with an order form.", projectType: "website", maskEnabled: true }) });
    return { status: res.status, body: await res.text() };
  });
  expect(r.status).toBe(503);
  expect(r.body).toContain("Sign-in is not set up on this site yet");
});

test("on localhost the same server runs as clearly labelled local development", async ({ page }) => {
  await page.goto("http://localhost:3200/app");
  await expect(page.getByRole("button", { name: /Local development/ })).toBeVisible();
});
