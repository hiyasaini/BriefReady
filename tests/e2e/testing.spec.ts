import { expect, test } from "@playwright/test";

test("accuracy: review a label, run the quick benchmark with Gemini, see results", async ({ page }) => {
  await page.goto("/app/accuracy");
  await expect(page.getByRole("heading", { name: "Accuracy", level: 1 })).toBeVisible();
  // every shipped label is reviewed by the team, so no "not reviewed" warning
  await expect(page.getByText("Some labels are not reviewed yet")).toHaveCount(0);

  await page.getByRole("tab", { name: "Test set" }).click();
  await page.getByLabel("Reviewed by").fill("Test Reviewer");
  await page.getByLabel("Checked web-01").check();
  await page.getByRole("button", { name: /web-01/ }).click();
  await page.getByLabel("web-01 Deadline").selectOption("unclear");
  await expect(page.getByText("Edited")).toBeVisible();
  const dl = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export reviewed labels" }).click();
  const file = await dl;
  const json = JSON.parse(await (await import("node:fs/promises")).readFile((await file.path())!, "utf8"));
  expect(json.labelledBy).toContain("DRAFT: 1/41 requests checked by Test Reviewer");
  expect(json.requests[0].labels.deadline).toBe("unclear");

  await page.getByRole("tab", { name: "Run benchmark" }).click();
  await page.getByLabel("Quick check (first 5)").check();
  await page.getByLabel(/Pace requests/).uncheck();
  await page.getByRole("button", { name: "Run benchmark" }).click();
  await expect(page.getByRole("tab", { name: "Results", selected: true })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText(/run in this browser · .* · 5\/5 requests/)).toBeVisible();
  await expect(page.getByRole("table", { name: "Gemini analysis: precision and recall" })).toBeVisible();
});

test("user testing: consented session, timer pill on other pages, feedback, summary", async ({ page }) => {
  await page.goto("/app/testing");
  await page.getByLabel("Tester (name or initials)").fill("A.B.");
  await page.getByLabel("Their freelance work").fill("logo designer");
  await page.getByRole("button", { name: "Start timer" }).click();
  await expect(page.getByText("They agreed to take part")).toBeVisible(); // required box blocks the start
  await page.getByLabel(/They agreed to take part/).check();
  await page.getByRole("button", { name: "Start timer" }).click();
  await expect(page.getByTestId("session-clock")).toBeVisible();

  await page.goto("/app/new");
  await expect(page.getByTestId("testing-pill")).toContainText("Testing with A.B.");
  await page.getByTestId("testing-pill").click();
  await page.waitForURL(/\/app\/testing/);
  await page.getByRole("button", { name: "Stop and add feedback" }).click();

  await page.getByLabel("Finished the task").check();
  await page.getByRole("button", { name: "4", exact: true }).click();
  await expect(page.getByPlaceholder("Not recorded: they did not agree to be quoted")).toBeDisabled();
  await page.getByLabel("Where did they get stuck?").fill("Looked for an upload button");
  await page.getByRole("button", { name: "Save feedback" }).click();
  await expect(page.getByText("Saved in this browser")).toBeVisible();
  const summary = page.getByTestId("testing-summary");
  await expect(summary).toContainText("1 of 1");
  await expect(summary).toContainText("4.0 / 5");

  await page.reload();
  await expect(page.getByTestId("testing-summary")).toContainText("4.0 / 5");
  await page.goto("/app/new");
  await expect(page.getByTestId("testing-pill")).toHaveCount(0);
});

test("accuracy: Scope Drift labels can be reviewed and the drift benchmark runs in the browser", async ({ page }) => {
  await page.goto("/app/accuracy");
  await expect(page.getByTestId("drift-panel-rules")).toContainText("of “extra work” flags are right");
  await page.getByRole("tab", { name: "Test set" }).click();
  await page.getByRole("radiogroup", { name: "Test set to review" }).getByRole("radio", { name: /Scope Drift/ }).click();
  await page.getByRole("button", { name: /drift-01/ }).click();
  await page.getByLabel("drift-01 point 1 kind").selectOption("change");
  await expect(page.getByText("needs a scope id")).toBeVisible(); // a change must name the agreed item it changes
  await page.getByLabel("drift-01 point 1 scope item").selectOption("s3");
  await expect(page.getByText("needs a scope id")).toHaveCount(0);
  await page.getByLabel("drift-01 point 1 kind").selectOption("new");

  await page.getByRole("tab", { name: "Run benchmark" }).click();
  await page.getByRole("radiogroup", { name: "Test set to run" }).getByRole("radio", { name: /Scope Drift/ }).click();
  await page.getByLabel("Quick check (first 5)").check();
  await page.getByLabel(/Pace requests/).uncheck();
  await page.getByRole("button", { name: /Run Scope Drift benchmark \(5\)/ }).click();
  await expect(page.getByRole("tab", { name: "Results", selected: true })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId("drift-panel-ai")).toContainText(/run in this browser · .* · \d\/5 messages/);
  await expect(page.getByTestId("drift-panel-ai")).toContainText("quotes shown that are not in the message");
});
