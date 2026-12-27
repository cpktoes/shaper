import { join } from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { LIMIT_COPY, copyWindowWords, privateWindowWords } from "../components/limits/limit-copy";
import { RACK_COPY } from "../components/setup/rack-config";
import type { BoardRoom } from "../lib/entitlements/board-limits";
import { LIMITS, type TierId } from "../lib/entitlements/tier-table";
import { BANNER_DISMISSAL_KEY } from "../lib/models/banner-dismissal";
import { RACK_STAND_IN_ROUTE, standInRackRows } from "../lib/models/rack-stand-in";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { PRICING_ROUTE } from "../lib/pricing/pricing-route";
import { SHOP_COPY } from "../lib/shop/shop-copy";
import { brandStandIn } from "./helpers/brand";
import { hideDevBadge } from "./helpers/dev-badge";
import { practiceCounts } from "./helpers/limits";
import { asShaper, asUnreadable } from "./helpers/plan";
import { freshPracticeRack } from "./helpers/practice-rack";
import { settled } from "./helpers/settings";
import { tierView } from "./helpers/tier";

/**
 * The saved-board limit on the Board Rack's two presses (Phase 28, plan 28-03; D-02, D-07, D-17): Duplicate at a full
 * rack, and Make Private when every private board the plan keeps is used. Each is refused by the server and opens the
 * limit window in its own words, and the rack and the board are exactly as they were.
 *
 * The suite is signed out and has no database. The tier view with the brand stand-in plays a signed-in shaper's plan on
 * the server (`asShaper`), and `practiceCounts` plays how many boards they already have. The refusal is the real Server
 * Action's answer, given from the practice counts instead of a database's.
 *
 * Two rules every case here keeps, so a later plan can add its own boxes without this file changing: the practice rack
 * is opened with four boards (`?boards=4`), and Duplicate is pressed only on a board the walk has first made public.
 *
 * Every word checked here is read from the file the page itself reads, never typed into the spec.
 */

const COUNT = 4;
const ROWS = standInRackRows(COUNT);
const FIRST = ROWS[0];
const RACK = `${RACK_STAND_IN_ROUTE}?boards=${COUNT}`;
/** A save goes to the server, which draws the rack again in its answer: on a busy dev server that takes a while. */
const SERVER = { timeout: 90_000 };

const limitWindow = (page: Page) => page.locator("[data-board-limit]");
const captionFor = (page: Page, name: string) => page.getByRole("group", { name: RACK_COPY.captionGroup(name) });
/** The Shop's mark after a caption's name: the globe for a public board, the Private tag for a private one. */
const captionMark = (page: Page, name: string, words: string) => captionFor(page, name).getByRole("img", { name: words });
/** The Shop row that can be pressed, whichever way it goes; and the words that stand there when nothing can be. */
const shopRow = (menu: Locator) => menu.locator("[data-rack-make-public]");
const stateWords = (menu: Locator) => menu.locator("[data-rack-shop-state]");

/** The numbers the server answers for a shaper on `tier` with these boards. */
const roomOf = (tier: TierId, saved: number, privateBoards = 0): BoardRoom => ({
  tier,
  saved,
  savedLimit: LIMITS[tier].savedBoards,
  private: privateBoards,
  privateLimit: LIMITS[tier].privateBoards,
});

async function quietRack(page: Page) {
  await page.addInitScript(
    ([bannerKey, tipKey]) => {
      window.sessionStorage.setItem(bannerKey, "true");
      window.localStorage.setItem(tipKey, "true");
    },
    [BANNER_DISMISSAL_KEY, TOOLBAR_TIP_DISMISSAL_KEY] as const,
  );
  await hideDevBadge(page);
  await freshPracticeRack(page);
}

async function openRack(page: Page) {
  await page.goto(RACK);
  await expect(page.locator("[data-rack-board]")).toHaveCount(COUNT, SERVER);
  await expect(page.locator("[data-rack-art][data-turn]")).toHaveCount(COUNT, SERVER);
}

