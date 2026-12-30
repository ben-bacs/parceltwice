import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFile } from "node:fs/promises";
test.beforeEach(async ({ page }) => {
  page.on("pageerror", (error) => console.error(error));
  page.on("console", (msg) => {
    if (msg.type() === "error") console.error(msg.text());
  });
});
test("inspect a duplicate, repair it, replay and export the evidence", async ({
  page,
  context,
}) => {
  await page.goto("./?extra=discard#private-note");
  await expect(page.locator("#headline")).toHaveText(
    "One order. Two shipments.",
  );
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: "test-results/desktop.png", fullPage: true });
  await page.locator("#prev").click();
  await expect(page.locator('[data-fault="warehouse"]')).toBeAttached();
  await page.locator("#next").click();
  await expect(page.locator("[data-fault]")).toHaveCount(0);
  await page.locator("#db").click();
  await expect(page.locator(".tables")).toContainText("shipments 2");
  await page.locator("#strategy").selectOption("inbox");
  await expect(page.locator("#shipments")).toHaveText("1 shipment");
  await page.locator("#trace").click();
  await page.getByRole("button", { name: /Duplicate ignored/ }).click();
  await page.locator("#sql").click();
  await expect(page.locator("pre")).toContainText("ON CONFLICT");
  await expect(page.locator("pre")).not.toContainText("INSERT INTO shipments");
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.locator("#share").click();
  await expect(page.locator("#share")).toContainText("Link copied");
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(new URL(link).hash).toBe("");
  expect([...new URL(link).searchParams.keys()]).toEqual([
    "strategy",
    "fault",
    "step",
  ]);
  await page.goto(link);
  await expect(page.locator("article h2")).toHaveText("Duplicate ignored");
  const download = page.waitForEvent("download");
  await page.locator("#export").click();
  const evidence = JSON.parse(
    await readFile(await (await download).path(), "utf8"),
  );
  expect(evidence.frames[evidence.step - 1].rows.receipts).toHaveLength(1);
  await page.locator("#run").click();
  await page.getByRole("button", { name: "Pause" }).click();
  await page.locator("#range").press("End");
  await expect(page.locator("article h2")).toHaveText("Delivery confirmed");
  await page.locator("#guide").click();
  await page.keyboard.press("Escape");
  await expect(page.locator("#guide")).toBeFocused();
});
test("narrow screens, keyboard, accessibility and matrix", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 850 });
  await page.goto("./");
  await expect(page.locator("#lab")).toBeVisible();
  await page.screenshot({ path: "test-results/mobile.png", fullPage: true });
  for (const id of ["sim", "db", "sql", "matrix"]) {
    await page.locator("#" + id).click();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(375);
    const audit = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect
      .soft(audit.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]))
      .toEqual([]);
  }
  await expect(page.locator("#grid button")).toHaveCount(15);
  await expect(page.locator('[data-status="Unconfirmed"]')).toContainText(
    "1 shipment",
  );
  await page.locator('[data-status="Missing"]').first().click();
  await expect(page.locator("#orders")).toHaveText("1 order");
  await expect(page.locator("#shipments")).toHaveText("0 shipments");
  await expect(page.locator('[data-fault="shop"]')).toBeAttached();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.locator("#strategy").focus();
  await page.keyboard.press("Tab");
  await expect(page.locator("#fault")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.locator("#run")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#counter")).toHaveText("Step 3 / 3", {
    timeout: 10000,
  });
  await expect(page.locator("#play")).toHaveAttribute("aria-label", "Play");
});
