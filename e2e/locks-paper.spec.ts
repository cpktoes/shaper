import { expect, test, type Locator, type Page } from "@playwright/test";
import { PAGE_MARK_CREDIT, PAGE_MARK_DESIGNED, PAGE_MARK_MIN_GAP_MM, PAGE_MARK_SITE } from "../components/print-sheets/order-form-words";
import { ORDER_FORM_LAYOUT } from "../components/print-sheets/order-form-layout";
import { boardWithBottom, openOnBoard } from "./helpers/bottom-print";
import { hideDevBadge } from "./helpers/dev-badge";
import { asShaper, asVisitor } from "./helpers/plan";
import {
  clean,
  dismissChrome,
  instructionsPreference,
  pageMarkOf,
  partsOn,
  pdfLinks,
  pdfPageCount,
  printedPdf,
  sheetPages,
  SITE_LINK,
} from "./helpers/sheet-pages";
import { tierView } from "./helpers/tier";

/**
 * What the plans change on paper (Phase 27, plan 27-04; D-08 to D-10, D-12, D-17).
 *
 * The order form is free on every plan and its foot says which plan printed it. Once charging has started, a visitor's and a
 * FAIR shaper's pages read "Designed with Shaper Assistant" before the address; a GOOD shaper's read the address alone; an
 * EPIC shaper's with their own logo read "Made with", as they do today. With nothing picked (the suite's switch is off, as
 * the live site is) no page carries either.
 *
 * Every plan is played through `e2e/helpers/plan.ts`, for this browser alone; the suite's switch stays off.
 */

/** A screen's first visit is built by the development server on the way. */
const SERVER = { timeout: 90_000 };

/** Opens SUMMARY and waits for its `count` pages. */
async function openSummary(page: Page, count: number): Promise<Locator> {
  await page.goto("/design/summary");
  await expect(sheetPages(page)).toHaveCount(count, SERVER);
  return sheetPages(page);
}

/** Every page's foot carries the address once, and `credit` before it: our line, `Made with`, or nothing at all. */
async function expectFeet(pages: Locator, count: number, credit: "designed" | "made" | null) {
  for (let index = 0; index < count; index += 1) {
    const sheet = pages.nth(index);
    await expect(partsOn(sheet, "page-mark-designed"), `our line on page ${index + 1}`).toHaveCount(credit === "designed" ? 1 : 0);
    await expect(partsOn(sheet, "page-mark-credit"), `Made with on page ${index + 1}`).toHaveCount(credit === "made" ? 1 : 0);
    await expect(partsOn(sheet, "page-mark-site")).toHaveCount(1);
    expect(clean(await partsOn(sheet, "page-mark-site").textContent())).toBe(PAGE_MARK_SITE.text);
    if (credit === "designed") expect(clean(await partsOn(sheet, "page-mark-designed").textContent())).toBe(PAGE_MARK_DESIGNED);
    if (credit === "made") expect(clean(await partsOn(sheet, "page-mark-credit").textContent())).toBe(PAGE_MARK_CREDIT);
  }
}

/** The white space painted between a foot's title and our line, in millimetres of paper. */
async function paintedGapMm(sheet: Locator): Promise<number> {
  const edges = await sheet.evaluate((svg) => {
    const rect = (part: string) => svg.querySelector(`[data-sheet-part="${part}"]`)!.getBoundingClientRect();
    return { width: svg.getBoundingClientRect().width, titleRight: rect("page-mark-title").right, lineLeft: rect("page-mark-designed").left };
  });
  return ((edges.lineLeft - edges.titleRight) / edges.width) * ORDER_FORM_LAYOUT.sheet.w;
}

test.describe("the order form's foot, by plan", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(240_000);
    await dismissChrome(page);
    await hideDevBadge(page);
  });

  test("p1. a FAIR shaper: Designed with Shaper Assistant on every page of a six-page form, clear of every title, with one link a page in the PDF", async ({
    page,
  }, testInfo) => {
    await asShaper(page, "free");
    await instructionsPreference(page, true);
    // The board whose tables' notes take a sheet of their own: the page with the longest title, Reading the Tables.
    await openOnBoard(
      page,
      boardWithBottom(
        "longboard",
        { nose: "Teardrop Nose Concave", center: "Early Double Concave", tail: "Spiral Vee", channels: 8 },
        { lengthIn: 118, widthIn: 23 },
      ),
    );
    const pages = await openSummary(page, 6);
    await expectFeet(pages, 6, "designed");
    const titles: string[] = [];
    for (let index = 0; index < 6; index += 1) {
      const sheet = pages.nth(index);
      titles.push((await pageMarkOf(sheet)).title);
      // Half a millimetre is given to the browser's own rounding of the letters it paints; the page's own sums are exact.
      expect(await paintedGapMm(sheet), `page ${index + 1}`).toBeGreaterThan(PAGE_MARK_MIN_GAP_MM - 0.5);
    }
    expect(titles).toEqual([
      "CUSTOM SURFBOARD ORDER",
      "SHAPER REFERENCE",
      "BOTTOM CONTOURS",
      "BOTTOM CONTOURS · TABLES",
      "READING THE TABLES",
      "RAIL BAND REFERENCE",
    ]);
    // The order form is free: nothing on SUMMARY carries a padlock.
    await expect(page.locator("[data-order-form-page] [data-padlock]")).toHaveCount(0);

    if (testInfo.project.name !== "desktop") return;
    const pdf = await printedPdf(page);
    expect(pdfPageCount(pdf)).toBe(6);
    expect(pdfLinks(pdf)).toEqual(Array(6).fill(SITE_LINK));
  });

  test("p2. a visitor, once charging has started: the same line on both pages", async ({ page }) => {
    await asVisitor(page);
    await instructionsPreference(page, false);
    await expectFeet(await openSummary(page, 2), 2, "designed");
  });

  test("p3. a GOOD shaper: the address alone", async ({ page }) => {
    await asShaper(page, "low");
    await instructionsPreference(page, false);
    await expectFeet(await openSummary(page, 2), 2, null);
  });

  test("p4. an EPIC shaper with a logo: Made with, as today", async ({ page }) => {
    await asShaper(page, "high");
    await instructionsPreference(page, false);
    await expectFeet(await openSummary(page, 2), 2, "made");
  });

  test("p5. nothing picked (the switch off, as the live site), and before charging starts (interim): the address alone", async ({ page }) => {
    await instructionsPreference(page, false);
    await expectFeet(await openSummary(page, 2), 2, null);
    await tierView(page, "live-interim");
    await expectFeet(await openSummary(page, 2), 2, null);
  });
});
