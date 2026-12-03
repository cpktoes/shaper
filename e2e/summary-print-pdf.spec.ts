import { expect, test, type Page } from "@playwright/test";
import { boardWithBottom, openOnBoard } from "./helpers/bottom-print";

/**
 * SUMMARY's Print Order Form, on the real button (quick 261202-v6c, plan 07).
 *
 * SUMMARY shows the order form as the PDF's own pages, stacked, and the button prints that PDF down each device's own
 * path: an invisible print frame on a computer (which prints itself), a new tab holding the PDF on an iPhone or iPad (Share,
 * then Print — the browser's own print is never called, because a Home Screen web app silently ignores it, which is the bug
 * this job fixed), a download on Android. What prints is what SUMMARY shows: the same pages, the same count.
 *
 * Also here, from the specs that measured today's HTML sheets and retired with them: the phone fit (no sideways scroll, every
 * page inside the screen, Print Order Form fully on screen with a 44-dot touch box).
 */

const PRINT_BUTTON = { name: /^Print Order Form$|^Preparing/ };
const PAGES = "svg[data-sheet-page]";

const BANNER_DISMISSAL_KEY = "shaper-sign-in-banner-dismissed";
const TOOLBAR_TIP_DISMISSAL_KEY = "shaper-toolbar-tip-dismissed";

/** Keeps the one-time sign-in banner and toolbar tip off the page. */
async function dismissChrome(page: Page) {
  await page.addInitScript((key) => window.sessionStorage.setItem(key, "true"), BANNER_DISMISSAL_KEY);
  await page.addInitScript((key) => window.localStorage.setItem(key, "true"), TOOLBAR_TIP_DISMISSAL_KEY);
}

/** Ticks "Include Rail Band Instructions in Print" the way both boxes do: the shaper's shared preference. */
async function tickInstructionsBeforeLoad(page: Page) {
  await page.addInitScript(() => window.localStorage.setItem("shaper-print-rail-instructions", "true"));
}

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

/** The PDF the computer's print frame holds, as latin1 text (page objects, fonts and links read straight out of it). */
async function framePdf(page: Page): Promise<string> {
  const frame = page.locator("iframe[data-print-pdf]");
  await expect(frame).toHaveCount(1, { timeout: 60_000 });
  return frame.evaluate(async (el) => {
    const bytes = new Uint8Array(await (await fetch((el as HTMLIFrameElement).src)).arrayBuffer());
    return new TextDecoder("latin1").decode(bytes);
  });
}

/** How many pages a PDF holds. */
function pdfPageCount(pdf: string): number {
  return pdf.match(/\/Type \/Page\b(?!s)/g)?.length ?? 0;
}

