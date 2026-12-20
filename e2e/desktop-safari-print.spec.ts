import { expect, test, type Locator, type Page } from "@playwright/test";
import { dismissChrome } from "./helpers/sheet-pages";

/**
 * Desktop Safari prints through a new tab (quick 261218-vwe).
 *
 * Safari on a Mac cannot print a PDF from inside a hidden frame: it said "This webpage is trying to print" and then showed
 * a print preview of a grey box and a blank page (the founder, 2026-12-18). So on Safari with a mouse or trackpad the PDF
 * opens in its own new tab, the way it already did on an iPhone, and the shaper prints it from Safari's own viewer.
 *
 * This runs only on the desktop-safari project: the real WebKit engine with a Mac Safari user-agent and a fine pointer, so the
 * tab is chosen by the Safari rule and not by the finger rule. No agent can drive Safari's own print preview; what is proven
 * here is the route: a tab holding the PDF, no hidden frame, and the page's own print never asked.
 */

/** Records every blob the page makes and every call of the browser's own print, before anything runs. */
async function recordPrints(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __printCalls: number; __blobs: Blob[] };
    w.__printCalls = 0;
    w.__blobs = [];
    window.print = () => {
      w.__printCalls += 1;
    };
    const original = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (object: Blob | MediaSource) => {
      if (object instanceof Blob) w.__blobs.push(object);
      return original(object);
    };
  });
}

/** Waits until React owns the element, so a click right after the page loads never lands on server HTML. */
async function waitForReactOwned(locator: Locator) {
  await expect
    .poll(() => locator.evaluate((el) => Object.keys(el).some((key) => key.startsWith("__reactFiber"))), { timeout: 30_000 })
    .toBe(true);
}

test("desktop Safari: TEMPLATE's Print opens the PDF in a new tab, with no hidden print frame", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-safari", "the desktop Safari print path is proven on real WebKit alone");
  test.setTimeout(180_000);
  await dismissChrome(page);
  await recordPrints(page);
  await page.goto("/design/outline");

  // The browser is what this test claims: Safari on a Mac, with a mouse or trackpad rather than a finger.
  const identity = await page.evaluate(() => ({
    userAgent: navigator.userAgent,
    coarse: window.matchMedia("(pointer: coarse)").matches,
  }));
  expect(identity.userAgent).toMatch(/Macintosh.*Version\/[\d.]+ Safari/);
  expect(identity.coarse, "a fine pointer, so the tab comes from the Safari rule").toBe(false);

  const trigger = page.getByRole("button", { name: "Print Template" }).filter({ visible: true }).first();
  await expect(trigger).toBeVisible({ timeout: 30_000 });
  await waitForReactOwned(trigger);
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Print Template" });
  await expect(dialog).toBeVisible();

  const print = dialog.getByRole("button", { name: "Print", exact: true });
  await expect(print).toBeVisible();
  const [tab] = await Promise.all([page.waitForEvent("popup"), print.click()]);
  await expect.poll(() => tab.url(), { message: "the PDF opens in a tab to print from", timeout: 60_000 }).toMatch(/^blob:/);

  const blobs = await page.evaluate(async () => {
    const recorded = (window as unknown as { __blobs: Blob[] }).__blobs;
    return Promise.all(recorded.map(async (blob) => ({ type: blob.type, head: await blob.slice(0, 5).text() })));
  });
  expect(blobs.some((blob) => blob.type === "application/pdf" && blob.head === "%PDF-")).toBe(true);
  // No hidden print frame, and the page's own print was never asked: Safari prints from the tab.
  await expect(page.locator("iframe[data-print-pdf]")).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { __printCalls: number }).__printCalls)).toBe(0);
  await tab.close();

  // Once the PDF has been handed over the Print Template window closes, as it does after any print; a failure would keep it
  // open with an error instead.
  await expect(dialog).toBeHidden();
});
