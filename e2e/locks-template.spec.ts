import { expect, test, type Locator, type Page } from "@playwright/test";
import { LOCK_COPY, lockedName, lockWindowWords, type LockSubject } from "../components/locks/lock-copy";
import { lockTierOf } from "../lib/entitlements/lock";
import { TIER_NAMES } from "../lib/entitlements/tier-table";
import { formatMark } from "../lib/geometry/measure-display";
import {
  LONG_SHEET_LOCKED_CAPTION,
  LONG_SHEET_PREVIEW_NAME,
  LONG_SHEET_ROLL_WIDTH_MM,
  longSheetCaption,
  longSheetPreviewCaption,
} from "../lib/geometry/template";
import { BANNER_DISMISSAL_KEY } from "../lib/models/banner-dismissal";
import { OPEN_BOARD_STORAGE_KEY, openBoardCopyJson } from "../lib/models/open-board";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { hideDevBadge } from "./helpers/dev-badge";
import { asShaper, asVisitor } from "./helpers/plan";
import { becomeNewVisitor, presetBoard, routeRequestsOf } from "./helpers/pro-files";
import { openAppSettings } from "./helpers/settings";
import { tierView } from "./helpers/tier";

/**
 * The Print Template window's locks (Phase 27, plan 27-05; D-08, D-09, D-12, D-15), walked as each kind of shaper.
 *
 * Once charging has started, every card can be picked and previewed by everyone; only the button at the window's foot
 * locks. Print carries a padlock for the Full-Size Template and the Paper Saver on the free plan, and a press opens the
 * small lock window that names the plan; the Overview Sheet has no padlock on any plan. A visitor is asked for a free
 * account before anything prints or downloads. The paid lock is asked first, then the account, and no tab opens for
 * either. The One Long Sheet is an ordinary card with a free preview, and its Download PDF carries the padlock of the
 * plan that has it; the server is never asked.
 *
 * With nothing picked in the founder's picker (this suite's server has the switch pinned off) the window is exactly
 * today's: no padlock anywhere, a visitor prints all three, and the One Long Sheet is the greyed card it has always been.
 *
 * A record that could not be read cannot be played here (the suite has no way to make the read fail), so that state is
 * held by the source cases in `lib/export/pro-files-source.test.ts`.
 *
 * Plans are played through `e2e/helpers/plan.ts`. Every plan name and every sentence is read from the app's own files,
 * never typed here.
 */

/** A closed window leaves the page once its short fade has finished; a busy development server can take a while. */
const WINDOW_GONE = { timeout: 30_000 };

type Card = "overview" | "full" | "strip" | "long-sheet";

const dialogOf = (page: Page) => page.locator('[role="dialog"]').filter({ has: page.locator("[data-export-card]") });
const cardOf = (page: Page, card: Card) => dialogOf(page).locator(`[data-export-card="${card}"]`);
const printButton = (page: Page) => dialogOf(page).locator("[data-export-print]");
const downloadButton = (page: Page) => dialogOf(page).locator("[data-export-download]");
const lockWindow = (page: Page, subject: LockSubject) => page.locator(`[data-plan-lock="${subject}"]`);
const accountWindow = (page: Page) => page.locator("[data-print-account]");

/** What each card's preview is called, as a screen reader hears it. */
const PREVIEW_NAME: Readonly<Record<Card, RegExp>> = {
  overview: /^1 page$/,
  full: /^\d+ rows? by \d+ columns? of pages, nose at page 1$/,
  strip: /^\d+ sideways pages? in one column/,
  "long-sheet": new RegExp(`^${LONG_SHEET_PREVIEW_NAME}$`),
};

async function quietPage(page: Page) {
  await page.addInitScript(
    ([bannerKey, tipKey]) => {
      window.sessionStorage.setItem(bannerKey, "true");
      window.localStorage.setItem(tipKey, "true");
    },
    [BANNER_DISMISSAL_KEY, TOOLBAR_TIP_DISMISSAL_KEY] as const,
  );
  await hideDevBadge(page);
}

