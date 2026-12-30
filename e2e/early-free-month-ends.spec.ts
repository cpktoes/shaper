import { expect, test, type Locator, type Page } from "@playwright/test";
import { YOUR_BRAND_COPY } from "../components/brand/your-brand-copy";
import { LIMIT_COPY, overLineWords, saveWindowWords } from "../components/limits/limit-copy";
import { LOCK_COPY, lockWindowWords, lockedName } from "../components/locks/lock-copy";
import { RACK_COPY, rackHeadingFor, type RackKind } from "../components/setup/rack-config";
import { KEPT_BOARDS_WORDS } from "../lib/billing/billing-copy";
import { billingStandInLaunch } from "../lib/billing/billing-stand-in";
import { EARLY_USER_COPY } from "../lib/billing/early-user-copy";
import { planDayText } from "../lib/billing/plan-view";
import { roomOf } from "../lib/entitlements/board-limits";
import { foundingDates } from "../lib/entitlements/founding";
import { FEATURES, LIMITS, TIER_NAMES, type TierId } from "../lib/entitlements/tier-table";
import { formatMark } from "../lib/geometry/measure-display";
import { LONG_SHEET_ROLL_WIDTH_MM } from "../lib/geometry/template";
import { RACK_STAND_IN_ROUTE, standInRackRows } from "../lib/models/rack-stand-in";
import { PRICING_ROUTE } from "../lib/pricing/pricing-route";
import { SHOP_COPY } from "../lib/shop/shop-copy";
import { noLiveReload, openYourPlan, yourPlan } from "./helpers/billing";
import { standInClerk } from "./helpers/clerk";
import { hideDevBadge } from "./helpers/dev-badge";
import { asEarlyUser, earlyUserTier, type EarlyChoice } from "./helpers/early";
import { dismissStrips, openPreset } from "./helpers/guide";
import { practiceCounts } from "./helpers/limits";
import { forgetOpenBoardOnEveryLoad } from "./helpers/open-board";
import { freshPracticeRack } from "./helpers/practice-rack";
import { openAppSettings, settled } from "./helpers/settings";

/**
 * The free month starting and the free month ending, for a shaper with more boards than either plan saves (Phase 30, plan
 * 30-07; D-07, FOUND-05), on a computer, an iPhone and an Android phone.
 *
 * Before charging starts nothing counts a signed-in shaper's boards and every one may be private, so an early user can
 * arrive at launch day with more than the free month's plan saves, and more private ones than it keeps. Both days are a
 * change to a lower plan, and on neither is a board missing, hidden or made public: each one is on the rack, opens, and
 * carries the mark it had. What changes is what Phase 28 and Phase 27 already say to any shaper on that plan.
 *
 * That nothing which reacts to a plan can write a board at all is held on the source, in
 * `lib/db/board-limits-source.test.ts`. Here it is walked, with the practice rack's boards and the practice counts.
 *
 * Every word and number is read from the file the page itself reads, never typed.
 */

const SERVER = { timeout: 90_000 };
/** The plan the free month gives, and the one that is left when it ends: asked of the reader's own rule. */
const FREE_MONTH = "early-free" as const;
const AFTER = "early-after-free" as const;
/** Two more boards than the free month's plan saves, and every one private but the practice rack's one Shop fixture. */
const SAVED = LIMITS.low.savedBoards + 2;
const ROWS = standInRackRows(SAVED);
const PRIVATE = ROWS.filter((row) => !row.isPublic).length;
/** The mark a board carries before anything changes: private, or in the Shop and hidden from it by the site's owner. */
const markOf = (row: (typeof ROWS)[number]): string => (!row.isPublic ? SHOP_COPY.mark.private : row.hiddenAt ? SHOP_COPY.mark.hidden : SHOP_COPY.mark.public);
const KEYS = ROWS.map((row) => row.id);

const rackKind = (): RackKind => (test.info().project.name === "desktop" ? "hover" : "swipe");
const boards = (page: Page) => page.locator("[data-rack-board]");
const boardsOnRack = (page: Page) => boards(page).evaluateAll((all) => all.map((board) => board.getAttribute("data-rack-board")));
const captionFor = (page: Page, name: string) => page.getByRole("group", { name: RACK_COPY.captionGroup(name) });
const captionMark = (page: Page, name: string, words: string) => captionFor(page, name).getByRole("img", { name: words });
const headingRow = (page: Page) => page.getByRole("heading", { name: RACK_COPY.heading, exact: true }).locator("..");
const room = (tier: TierId) => roomOf(tier, LIMITS[tier], { saved: SAVED, private: PRIVATE });

/** Plays the shaper on one side of the free month's end. The boards are the same ones: nothing about them is set again. */
async function on(page: Page, choice: EarlyChoice): Promise<TierId> {
  await asEarlyUser(page, choice);
  return earlyUserTier(choice, new Date());
}

