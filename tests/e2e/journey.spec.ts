import { expect, test } from "@playwright/test";

test("complete journey: analyse → verify → vague terms → X-Ray → questions → answer → brief", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Every great project begins with/ })).toBeVisible();
  await page.getByRole("link", { name: /Enter the Clarity World/i }).first().click();
  // every way into the app from the landing page goes through the sign-in page first
  await page.waitForURL(/\/auth\/sign-in\?next=%2Fapp$|\/auth\/sign-in\?next=\/app$/);
  await page.getByRole("link", { name: "Continue on this computer" }).click();

  // Your Studio: the new-analysis box is the focal point; it validates, then hands the text to the analyzer
  await expect(page.getByRole("heading", { name: /What are we making clear today\?/ })).toBeVisible();
  await page.getByRole("button", { name: "Start analysis" }).click();
  await expect(page.getByText("Paste a client request first.")).toBeVisible();
  await page.getByRole("button", { name: "Example request" }).click();
  await page.getByRole("button", { name: "Start analysis" }).click();
  await page.waitForURL(/\/app\/new/);
  await expect(page.getByLabel("Client request")).toHaveValue(/modern website for my business/);
  await page.getByLabel("Client request").fill("");

  // Analyzer: validation, then sample
  await page.getByRole("button", { name: "Analyse request" }).click();
  await expect(page.getByText("Paste the client's request to analyse it.")).toBeVisible();
  await page.getByRole("button", { name: "Business website" }).click();
  await expect(page.getByLabel("Client request")).toHaveValue(/modern website for my business/);
  await page.getByRole("button", { name: "Analyse request" }).click();
  await expect(page.getByText("Validating evidence quotes")).toBeVisible();
  await page.waitForURL(/\/app\/p\/[^/]+$/);

  // Overview: counts and Quote Guard rejection surfaced
  await expect(page.getByText("1 finding could not be verified")).toBeVisible();
  await expect(page.getByText("4 of 5 AI quotes were found word for word")).toBeVisible();
  const base = page.url();

  // Evidence Lens: selecting a finding highlights the exact source words
  await page.goto(`${base}/evidence`);
  await page.getByRole("button", { name: /Launch date/ }).first().click();
  await expect(page.locator('mark[data-active="true"]').first()).toBeVisible();
  const highlighted = await page.locator('mark[data-active="true"]').allTextContents();
  expect(highlighted.join("")).toBe("launch it soon");
  await page.getByRole("button", { name: /Number of pages/ }).first().click();
  await expect(page.getByText("This information was not specified in the client's request.")).toBeVisible();
  await page.getByRole("button", { name: /Five pages/ }).first().click();
  await expect(page.getByText("The quote was rejected by the Quote Guard.", { exact: false })).toBeVisible();

  // Vague terms: three phrases; dismiss one
  await page.goto(`${base}/vague`);
  await expect(page.getByRole("heading", { name: "3 vague phrases to pin down" })).toBeVisible();
  await page.getByRole("button", { name: "Not vague here" }).first().click();
  await expect(page.getByRole("heading", { name: "2 vague phrases to pin down" })).toBeVisible();

  // Scope X-Ray before answers: all six dimensions are scored
  await page.goto(`${base}/xray`);
  const dims = page.getByRole("tablist", { name: "Scope dimensions" });
  for (const d of ["Functionality", "Design", "Content", "Timeline", "Responsibilities", "Technical"]) {
    await expect(dims.getByRole("tab", { name: new RegExp(d) })).toBeVisible();
  }
  const before = await page.getByText(/^\d+%$/).first().textContent();

  // Decision Room: generate, copy, answer
  await page.goto(`${base}/decisions`);
  await page.getByRole("button", { name: /Generate \d+ question/ }).click();
  await expect(page.getByText("Hi,", { exact: false }).first()).toBeVisible();
  const card = page.locator("article", { hasText: "What date do you need the website to go live?" });
  await card.getByRole("button", { name: "Record answer" }).click();
  await page.getByLabel("Client's reply").fill("We would like to go live on 15 March 2027, before our store opening.");
  await page.getByRole("button", { name: "Save and review answer" }).click();
  await expect(page.getByText("Clear answer")).toBeVisible();
  await expect(page.getByText("Supporting words verified in the reply")).toBeVisible();
  await page.getByRole("button", { name: "Confirm finding" }).click();
  await expect(page.locator("section", { hasText: "Resolved" }).getByText("What date do you need the website to go live?")).toBeVisible();

  // Ambiguous answer is NOT auto-confirmed
  const pages = page.locator("article", { hasText: "How many pages do you expect?" });
  await pages.getByRole("button", { name: "Record answer" }).click();
  await page.getByLabel("Client's reply").fill("Not sure yet, maybe a few.");
  await page.getByRole("button", { name: "Save and review answer" }).click();
  await expect(page.getByText("Still ambiguous")).toBeVisible();
  await expect(page.getByRole("button", { name: "Confirm anyway" })).toBeVisible();
  await page.getByRole("button", { name: "Keep as unclear" }).click();

  // X-Ray recalculated
  await page.goto(`${base}/xray`);
  const after = await page.getByText(/^\d+%$/).first().textContent();
  expect(Number(after!.replace("%", ""))).toBeGreaterThan(Number(before!.replace("%", "")));

  // Brief reflects the answer; edit, save, persist across reload
  await page.goto(`${base}/brief`);
  await expect(page.getByText("Launch on 15 March 2027")).toBeVisible();
  await expect(page.getByRole("heading", { name: "AI Suggestions — not agreed scope" })).toBeVisible();
  const editor = page.getByRole("textbox", { name: "Project brief editor" });
  await editor.click();
  await page.keyboard.press("Control+End");
  await page.keyboard.type(" Added by the freelancer.");
  await expect(page.getByText("Unsaved changes")).toBeVisible();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText(/Saved just now/)).toBeVisible();
  await page.reload();
  await expect(page.getByText("Added by the freelancer.")).toBeVisible();
  await expect(page.getByRole("heading", { name: /Technical Requirements/ })).toBeVisible();

  // Export: JSON download contains the saved brief and the original request, unchanged
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export project as JSON" }).click()]);
  const fs = await import("node:fs/promises");
  const json = JSON.parse(await fs.readFile((await dl.path())!, "utf8"));
  expect(json.project.request.original).toBe("I need a modern website for my business. Make it look professional and launch it soon.");
  expect(JSON.stringify(json.project.brief.doc)).toContain("Added by the freelancer.");

  // History records the journey
  await page.goto(`${base}/history`);
  await expect(page.getByText(/updated from client answer \(unclear → confirmed\)/)).toBeVisible();
  await expect(page.getByText(/updated from client answer \(missing → unclear\)/)).toBeVisible();
  await expect(page.getByText("Brief edited and saved")).toBeVisible();
});