async function openMenu(page: Page, name: string) {
  const menu = page.getByRole("menu");
  // The menu a press has just closed stays in the page while it fades. It is waited out first, so the rows read and
  // pressed below are the new menu's and never the old one's on its way out.
  await expect(menu).toHaveCount(0);
  // A press that lands while the rack is still drawing itself again is lost, so the menu is asked for until it is there.
  await expect(async () => {
    if (!(await menu.isVisible())) await page.getByRole("button", { name: `Board actions for ${name}` }).click();
    await expect(menu).toBeVisible({ timeout: 3_000 });
  }).toPass(SERVER);
  return menu;
}

async function closeMenu(page: Page) {
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
}

/** The free plan's own way into the Shop: the one-way box, confirmed. The board's caption then shows the globe. */
async function makePublicOneWay(page: Page, name: string) {
  const menu = await openMenu(page, name);
  await menu.getByRole("menuitem", { name: SHOP_COPY.rack.makePublicDots }).click();
  await page.locator("[data-make-public-dialog]").getByRole("button", { name: SHOP_COPY.rack.confirmAction }).click();
  await expect(page.locator("[data-make-public-dialog]")).toHaveCount(0, SERVER);
  await expect(captionMark(page, name, SHOP_COPY.mark.public)).toBeVisible(SERVER);
}

/** A plan with private boards: the row that goes both ways, pressed on a private board. The caption then shows the globe. */
async function makePublicAtOnce(page: Page, name: string) {
  const menu = await openMenu(page, name);
  await expect(shopRow(menu)).toContainText(SHOP_COPY.rack.makePublic);
  // The save's own answer redraws the rack; the next press waits for it, so it lands on the rack as it then stands.
  const saved = page.waitForResponse((response) => response.request().method() === "POST" && response.ok(), SERVER);
  await shopRow(menu).click();
  await saved;
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(captionMark(page, name, SHOP_COPY.mark.public)).toBeVisible(SERVER);
}

/** Presses Duplicate on a board's menu. */
async function pressDuplicate(page: Page, name: string) {
  const menu = await openMenu(page, name);
  await menu.getByRole("menuitem", { name: "Duplicate", exact: true }).click();
}

/** Presses Make Private on a public board's menu, and answers the row's own words as they stood before the press. */
async function pressMakePrivate(page: Page, name: string): Promise<string> {
  const menu = await openMenu(page, name);
  const row = shopRow(menu);
  await expect(row).toContainText(SHOP_COPY.rack.makePrivate);
  // No padlock and no new word on the row (D-07): it reads as it always has, and the press is offered.
  await expect(row.locator("svg")).toHaveCount(0);
  const words = (await row.innerText()).trim();
  await row.click();
  return words;
}

/** The rack as it stands: every board's key, in order. */
const boardsOnRack = (page: Page) =>
  page.locator("[data-rack-board]").evaluateAll((boards) => boards.map((board) => board.getAttribute("data-rack-board")));

/** The window with these words, focus on Not Now, See Plans going to the plans page, and nothing to keep a file with. */
async function expectWindow(page: Page, kind: "copy" | "private", words: { title: string; body: string }): Promise<Locator> {
  const opened = page.locator(`[data-board-limit="${kind}"]`);
  await expect(opened).toBeVisible(SERVER);
  await settled(opened);
  await expect(limitWindow(page)).toHaveCount(1);
  await expect(opened.locator("[data-board-limit-title]")).toHaveText(words.title);
  await expect(opened.locator("[data-board-limit-body]")).toHaveText(words.body);
  await expect(opened.locator("[data-board-limit-not-now]")).toHaveText(LIMIT_COPY.notNow);
  await expect(opened.locator("[data-board-limit-not-now]")).toBeFocused();
  const seePlans = opened.locator("[data-board-limit-see-plans]");
  await expect(seePlans).toHaveText(LIMIT_COPY.seePlans);
  await expect(seePlans).toHaveAttribute("href", PRICING_ROUTE);
  // See Plans and Not Now only: there is no never-saved board on screen to keep, and the rack is already here.
  await expect(opened.locator("[data-board-limit-save-file]")).toHaveCount(0);
  await expect(opened.locator("[data-board-limit-my-boards]")).toHaveCount(0);
  await expect(opened.getByRole("button").or(opened.getByRole("link"))).toHaveCount(2);
  return opened;
}

