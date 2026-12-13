import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 1440, height: 900 } });

test("Clarity World portals, document import, risks, observatory, decisions, brief tools", async ({ page }) => {
  // Clarity World (WebGL): stage labels are real buttons, the lens explains itself, keys move between stages
  await page.goto("/");
  const world = page.getByTestId("clarity-world-3d");
  await expect(world.locator("canvas")).toHaveCount(1);
  // The intro can be skipped while it plays. Under the test machine's software renderer, shader
  // compilation can block the page for several seconds, so allow either outcome: skipped, or finished.
  const skip = page.getByRole("button", { name: "Skip intro" });
  const skipped = await skip.click({ timeout: 20_000, force: true }).then(() => true, () => false);
  if (skipped) await expect(skip).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem("briefready.intro.seen")), { timeout: 20_000 }).toBe("1");
  const investigate = world.getByRole("button", { name: "Stage 02: Investigate, Evidence Lens" });
  await expect(investigate).toHaveCSS("pointer-events", "auto", { timeout: 20_000 });
  await investigate.click();
  const panel = page.getByRole("region", { name: "Selected stage" });
  await expect(panel.getByRole("heading", { name: "Evidence Lens" })).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(panel.getByRole("heading", { name: "Scope X-Ray" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  // keyboard / screen-reader route to the crystal: a list that appears when focused
  const crystalBtn = page.getByRole("navigation", { name: "Clarity World stages" }).getByRole("button", { name: "The Clarity Lens" });
  await crystalBtn.focus();
  await page.keyboard.press("Enter");
  await expect(panel.getByRole("heading", { name: "The Clarity Engine" })).toBeVisible();
  await panel.getByRole("button", { name: "Tour the stages" }).click();
  await expect(panel.getByRole("heading", { name: "Request Analyzer" })).toBeVisible();
  await panel.getByRole("link", { name: "Enter Request Analyzer" }).click();
  await page.waitForURL(/\/app\/new/);

  // Your Studio: PDF import through the server extractor
  await page.goto("/app");
  await page.locator("#studio-file").setInputFiles("tests/fixtures/client-request.pdf");
  await expect(page.getByLabel("Paste a client request")).toHaveValue(/booking website for our salon/);
  await page.locator("#studio-file").setInputFiles({ name: "virus.exe", mimeType: "application/octet-stream", buffer: Buffer.from("MZ") });
  await expect(page.getByText(/isn't supported/)).toBeVisible();

  // Analyse the business sample
  await page.goto("/app/new?sample=business-website");
  await page.getByRole("button", { name: "Analyse request" }).click();
  await page.waitForURL(/\/app\/p\/[^/]+$/);
  const base = page.url();

  // Rename
  await page.getByRole("button", { name: "Rename" }).click();
  await page.getByLabel("Project name").fill("Sharma Bakery website");
  await page.getByRole("button", { name: "Save name" }).click();
  await expect(page.getByRole("heading", { name: "Sharma Bakery website", level: 1 })).toBeVisible();

  // Cost Risk Flags: evidence comes from the request; questions can be added
  await page.goto(`${base}/risks`);
  await expect(page.getByRole("heading", { name: /to settle before you quote/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "“launch it soon”" }).first()).toBeVisible();
  await page.getByRole("button", { name: /Ask the client \(\d\)/ }).first().click();
  await expect(page.getByText(/question\(s\) added to Client Questions/)).toBeVisible();

  // Observatory: six clickable objects drive the drill-down
  await page.goto(`${base}/xray`);
  const tech = page.getByRole("button", { name: /^Technical: 0% clear/ });
  await tech.click();
  await expect(page.getByRole("tab", { name: /Technical/ })).toHaveAttribute("aria-selected", "true");
  await page.getByRole("radio", { name: "radar" }).click();
  await expect(page.getByRole("button", { name: /^Technical: 0% clear/ })).toHaveCount(0);

  // Evidence Lens: reject and restore a finding
  await page.goto(`${base}/evidence`);
  await page.getByRole("button", { name: /Five pages/ }).first().click();
  await page.getByRole("button", { name: "Reject", exact: true }).click();
  await page.getByRole("button", { name: "Reject finding" }).click();
  await page.getByRole("button", { name: /Show 1 rejected finding/ }).click();
  await page.getByRole("button", { name: "Restore" }).click();
  await expect(page.getByRole("button", { name: /Show 1 rejected finding/ })).toHaveCount(0);

  // Decision Room: generate, mark sent, record an answer, compare, reject
  await page.goto(`${base}/decisions`);
  const gen = page.getByRole("button", { name: /^Generate \d+ question/ });
  if (await gen.isEnabled()) await gen.click();
  await page.getByRole("button", { name: /I've sent these/ }).click();
  await expect(page.getByText(/Recorded by you\. BriefReady did not send anything\./)).toBeVisible();
  const card = page.locator("article", { hasText: "What date do you need the website to go live?" });
  await expect(card.getByText(/Sent \w+ \d/)).toBeVisible();
  await card.getByRole("button", { name: "Record answer" }).click();
  await page.getByLabel("Client's reply").fill("We would like to go live on 15 March 2027.");
  await page.getByRole("button", { name: "Save and review answer" }).click();
  const change = page.getByLabel("Proposed scope change");
  await expect(change.getByText("Current scope")).toBeVisible();
  await expect(change.getByText("Launch on 15 March 2027")).toBeVisible();
  await page.getByRole("button", { name: "Reject change" }).click();
  await expect(page.getByRole("heading", { name: "Decision history" })).toBeVisible();
  await expect(page.getByText("Rejected", { exact: true })).toBeVisible();
  await expect(page.locator("section", { hasText: "Awaiting response" }).getByText("What date do you need the website to go live?")).toBeVisible();

  // Answer Loop shows the rejected outcome
  await page.goto(`${base}/answers`);
  await expect(page.getByText(/^Rejected /).first()).toBeVisible();

  // Brief: add a section, regenerate one, share a redacted copy
  await page.goto(`${base}/brief`);
  await page.getByLabel("New section title").fill("Payment terms");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Project brief editor" }).getByRole("heading", { name: "Payment terms" })).toBeVisible();
  await expect(page.getByText("Unsaved changes")).toBeVisible();
  await page.getByRole("button", { name: /^Regenerate 5\. Timeline$/ }).click();
  await expect(page.getByText("“5. Timeline” regenerated from the latest findings")).toBeVisible();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Project brief editor" }).getByRole("heading", { name: "Payment terms" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Project brief editor" }).getByRole("heading", { name: "13. Approval" })).toBeVisible();

  await page.getByRole("button", { name: "Share safely" }).click();
  await page.getByLabel("Also redact (names, company, address…)").fill("Sharma Bakery");
  await page.getByLabel("Include the original client request").check();
  await expect(page.getByLabel("Redacted preview")).toContainText("[REDACTED YOUR TERM]");
  await expect(page.getByLabel("Redacted preview")).not.toContainText("Sharma Bakery");
});

test("without WebGL the landing page falls back to the CSS world with working portals", async ({ page }) => {
  await page.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    // @ts-expect-error test stub: pretend WebGL is unavailable
    HTMLCanvasElement.prototype.getContext = function (type: string, ...rest: unknown[]) {
      if (String(type).startsWith("webgl")) return null;
      return orig.call(this, type, ...rest);
    };
  });
  await page.goto("/");
  await expect(page.getByTestId("clarity-world-3d")).toHaveCount(0);
  const define = page.getByRole("button", { name: "Portal 03: Define, Scope X-Ray" });
  await define.scrollIntoViewIfNeeded();
  await define.click();
  const panel = page.getByRole("region", { name: "Selected stage" });
  await expect(panel.getByRole("heading", { name: "Scope X-Ray" })).toBeVisible();
  await define.press("ArrowRight");
  await expect(panel.getByRole("heading", { name: "Brief Editor" })).toBeVisible();
});