async function openRack(page: Page): Promise<void> {
  await page.goto(`${RACK_STAND_IN_ROUTE}?boards=${SAVED}`);
  await expect(boards(page)).toHaveCount(SAVED, SERVER);
  await expect(page.locator("[data-rack-art][data-turn]")).toHaveCount(SAVED, SERVER);
}

/** Turns a board so its caption shows: a finger's rack brings a focused board to the middle; on a computer the rack's own
 * keys turn the board they step to, which names one board exactly on a rack of several rows. */
async function turnBoard(page: Page, key: string): Promise<void> {
  const button = page.locator(`[data-rack-board="${key}"]`);
  await expect(async () => {
    if (rackKind() === "hover") {
      const at = KEYS.indexOf(key);
      const from = page.locator(`[data-rack-board="${KEYS[Math.max(0, at - 1)]}"]`);
      await page.mouse.move(2, 2);
      await from.evaluate((el) => (el as HTMLElement).focus({ preventScroll: true }));
      await from.press(at === 0 ? "Home" : "ArrowRight");
    } else {
      await button.evaluate((el) => el.blur());
      await button.focus();
    }
    await expect(page.locator(`[data-rack-art="${key}"]`)).toHaveAttribute("data-turn", "90", { timeout: 3_000 });
  }).toPass(SERVER);
}

/** The whole rack, board by board: every one there, in order, with the mark it had and no other, and with its way in. */
async function expectEveryBoardKept(page: Page, when: string): Promise<void> {
  expect(await boardsOnRack(page), when).toEqual(KEYS);
  for (const row of ROWS) {
    await turnBoard(page, row.id);
    for (const mark of [SHOP_COPY.mark.private, SHOP_COPY.mark.hidden, SHOP_COPY.mark.public]) {
      await expect(captionMark(page, row.name, mark), `${when}: ${row.name}`).toHaveCount(mark === markOf(row) ? 1 : 0);
    }
    await expect(captionFor(page, row.name).getByRole("button", { name: RACK_COPY.open }), `${when}: ${row.name}`).toBeEnabled();
  }
}

/** Phase 28's own words for a rack over the plan's number: the plain count, and the one line that every board is kept. */
async function expectOverTheNumber(page: Page, tier: TierId): Promise<void> {
  const { line } = rackHeadingFor({ limits: LIMITS[tier], tier, savedOnRack: SAVED, savedElsewhere: 0, boardsOnRack: SAVED, kind: rackKind() });
  await expect(headingRow(page).locator("p").first().locator("span").filter({ visible: true })).toHaveText(line);
  const words = overLineWords(room(tier));
  expect(words.text).toContain(String(SAVED));
  await expect(page.locator("[data-rack-over-line]")).toHaveText(words.text);
  await expect(page.locator("[data-rack-over-see-plans]")).toHaveAttribute("href", PRICING_ROUTE);
}

/** Opens a board from its caption and finds it on the drawing board under its own name. */
async function openBoard(page: Page, row: (typeof ROWS)[number]): Promise<void> {
  await turnBoard(page, row.id);
  await captionFor(page, row.name).getByRole("button", { name: RACK_COPY.open }).click();
  await page.waitForURL("**/design/outline", SERVER);
  await expect(page.locator("[data-board-name-band]")).toHaveText(row.name, SERVER);
  await expect(page.locator("[data-viewer-panel]").first()).toBeVisible(SERVER);
}

async function reactOwns(button: Locator): Promise<void> {
  await expect(button).toBeVisible(SERVER);
  await expect.poll(() => button.evaluate((el) => Object.keys(el).some((key) => key.startsWith("__reactFiber"))), SERVER).toBe(true);
}