async function pressNotNow(page: Page, opened: Locator) {
  await opened.locator("[data-board-limit-not-now]").click();
  await expect(limitWindow(page)).toHaveCount(0);
}

/** A picture of the window for the founder's look, only when asked for. */
async function lookShot(opened: Locator, name: string) {
  if (!process.env.LOOK_SHOTS) return;
  await opened.page().screenshot({ path: join(process.env.LOOK_SHOTS, `${name}-${test.info().project.name}.png`), animations: "disabled" });
}

test.describe("Duplicate at a full rack (D-02, D-17)", () => {
  test("blr1. the free plan at its number: Duplicate opens the window worded for a copy, with See Plans and Not Now only, and the rack holds the same boards after", async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await quietRack(page);
    await asShaper(page, "free");
    await practiceCounts(page, { saved: LIMITS.free.savedBoards });
    await openRack(page);
    await makePublicOneWay(page, FIRST.name);
    const before = await boardsOnRack(page);

    await pressDuplicate(page, FIRST.name);
    const opened = await expectWindow(page, "copy", copyWindowWords(roomOf("free", LIMITS.free.savedBoards), FIRST.name));
    await lookShot(opened, "copy-window");
    // The window names the board that was to be copied and both numbers, the plan's and the shaper's.
    await expect(opened.locator("[data-board-limit-body]")).toContainText(FIRST.name);
    await expect(opened.locator("[data-board-limit-body]")).toContainText(String(LIMITS.free.savedBoards));
    await pressNotNow(page, opened);

    // No copy was made and nothing is said on the rack: the same boards, in the same order, and no failure line.
    expect(await boardsOnRack(page)).toEqual(before);
    await expect(page.locator("[data-rack-board]")).toHaveCount(COUNT);
    await expect(captionFor(page, FIRST.name)).not.toContainText(RACK_COPY.duplicateFailed);
    await expect(captionFor(page, FIRST.name)).not.toContainText(SHOP_COPY.blockedName);
    await expect(captionMark(page, FIRST.name, SHOP_COPY.mark.public)).toBeVisible();
  });
});

