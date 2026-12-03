import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  dismissChrome,
  instructionsPreference,
  pageMarkOf,
  expectedMark,
  partsOn,
  pdfLinks,
  pdfPageCount,
  printedPdf,
  sheetPages,
  SITE_LINK,
} from "./helpers/sheet-pages";

/**
 * The printed order form's logo and its footer address (quick 261010-km7, D-01, D-09, D-12, D-13, D-16; rewritten against the
 * printed pages in quick 261202-v6c, plan 08): the founder's logo heads page 1 alone in its bordered box and stands in the
 * identification strip of every loose page after it, both in the sheet's own ink; and the address at the foot of every page,
 * www.ShaperAssistant.com, is a working link on screen (it opens a NEW tab, so the Summary page and a signed-out shaper's unsaved
 * board stay put) and in the PDF Print Order Form builds (one link annotation per page).
 *
 * The pages are SVG, drawn from the description the PDF is built from: page 1's logo is the part `logo` in its box `logo-box`;
 * the strip's is `strip-logo`, beside `strip-name`; the address is the text part `page-mark-site`, wrapped in a link.
 *
 * Retired with the HTML sheet (plan 08's ledger):
 *
 * - "the page 2 strip is no taller than before" (34.375 dots on screen, 28.64 in print, measured against the old HTML) and "the
 *   logo's bottom edge sits on the name's baseline" (a probe element in the old DOM): carried by `order-form-sheets.test.ts`
 *   "the logo sits inside the strip, on the name's baseline", which reads the description the page and the PDF are both drawn
 *   from, and by `order-form-page-2.test.ts` (every box and word inside the sheet).
 * - the phone's print-width sweep (the address stepping aside below 480 dots, the logo staying inside its block at eight widths,
 *   no sheet clipping more than before): no longer applies. A page is one drawing at one size whatever the screen, and the
 *   address and `Page N of M` are always drawn; the phone test below proves the address is there and can be tapped.
 * - the page in print media, in Phosphor: SVG pages have no print stylesheet to switch; the page is white paper in the print's
 *   own ink in every theme, which the Phosphor test below proves on screen.
 * - Letter and A4 saved PDFs from the browser's own print: the PDF is built in the app at one size (A4's width by Letter's
 *   height); `summary-print-pdf.spec.ts` pins the page box.
 */

const THEME_STORAGE_KEY = "shaper-theme";

/** The sheet's own ink (`ORDER_FORM_LAYOUT.palette.ink`, `#1f2a3b`), as the browser reports a fill. */
const SHEET_INK = "rgb(31, 42, 59)";
const SHEET_PAPER = "rgb(255, 255, 255)";

async function prepare(page: Page, instructions = true, theme = "daylight") {
  await dismissChrome(page);
  await instructionsPreference(page, instructions);
  await page.addInitScript(([key, id]) => window.localStorage.setItem(key, id), [THEME_STORAGE_KEY, theme] as const);
}

async function openSummary(page: Page, pages = 3) {
  await page.goto("/design/summary");
  await expect(sheetPages(page)).toHaveCount(pages);
}

/**
 * A part's box as the DOM reports it. Not Playwright's `boundingBox()`, which in WebKit gives one stale box for every piece of
 * SVG text on a page (the same corner for the title, the address and the number).
 */
async function box(locator: Locator) {
  const b = await locator.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height };
  });
  if (b.width === 0 && b.height === 0) throw new Error("no bounding box");
  return b;
}

/** A part's computed fill, as the browser reports it. */
function fillOf(locator: Locator): Promise<string> {
  return locator.evaluate((el) => getComputedStyle(el).fill);
}

/** The address link on a page: the one anchor on it, holding the `page-mark-site` text. */
function addressLink(sheet: Locator): Locator {
  return sheet.locator('a:has([data-sheet-part="page-mark-site"])');
}

