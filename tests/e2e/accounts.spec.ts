import { expect, test, type Page } from "@playwright/test";

const CLOUD = "http://localhost:3201";
test.use({ baseURL: CLOUD, viewport: { width: 1440, height: 900 } });

async function signUp(page: Page, email: string) {
  await page.goto("/auth/sign-up");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("password123");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/app$/);
}

async function signOut(page: Page) {
  await page.getByRole("button", { name: /^Account:/ }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await page.waitForURL(/\/auth\/sign-in/);
}

test("accounts: protected routes, sign up/in/out, per-user cloud storage, server auth checks", async ({ page, request }) => {
  // unauthenticated visitors are sent to sign in, and the AI API refuses them
  await page.goto("/app/projects");
  await page.waitForURL(/\/auth\/sign-in\?next=%2Fapp%2Fprojects/);
  const denied = await request.post("/api/analyze", { data: { text: "I need a modern website for my business.", projectType: "website", maskEnabled: true } });
  expect(denied.status()).toBe(401);
  expect((await denied.json()).error.code).toBe("unauthorized");
  const forged = await request.post("/api/analyze", { headers: { Authorization: "Bearer not-a-real-token" }, data: { text: "I need a modern website for my business.", projectType: "website", maskEnabled: true } });
  expect(forged.status()).toBe(401);

  // validation
  await page.goto("/auth/sign-up");
  await page.getByLabel("Email", { exact: true }).fill("not-an-email");
  await page.getByLabel("Password", { exact: true }).fill("short");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Enter a valid email address.")).toBeVisible();
  await expect(page.getByText("Use at least 8 characters.")).toBeVisible();

  // user A creates a project; it is saved to the cloud
  await signUp(page, "alice@studio.test");
  await expect(page.getByRole("heading", { name: /What are we making clear today\?/ })).toBeVisible();
  await page.goto("/app/new?sample=business-website");
  await page.getByRole("button", { name: "Analyse request" }).click();
  await page.waitForURL(/\/app\/p\/[^/]+$/);
  await expect
    .poll(async () => (await (await request.get("http://127.0.0.1:4012/__test/rows")).json()), { timeout: 10_000 })
    .toEqual([expect.objectContaining({ user: "alice@studio.test", name: "Business Website" })]);
  await expect(page.getByRole("status").filter({ hasText: /Saved/ })).toBeVisible();
  await signOut(page);

  // user B sees none of A's projects
  await signUp(page, "bob@studio.test");
  await expect(page.getByText("Your studio is empty")).toBeVisible();
  await expect(page.getByRole("heading", { name: /Your projects/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Business Website", exact: true })).toHaveCount(0);
  await signOut(page);
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();

  // wrong password
  await page.getByLabel("Email", { exact: true }).fill("alice@studio.test");
  await page.getByLabel("Password", { exact: true }).fill("wrong-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "That email and password don't match an account." })).toBeVisible();

  // A signs in on a "new device" (empty local storage): the project comes back from the cloud
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByLabel("Email", { exact: true }).fill("alice@studio.test");
  await page.getByLabel("Password", { exact: true }).fill("password123");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL(/\/app$/);
  await expect(page.getByRole("link", { name: "Business Website" }).first()).toBeVisible();

  // password recovery
  await signOut(page);
  await page.getByRole("link", { name: "Forgot your password?" }).click();
  await expect(page.getByRole("heading", { name: "Reset your password" })).toBeVisible();
  await page.getByLabel("Email", { exact: true }).fill("alice@studio.test");
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByText("Check your email")).toBeVisible();
});

test("without accounts, localhost runs as clearly labelled local development", async ({ page }) => {
  await page.goto("http://localhost:3200/auth/sign-in");
  await expect(page.getByRole("heading", { name: "Local development" })).toBeVisible();
  await expect(page.getByText(/a deployed site always requires sign-in/)).toBeVisible();
  await page.getByRole("link", { name: "Continue on this computer" }).click();
  await page.waitForURL(/\/app$/);
  await expect(page.getByRole("button", { name: /Local development/ })).toBeVisible();
});

test("Google sign-in: the button sends the browser to Google through Supabase, back to the app", async ({ page }) => {
  await page.goto("/auth/sign-in?next=/app/projects");
  const google = page.getByRole("button", { name: "Continue with Google" });
  await expect(google).toBeVisible();
  const nav = page.waitForRequest((r) => r.url().includes("/auth/v1/authorize"));
  await google.click();
  const url = new URL((await nav).url());
  expect(url.searchParams.get("provider")).toBe("google");
  expect(url.searchParams.get("redirect_to")).toBe("http://localhost:3201/app/projects");
  await page.goto("/auth/sign-up");
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
});

test("Google sign-in and the demo account are hidden when accounts are off", async ({ page }) => {
  await page.goto("http://localhost:3200/auth/sign-in");
  await expect(page.getByRole("heading", { name: "Local development" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Demo account" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Continue with Google" })).toHaveCount(0);
});

test("demo account: shown on sign-in, one click signs in, and its password cannot be changed", async ({ page }) => {
  // the demo user must exist in Supabase; create it once on the mock, as the README tells the owner to do
  await page.goto("/auth/sign-up");
  await expect(page.getByText("Just looking around?")).toBeVisible();
  await page.getByLabel("Email", { exact: true }).fill("demo@briefready.test");
  await page.getByLabel("Password", { exact: true }).fill("demo-pass-2026");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/app$/);
  await signOut(page);

  await page.goto("/auth/sign-in?next=/app/projects");
  const card = page.getByRole("region", { name: "Demo account" });
  await expect(card.getByTestId("demo-email")).toHaveText("demo@briefready.test");
  await expect(card.getByTestId("demo-password")).toHaveText("demo-pass-2026");
  await card.getByRole("button", { name: "Sign in with the demo account" }).click();
  await page.waitForURL(/\/app\/projects$/);
  await expect(page.getByRole("button", { name: /^Account: demo@briefready.test/ })).toBeVisible();

  await page.goto("/auth/reset");
  await page.getByLabel("New password").fill("taken-over-123");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page.getByText("The demo account's password can't be changed")).toBeVisible();
});

test("landing buttons open the sign-in page first, which then leads to the page that was asked for", async ({ page }) => {
  const email = `landing-${Date.now()}@example.com`;
  await signUp(page, email);
  await signOut(page);
  await page.goto("/");
  for (const name of [/Enter the Clarity World/i, /Analyse a request/i, /Get started/i, /Your Studio/i]) {
    const link = page.getByRole("link", { name }).first();
    expect(await link.getAttribute("href")).toMatch(/^\/auth\/sign-in\?next=\/app/);
  }
  await page.getByRole("link", { name: /Analyse a request/i }).first().click();
  await page.waitForURL(/\/auth\/sign-in/);
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("password123");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL(/\/app\/new$/);
  await expect(page.getByRole("button", { name: new RegExp(`^Account: ${email}`) })).toBeVisible();

  // already signed in: the sign-in page says so instead of skipping ahead
  await page.goto("/");
  await page.getByRole("link", { name: /Enter the Clarity World/i }).first().click();
  const here = page.getByRole("region", { name: "Already signed in" });
  await expect(here).toContainText(email);
  await here.getByRole("button", { name: "Continue to Your Studio" }).click();
  await page.waitForURL(/\/app$/);

  await page.goto("/auth/sign-in?next=/app");
  await page.getByRole("button", { name: "Use a different account" }).click();
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
});