test.describe("Make Private when every private board is used (D-07)", () => {
  test("blr2. the middle plan with all of its private boards used: the row has no padlock, the press opens the window that says all are used, and the row and the board's mark read as before", async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await quietRack(page);
    await asShaper(page, "low");
    await practiceCounts(page, { saved: LIMITS.low.savedBoards, private: LIMITS.low.privateBoards });
    await openRack(page);
    await makePublicAtOnce(page, FIRST.name);

    const rowBefore = await pressMakePrivate(page, FIRST.name);
    const room = roomOf("low", LIMITS.low.savedBoards, LIMITS.low.privateBoards);
    const opened = await expectWindow(page, "private", privateWindowWords(room));
    await lookShot(opened, "private-window");
    // It says all of the plan's private boards are used, by the plan's own number, and that nothing changes.
    await expect(opened.locator("[data-board-limit-title]")).toContainText(String(LIMITS.low.privateBoards));
    await expect(opened.locator("[data-board-limit-body]")).toContainText(LIMIT_COPY.nothingChanges);
    await pressNotNow(page, opened);

    // Nothing changed on the board: its mark is still the globe, and the row reads exactly as it did.
    await expect(captionMark(page, FIRST.name, SHOP_COPY.mark.public)).toBeVisible();
    await expect(captionMark(page, FIRST.name, SHOP_COPY.mark.private)).toHaveCount(0);
    const menu = await openMenu(page, FIRST.name);
    await expect(shopRow(menu)).toContainText(SHOP_COPY.rack.makePrivate);
    expect((await shopRow(menu).innerText()).trim()).toBe(rowBefore);
    await expect(shopRow(menu).locator("svg")).toHaveCount(0);
    await closeMenu(page);
    // The refusal is said by the window alone: the rack's own "couldn't save" pill never shows.
    await expect(page.getByText(SHOP_COPY.rack.toggleFailed)).toHaveCount(0);
  });

  test("blr3. the middle plan with a private board left: Make Private opens no window and the board goes private", async ({ page }) => {
    test.setTimeout(240_000);
    await quietRack(page);
    await asShaper(page, "low");
    await practiceCounts(page, { saved: 12, private: LIMITS.low.privateBoards - 1 });
    await openRack(page);
    await makePublicAtOnce(page, FIRST.name);

    await pressMakePrivate(page, FIRST.name);
    await expect(captionMark(page, FIRST.name, SHOP_COPY.mark.private)).toBeVisible(SERVER);
    await expect(captionMark(page, FIRST.name, SHOP_COPY.mark.public)).toHaveCount(0);
    await expect(limitWindow(page)).toHaveCount(0);
    const menu = await openMenu(page, FIRST.name);
    await expect(shopRow(menu)).toContainText(SHOP_COPY.rack.makePublic);
    await closeMenu(page);
    await expect(limitWindow(page)).toHaveCount(0);
  });
});

test.describe("where no limit applies, neither press opens a limit window", () => {
  test("blr4. a shaper whose plan can't be read: no Shop press is offered, and Duplicate claims no limit, whatever the count", async ({ page }) => {
    test.setTimeout(240_000);
    await quietRack(page);
    await asUnreadable(page);
    await practiceCounts(page, { saved: LIMITS.high.savedBoards, private: LIMITS.high.privateBoards });
    await openRack(page);

    // Make Private (and Make Public) is not there to press: the menu says where the board stands, in words alone.
    let menu = await openMenu(page, FIRST.name);
    await expect(stateWords(menu)).toHaveText(SHOP_COPY.rack.isPrivate);
    await expect(shopRow(menu)).toHaveCount(0);
    await expect(menu.locator("[data-rack-make-private]")).toHaveCount(0);
    await closeMenu(page);

    // Duplicate is answered as it is for anyone this suite plays (nobody is signed in to copy for), never by a limit.
    await pressDuplicate(page, FIRST.name);
    await expect(captionFor(page, FIRST.name)).toContainText(RACK_COPY.duplicateFailed, SERVER);
    await expect(limitWindow(page)).toHaveCount(0);
    await expect(page.locator("[data-rack-board]")).toHaveCount(COUNT);
    menu = await openMenu(page, FIRST.name);
    await expect(stateWords(menu)).toHaveText(SHOP_COPY.rack.isPrivate);
    await closeMenu(page);
  });

  test("blr5. the time before charging starts: Duplicate and Make Private run as they do today, whatever the count", async ({ page }) => {
    test.setTimeout(240_000);
    await quietRack(page);
    await tierView(page, "live-interim");
    await brandStandIn(page, "wide");
    await practiceCounts(page, { saved: LIMITS.high.savedBoards, private: LIMITS.high.privateBoards });
    await openRack(page);
    await makePublicAtOnce(page, FIRST.name);

    await pressDuplicate(page, FIRST.name);
    await expect(captionFor(page, FIRST.name)).toContainText(RACK_COPY.duplicateFailed, SERVER);
    await expect(limitWindow(page)).toHaveCount(0);

    await pressMakePrivate(page, FIRST.name);
    await expect(captionMark(page, FIRST.name, SHOP_COPY.mark.private)).toBeVisible(SERVER);
    await expect(limitWindow(page)).toHaveCount(0);
    await expect(page.locator("[data-rack-board]")).toHaveCount(COUNT);
  });
});

