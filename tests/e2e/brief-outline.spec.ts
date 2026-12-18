import { expect, test } from "@playwright/test";

test("brief outline highlights the heading you have scrolled to, and jumps on click", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/app/new?sample=business-website");
  await page.getByRole("button", { name: "Analyse request" }).click();
  await page.waitForURL(/\/app\/p\/[^/]+$/, { timeout: 60_000 });
  await page.goto(page.url() + "/brief");
  const outline = page.getByRole("navigation", { name: "Document outline" });
  const current = outline.locator('[aria-current="location"]');
  await expect(current).toHaveText("Title");
  // scroll the document until "6. Content Requirements" reaches the top
  await page.locator(".brief-prose h2", { hasText: "6. Content Requirements" }).evaluate((h) => window.scrollTo(0, window.scrollY + h.getBoundingClientRect().top - 160));
  await expect(current).toHaveText("6. Content Requirements");
  await page.mouse.wheel(0, -400);
  await expect(current).not.toHaveText("6. Content Requirements");
  // clicking an outline entry scrolls there and highlights it, with the heading visible below the toolbar
  await outline.getByRole("button", { name: "10. Exclusions" }).click();
  await expect(current).toHaveText("10. Exclusions");
  const top = await page.locator(".brief-prose h2", { hasText: "10. Exclusions" }).evaluate((h) => h.getBoundingClientRect().top);
  expect(top).toBeGreaterThan(120);
});
