import { expect, test } from "@playwright/test";

const editor = (page: import("@playwright/test").Page) => page.locator("#client-request");

test("a scanned PDF is read on the device and must be checked before analysis", async ({ page }) => {
  await page.goto("/app/new");
  await page.setInputFiles("#analyzer-file", "tests/fixtures/scanned-request.pdf");
  await expect(page.getByTestId("ocr-notice")).toContainText("Text read from a scan", { timeout: 90_000 });
  await expect(page.getByTestId("ocr-notice")).toContainText(/reader confidence \d+%/);
  await expect(editor(page)).toContainText("Green Leaf Cafe in Pune");
  await expect(editor(page)).toContainText("launch before Diwali");
  await expect(page.getByLabel("Project name")).toHaveValue("scanned request");
  await page.getByRole("button", { name: "Done checking" }).click();
  await expect(page.getByTestId("ocr-notice")).toHaveCount(0);
});

test("a photo of a request is read, from Your Studio too", async ({ page }) => {
  await page.goto("/app");
  await page.setInputFiles("#studio-file", "tests/fixtures/photo-request.jpg");
  await expect(page.getByTestId("ocr-notice")).toBeVisible({ timeout: 90_000 });
  await expect(page.locator("#studio-request")).toHaveValue(/online menu and table booking/);
});

test("bad files get a plain message and never fill the request", async ({ page }) => {
  await page.goto("/app/new");
  await page.setInputFiles("#analyzer-file", { name: "old.doc", mimeType: "application/msword", buffer: Buffer.from("x") });
  await expect(page.getByText("Old .doc files are not supported")).toBeVisible();
  await page.setInputFiles("#analyzer-file", { name: "empty.pdf", mimeType: "application/pdf", buffer: Buffer.alloc(0) });
  await expect(page.getByText("“empty.pdf” is empty.")).toBeVisible();
  await page.setInputFiles("#analyzer-file", { name: "fake.pdf", mimeType: "application/pdf", buffer: Buffer.from("hello, not a pdf") });
  await expect(page.getByText("This file is named .pdf but is not a PDF.")).toBeVisible();
  await page.setInputFiles("#analyzer-file", { name: "fake.png", mimeType: "image/png", buffer: Buffer.from("not an image at all") });
  await expect(page.getByText("does not look like a PNG, JPG or WebP picture")).toBeVisible();
  await page.setInputFiles("#analyzer-file", { name: "sheet.xlsx", mimeType: "application/octet-stream", buffer: Buffer.from("x") });
  await expect(page.getByText("“sheet.xlsx” isn't supported")).toBeVisible();
  await expect(editor(page)).toHaveText("");
});