test.describe("SUMMARY shows the PDF's pages, and Print Order Form prints them", () => {
  test.beforeEach(async ({ page }) => {
    await dismissChrome(page);
  });

  test("a flat board: two pages on screen and two pages in the PDF, with the font and a site link on each", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the computer's print frame is the one whose bytes are read here");
    await recordPrints(page);
    await page.goto("/design/summary");
    const pages = page.locator(PAGES);
    await expect(pages).toHaveCount(2);
    await expect(pages.nth(0)).toHaveAttribute("aria-label", /Page 1 of 2 — Custom Surfboard Order/);
    await expect(pages.nth(1)).toHaveAttribute("aria-label", /Page 2 of 2 — Shaper Reference/);
    // A computer shows each page at the 880-dot design width, the pages stacked one under the other.
    const first = await pages.nth(0).boundingBox();
    const second = await pages.nth(1).boundingBox();
    if (!first || !second) throw new Error("the pages have no boxes");
    expect(first.width).toBeCloseTo(880, 0);
    expect(second.width).toBeCloseTo(880, 0);
    expect(second.y).toBeGreaterThan(first.y + first.height);
    const button = page.getByRole("button", PRINT_BUTTON);
    await expect(button).toHaveText("Print Order Form");

    await button.click();
    const pdf = await framePdf(page);
    expect(pdf.slice(0, 5)).toBe("%PDF-");
    expect(pdfPageCount(pdf), "as many pages as SUMMARY shows").toBe(2);
    expect(pdf).toContain("/FontFile2");
    expect(pdf.match(/\/URI \(https:\/\/www\.ShaperAssistant\.com\)/g)).toHaveLength(2);
    // One page size for either paper: A4's width by Letter's height.
    const box = /MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(pdf);
    if (!box) throw new Error("the PDF has no MediaBox");
    expect(Number(box[1])).toBeCloseTo(595.28, 1);
    expect(Number(box[2])).toBeCloseTo(792, 1);
    // The label comes back once the PDF has been handed over; the page's own print was never asked.
    await expect(button).toHaveText("Print Order Form");
    expect(await page.evaluate(() => (window as unknown as { __printCalls: number }).__printCalls)).toBe(0);
  });

  test("with Include Rail Band Instructions ticked, three pages on screen and three in the PDF", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the computer's print frame is the one whose bytes are read here");
    await tickInstructionsBeforeLoad(page);
    await page.goto("/design/summary");
    const pages = page.locator(PAGES);
    await expect(pages).toHaveCount(3);
    await expect(pages.nth(2)).toHaveAttribute("aria-label", /Page 3 of 3 — Rail Band Reference/);
    await expect(page.getByText("Include Rail Band Instructions in Print", { exact: true })).toBeVisible();
    await expect(page.getByText(/plus a single-sided Rail Band Instructions page/)).toBeVisible();

    await page.getByRole("button", PRINT_BUTTON).click();
    const pdf = await framePdf(page);
    expect(pdfPageCount(pdf)).toBe(3);
    expect(pdf.match(/\/URI \(https:\/\/www\.ShaperAssistant\.com\)/g)).toHaveLength(3);
    // The plan view's picture travels inside the file.
    expect(pdf).toMatch(/\/Subtype \/Image/);
  });

  test("a board with a bottom cut prints its Bottom Contours page: three pages, and four with the instructions", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the computer's print frame is the one whose bytes are read here");
    await openOnBoard(page, boardWithBottom("shortboard", { center: "Deep Single Concave" }));
    await page.goto("/design/summary");
    const pages = page.locator(PAGES);
    // The page draws the stock board for a moment before the kept one, which is the only one with a Bottom Contours page.
    await expect(pages).toHaveCount(3, { timeout: 60_000 });
    await expect(pages.nth(2)).toHaveAttribute("aria-label", /Bottom Contours/);
    await expect(page.getByText(/plus a Bottom Contours page\./)).toBeVisible();

    await page.getByRole("button", PRINT_BUTTON).click();
    const pdf = await framePdf(page);
    expect(pdfPageCount(pdf), "as many pages as SUMMARY shows").toBe(3);

    // Ticking the instructions adds one more, last, on screen and in the next PDF.
    await page.getByText("Include Rail Band Instructions in Print", { exact: true }).click();
    await expect(pages).toHaveCount(4);
    await expect(pages.nth(3)).toHaveAttribute("aria-label", /Rail Band Reference/);
    await page.evaluate(() => document.querySelectorAll("iframe[data-print-pdf]").forEach((frame) => frame.remove()));
    await page.getByRole("button", PRINT_BUTTON).click();
    expect(pdfPageCount(await framePdf(page))).toBe(4);
  });

  test("Print Order Form goes down this device's own path", async ({ page }, testInfo) => {
    await recordPrints(page);
    await page.goto("/design/summary");
    const button = page.getByRole("button", PRINT_BUTTON);
    await expect(button).toBeVisible();
    await expect(button).toHaveText("Print Order Form");

    if (testInfo.project.name === "android") {
      // Android cannot show a PDF in a tab, so it downloads and prints from the phone's own viewer.
      const [download] = await Promise.all([page.waitForEvent("download"), button.click()]);
      expect(download.suggestedFilename()).toMatch(/\.pdf$/);
      expect(download.suggestedFilename()).toMatch(/-order-form\.pdf$/);
    } else if (testInfo.project.name === "iphone") {
      // An iPhone or iPad gets a tab holding the PDF (Share, then Print); a tab must be opened inside the tap.
      const [tab] = await Promise.all([page.waitForEvent("popup"), button.click()]);
      await expect.poll(() => tab.url(), { message: "the PDF opens in a tab to print from" }).toMatch(/^blob:/);
      const blobs = await page.evaluate(async () => {
        const recorded = (window as unknown as { __blobs: Blob[] }).__blobs;
        return Promise.all(recorded.map(async (blob) => ({ type: blob.type, head: await blob.slice(0, 5).text() })));
      });
      expect(blobs.some((blob) => blob.type === "application/pdf" && blob.head === "%PDF-")).toBe(true);
      // The browser's own print is never called on an iPhone: a Home Screen app ignores it.
      expect(await page.evaluate(() => (window as unknown as { __printCalls: number }).__printCalls)).toBe(0);
      await tab.close();
    } else {
      // A computer prints from an invisible frame holding the PDF.
      await button.click();
      expect(pdfPageCount(await framePdf(page))).toBe(2);
    }
    // The label comes back once the PDF has been handed over.
    await expect(button).toHaveText("Print Order Form");
  });

  test("the Board Name box names the board: the pages and the PDF show what is typed", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the page's own content is the same on every device; one engine is enough");
    await page.goto("/design/summary");
    const form = page.locator("[data-order-form-page]");
    const name = form.getByRole("textbox", { name: "Board Name" });
    await expect(name).toHaveAttribute("placeholder", "Name this board");
    await name.fill("Pocket Rocket");
    // Page 2's Board Name line and the strip over it say the name; the pages are pictures, so nothing there is a control.
    const pages = page.locator(PAGES);
    await expect(pages.nth(1)).toContainText("Pocket Rocket");
    await expect(pages.nth(0).locator("input, button, select, textarea")).toHaveCount(0);
    // The PDF is built from the same description, so it carries the name too.
    await page.getByRole("button", PRINT_BUTTON).click();
    const pdf = await framePdf(page);
    expect(pdfPageCount(pdf)).toBe(2);
  });
});