/** Keeps the Shortboard in this browser, as an earlier visit left it. */
async function keepShortboard(page: Page) {
  const raw = openBoardCopyJson(presetBoard("Shortboard", "Shortboard"), { modelId: null, ownerId: null, locked: false, dirty: true });
  await page.addInitScript(([key, value]) => window.localStorage.setItem(key, value), [OPEN_BOARD_STORAGE_KEY, raw] as const);
}

/** Visits a design screen and opens its Print Template window. A tap before React owns the button is retried. */
async function openWindow(page: Page, screen: "outline" | "summary" = "outline"): Promise<void> {
  await page.goto(`/design/${screen}`, { timeout: 90_000 });
  await openWindowHere(page);
}

/** The same, on the screen the page is already showing: nothing is reloaded. */
async function openWindowHere(page: Page): Promise<void> {
  const trigger = page.getByRole("button", { name: "Print Template" }).filter({ visible: true }).first();
  await expect(trigger).toBeVisible({ timeout: 60_000 });
  await expect(async () => {
    if (!(await dialogOf(page).isVisible())) await trigger.click({ timeout: 5_000 });
    await expect(dialogOf(page)).toBeVisible({ timeout: 3_000 });
  }).toPass({ timeout: 60_000 });
}

/** Picks a card, which nothing may stop, and checks its preview is drawn. */
async function pick(page: Page, card: Card): Promise<void> {
  const button = cardOf(page, card);
  await expect(button).not.toHaveAttribute("aria-disabled", /.*/);
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await expect(dialogOf(page).getByRole("img", { name: PREVIEW_NAME[card] })).toBeVisible();
}

/** Every tab, file and print frame the page starts from now on. Nothing may have started when `expectNothing` is called. */
function watchPrints(page: Page) {
  const tabs: Page[] = [];
  const files: string[] = [];
  page.context().on("page", (tab) => tabs.push(tab));
  page.on("download", (download) => files.push(download.suggestedFilename()));
  return {
    async expectNothing() {
      await page.waitForTimeout(1_000);
      expect(tabs, "no browser tab may open for a print that is only being explained").toHaveLength(0);
      expect(files).toEqual([]);
      await expect(page.locator("iframe[data-print-pdf]")).toHaveCount(0);
    },
  };
}