test.describe("the order form's logos (desktop project)", () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "computer-sized page; the computer's print frame is the one whose bytes are read");
    await page.setViewportSize({ width: 1280, height: 1000 });
    await prepare(page);
    await openSummary(page);
  });

  test("page 1's logo box holds the logo alone, filling its inside, centred, in the sheet's ink", async ({ page }) => {
    const first = sheetPages(page).nth(0);
    const logoBox = partsOn(first, "logo-box");
    const logo = partsOn(first, "logo");
    await expect(logoBox).toHaveCount(1);
    await expect(logo).toHaveCount(1);
    // Alone: no link inside the page's logo, and no word of the page stands inside the box.
    await expect(first.locator('a:has([data-sheet-part="logo"])')).toHaveCount(0);
    const b = await box(logoBox);
    const l = await box(logo);
    const wordsInside = await first.locator("text[data-sheet-text]").evaluateAll(
      (texts, rect) =>
        texts.filter((text) => {
          const r = text.getBoundingClientRect();
          return r.right > rect.x && r.left < rect.x + rect.width && r.bottom > rect.y && r.top < rect.y + rect.height;
        }).length,
      b,
    );
    expect(wordsInside, "a word stands inside the logo's box").toBe(0);

    console.log(`[summary-logo] page 1 box ${b.width.toFixed(1)}x${b.height.toFixed(1)}, logo ${l.width.toFixed(1)}x${l.height.toFixed(1)}`);
    expect(l.x).toBeGreaterThanOrEqual(b.x - 0.01);
    expect(l.x + l.width).toBeLessThanOrEqual(b.x + b.width + 0.01);
    expect(l.y).toBeGreaterThanOrEqual(b.y - 0.01);
    expect(l.y + l.height).toBeLessThanOrEqual(b.y + b.height + 0.01);
    expect(Math.abs(l.x + l.width / 2 - (b.x + b.width / 2)), "centred across").toBeLessThanOrEqual(1);
    expect(Math.abs(l.y + l.height / 2 - (b.y + b.height / 2)), "centred down").toBeLessThanOrEqual(1);
    expect(l.width, "fills the box's inside").toBeGreaterThan(b.width * 0.8);
    expect(await fillOf(logo)).toBe(SHEET_INK);
  });

  test("page 2's strip carries the logo beside the board's name, above its rule, in the sheet's ink", async ({ page }) => {
    const pages = sheetPages(page);
    // Page 1 has no strip (its logo is in its own box), and neither has the Rail Band Reference, a loose sheet of its own.
    await expect(partsOn(pages.nth(0), "strip-logo")).toHaveCount(0);
    await expect(partsOn(pages.nth(2), "strip-logo")).toHaveCount(0);
    {
      const index = 1;
      const sheet = pages.nth(index);
      const logo = partsOn(sheet, "strip-logo");
      const name = partsOn(sheet, "strip-name");
      const rule = partsOn(sheet, "strip-rule");
      await expect(logo).toHaveCount(1);
      await expect(name).toHaveCount(1);
      const logoBox = await box(logo);
      const nameBox = await box(name);
      const ruleBox = await box(rule);
      expect(logoBox.x + logoBox.width, `page ${index + 1}: the name starts after the logo`).toBeLessThanOrEqual(nameBox.x + 0.5);
      expect(logoBox.y + logoBox.height, `page ${index + 1}: the logo stays above the strip's rule`).toBeLessThanOrEqual(ruleBox.y + ruleBox.height);
      expect(logoBox.width, `page ${index + 1}: a readable logo`).toBeGreaterThan(40);
      expect(await fillOf(logo)).toBe(SHEET_INK);
    }
  });

  test("from Phosphor, a dark theme, both logos are still the sheet's own ink on white paper", async ({ page }) => {
    // Re-open the page in the Phosphor theme. (An init script registered later runs later, so it overrides Daylight.)
    await page.addInitScript((key) => window.localStorage.setItem(key, "phosphor"), THEME_STORAGE_KEY);
    await page.reload();
    await expect(sheetPages(page)).toHaveCount(3);
    // Phosphor really is on: the page around the pages is not Daylight's.
    const around = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(around, "Phosphor's own dark ground, not white paper").not.toBe(SHEET_PAPER);
    for (const [index, part] of [
      [0, "logo"],
      [1, "strip-logo"],
    ] as const) {
      const sheet = sheetPages(page).nth(index);
      expect(await fillOf(partsOn(sheet, part)), `page ${index + 1}'s logo`).toBe(SHEET_INK);
      expect(await sheet.evaluate((el) => getComputedStyle(el).backgroundColor), `page ${index + 1}'s paper`).toBe(SHEET_PAPER);
    }
  });

  test("on screen, every page's footer address is a link nothing covers, and a click opens the site in a new tab", async ({ page, context }) => {
    await context.route("https://www.shaperassistant.com/**", (route) =>
      route.fulfill({ status: 200, contentType: "text/html", body: "<title>stand-in</title><p>stand-in site</p>" }),
    );
    const pages = sheetPages(page);
    for (let i = 0; i < 3; i += 1) {
      const sheet = pages.nth(i);
      const link = addressLink(sheet);
      await expect(link, `page ${i + 1} holds one address link`).toHaveCount(1);
      const text = partsOn(sheet, "page-mark-site");
      await text.scrollIntoViewIfNeeded();
      await expect(text).toBeVisible();
      await expect(text).toHaveText("www.ShaperAssistant.com");
      await expect(link).toHaveAttribute("href", SITE_LINK);
      await expect(link).toHaveAttribute("target", "_blank");
      expect(await link.getAttribute("rel")).toContain("noopener");
      expect(await pageMarkOf(sheet).then((mark) => mark.page), `page ${i + 1}'s number`).toBe(`· Page ${i + 1} of 3`);
      const covered = await link.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return !(top === el || el.contains(top));
      });
      expect(covered, `page ${i + 1}: the address is covered by something`).toBe(false);
    }

    const before = page.url();
    const first = addressLink(pages.first());
    await partsOn(pages.first(), "page-mark-site").scrollIntoViewIfNeeded();
    const popupPromise = context.waitForEvent("page");
    await first.click();
    const popup = await popupPromise;
    await popup.waitForLoadState("domcontentloaded");
    expect(popup.url()).toBe("https://www.shaperassistant.com/");
    // The Summary page stayed where it was.
    expect(page.url()).toBe(before);
    await expect(pages).toHaveCount(3);
    await popup.close();
  });

  test("in the PDF Print Order Form builds, with the instructions ticked: three pages and one link per page, all to the site", async ({ page }) => {
    const pdf = await printedPdf(page);
    const addresses = pdfLinks(pdf);
    const pagesWithAnnots = (pdf.match(/\/Annots\s*\[/g) ?? []).length;
    console.log(`[summary-logo] ${pdfPageCount(pdf)} pages, ${pagesWithAnnots} with links, addresses ${JSON.stringify(addresses)}`);
    expect(pdfPageCount(pdf)).toBe(3);
    expect(addresses).toHaveLength(3);
    expect(pagesWithAnnots).toBe(3);
    for (const address of addresses) expect(address.toLowerCase().replace(/\/$/, "")).toBe(SITE_LINK.toLowerCase());
  });
});

