import { expect, test, type Locator, type Page } from "@playwright/test";
import { LOCK_COPY } from "../components/locks/lock-copy";
import { PAGE_MARK_CREDIT, PAGE_MARK_DESIGNED, PAGE_MARK_MIN_GAP_MM, PAGE_MARK_SITE } from "../components/print-sheets/order-form-words";
import { ORDER_FORM_LAYOUT } from "../components/print-sheets/order-form-layout";
import { lockTierOf } from "../lib/entitlements/lock";
import { TIER_NAMES } from "../lib/entitlements/tier-table";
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
 * Printing it takes a free account once charging has started: a visitor who presses Print Order Form is shown "Printing is
 * free with an account" and nothing prints. RAILS' View Full Sized stays free to look at; its Print carries a padlock for a
 * visitor and a FAIR shaper, and a press opens the lock window inside that view.
 *
 * Every plan is played through `e2e/helpers/plan.ts`, for this browser alone; the suite's switch stays off.
 */

/** A screen's first visit is built by the development server on the way. */
const SERVER = { timeout: 90_000 };
/** A closed window leaves a busy page late on the development server (27-01's recipe); one that never closes still fails. */
const WINDOW_GONE = { timeout: 30_000 };
/** The lowest plan with full-size printing, as the tier table has it. */
const RAIL_TIER = lockTierOf("full-size-printing");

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

/** Watches for a new browser tab, a download and a print frame: the three ways anything prints. */
function watchPrints(page: Page): { nothingPrinted: () => Promise<void> } {
  const tabs: Page[] = [];
  const downloads: string[] = [];
  page.context().on("page", (tab) => tabs.push(tab));
  page.on("download", (download) => downloads.push(download.suggestedFilename()));
  return {
    nothingPrinted: async () => {
      await page.waitForTimeout(1_500);
      expect(tabs, "no browser tab may open when nothing is to print").toHaveLength(0);
      expect(downloads).toEqual([]);
      await expect(page.locator("iframe[data-print-pdf]")).toHaveCount(0);
    },
  };
}

/** Presses `print` and proves it printed the way it always has on this device: a print frame on a computer, a tab on an iPhone, a download on Android. */
async function expectPrints(page: Page, print: Locator, project: string) {
  if (project === "android") {
    const [download] = await Promise.all([page.waitForEvent("download"), print.click()]);
    expect(download.suggestedFilename()).toMatch(/\.pdf$/);
  } else if (project === "iphone") {
    const [tab] = await Promise.all([page.waitForEvent("popup"), print.click()]);
    await expect.poll(() => tab.url(), { message: "the PDF opens in a tab to print from", ...SERVER }).toMatch(/^blob:/);
    await tab.close();
  } else {
    await print.click();
    await expect(page.locator("iframe[data-print-pdf]")).toHaveCount(1, SERVER);
  }
  await expect(printWindow(page)).toHaveCount(0);
  await expect(railWindow(page)).toHaveCount(0);
  await expect(print).toBeEnabled(SERVER);
}

const printWindow = (page: Page) => page.locator("[data-print-account]");
const railWindow = (page: Page) => page.locator('[data-plan-lock="full-size-rail"]');

test.describe("Print Order Form asks a visitor for a free account, and nobody else", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(240_000);
    await dismissChrome(page);
    await hideDevBadge(page);
    await instructionsPreference(page, false);
  });

  test("p6. a visitor, once charging has started: Printing is free with an account opens, and nothing prints", async ({ page }) => {
    await asVisitor(page);
    await openSummary(page, 2);
    const print = page.locator("[data-print-pdf-button]");
    await expect(print).toHaveAccessibleName("Print Order Form");
    await expect(print).toBeEnabled();
    await expect(print.locator("[data-padlock]")).toHaveCount(0);
    const prints = watchPrints(page);
    await print.click();
    const account = printWindow(page);
    await expect(account).toBeVisible();
    await expect(account.locator("[data-print-account-title]")).toHaveText(LOCK_COPY.print.title);
    await prints.nothingPrinted();
    await expect(print).toHaveText("Print Order Form");

    // Escape closes the window; the order form is still there, and a second press asks again.
    await page.keyboard.press("Escape");
    await expect(account).toHaveCount(0, WINDOW_GONE);
    await expect(sheetPages(page)).toHaveCount(2);
    await print.click();
    await expect(account).toBeVisible();
    await prints.nothingPrinted();
  });

  test("p7. a signed-in FAIR shaper: the order form prints at once", async ({ page }, testInfo) => {
    await asShaper(page, "free");
    await openSummary(page, 2);
    await expectPrints(page, page.locator("[data-print-pdf-button]"), testInfo.project.name);
  });

  test("p8. nothing picked (the switch off, as the live site): a visitor prints the order form as today", async ({ page }, testInfo) => {
    await openSummary(page, 2);
    await expectPrints(page, page.locator("[data-print-pdf-button]"), testInfo.project.name);
  });
});