/** A padlocked button: in its place, named for its plan, readable, never greyed and never blocked. */
async function expectPadlocked(button: Locator, name: string) {
  await expect(button).toHaveAccessibleName(name);
  await expect(button.locator("[data-padlock]")).toHaveCount(1);
  await expect(button).toBeEnabled();
  await expect(button).not.toHaveAttribute("aria-disabled", /.*/);
  expect(await button.evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
  expect(await button.evaluate((el) => getComputedStyle(el).pointerEvents)).not.toBe("none");
}

/** Print as today's button: its own plain name, no padlock. */
async function expectPlainPrint(page: Page) {
  await expect(printButton(page)).toHaveAccessibleName("Print");
  await expect(printButton(page)).toBeEnabled();
  await expect(dialogOf(page).locator("[data-padlock]")).toHaveCount(0);
}

/**
 * Presses a padlocked button and reads the lock window it opens: the plan's name, the sentence and the price as
 * `lock-copy.ts` writes them. The address has not moved. Then Escape: the lock window goes, the Print Template window stays.
 */
async function expectLockWindow(page: Page, button: Locator, subject: LockSubject, system: "imperial" | "metric" = "imperial") {
  const before = page.url();
  await button.click();
  const small = lockWindow(page, subject);
  await expect(small).toBeVisible();
  const words = lockWindowWords(subject, formatMark(LONG_SHEET_ROLL_WIDTH_MM, system));
  await expect(small.locator("[data-plan-lock-title]")).toHaveText(words.title);
  await expect(small.locator("[data-plan-lock-title]")).toContainText(words.tier);
  await expect(small.locator("[data-plan-lock-body]")).toHaveText(words.body);
  await expect(small.locator("[data-plan-lock-see-plans]")).toHaveText(LOCK_COPY.seePlans);
  expect(page.url()).toBe(before);
  await page.keyboard.press("Escape");
  await expect(small).toHaveCount(0, WINDOW_GONE);
  await expect(dialogOf(page)).toBeVisible();
}

/**
 * Presses Print and proves it printed the way it always has on this device: the page's own print frame on a computer, a
 * tab on an iPhone, a download on Android. The window closes itself, with no failure line.
 */
async function expectPrints(page: Page, project: string) {
  await expectPlainPrint(page);
  if (project === "android") {
    const [file] = await Promise.all([page.waitForEvent("download"), printButton(page).click()]);
    expect(file.suggestedFilename()).toMatch(/\.pdf$/i);
  } else if (project === "iphone") {
    const [tab] = await Promise.all([page.waitForEvent("popup"), printButton(page).click()]);
    await expect.poll(() => tab.url(), { timeout: 30_000 }).toMatch(/^blob:/);
    await tab.close();
  } else {
    await printButton(page).click();
    await expect(page.locator("iframe[data-print-pdf]")).toHaveCount(1, { timeout: 30_000 });
  }
  await expect(page.getByRole("dialog")).toHaveCount(0, WINDOW_GONE);
}

const FULL_SIZE_TIER = lockTierOf("full-size-printing");
const LOCKED_PRINT = lockedName("Print", "full-size-printing");
const SHEET_TIER = lockTierOf("long-sheet");
const LOCKED_DOWNLOAD = lockedName("Download PDF", "long-sheet");

/** Picks Metric in App Default Settings, then closes it with Done: an in-session switch, nothing reloaded. */
async function chooseMetric(page: Page) {
  const dialog = await openAppSettings(page);
  const button = dialog.getByRole("group", { name: "Units" }).getByRole("button", { name: /^Metric/ });
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await dialog.getByRole("button", { name: "Done" }).click();
  await expect(dialog).toBeHidden(WINDOW_GONE);
}

/** The One Long Sheet picked on a plan without it: its preview, its captions, no paper row, and a padlocked Download PDF. */
async function expectFreeSheetPreview(page: Page, system: "imperial" | "metric") {
  await expect(cardOf(page, "long-sheet")).toContainText(longSheetCaption(system));
  await expect(cardOf(page, "long-sheet")).not.toContainText(LONG_SHEET_LOCKED_CAPTION);
  await expect(cardOf(page, "long-sheet").locator("[data-padlock]")).toHaveCount(0);
  await expect(dialogOf(page).locator("[data-long-sheet-preview]")).toBeVisible();
  await expect(dialogOf(page).getByText(longSheetPreviewCaption(system), { exact: true })).toBeVisible();
  await expect(dialogOf(page).getByRole("group", { name: "Paper size" })).toHaveCount(0);
  await expect(printButton(page)).toHaveCount(0);
  await expectPadlocked(downloadButton(page), LOCKED_DOWNLOAD);
  await expect(downloadButton(page)).toHaveText("Download PDF");
}

test.describe("the Print Template window's locks (plan 27-05)", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(240_000);
    await quietPage(page);
    await becomeNewVisitor(page);
    await keepShortboard(page);
  });

  test("p1. on the free plan every printout previews; Print has a padlock for the two true-size templates, each with its own window; the Overview Sheet prints", async ({
    page,
  }, testInfo) => {
    await asShaper(page, "free");
    await openWindow(page);
    const prints = watchPrints(page);
    expect(LOCKED_PRINT.endsWith(`${TIER_NAMES[FULL_SIZE_TIER]} plan`)).toBe(true);

    // The Full-Size Template is still the card picked when the window opens.
    await expect(cardOf(page, "full")).toHaveAttribute("aria-pressed", "true");
    await pick(page, "strip");
    await expectPadlocked(printButton(page), LOCKED_PRINT);
    await expectLockWindow(page, printButton(page), "paper-saver");

    await pick(page, "full");
    await expectPadlocked(printButton(page), LOCKED_PRINT);
    await expectLockWindow(page, printButton(page), "full-size-template");
    await expect(cardOf(page, "full")).toHaveAttribute("aria-pressed", "true");

    // A signed-in shaper is never told to sign in, and Not Now is the other way out.
    await printButton(page).click();
    await expect(lockWindow(page, "full-size-template").locator("[data-plan-lock-visitor]")).toHaveCount(0);
    await lockWindow(page, "full-size-template").locator("[data-plan-lock-not-now]").click();
    await expect(lockWindow(page, "full-size-template")).toHaveCount(0, WINDOW_GONE);
    await prints.expectNothing();

    // The Overview Sheet is free on every plan.
    await pick(page, "overview");
    await expectPrints(page, testInfo.project.name);
  });

  test("p2. on the plan that has full-size printing: no padlock on any of the three printouts, and the Full-Size Template prints", async ({
    page,
  }, testInfo) => {
    await asShaper(page, FULL_SIZE_TIER);
    await openWindow(page);
    for (const card of ["overview", "strip", "full"] as const) {
      await pick(page, card);
      await expectPlainPrint(page);
    }
    await expectPrints(page, testInfo.project.name);
  });

  test("p3. a visitor: the Overview Sheet asks for a free account and opens no tab; the Full-Size Template opens its lock window, with the sign-in line", async ({
    page,
  }) => {
    await asVisitor(page);
    await openWindow(page);
    const prints = watchPrints(page);

    await pick(page, "overview");
    await expectPlainPrint(page);
    await printButton(page).click();
    await expect(accountWindow(page)).toBeVisible();
    await expect(accountWindow(page).locator("[data-print-account-title]")).toHaveText(LOCK_COPY.print.title);
    await prints.expectNothing();
    await page.keyboard.press("Escape");
    await expect(accountWindow(page)).toHaveCount(0, WINDOW_GONE);
    await expect(dialogOf(page)).toBeVisible();
    // Nothing was started: the button never read Preparing….
    await expect(printButton(page)).toHaveText("Print");

    // The paid lock comes before the account.
    await pick(page, "full");
    await expectPadlocked(printButton(page), LOCKED_PRINT);
    await printButton(page).click();
    const small = lockWindow(page, "full-size-template");
    await expect(small).toBeVisible();
    await expect(accountWindow(page)).toHaveCount(0);
    await expect(small.locator("[data-plan-lock-visitor]")).toContainText(LOCK_COPY.visitor.question);
    await prints.expectNothing();
  });

  test("p4. nothing picked (the switch off, as the live site): no padlock anywhere, and a visitor prints all three", async ({
    page,
  }, testInfo) => {
    await openWindow(page);
    for (const card of ["overview", "strip", "full"] as const) {
      if (!(await dialogOf(page).isVisible())) await openWindow(page);
      await pick(page, card);
      await expectPrints(page, testInfo.project.name);
      await expect(accountWindow(page)).toHaveCount(0);
      // A fresh visit, so the print frame of one sheet is never read as the next one's.
      await page.reload();
    }
  });

  test("p5. the same window opened from SUMMARY has the same padlock", async ({ page }) => {
    await asShaper(page, "free");
    await openWindow(page, "summary");
    await pick(page, "full");
    await expectPadlocked(printButton(page), LOCKED_PRINT);
    await expectLockWindow(page, printButton(page), "full-size-template");
  });

  for (const tier of ["free", FULL_SIZE_TIER] as const) {
    test(`p6. the One Long Sheet on ${TIER_NAMES[tier]}: the card picks and previews, Download PDF has a padlock and its window gives the roll's width, in Imperial and in Metric; the server is never asked`, async ({
      page,
    }) => {
      await asShaper(page, tier);
      const asked = routeRequestsOf(page);
      await openWindow(page);
      const prints = watchPrints(page);
      expect(LOCKED_DOWNLOAD.endsWith(`${TIER_NAMES[SHEET_TIER]} plan`)).toBe(true);

      await pick(page, "long-sheet");
      await expectFreeSheetPreview(page, "imperial");
      await expectLockWindow(page, downloadButton(page), "long-sheet", "imperial");
      // The pick is kept, and the next press asks again.
      await expect(cardOf(page, "long-sheet")).toHaveAttribute("aria-pressed", "true");

      await dialogOf(page).getByRole("button", { name: "Cancel" }).click();
      await expect(dialogOf(page)).toHaveCount(0, WINDOW_GONE);
      await chooseMetric(page);
      await openWindowHere(page);
      if ((await cardOf(page, "long-sheet").getAttribute("aria-pressed")) !== "true") await pick(page, "long-sheet");
      await expectFreeSheetPreview(page, "metric");
      await expectLockWindow(page, downloadButton(page), "long-sheet", "metric");

      await prints.expectNothing();
      expect(asked).toHaveLength(0);
    });
  }

  test("p7. on the plan that has the One Long Sheet: no padlock anywhere, and Download PDF saves the sheet", async ({ page }) => {
    await asShaper(page, SHEET_TIER);
    await openWindow(page);
    await pick(page, "long-sheet");
    await expect(downloadButton(page)).toHaveAccessibleName("Download PDF");
    await expect(dialogOf(page).locator("[data-padlock]")).toHaveCount(0);
    const [file] = await Promise.all([page.waitForEvent("download", { timeout: 90_000 }), downloadButton(page).click()]);
    expect(file.suggestedFilename()).toMatch(/-long-sheet\.pdf$/);
    await expect(page.getByRole("dialog")).toHaveCount(0, WINDOW_GONE);
  });

  test("p8. nobody signed in on a plan that has everything (a sign-in that ended mid-visit): Download PDF asks for an account, and the server is not asked", async ({
    page,
  }) => {
    await asVisitor(page, SHEET_TIER);
    const asked = routeRequestsOf(page);
    await openWindow(page);
    const prints = watchPrints(page);
    await pick(page, "long-sheet");
    await expect(downloadButton(page)).toHaveAccessibleName("Download PDF");
    await downloadButton(page).click();
    await expect(accountWindow(page)).toBeVisible();
    await expect(page.locator("[data-plan-lock]")).toHaveCount(0);
    await prints.expectNothing();
    await page.keyboard.press("Escape");
    await expect(accountWindow(page)).toHaveCount(0, WINDOW_GONE);
    await expect(downloadButton(page)).toHaveText("Download PDF");
    expect(asked).toHaveLength(0);
  });

  test("p9. the plan ends while the One Long Sheet is picked: the pick and its preview stay, and Download PDF gains its padlock", async ({
    page,
  }) => {
    await asShaper(page, SHEET_TIER);
    const asked = routeRequestsOf(page);
    await openWindow(page);
    await pick(page, "long-sheet");
    await expect(downloadButton(page)).toHaveAccessibleName("Download PDF");
    // The server's answer changes under the open window, the way a refresh of the route's data brings it.
    await tierView(page, "free");
    await page.evaluate(() => (window as unknown as { next: { router: { refresh: () => void } } }).next.router.refresh());
    await expect(downloadButton(page)).toHaveAccessibleName(LOCKED_DOWNLOAD, { timeout: 30_000 });
    await expect(cardOf(page, "long-sheet")).toHaveAttribute("aria-pressed", "true");
    await expectFreeSheetPreview(page, "imperial");
    await expectLockWindow(page, downloadButton(page), "long-sheet");
    expect(asked).toHaveLength(0);
  });

  test("p10. nothing picked (the switch off, as the live site): the One Long Sheet is today's greyed card with today's line, and cannot be picked", async ({
    page,
  }) => {
    await openWindow(page);
    const card = cardOf(page, "long-sheet");
    await expect(card).toHaveAttribute("aria-disabled", "true");
    await expect(card).toContainText(LONG_SHEET_LOCKED_CAPTION);
    await card.click({ force: true });
    await expect(card).toHaveAttribute("aria-pressed", "false");
    await expect(cardOf(page, "full")).toHaveAttribute("aria-pressed", "true");
    await expect(dialogOf(page).locator("[data-long-sheet-preview]")).toHaveCount(0);
    await expect(dialogOf(page).locator("[data-padlock]")).toHaveCount(0);
    await expect(downloadButton(page)).toHaveCount(0);
  });
});