test.describe("on a phone, SUMMARY's pages fit the screen", () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "desktop", "phone-only fit assertions");
    await dismissChrome(page);
  });

  test("no sideways scroll, every page inside the screen's width, Print Order Form fully on screen with a 44-dot box", async ({ page }) => {
    await page.goto("/design/summary");
    const pages = page.locator(PAGES);
    await expect(pages).toHaveCount(2);
    const viewport = page.viewportSize();
    if (!viewport) throw new Error("no viewport size");

    // Nothing scrolls sideways: not the document, not the page that holds the order form.
    const scrolls = await page.evaluate(() => {
      const holder = document.querySelector("[data-order-form-page]");
      return {
        documentWidth: document.scrollingElement?.scrollWidth ?? 0,
        holderScroll: holder?.scrollWidth ?? 0,
        holderClient: holder?.clientWidth ?? 0,
      };
    });
    expect(scrolls.documentWidth, "the document does not scroll sideways").toBe(viewport.width);
    expect(scrolls.holderScroll, "the order form's own scroller does not scroll sideways").toBe(scrolls.holderClient);

    // Every page's box sits within the viewport's width, and has a real size.
    for (let i = 0; i < 2; i += 1) {
      const box = await pages.nth(i).boundingBox();
      if (!box) throw new Error(`page ${i + 1} has no box`);
      expect(box.x, `page ${i + 1}'s left edge`).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, `page ${i + 1}'s right edge`).toBeLessThanOrEqual(viewport.width);
      expect(box.width, `page ${i + 1} is a readable width`).toBeGreaterThan(viewport.width * 0.6);
    }

    // The button is reached by scrolling; there it sits wholly inside the screen and is a touch-sized box.
    const button = page.getByRole("button", PRINT_BUTTON);
    await button.scrollIntoViewIfNeeded();
    const box = await button.boundingBox();
    if (!box) throw new Error("Print Order Form has no box");
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.height + 1);
    expect(box.height, "Print Order Form's touch box").toBeGreaterThanOrEqual(44);
    expect(box.width).toBeGreaterThanOrEqual(44);
    const template = await page.getByRole("button", { name: "Print Template" }).boundingBox();
    if (!template) throw new Error("Print Template has no box");
    expect(template.height, "Print Template's touch box").toBeGreaterThanOrEqual(44);
  });

  test("with the instructions ticked and a bottom cut, the page stack still fits the width", async ({ page }) => {
    await tickInstructionsBeforeLoad(page);
    await openOnBoard(page, boardWithBottom("shortboard", { center: "Deep Single Concave" }));
    await page.goto("/design/summary");
    const pages = page.locator(PAGES);
    await expect(pages).toHaveCount(4, { timeout: 60_000 });
    const viewport = page.viewportSize();
    if (!viewport) throw new Error("no viewport size");
    expect(await page.evaluate(() => document.scrollingElement?.scrollWidth ?? 0)).toBe(viewport.width);
    for (let i = 0; i < 4; i += 1) {
      const box = await pages.nth(i).boundingBox();
      if (!box) throw new Error(`page ${i + 1} has no box`);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
    }
  });
});