test.describe("the free month ends and every board is kept (plan 30-07)", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(420_000);
    await dismissStrips(page);
    await hideDevBadge(page);
    await noLiveReload(page);
    // No board is ever in progress at a load: the rack holds the saved boards alone, and opening one asks nothing first.
    await forgetOpenBoardOnEveryLoad(page);
    await standInClerk(page, { signedIn: true });
    await freshPracticeRack(page);
    await practiceCounts(page, { saved: SAVED, private: PRIVATE });
  });

  test("fm1. in the free month and after it ends: every board on the rack, in its place, still private and still opening, under Phase 28's own words; and Your plan says every board is kept", async ({
    page,
  }) => {
    const during = await on(page, FREE_MONTH);
    expect(during).toBe("low");
    expect(SAVED).toBeGreaterThan(LIMITS[during].savedBoards);
    expect(PRIVATE).toBeGreaterThan(LIMITS[during].privateBoards);
    await openRack(page);
    await expectOverTheNumber(page, during);
    // The private count, said as it is over the number.
    await expect(page.locator("[data-rack-private-count]")).toHaveText(RACK_COPY.privateUsed(PRIVATE, LIMITS[during].privateBoards));
    await expectEveryBoardKept(page, "in the free month");
    await openBoard(page, ROWS[0]);
    await openRack(page);
    await openBoard(page, ROWS[SAVED - 1]);

    // The free month ends. Nothing about the boards is set again.
    const after = await on(page, AFTER);
    expect(after).toBe("free");
    await openRack(page);
    await expectOverTheNumber(page, after);
    await expectEveryBoardKept(page, "after the free month");
    await openBoard(page, ROWS[0]);
    await openRack(page);
    await openBoard(page, ROWS[SAVED - 1]);

    await openYourPlan(page);
    const zone = await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone);
    const ended = planDayText(foundingDates(billingStandInLaunch(AFTER, new Date()))!.freeUntil, zone)!;
    const lines = yourPlan(page).locator("[data-your-plan-line]");
    await expect(lines.nth(0)).toHaveText(EARLY_USER_COPY.yourPlan.freeMonthEnded(ended));
    await expect(lines.nth(1)).toHaveText(KEPT_BOARDS_WORDS);
  });

  test("fm2. one more board is refused on both sides of the end, with a way to the plans and no board offered up to make room", async ({ page }) => {
    for (const choice of [FREE_MONTH, AFTER]) {
      const tier = await on(page, choice);
      await openPreset(page, "fish", "TEMPLATE");
      const save = page.getByRole("button", { name: "Save Board", exact: true });
      await reactOwns(save);
      // The page has heard the count once its own strip says the rack is over the number.
      await expect(page.locator("[data-rack-full-strip]"), choice).toBeVisible(SERVER);
      await save.click();
      const refused = page.locator('[data-board-limit="save"]');
      await expect(refused, choice).toBeVisible(SERVER);
      await settled(refused);
      const words = saveWindowWords(room(tier));
      await expect(refused.locator("[data-board-limit-title]")).toHaveText(words.title);
      await expect(refused.locator("[data-board-limit-body]")).toHaveText(words.body);
      const seePlans = refused.locator("[data-board-limit-see-plans]");
      await expect(seePlans).toHaveText(LIMIT_COPY.seePlans);
      await expect(seePlans).toHaveAttribute("href", PRICING_ROUTE);
      // Nothing in it deletes, hides or publishes a board, and no board is named.
      const presses = await refused.locator("button, a").allInnerTexts();
      expect(presses.join(" ")).not.toMatch(/delete|remove|public|hide/i);
      const said = await refused.innerText();
      for (const row of ROWS) expect(said).not.toContain(row.name);
      await refused.locator("[data-board-limit-not-now]").click();
      await expect(refused).toHaveCount(0);
      await openRack(page);
      expect(await boardsOnRack(page), choice).toEqual(KEYS);
    }
  });

  test("fm3. in the free month what only the higher plan has carries its lock, as for anyone on the plan the free month gives: the One Long Sheet, and the shaper's own logo and lines", async ({
    page,
  }) => {
    await on(page, FREE_MONTH);
    expect([FEATURES["long-sheet"], FEATURES.branding]).toEqual(["high", "high"]);
    await openPreset(page, "fish", "TEMPLATE");

    // The One Long Sheet: it previews, and its Download PDF has the higher plan's padlock.
    const trigger = page.getByRole("button", { name: "Print Template" }).filter({ visible: true }).first();
    await reactOwns(trigger);
    await trigger.click();
    const printing = page.locator('[role="dialog"]').filter({ has: page.locator("[data-export-card]") });
    await expect(printing).toBeVisible();
    await printing.locator('[data-export-card="long-sheet"]').click();
    const download = printing.locator("[data-export-download]");
    await expect(download).toHaveAccessibleName(lockedName("Download PDF", "long-sheet"));
    await expect(download.locator("[data-padlock]")).toHaveCount(1);
    await download.click();
    const lock = page.locator('[data-plan-lock="long-sheet"]');
    await expect(lock).toBeVisible();
    const words = lockWindowWords("long-sheet", formatMark(LONG_SHEET_ROLL_WIDTH_MM, "imperial"));
    await expect(lock.locator("[data-plan-lock-title]")).toHaveText(words.title);
    await expect(lock.locator("[data-plan-lock-title]")).toContainText(TIER_NAMES.high);
    await expect(lock.locator("[data-plan-lock-see-plans]")).toHaveText(LOCK_COPY.seePlans);
    await lock.locator("[data-plan-lock-not-now]").click();
    await expect(lock).toHaveCount(0, { timeout: 30_000 });
    await page.keyboard.press("Escape");
    await expect(printing).toHaveCount(0, { timeout: 30_000 });

    // The shaper's own logo and lines: the section says which plan they come with, and shows nothing to type in.
    const section = (await openAppSettings(page)).locator("[data-app-settings-brand]");
    await section.scrollIntoViewIfNeeded();
    await expect(section.locator("[data-brand-locked]")).toHaveText(YOUR_BRAND_COPY.locked.comesWith(TIER_NAMES.high), SERVER);
    await expect(section.locator("[data-brand-add-logo]")).toBeVisible();
    await expect(section.locator("input, img, [data-brand-preview]")).toHaveCount(0);
  });
});
