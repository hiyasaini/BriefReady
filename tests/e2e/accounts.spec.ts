import { expect, test, type Page } from "@playwright/test";

const CLOUD = "http://localhost:3201";
test.use({ baseURL: CLOUD, viewport: { width: 1440, height: 900 } });

async function signUp(page: Page, email: string) {
  await page.goto("/auth/sign-up");
  await page.getByLabel("Email").fill(email);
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
  await page.getByLabel("Email").fill("not-an-email");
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
  await page.getByLabel("Email").fill("alice@studio.test");
  await page.getByLabel("Password", { exact: true }).fill("wrong-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "That email and password don't match an account." })).toBeVisible();

  // A signs in on a "new device" (empty local storage): the project comes back from the cloud
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByLabel("Email").fill("alice@studio.test");
  await page.getByLabel("Password", { exact: true }).fill("password123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/app$/);
  await expect(page.getByRole("link", { name: "Business Website" }).first()).toBeVisible();

  // password recovery
  await signOut(page);
  await page.getByRole("link", { name: "Forgot your password?" }).click();
  await expect(page.getByRole("heading", { name: "Reset your password" })).toBeVisible();
  await page.getByLabel("Email").fill("alice@studio.test");
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByText("Check your email")).toBeVisible();
});

test("demo mode is clearly labelled when accounts are not configured", async ({ page }) => {
  await page.goto("http://localhost:3200/auth/sign-in");
  await expect(page.getByText("Local demo mode")).toBeVisible();
  await expect(page.getByText(/Accounts are not configured on this server/)).toBeVisible();
  await page.getByRole("link", { name: "Continue in demo mode" }).click();
  await page.waitForURL(/\/app$/);
  await expect(page.getByRole("button", { name: /Local demo mode/ })).toBeVisible();
});