test.describe("RAILS' View Full Sized is free to look at; its Print is locked below the plan that has it", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(240_000);
    await dismissChrome(page);
    await hideDevBadge(page);
  });

  /** Opens RAILS' View Full Sized and returns it with its footer's Print button, found by its place so it is found locked or not. */
  async function openFullSized(page: Page): Promise<{ view: Locator; print: Locator }> {
    await page.goto("/design/rails");
    const opener = page.getByRole("button", { name: "View Full Sized" });
    await expect(opener.locator("[data-padlock]")).toHaveCount(0);
    await opener.click();
    const view = page.locator("[data-view-full-sized-dialog]");
    await expect(view).toBeVisible(SERVER);
    await expect(view.locator('[data-actual-size-box="plot"] svg').first()).toBeVisible();
    return { view, print: view.locator('[data-slot="dialog-footer"] button') };
  }

  test("p9. a FAIR shaper: the view opens and draws; Print has a padlock and can be pressed; its window names the plan; Escape closes the window alone", async ({
    page,
  }) => {
    if (RAIL_TIER === "free") throw new Error("Full-size printing is free in the tier table, so there is no lock to test");
    await asShaper(page, "free");
    const { view, print } = await openFullSized(page);
    await expect(print).toHaveAccessibleName(`Print, ${TIER_NAMES[RAIL_TIER]}`);
    await expect(print).toHaveText("Print");
    await expect(print.locator("[data-padlock]")).toHaveCount(1);
    await expect(print).toBeEnabled();
    await expect(print).not.toHaveAttribute("aria-disabled", /.*/);
    expect(await print.evaluate((el) => getComputedStyle(el).opacity)).toBe("1");

    const prints = watchPrints(page);
    await print.click();
    const lock = railWindow(page);
    await expect(lock).toBeVisible();
    await expect(lock.locator("[data-plan-lock-title]")).toContainText(TIER_NAMES[RAIL_TIER]);
    await expect(lock.locator("[data-plan-lock-visitor]")).toHaveCount(0);
    await expect(printWindow(page)).toHaveCount(0);
    await prints.nothingPrinted();
    await expect(page).toHaveURL(/\/design\/rails$/);

    await page.keyboard.press("Escape");
    await expect(lock).toHaveCount(0, WINDOW_GONE);
    await expect(view).toBeVisible();
    await expect(view.locator('[data-actual-size-box="plot"] svg').first()).toBeVisible();
  });

  test("p10. a visitor: the paid lock comes first, with its sign-in line, and never the account window", async ({ page }) => {
    await asVisitor(page);
    const { print } = await openFullSized(page);
    await expect(print).toHaveAccessibleName(`Print, ${TIER_NAMES[RAIL_TIER]}`);
    const prints = watchPrints(page);
    await print.click();
    const lock = railWindow(page);
    await expect(lock).toBeVisible();
    await expect(lock.locator("[data-plan-lock-visitor]")).toContainText(LOCK_COPY.visitor.question);
    await expect(printWindow(page)).toHaveCount(0);
    await prints.nothingPrinted();
  });

  test("p11. a GOOD shaper: no padlock, and the rail prints", async ({ page }, testInfo) => {
    await asShaper(page, RAIL_TIER);
    const { view, print } = await openFullSized(page);
    await expect(print).toHaveAccessibleName("Print");
    await expect(view.locator("[data-padlock]")).toHaveCount(0);
    await expectPrints(page, print, testInfo.project.name);
  });

  test("p12. nothing picked (the switch off, as the live site): no padlock, and a visitor's rail prints as today", async ({ page }, testInfo) => {
    const { view, print } = await openFullSized(page);
    await expect(print).toHaveAccessibleName("Print");
    await expect(view.locator("[data-padlock]")).toHaveCount(0);
    await expectPrints(page, print, testInfo.project.name);
  });
});