/**
 * Both windows on a phone, upright and on its side. Three sizes, each set by hand on the two phone projects, so the
 * finger-sized controls of a touch device are what is measured. One walk opens both: the middle plan at both of its
 * numbers is refused a Make Private for its private boards, and then a copy for its rack.
 */
test.describe("both windows fit a phone", () => {
  const SIZES = [
    { name: "a small phone upright", width: 360, height: 740 },
    { name: "a phone upright", width: 390, height: 844 },
    { name: "a phone on its side", width: 844, height: 390 },
  ];

  /** Inside the screen on every side, nothing cut off, and each of its two controls whole and a thumb tall. */
  async function expectFits(page: Page, opened: Locator, size: { width: number; height: number }) {
    const box = await opened.boundingBox();
    if (!box) throw new Error("the window has no box");
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(size.width + 0.5);
    expect(box.y + box.height).toBeLessThanOrEqual(size.height + 0.5);

    // Nothing cut off: the window shows all of its own content, with nothing to scroll to in either direction.
    const fit = await opened.evaluate((el) => ({
      across: el.scrollWidth - el.clientWidth,
      down: el.scrollHeight - el.clientHeight,
    }));
    expect(fit.across).toBeLessThanOrEqual(1);
    expect(fit.down).toBeLessThanOrEqual(1);

    for (const control of ["not-now", "see-plans"]) {
      const inside = await opened.locator(`[data-board-limit-${control}]`).boundingBox();
      if (!inside) throw new Error(`${control} has no box`);
      expect(inside.height, control).toBeGreaterThanOrEqual(44);
      expect(inside.x, control).toBeGreaterThanOrEqual(box.x);
      expect(inside.x + inside.width, control).toBeLessThanOrEqual(box.x + box.width + 0.5);
      expect(inside.y + inside.height, control).toBeLessThanOrEqual(box.y + box.height + 0.5);
    }

    // The page behind it never scrolls sideways.
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  }

  for (const size of SIZES) {
    test(`blr6. ${size.name} (${size.width} by ${size.height}): each window is whole on the screen and every control takes a thumb`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name === "desktop", "a phone's sizes, measured with a phone's touch-sized controls");
      test.setTimeout(300_000);
      await page.setViewportSize({ width: size.width, height: size.height });
      await quietRack(page);
      await asShaper(page, "low");
      await practiceCounts(page, { saved: LIMITS.low.savedBoards, private: LIMITS.low.privateBoards });
      await openRack(page);
      await makePublicAtOnce(page, FIRST.name);
      const room = roomOf("low", LIMITS.low.savedBoards, LIMITS.low.privateBoards);

      await pressMakePrivate(page, FIRST.name);
      const privateWindow = await expectWindow(page, "private", privateWindowWords(room));
      await privateWindow.screenshot({ path: testInfo.outputPath(`private-${size.width}x${size.height}.png`), animations: "disabled" });
      await lookShot(privateWindow, `private-window-${size.width}x${size.height}`);
      await expectFits(page, privateWindow, size);
      await pressNotNow(page, privateWindow);

      await pressDuplicate(page, FIRST.name);
      const copyWindow = await expectWindow(page, "copy", copyWindowWords(room, FIRST.name));
      await copyWindow.screenshot({ path: testInfo.outputPath(`copy-${size.width}x${size.height}.png`), animations: "disabled" });
      await lookShot(copyWindow, `copy-window-${size.width}x${size.height}`);
      await expectFits(page, copyWindow, size);
      await pressNotNow(page, copyWindow);
      await expect(page.locator("[data-rack-board]")).toHaveCount(COUNT);
    });
  }
});