test("privacy mask: masked values never reach the AI and are shown as masked", async ({ page }) => {
  await page.goto("/app/new");
  await page.getByLabel("Project name").fill("Masked project");
  await page.getByLabel("Client request").fill("I need a modern website for my business. Make it look professional and launch it soon. Email ravi@shop.in or call +91 98765 43210.");
  await expect(page.getByText(/Email · r•+@shop\.in → masked/)).toBeVisible();
  await page.getByRole("button", { name: "Analyse request" }).click();
  await page.waitForURL(/\/app\/p\/[^/]+$/);
  await expect(page.getByText("[EMAIL_1]")).toBeVisible();
  await expect(page.getByText("[PHONE_1]")).toBeVisible();
  // Original request is preserved unchanged
  await expect(page.getByText("ravi@shop.in or call +91 98765 43210", { exact: false }).first()).toBeVisible();
});

test("When Gemini fails, a clearly labelled rule-based draft is made, never presented as AI", async ({ page }) => {
  await page.goto("/app/new");
  await page.getByLabel("Project name").fill("Failing project");
  await page.getByLabel("Client request").fill("Please build me a shop page with a contact form, launch it soon. FORCE_MALFORMED and nothing else.");
  await page.getByRole("button", { name: "Analyse request" }).click();
  await expect(page).toHaveURL(/\/app\/p\//, { timeout: 40_000 });
  // labelled on the page, not passed off as AI output
  await expect(page.getByRole("note", { name: "Rule-based draft" })).toBeVisible();
  await expect(page.getByText("Rule-based draft, not an AI analysis.")).toBeVisible();
  // the rules quote only exact words from the request
  await page.goto(page.url() + "/evidence");
  await expect(page.getByText("Feature: Contact form").first()).toBeVisible();

  // re-running while Gemini still fails keeps the draft and says so honestly
  await page.getByRole("button", { name: "Re-run with AI" }).click();
  await page.getByRole("button", { name: "Re-run now" }).click();
  await expect(page.getByText(/Your current analysis was kept unchanged/)).toBeVisible({ timeout: 40_000 });
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
});

test("Scope Drift: a later message is checked against the agreed scope, with verified quotes and a change-request note", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/app/new");
  await page.getByRole("button", { name: "Business website" }).click();
  await page.getByRole("button", { name: "Analyse request" }).click();
  await page.waitForURL(/\/app\/p\/[^/]+$/);
  const base = page.url();

  await page.goto(`${base}/drift`);
  await expect(page.getByRole("heading", { name: "Scope Drift" })).toBeVisible();
  await page.getByLabel("Client's new message").fill("Love the website! Can you also add a blog? And we need it live by 15 January 2027.");
  await page.getByRole("button", { name: "Check for scope drift" }).click();

  const newWork = page.getByRole("region", { name: "New work" });
  await expect(newWork.getByRole("heading", { name: "Blog" })).toBeVisible({ timeout: 20_000 });
  const answers = page.getByRole("region", { name: "Answers an open point" });
  await expect(answers.getByRole("heading", { name: "Launch date" })).toBeVisible();
  await expect(answers.getByText(/Open point:/)).toBeVisible(); // linked to the open item it answers
  await expect(page.getByRole("region", { name: "Already agreed" })).toBeVisible();
  // the invented quote ("a matching mobile app") is removed by Quote Guard and counted
  await expect(page.getByText("Mobile app")).toHaveCount(0);
  await expect(page.getByText(/1 rejected by Quote Guard/)).toBeVisible();

  const note = page.getByRole("textbox", { name: "Change-request message" });
  await expect(note).toHaveValue(/additional work/);
  await expect(note).toHaveValue(/“add a blog”/);
  await page.getByRole("button", { name: "Copy message" }).click();

  // saved with the project and recorded in history; the agreed scope is unchanged
  await page.reload();
  await expect(page.getByText(/1 beyond scope/)).toBeVisible();
  await page.goto(`${base}/history`);
  await expect(page.getByText(/Scope Drift check: 1 new/)).toBeVisible();
});
