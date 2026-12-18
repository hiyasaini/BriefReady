import { expect, test, type Page } from "@playwright/test";

// What a judge does without a walkthrough: stale links, empty and oversized input, double clicks,
// refreshes on every page, broken saved data and a phone-sized screen. Nothing may crash or hang.
const SEGS = ["", "evidence", "vague", "xray", "risks", "brief", "questions", "decisions", "answers", "drift", "history"];
const url = (id: string, s: string) => `/app/p/${id}${s ? "/" + s : ""}`;

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(`${page.url()} ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error" && !/DevTools|favicon|Failed to load resource/.test(m.text())) errors.push(`${page.url()} ${m.text()}`); });
  return errors;
}

test("stale project links show a clear page, never a blank or a crash", async ({ page }) => {
  const errors = watchErrors(page);
  for (const s of SEGS) {
    await page.goto(url("no-such-project", s));
    await expect(page.getByRole("heading", { level: 1, name: "Project not found" })).toBeVisible();
    await expect(page.getByRole("main").getByRole("link", { name: "New analysis" })).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test("bad input is explained, a double click makes one project, every page survives a refresh", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = watchErrors(page);
  await page.goto("/app/new");
  await page.getByRole("button", { name: "Analyse request" }).click();
  await expect(page.getByText("Paste the client's request to analyse it.")).toBeVisible();
  await page.locator("#client-request").click();
  await page.keyboard.insertText("x".repeat(6500));
  await page.getByRole("button", { name: "Analyse request" }).click();
  await expect(page.getByText("Keep the request under 6,000 characters.")).toBeVisible();

  await page.goto("/app/new?sample=business-website");
  await page.getByRole("button", { name: "Analyse request" }).dblclick();
  await page.waitForURL(/\/app\/p\/[^/]+$/, { timeout: 60_000 });
  const id = page.url().split("/app/p/")[1];
  await page.goto("/app/projects");
  await expect(page.getByRole("link", { name: /Business Website/ })).toHaveCount(1);

  for (const s of SEGS) {
    await page.goto(url(id, s));
    await expect(page.locator("h1").first()).toBeVisible();
    await page.reload();
    await expect(page.locator("h1").first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
  }

  await page.goto(url(id, "drift"));
  await page.getByRole("button", { name: /Check for scope drift/ }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Paste the client's new message first." })).toBeVisible();
  await expect(page.getByText("Check failed")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("broken saved data does not crash the app", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/app");
  await page.evaluate(() => {
    for (const k of ["briefready.projects.v1", "briefready.prefs.v1", "briefready.eval.v1", "briefready.testing.v1"]) localStorage.setItem(k, "{not json");
  });
  for (const u of ["/app", "/app/projects", "/app/new", "/app/accuracy", "/app/testing"]) {
    await page.goto(u);
    await expect(page.locator("h1").first()).toBeVisible();
  }
  expect(errors.filter((e) => !/JSON/.test(e))).toEqual([]);
});

test("phone-sized screen: main pages fit without sideways scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const u of ["/app", "/app/new", "/app/projects", "/app/accuracy", "/app/testing", "/app/settings"]) {
    await page.goto(u);
    await expect(page.locator("h1").first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), u).toBeLessThanOrEqual(1);
  }
});