test.describe("a flat board's two pages (desktop project)", () => {
  test("in the PDF with the instructions unticked: two pages and one link per page, all to the site", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the computer's print frame is the one whose bytes are read");
    await prepare(page, false);
    await openSummary(page, 2);
    const pdf = await printedPdf(page);
    const addresses = pdfLinks(pdf);
    expect(pdfPageCount(pdf)).toBe(2);
    expect(addresses).toHaveLength(2);
    expect((pdf.match(/\/Annots\s*\[/g) ?? []).length).toBe(2);
    for (const address of addresses) expect(address).toBe(SITE_LINK);
    // The pages' own marks agree: the foot of each reads its number of two.
    const marks = await Promise.all([0, 1].map((i) => pageMarkOf(sheetPages(page).nth(i))));
    expect(marks.map((m) => m.page)).toEqual(["· Page 1 of 2", "· Page 2 of 2"]);
    expect(marks[1]).toEqual(expectedMark("Shaper Reference", 2, 2));
  });
});

test.describe("on a phone, the address is always there (phone projects)", () => {
  test("every page's foot reads the address and Page N of M whole, the address visible and a link", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "desktop", "phone-only: the address no longer steps aside below 480 dots, so it must be there on every phone");
    await prepare(page);
    await openSummary(page);
    expect(await page.evaluate(() => window.matchMedia("(pointer: coarse)").matches)).toBe(true);
    for (let i = 0; i < 3; i += 1) {
      const sheet = sheetPages(page).nth(i);
      const text = partsOn(sheet, "page-mark-site");
      await text.scrollIntoViewIfNeeded();
      await expect(text).toBeVisible();
      await expect(text).toHaveText("www.ShaperAssistant.com");
      await expect(addressLink(sheet)).toHaveAttribute("href", SITE_LINK);
      const mark = await pageMarkOf(sheet);
      expect(mark.page).toBe(`· Page ${i + 1} of 3`);
      // The words of a foot sit on one line: the title, the address and the number do not run into each other.
      const [titleBox, siteBox, pageBox] = await Promise.all(
        ["page-mark-title", "page-mark-site", "page-mark-page"].map((part) => box(partsOn(sheet, part))),
      );
      expect(titleBox.x + titleBox.width, `page ${i + 1}: title clears the address`).toBeLessThanOrEqual(siteBox.x + 0.5);
      expect(siteBox.x + siteBox.width, `page ${i + 1}: address clears the number`).toBeLessThanOrEqual(pageBox.x + 0.5);
    }
  });
});
